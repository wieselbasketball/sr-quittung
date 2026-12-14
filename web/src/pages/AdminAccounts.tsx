import { useState } from 'react';
import { Header } from '../components/Layout';
import { EasyVereinSection } from '../components/EasyVereinSection';
import { changeAdminPassword, changeTrainerPassword, checkNewPassword, MIN_PASSWORD_LENGTH, passwordError } from '../lib/accounts';

function PasswordForm({ id, title, note, currentLabel, onChange }: {
  id: string; title: string; note: string; currentLabel: string;
  onChange(aktuell: string, neu: string): Promise<void>;
}) {
  const [aktuell, setAktuell] = useState('');
  const [neu, setNeu] = useState('');
  const [wdh, setWdh] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    const err = !aktuell ? 'Bitte das aktuelle Passwort eingeben.' : checkNewPassword(neu, wdh, aktuell);
    if (err) return setMsg({ ok: false, text: err });
    setBusy(true); setMsg(null);
    try {
      await onChange(aktuell, neu);
      setAktuell(''); setNeu(''); setWdh('');
      setMsg({ ok: true, text: 'Passwort geändert.' });
    } catch (e) {
      setMsg({ ok: false, text: passwordError(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <b>{title}</b>
      <p className="note">{note}</p>
      <label htmlFor={`${id}-alt`}>{currentLabel}</label>
      <input id={`${id}-alt`} type="password" autoComplete="current-password" value={aktuell} onChange={(e) => setAktuell(e.target.value)} />
      <div className="grid">
        <div>
          <label htmlFor={`${id}-neu`}>Neues Passwort</label>
          <input id={`${id}-neu`} type="password" autoComplete="new-password" value={neu} onChange={(e) => setNeu(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${id}-wdh`}>Neues Passwort wiederholen</label>
          <input id={`${id}-wdh`} type="password" autoComplete="new-password" value={wdh} onChange={(e) => setWdh(e.target.value)} />
        </div>
      </div>
      {msg && <p className={msg.ok ? 'ok-msg' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Ändern …' : 'Passwort ändern'}</button>
    </form>
  );
}

export function AdminAccounts() {
  return (
    <main className="app">
      <Header title="Zugänge" note={`Verbindung zu easyVerein und die zwei Passwörter der App. Neue Passwörter brauchen mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`} />
      <EasyVereinSection />
      <PasswordForm
        id="trainer"
        title="Trainer-Passwort"
        note="Gilt für alle Trainer. Nach dem Ändern werden alle Trainer-Geräte abgemeldet und brauchen das neue Passwort – z. B. zur neuen Saison oder wenn das alte die Runde gemacht hat."
        currentLabel="Aktuelles Trainer-Passwort"
        onChange={changeTrainerPassword}
      />
      <PasswordForm
        id="admin"
        title="Kassenwart-Passwort"
        note="Dein eigenes Passwort. Dieses Gerät bleibt angemeldet, andere Geräte mit dem Kassenwart-Zugang werden abgemeldet."
        currentLabel="Dein aktuelles Passwort"
        onChange={changeAdminPassword}
      />
      <p className="note">Aktuelles Passwort vergessen? Abmelden und auf der Anmeldeseite „Passwort vergessen?“ tippen – der Link geht per Mail an den Kassenwart.</p>
    </main>
  );
}
