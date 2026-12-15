import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useAppData } from '../data/AppData';
import { ACCOUNTS, auth } from '../firebase';
import { go } from '../lib/router';
import type { Role } from '../firebase';

function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Passwort falsch.';
  if (code.includes('too-many-requests')) return 'Zu viele Versuche. Bitte kurz warten und erneut versuchen.';
  if (code.includes('network')) return 'Keine Verbindung. Bitte Internet prüfen.';
  return 'Anmeldung fehlgeschlagen. Bitte erneut versuchen.';
}

/**
 * Anmeldung mit zentralem Passwort (Trainer-Konto oder Admin-Konto).
 * Mit dem Trainer-Konto wählt man danach seinen Namen; an diese Person geht die Erstattung.
 */
export function Login() {
  const { role, trainers, team, signIn, chooseTrainer, logout } = useAppData();
  const [want, setWant] = useState<Role>('trainer');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState('');
  const [info, setInfo] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const forgot = async () => {
    setConfirmReset(false); setError(''); setInfo('');
    try {
      await sendPasswordResetEmail(auth, ACCOUNTS[want]);
      setInfo('Link zum Zurücksetzen ist per E-Mail unterwegs.');
    } catch (e) {
      setError(authMessage(e));
    }
  };

  const submit = async () => {
    if (!password) return setError('Bitte Passwort eingeben.');
    setBusy(true); setError('');
    try {
      await signIn(want, password);
      setPassword('');
      if (want === 'admin') go({ name: 'spiele' });
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const hero = (
    <div className="login-hero">
      <div className="ball" aria-hidden="true" />
      <div className="club">Weddinger Wiesel e.V.</div>
      <h1 className="big">Schiri-Quittungen</h1>
    </div>
  );

  // Schritt 2: mit dem Trainer-Konto angemeldet, Name noch nicht gewählt
  if (role === 'trainer') {
    return (
      <main className="app">
        {hero}
        <form onSubmit={(e) => { e.preventDefault(); if (pick) { chooseTrainer(pick); go({ name: 'spiele' }); } }}>
          <label htmlFor="as">Wer bist du?</label>
          <select id="as" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">– Namen wählen ({trainers.length}) –</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>{t.name} · {t.teamIds.map((x) => team(x).name).join(', ') || 'keine Mannschaft'}</option>
            ))}
          </select>
          <p className="note">Du siehst dann die Heimspiele deiner Mannschaften. Die Erstattung geht an den Namen, den du hier wählst. Dein Name fehlt? Dann bitte beim Kassenwart melden.</p>
          <button className="btn" type="submit" disabled={!pick}>Weiter</button>
          <button className="btn ghost" type="button" onClick={logout}>Abmelden</button>
        </form>
      </main>
    );
  }

  return (
    <main className="app">
      {hero}
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="seg" role="group" aria-label="Anmelden als">
          <button type="button" aria-pressed={want === 'trainer'} onClick={() => { setWant('trainer'); setInfo(''); setConfirmReset(false); }}>Trainer</button>
          <button type="button" aria-pressed={want === 'admin'} onClick={() => { setWant('admin'); setInfo(''); setConfirmReset(false); }}>Admin</button>
        </div>
        <label htmlFor="pw">{want === 'admin' ? 'Admin-Passwort' : 'Trainer-Passwort'}</label>
        <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Anmelden …' : 'Anmelden'}</button>
        {confirmReset ? (
          <div className="confirm-reset" role="group" aria-label="Passwort zurücksetzen">
            <p>{want === 'admin' ? 'Admin' : 'Trainer'}-Passwort zurücksetzen? Der Link dafür kommt per E-Mail.</p>
            <button className="btn small" type="button" onClick={() => void forgot()}>Ja, Link schicken</button>
            <button className="btn small ghost" type="button" onClick={() => setConfirmReset(false)}>Abbrechen</button>
          </div>
        ) : (
          <button className="link" type="button" onClick={() => { setConfirmReset(true); setInfo(''); }}>Passwort vergessen?</button>
        )}
        {info && <p className="ok-msg" role="status">{info}</p>}
        <p className="note">Das Trainer-Passwort bekommst du vom Kassenwart. Du bleibst auf diesem Gerät angemeldet.</p>
      </form>
    </main>
  );
}
