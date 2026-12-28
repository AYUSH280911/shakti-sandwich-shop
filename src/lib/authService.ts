import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';

export { BOOTSTRAPPED_ADMIN_EMAIL } from './firebase';

export const watchAuth = (onUser: (user: User | null) => void) => onAuthStateChanged(auth, onUser);
export const signInWithGooglePopup = () => signInWithPopup(auth, googleProvider);
export const signOutCurrentUser = () => signOut(auth);
