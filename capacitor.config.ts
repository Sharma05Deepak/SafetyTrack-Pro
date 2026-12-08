import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.safetytrackpro.app',
  appName: 'SafetyTrack Pro',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: 'safetytrack-pro.ai.studio',
  },
};

export default config;
