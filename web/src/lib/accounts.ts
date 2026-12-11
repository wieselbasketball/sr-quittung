import { deleteApp, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider, inMemoryPersistence, initializeAuth, reauthenticateWithCredential,
  signInWithEmailAndPassword, signOut, updatePassword,
} from 'firebase/auth';
import { ACCOUNTS, auth, firebaseConfig } from '../firebase';

export const MIN_PASSWORD_LENGTH = 8;

/** Prüft ein neues Passwort; liefert eine Fehlermeldung oder null. */
export function checkNewPassword(neu: string, wiederholt: string, alt: string): string | null {
  if (neu.length < MIN_PASSWORD_LENGTH) return `Das neue Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`;
  if (neu !== wiederholt) return 'Die beiden neuen Passwörter stimmen nicht überein.';
  if (neu === alt) return 'Das neue Passwort ist dasselbe wie das alte.';
  return null;
}

export function passwordError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password')) return 'Das aktuelle Passwort ist falsch.';
  if (code.includes('weak-password')) return 'Das neue Passwort ist zu schwach.';
  if (code.includes('too-many-requests')) return 'Zu viele Versuche. Bitte kurz warten.';
  if (code.includes('network')) return 'Keine Verbindung. Bitte Internet prüfen.';
  return 'Ändern hat nicht geklappt. Bitte erneut versuchen.';
}

/** Kassenwart ändert das eigene Passwort (Firebase verlangt dafür das aktuelle). */
export async function changeAdminPassword(aktuell: string, neu: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.email !== ACCOUNTS.admin) throw new Error('Nicht als Kassenwart angemeldet.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(ACCOUNTS.admin, aktuell));
  await updatePassword(user, neu);
}

/**
 * Kassenwart ändert das Trainer-Passwort. Ohne Server geht das nur mit dem aktuellen Trainer-Passwort:
 * Wir melden das Trainer-Konto in einer zweiten, nur im Speicher gehaltenen Firebase-Instanz an,
 * setzen dort das neue Passwort und räumen wieder auf. Die Kassenwart-Sitzung bleibt unberührt.
 * Firebase meldet danach alle Geräte ab, die noch mit dem alten Trainer-Passwort angemeldet sind.
 */
export async function changeTrainerPassword(aktuell: string, neu: string): Promise<void> {
  const tmp = initializeApp(firebaseConfig, `pw-${Date.now()}`);
  try {
    const tmpAuth = initializeAuth(tmp, { persistence: inMemoryPersistence });
    const cred = await signInWithEmailAndPassword(tmpAuth, ACCOUNTS.trainer, aktuell);
    await updatePassword(cred.user, neu);
    await signOut(tmpAuth);
  } finally {
    await deleteApp(tmp);
  }
}
