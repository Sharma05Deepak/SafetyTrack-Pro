import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeGoogleAuthPlugin {
  signIn(options: { serverClientId: string }): Promise<{
    idToken: string;
    email?: string;
    displayName?: string;
  }>;
  signOut(): Promise<void>;
}

const NativeGoogleAuth = registerPlugin<NativeGoogleAuthPlugin>('NativeGoogleAuth');

export const ANDROID_APP_PACKAGE = 'com.safetytrackpro.app';
export const ANDROID_DEBUG_SHA1 = '89:24:FF:A5:6B:61:64:25:1A:3F:45:4F:7A:11:DA:9B:CE:CF:52:A2';

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function signInWithNativeGoogle(serverClientId: string): Promise<string> {
  const result = await NativeGoogleAuth.signIn({ serverClientId });
  if (!result?.idToken) {
    throw new Error('Google sign-in did not return an ID token.');
  }
  return result.idToken;
}

export async function signOutNativeGoogle(): Promise<void> {
  if (!isNativeAndroidApp()) return;
  try {
    await NativeGoogleAuth.signOut();
  } catch {
    // Ignore native credential clear errors on logout
  }
}
