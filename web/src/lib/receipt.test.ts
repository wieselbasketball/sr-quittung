import { describe, expect, it } from 'vitest';
import { canDelete, canEdit, canSeeSignatures, editRef } from './receipt';
import type { Receipt, RefereeEntry, User } from '../types';

const signed: RefereeEntry = { name: 'Max', lizenz: '123', gebuehr: 25, fahrt: 0, signature: 'data:sig' };
const trainer: User = { kind: 'trainer', trainer: { id: 't', name: 'T', email: '', teamIds: [], source: 'cp' } };
const admin: User = { kind: 'admin', name: 'Kassenwart' };
const receipt = (status: Receipt['status']) => ({ status } as Receipt);

describe('Bearbeiten einer unterschriebenen Quittung', () => {
  it('löscht die Unterschrift, wenn sich der Betrag ändert', () => {
    expect(editRef(signed, signed, { gebuehr: 30 }).signature).toBeNull();
  });
  it('löscht die Unterschrift, wenn sich der Name ändert', () => {
    expect(editRef(signed, signed, { name: 'Moritz' }).signature).toBeNull();
  });
  it('lässt die Unterschrift bei Lizenz-Korrektur stehen', () => {
    expect(editRef(signed, signed, { lizenz: '124' }).signature).toBe('data:sig');
  });
  it('stellt die alte Unterschrift wieder her, wenn der Betrag zurückgesetzt wird', () => {
    const changed = editRef(signed, signed, { gebuehr: 30 });
    expect(editRef(signed, changed, { gebuehr: 25 }).signature).toBe('data:sig');
  });
  it('übernimmt eine neue Unterschrift', () => {
    const changed = editRef(signed, signed, { gebuehr: 30 });
    expect(editRef(signed, changed, { signature: 'data:neu' })).toMatchObject({ gebuehr: 30, signature: 'data:neu' });
  });
  it('lässt neue Quittungen unberührt', () => {
    expect(editRef(undefined, { ...signed, signature: null }, { gebuehr: 30 }).gebuehr).toBe(30);
  });
});

describe('Rechte', () => {
  it('Trainer ändern bis zur Übertragung, Admins immer', () => {
    expect(canEdit(trainer, receipt('wartet'))).toBe(true);
    expect(canEdit(trainer, receipt('uebertragen'))).toBe(false);
    expect(canEdit(admin, receipt('uebertragen'))).toBe(true);
  });
  it('Unterschriften sehen und Löschen nur Admins', () => {
    expect(canSeeSignatures(trainer)).toBe(false);
    expect(canSeeSignatures(admin)).toBe(true);
    expect(canDelete(trainer)).toBe(false);
    expect(canDelete(admin)).toBe(true);
  });
});
