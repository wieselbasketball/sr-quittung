import type { Receipt, RefereeEntry, User } from '../types';

const cents = (n: number) => Math.round(n * 100);

/** Hat sich etwas geändert, das der Schiri mit seiner Unterschrift bestätigt (Name, Beträge)? */
export function signedFieldsChanged(a: RefereeEntry, b: RefereeEntry): boolean {
  return a.name.trim() !== b.name.trim() || cents(a.gebuehr) !== cents(b.gebuehr) || cents(a.fahrt) !== cents(b.fahrt);
}

/**
 * Änderung an einem Schiri-Block beim Bearbeiten einer bestehenden Quittung.
 * Ändern sich Name oder Beträge gegenüber dem Unterschriebenen, fällt die Unterschrift weg.
 * Wird der ursprüngliche Stand wiederhergestellt, gilt die alte Unterschrift wieder.
 * Lizenz-Nr. ändern lässt die Unterschrift stehen.
 */
export function editRef(original: RefereeEntry | undefined, current: RefereeEntry, patch: Partial<RefereeEntry>): RefereeEntry {
  const next = { ...current, ...patch };
  if (!original || 'signature' in patch) return next;
  if (signedFieldsChanged(original, next)) return { ...next, signature: null };
  return next.signature ? next : { ...next, signature: original.signature };
}

/** Trainer ändern nur, solange nicht an easyVerein übertragen; Admins immer. */
export function canEdit(user: User | null, r: Receipt): boolean {
  if (!user) return false;
  return user.kind === 'admin' || r.status !== 'uebertragen';
}

/** Unterschriften (personenbezogene Daten der Schiris) sieht nur der Admin. */
export const canSeeSignatures = (user: User | null) => user?.kind === 'admin';

/** Löschen nur durch Admins. */
export const canDelete = (user: User | null) => user?.kind === 'admin';
