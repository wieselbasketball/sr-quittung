import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { go } from '../lib/router';

/**
 * Anmeldung mit zentralem Passwort: ein Trainer-Passwort für alle Trainer, ein Admin-Passwort.
 * Trainer wählen danach ihren Namen (aus dem Control Panel); an diese Person geht die Erstattung.
 * Die Passwortprüfung kommt mit Firebase – bis dahin ist die Anmeldung offen (nur Testdaten im Browser).
 */
export function Login() {
  const { trainers, team, login } = useAppData();
  const [role, setRole] = useState<'trainer' | 'admin'>('trainer');
  const [pick, setPick] = useState('');

  const enter = () => {
    if (role === 'admin') {
      login({ kind: 'admin', name: 'Kassenwart' });
    } else {
      const t = trainers.find((x) => x.id === pick);
      if (!t) return;
      login({ kind: 'trainer', trainer: t });
    }
    go({ name: 'spiele' });
  };

  return (
    <main className="app">
      <div className="login-hero">
        <div className="ball" aria-hidden="true" />
        <div className="club">Weddinger Wiesel e.V.</div>
        <h1 className="big">Schiri-Quittungen</h1>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); enter(); }}>
        <div className="seg" role="group" aria-label="Anmelden als">
          <button type="button" aria-pressed={role === 'trainer'} onClick={() => setRole('trainer')}>Trainer</button>
          <button type="button" aria-pressed={role === 'admin'} onClick={() => setRole('admin')}>Admin</button>
        </div>

        <label htmlFor="pw">{role === 'admin' ? 'Admin-Passwort' : 'Trainer-Passwort'}</label>
        <input id="pw" type="password" autoComplete="current-password" placeholder="Noch nicht aktiv – einfach weiter" disabled />

        {role === 'trainer' && (
          <>
            <label htmlFor="as">Wer bist du?</label>
            <select id="as" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">– Namen wählen ({trainers.length}) –</option>
              {trainers.map((t) => (
                <option key={t.id} value={t.id}>{t.name} · {t.teamIds.map((x) => team(x).name).join(', ') || 'keine Mannschaft'}</option>
              ))}
            </select>
            <p className="note">Du siehst dann die Heimspiele deiner Mannschaften. Die Erstattung geht an den Namen, den du hier wählst.</p>
          </>
        )}

        <button className="btn" type="submit" disabled={role === 'trainer' && !pick}>Anmelden</button>
        <p className="note">Testphase: Die Passwortabfrage wird mit der gemeinsamen Datenbank aktiviert. Bis dahin bleiben alle Eingaben nur auf diesem Gerät.</p>
      </form>
    </main>
  );
}
