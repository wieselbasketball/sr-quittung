import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useAppData } from '../data/AppData';
import { ACCOUNTS, auth, emailsFor } from '../firebase';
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

  const forgot = async () => {
    setError(''); setInfo('');
    try {
      // Übergangsweise auch an die bisherige Adresse: es geht nur an das Konto, das es gibt
      const results = await Promise.allSettled(emailsFor(want).map((m) => sendPasswordResetEmail(auth, m)));
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed && results.every((r) => r.status === 'rejected')) throw failed.reason;
      setInfo(`Link zum Zurücksetzen ist unterwegs an ${ACCOUNTS[want]}. Bitte auch im Spam-Ordner nachsehen.`);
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
          <button type="button" aria-pressed={want === 'trainer'} onClick={() => { setWant('trainer'); setInfo(''); }}>Trainer</button>
          <button type="button" aria-pressed={want === 'admin'} onClick={() => { setWant('admin'); setInfo(''); }}>Admin</button>
        </div>
        <label htmlFor="pw">{want === 'admin' ? 'Admin-Passwort' : 'Trainer-Passwort'}</label>
        <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Anmelden …' : 'Anmelden'}</button>
        <button className="link" type="button" onClick={() => void forgot()}>Passwort vergessen?</button>
        {info && <p className="ok-msg" role="status">{info}</p>}
        <p className="note">Das Trainer-Passwort bekommst du vom Kassenwart. Du bleibst auf diesem Gerät angemeldet.</p>
      </form>
    </main>
  );
}
