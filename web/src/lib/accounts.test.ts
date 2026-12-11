import { describe, expect, it, vi } from 'vitest';

// Firebase wird für diese reinen Prüf-Funktionen nicht gebraucht
vi.mock('../firebase', () => ({ ACCOUNTS: {}, auth: {}, firebaseConfig: {} }));
const { checkNewPassword, passwordError } = await import('./accounts');

describe('Neues Passwort prüfen', () => {
  it('verlangt Mindestlänge', () => {
    expect(checkNewPassword('kurz', 'kurz', 'alt')).toMatch(/mindestens 8/);
  });
  it('verlangt zweimal dasselbe', () => {
    expect(checkNewPassword('Wiesel-2027', 'Wiesel-2028', 'alt')).toMatch(/stimmen nicht/);
  });
  it('lehnt das alte Passwort ab', () => {
    expect(checkNewPassword('Wiesel-2026', 'Wiesel-2026', 'Wiesel-2026')).toMatch(/dasselbe/);
  });
  it('akzeptiert ein gültiges neues Passwort', () => {
    expect(checkNewPassword('Wiesel-2027', 'Wiesel-2027', 'Wiesel-2026')).toBeNull();
  });
});

describe('Fehlermeldungen', () => {
  it('übersetzt ein falsches aktuelles Passwort', () => {
    expect(passwordError({ code: 'auth/invalid-credential' })).toBe('Das aktuelle Passwort ist falsch.');
  });
});
