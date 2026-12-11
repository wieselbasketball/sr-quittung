import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { go } from '../lib/router';

export function Login() {
  const { trainers, team, login } = useAppData();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [pick, setPick] = useState('');

  const sendLink = () => {
    const m = email.trim().toLowerCase();
    if (!m) return setMsg('Bitte E-Mail-Adresse eingeben.');
    const t = trainers.find((x) => x.email && x.email.toLowerCase() === m);
    if (!t) return setMsg('Diese Adresse ist keinem Trainer zugeordnet. Der Admin trägt die E-Mail unter „Teams“ ein.');
    // TODO Backend: Magic-Link per E-Mail verschicken statt direkt anzumelden
    setMsg(`Entwicklungsmodus: Der Link würde jetzt an ${m} gehen. Du wirst als ${t.name} angemeldet.`);
    setTimeout(() => { login({ kind: 'trainer', trainer: t }); go({ name: 'spiele' }); }, 900);
  };

  return (
    <main className="app">
      <div className="login-hero">
        <div className="ball" aria-hidden="true" />
        <div className="club">Weddinger Wiesel e.V.</div>
        <h1 className="big">Schiri-Quittungen</h1>
        <p className="note">Anmeldung per Link aus einer E-Mail, ohne Passwort.</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); sendLink(); }}>
        <label htmlFor="mail">E-Mail-Adresse</label>
        <input id="mail" type="email" autoComplete="email" placeholder="name@beispiel.de"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn" type="submit">Anmeldelink schicken</button>
        <p className="note" role="status">{msg}</p>
      </form>

      {import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGIN === 'true' ? (
        <>
          <h2>Testen als …</h2>
          <label htmlFor="as">Trainer</label>
          <select id="as" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">– Trainer wählen ({trainers.length}) –</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>{t.name} · {t.teamIds.map((x) => team(x).name).join(', ') || 'keine Mannschaft'}</option>
            ))}
          </select>
          <button className="btn ghost small" disabled={!pick} onClick={() => {
            const t = trainers.find((x) => x.id === pick);
            if (t) { login({ kind: 'trainer', trainer: t }); go({ name: 'spiele' }); }
          }}>Als Trainer öffnen</button>
          <div className="stack-list">
            <button className="card user" onClick={() => { login({ kind: 'admin', name: 'Kassenwart' }); go({ name: 'spiele' }); }}>
              <span><b>Kassenwart</b><span className="meta block">Admin · alle Mannschaften, Gebühren, Teams</span></span>
              <span className="pill">Öffnen</span>
            </button>
          </div>
        </>
      ) : null}
    </main>
  );
}
