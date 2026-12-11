import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Web-App-Konfiguration aus der Firebase-Konsole. Nicht geheim: Zugriff regeln die
// Firestore Security Rules (firestore.rules) und die zwei Anmeldekonten.
export const firebaseConfig = {
  apiKey: 'AIzaSyAZOZEwRMxWuOdTKmUiHgS3vGNJ5Qf6zL0',
  authDomain: 'wiesel-sr-quittung.firebaseapp.com',
  projectId: 'wiesel-sr-quittung',
  storageBucket: 'wiesel-sr-quittung.firebasestorage.app',
  messagingSenderId: '650466398789',
  appId: '1:650466398789:web:c4287cae548d52e274c92c',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Mails von Firebase (z. B. Passwort zurücksetzen) auf Deutsch
auth.languageCode = 'de';
export const db = getFirestore(app);

/**
 * Zwei feste Konten: alle Trainer teilen sich eines, der Admin hat eins.
 * In der App gibt man nur das Passwort ein. Diese Adressen stehen auch in firestore.rules.
 */
export const ACCOUNTS = {
  trainer: 'trainer@weddinger-wiesel.de',
  admin: 'kassenwart@weddinger-wiesel.de',
} as const;

export type Role = keyof typeof ACCOUNTS;

export function roleOf(email: string | null | undefined): Role | null {
  if (email === ACCOUNTS.admin) return 'admin';
  if (email === ACCOUNTS.trainer) return 'trainer';
  return null;
}
