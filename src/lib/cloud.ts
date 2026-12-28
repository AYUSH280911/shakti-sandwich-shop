/**
 * Firebase is the largest part of the app's JavaScript, and the menu can be shown without it.
 * These loaders fetch it in the background once the page is on screen.
 */
import firebaseConfig from '../../firebase-applet-config.json';

type AuthModule = typeof import('./authService');

/** False while the settings file still has its placeholders: then there is no database to ask. */
export const isCloudConfigured: boolean = !firebaseConfig.projectId.startsWith('your-');

let authModule: AuthModule | null = null;

export const loadCloud = () => import('./firestoreService');

export async function loadAuth(): Promise<AuthModule> {
  authModule ??= await import('./authService');
  return authModule;
}

/** Already-loaded auth, so a sign-in popup can open directly from the click that asked for it. */
export const loadedAuth = (): AuthModule | null => authModule;
