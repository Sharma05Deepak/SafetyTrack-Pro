import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const BUILD_DIR = path.join(ROOT_DIR, 'apk-build');
const DEFAULT_APP_URL = 'https://sharma05deepak.github.io/SafetyTrack-Pro';
const KEYSTORE_PASSWORD = process.env.BUBBLEWRAP_KEYSTORE_PASSWORD || 'safetytrack2026';
const KEY_PASSWORD = process.env.BUBBLEWRAP_KEY_PASSWORD || KEYSTORE_PASSWORD;

const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

function parseCliUrl() {
  const urlArg = process.argv.find((arg) => arg.startsWith('--url='));
  const raw = urlArg ? urlArg.slice('--url='.length) : process.env.APP_URL || DEFAULT_APP_URL;
  return raw.trim().replace(/\/+$/, '') || DEFAULT_APP_URL;
}

function runCommand(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      ...options,
    });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `Command failed (${code ?? signal}): ${cmd} ${args.join(' ')}`
          )
        );
      }
    });
  });
}

function hasCommand(cmd) {
  const result = spawnSync(cmd, ['--version'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  return !result.error && result.status === 0;
}

async function isLiveUrlReady(baseUrl) {
  const urls = [
    `${baseUrl}/pwa-512x512.png`,
    `${baseUrl}/pwa-maskable-512x512.png`,
    `${baseUrl}/manifest.webmanifest`,
  ];
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { method: 'GET', signal: controller.signal });
      clearTimeout(timer);
      if (res.status !== 200) {
        return false;
      }
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (url.endsWith('.png') && !ct.startsWith('image/')) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

function startLocalDistServer(distDir, basePath = '/') {
  const normalizedPrefix = basePath === '/' ? '' : basePath.replace(/\/+$/, '');
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let reqPath = (req.url || '/').split('?')[0];
      if (normalizedPrefix && reqPath.startsWith(`${normalizedPrefix}/`)) {
        reqPath = reqPath.slice(normalizedPrefix.length);
      } else if (normalizedPrefix && reqPath === normalizedPrefix) {
        reqPath = '/';
      }
      const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
      const filePath = path.join(distDir, safeRel || 'index.html');

      if (
        !filePath.startsWith(distDir) ||
        !fs.existsSync(filePath) ||
        fs.statSync(filePath).isDirectory()
      ) {
        res.writeHead(404, { 'Content-Type': 'text/plain', Connection: 'close' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        Connection: 'close',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function resolveKeytoolBin() {
  const candidates = [];
  if (process.env.JAVA_HOME) {
    candidates.push(path.join(process.env.JAVA_HOME, 'bin', 'keytool'));
  }
  const bwConfigPath = path.join(os.homedir(), '.bubblewrap', 'config.json');
  if (fs.existsSync(bwConfigPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(bwConfigPath, 'utf8'));
      if (cfg.jdkPath) {
        candidates.push(path.join(cfg.jdkPath, 'bin', 'keytool'));
      }
    } catch {
      // ignore malformed config
    }
  }
  for (const bin of candidates) {
    if (fs.existsSync(bin)) {
      return bin;
    }
  }
  const pathCheck = spawnSync('keytool', ['-help'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  if (!pathCheck.error && pathCheck.status === 0) {
    return 'keytool';
  }
  return null;
}

async function ensureKeystore(buildDir) {
  const keystorePath = path.join(buildDir, 'android.keystore');
  if (fs.existsSync(keystorePath)) {
    return true;
  }

  const keytoolBin = resolveKeytoolBin();
  if (!keytoolBin) {
    return false;
  }

  console.log('Generating free self-signed Android signing keystore...');
  await runCommand(keytoolBin, [
    '-genkeypair',
    '-v',
    '-keystore',
    keystorePath,
    '-alias',
    'safetytrack',
    '-keyalg',
    'RSA',
    '-keysize',
    '2048',
    '-validity',
    '10000',
    '-storepass',
    KEYSTORE_PASSWORD,
    '-keypass',
    KEY_PASSWORD,
    '-dname',
    'CN=SafetyTrack Pro, OU=HSE Operations, O=SafetyTrack, L=Field, S=Ops, C=US',
  ]);
  return true;
}

function configureBubblewrapSdkPaths() {
  const jdkPath = process.env.JAVA_HOME;
  const androidSdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!jdkPath || !androidSdkPath) {
    return;
  }

  const bwDir = path.join(os.homedir(), '.bubblewrap');
  const configPath = path.join(bwDir, 'config.json');
  fs.mkdirSync(bwDir, { recursive: true });
  fs.writeFileSync(
    configPath,
    JSON.stringify({ jdkPath, androidSdkPath }, null, 2),
    'utf8'
  );
  console.log(`Configured Bubblewrap SDK paths: JDK=${jdkPath}, AndroidSDK=${androidSdkPath}`);
}

function cleanPreviousGradleOutput(buildDir) {
  const staleEntries = [
    'app',
    'build',
    'gradle',
    '.gradle',
    'gradlew',
    'gradlew.bat',
    'build.gradle',
    'settings.gradle',
    'gradle.properties',
    'app-release-signed.apk',
    'app-release-unsigned-aligned.apk',
  ];
  for (const entry of staleEntries) {
    fs.rmSync(path.join(buildDir, entry), { recursive: true, force: true });
  }
}

async function main() {
  const appUrl = parseCliUrl();
  const parsedUrl = new URL(appUrl);
  const rawPath = parsedUrl.pathname || '/';
  const basePath = `/${rawPath.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/+$/, '/');
  console.log(`Building SafetyTrack Pro Android APK for: ${parsedUrl.origin}${basePath}`);

  // 1. Always build fresh dist/ with matching VITE_BASE_PATH so manifest.webmanifest and PNG icons match
  console.log(`Running npm run build (VITE_BASE_PATH=${basePath})...`);
  await runCommand('npm', ['run', 'build'], {
    cwd: ROOT_DIR,
    env: { ...process.env, VITE_BASE_PATH: basePath },
  });

  for (const requiredAsset of ['manifest.webmanifest', 'pwa-512x512.png', 'pwa-maskable-512x512.png']) {
    const assetPath = path.join(DIST_DIR, requiredAsset);
    if (!fs.existsSync(assetPath)) {
      throw new Error(`Missing required PWA build asset: ${assetPath}`);
    }
  }

  // 2. Prepare clean apk-build/ directory (isolated from repo root; preserves existing keystore)
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  cleanPreviousGradleOutput(BUILD_DIR);

  const sourceManifestPath = fs.existsSync(path.join(ROOT_DIR, 'twa-manifest.json'))
    ? path.join(ROOT_DIR, 'twa-manifest.json')
    : path.join(ROOT_DIR, 'public', 'twa-manifest.json');

  if (!fs.existsSync(sourceManifestPath)) {
    throw new Error('Could not find twa-manifest.json or public/twa-manifest.json.');
  }

  const manifest = JSON.parse(fs.readFileSync(sourceManifestPath, 'utf8'));

  // 3. Always bundle icons & manifest from the freshly built local dist/ server so APK builds immediately embed updated icons
  const liveReady = await isLiveUrlReady(appUrl);
  const started = await startLocalDistServer(DIST_DIR, basePath);
  let localServer = started.server;
  const assetBaseUrl = `http://127.0.0.1:${started.port}${basePath === '/' ? '' : basePath.replace(/\/+$/, '')}`;
  console.log(
    `Bundling freshly built APK icons & web manifest from local dist/ (${assetBaseUrl}) while targeting host ${parsedUrl.host}.`
  );

  try {
    manifest.host = parsedUrl.host;
    manifest.startUrl = basePath;
    manifest.iconUrl = `${assetBaseUrl}/pwa-512x512.png`;
    manifest.maskableIconUrl = `${assetBaseUrl}/pwa-maskable-512x512.png`;
    manifest.webManifestUrl = `${assetBaseUrl}/manifest.webmanifest`;
    manifest.signingKey = { path: './android.keystore', alias: 'safetytrack' };

    fs.writeFileSync(
      path.join(BUILD_DIR, 'twa-manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf8'
    );

    // 4. Configure Bubblewrap SDK paths if env vars exist, and pre-generate keystore if keytool is available
    configureBubblewrapSdkPaths();
    let keystoreReady = await ensureKeystore(BUILD_DIR);

    // 5. Run Bubblewrap update & build (async spawn keeps localServer event loop alive!)
    const bwCmd = hasCommand('bubblewrap') ? 'bubblewrap' : 'npx';
    const bwPrefix = bwCmd === 'npx' ? ['--yes', '@bubblewrap/cli'] : [];
    const bwEnv = {
      ...process.env,
      BUBBLEWRAP_KEYSTORE_PASSWORD: KEYSTORE_PASSWORD,
      BUBBLEWRAP_KEY_PASSWORD: KEY_PASSWORD,
    };

    console.log('Running bubblewrap update --skipVersionUpgrade...');
    await runCommand(bwCmd, [...bwPrefix, 'update', '--skipVersionUpgrade'], {
      cwd: BUILD_DIR,
      env: bwEnv,
    });

    // Local HTTP server is no longer needed once bubblewrap update finishes fetching icons/manifest
    if (localServer) {
      localServer.closeAllConnections?.();
      localServer.close();
      localServer = null;
    }

    // Verify splash & launcher icons were generated before running Gradle
    const splashCheck = path.join(BUILD_DIR, 'app', 'src', 'main', 'res', 'drawable-xxxhdpi', 'splash.png');
    const launcherCheck = path.join(BUILD_DIR, 'app', 'src', 'main', 'res', 'mipmap-xxxhdpi', 'ic_launcher.png');
    if (!fs.existsSync(splashCheck) || !fs.existsSync(launcherCheck)) {
      throw new Error(
        `Bubblewrap did not generate required Android drawable/splash or ic_launcher resources (checked ${splashCheck}).`
      );
    }

    // If keytool wasn't on PATH earlier (fresh Codespace), retry now that Bubblewrap may have installed JDK
    if (!keystoreReady) {
      keystoreReady = await ensureKeystore(BUILD_DIR);
      if (!keystoreReady) {
        throw new Error(
          'Could not find Java keytool to create android.keystore. Use GitHub Actions (Actions tab -> Build Free Android APK) or install JDK 17.'
        );
      }
    }

    const gradlewPath = path.join(BUILD_DIR, 'gradlew');
    if (fs.existsSync(gradlewPath)) {
      fs.chmodSync(gradlewPath, 0o755);
    }

    console.log('Running bubblewrap build --skipPwaValidation...');
    await runCommand(bwCmd, [...bwPrefix, 'build', '--skipPwaValidation'], {
      cwd: BUILD_DIR,
      env: bwEnv,
    });

    const signedApkPath = path.join(BUILD_DIR, 'app-release-signed.apk');
    if (!fs.existsSync(signedApkPath)) {
      throw new Error(`Expected signed APK at ${signedApkPath}, but file was not produced.`);
    }

    const outputApkPath = path.join(ROOT_DIR, 'SafetyTrackPro.apk');
    fs.copyFileSync(signedApkPath, outputApkPath);
    const sizeMb = (fs.statSync(outputApkPath).size / (1024 * 1024)).toFixed(2);
    console.log(`\nSUCCESS! Signed Android APK created: ${outputApkPath} (${sizeMb} MB)`);
    if (!liveReady) {
      console.log(
        `Reminder: Enable GitHub Pages (Settings -> Pages -> Source: GitHub Actions) so ${parsedUrl.origin}${basePath} is live before opening SafetyTrackPro.apk on your phone.`
      );
    }
  } finally {
    if (localServer) {
      localServer.closeAllConnections?.();
      localServer.close();
    }
  }
}

main().catch((err) => {
  console.error('\nAPK build failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
