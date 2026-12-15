import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, type Auth, type UserCredential } from 'firebase/auth';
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
 * In der App gibt man nur das Passwort ein. Diese Adressen stehen auch in firestore.rules
 * und functions/src/index.ts.
 */
export const ACCOUNTS = {
  trainer: 'basketball@weddinger-wiesel.de',
  admin: 'spielbetrieb@weddinger-wiesel.de',
} as const;

/**
 * Bisherige Adressen. Übergangsweise gelten sie weiter, bis die neuen Konten in Firebase
 * angelegt sind; danach hier, in firestore.rules und in functions/src/index.ts entfernen.
 */
export const LEGACY_ACCOUNTS = {
  trainer: 'trainer@weddinger-wiesel.de',
  admin: 'kassenwart@weddinger-wiesel.de',
} as const;

export type Role = keyof typeof ACCOUNTS;

/** Alle Adressen einer Rolle, die aktuelle zuerst. */
export function emailsFor(r: Role): string[] {
  return [ACCOUNTS[r], LEGACY_ACCOUNTS[r]];
}

export function roleOf(email: string | null | undefined): Role | null {
  if (!email) return null;
  if (emailsFor('admin').includes(email)) return 'admin';
  if (emailsFor('trainer').includes(email)) return 'trainer';
  return null;
}

/** Anmelden mit der neuen Adresse, bei falschen Zugangsdaten mit der bisherigen versuchen. */
export async function signInRole(a: Auth, r: Role, password: string): Promise<UserCredential> {
  let first: unknown;
  for (const email of emailsFor(r)) {
    try {
      return await signInWithEmailAndPassword(a, email, password);
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      if (!/invalid-credential|user-not-found|wrong-password|invalid-login/.test(code)) throw e;
      first ??= e;
    }
  }
  throw first;
}
