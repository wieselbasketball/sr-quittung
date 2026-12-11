import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { Header } from '../components/Layout';
import type { Trainer } from '../types';
import type { TeamSettings } from '../data/store';

export function AdminTeams() {
  const data = useAppData();
  const cpTrainers = data.trainers.filter((t) => t.source === 'cp');
  const [kategorien, setKategorien] = useState<Record<string, string>>(
    () => Object.fromEntries(data.teams.map((t) => [t.id, t.kategorie])));
  const [emails, setEmails] = useState<Record<string, string>>(
    () => Object.fromEntries(data.trainers.map((t) => [t.id, t.email])));
  const [manual, setManual] = useState<Trainer[]>(() => structuredClone(data.trainers.filter((t) => t.source === 'manuell')));
  const [msg, setMsg] = useState('');

  const setTrainer = (i: number, patch: Partial<Trainer>) => setManual((p) => p.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const toggleTeam = (i: number, teamId: string, on: boolean) =>
    setTrainer(i, { teamIds: on ? [...manual[i].teamIds, teamId] : manual[i].teamIds.filter((x) => x !== teamId) });

  const save = async () => {
    if (manual.some((t) => !t.name.trim())) return setMsg('Jeder zusätzliche Trainer braucht einen Namen.');
    const settings: TeamSettings = Object.fromEntries(Object.entries(kategorien).map(([id, k]) => [id, { kategorie: k.trim() }]));
    const em = Object.fromEntries(Object.entries(emails).map(([id, e]) => [id, e.trim()]).filter(([, e]) => e));
    await data.saveTeamsAndTrainers(settings, manual.map((t) => ({ ...t, email: '' })), em);
    setMsg('Gespeichert.');
  };

  const ohneMail = cpTrainers.filter((t) => !emails[t.id]?.trim()).length;

  return (
    <main className="app">
      <Header title="Teams & Trainer" note="Mannschaften und Trainer kommen automatisch aus dem Control Panel der Website und dem Spielplan. Hier ergänzt du nur, was dort fehlt: easyVerein-Kategorie und E-Mail für den Anmeldelink." />

      <h2>Mannschaften</h2>
      <div className="card">
        {data.teams.map((t) => (
          <div className="team-row" key={t.id}>
            <div>
              <b>{t.name}</b>
              <div className="meta">{t.ligen.join(' · ')}</div>
              <div className="meta">Trainer: {data.trainers.filter((x) => x.teamIds.includes(t.id)).map((x) => x.name).join(', ') || '–'}</div>
            </div>
            <div>
              <label htmlFor={`kat-${t.id}`}>easyVerein-Kategorie</label>
              <input id={`kat-${t.id}`} value={kategorien[t.id] ?? ''} onChange={(e) => setKategorien((p) => ({ ...p, [t.id]: e.target.value }))} />
            </div>
          </div>
        ))}
      </div>

      <h2>Trainer aus dem Control Panel</h2>
      {data.cpError ? (
        <p className="err" role="alert">Control Panel nicht erreichbar ({data.cpError}). Es gelten nur die zusätzlichen Trainer unten.</p>
      ) : (
        <p className="note">
          {cpTrainers.length} Trainer. Namen und Mannschaften änderst du im Control Panel der Website.
          {ohneMail > 0 && ` ${ohneMail} ohne E-Mail können sich noch nicht anmelden.`}
        </p>
      )}
      {cpTrainers.length > 0 && (
        <div className="card">
          {cpTrainers.map((t) => (
            <div className="team-row" key={t.id}>
              <div>
                <b>{t.name}</b>
                <div className="meta">{t.teamIds.map((id) => data.team(id).name).join(', ')}</div>
              </div>
              <div>
                <label htmlFor={`mail-${t.id}`}>E-Mail für Anmeldelink</label>
                <input id={`mail-${t.id}`} type="email" value={emails[t.id] ?? ''} onChange={(e) => setEmails((p) => ({ ...p, [t.id]: e.target.value }))} />
              </div>
            </div>
          ))}
        </div>
      )}

      <h2>Zusätzliche Trainer</h2>
      <p className="note">Für Vertretungen oder Personen, die nicht im Control Panel stehen.</p>
      {manual.map((tr, i) => (
        <div className="card" key={tr.id}>
          <div className="grid">
            <div>
              <label htmlFor={`tn${i}`}>Name</label>
              <input id={`tn${i}`} value={tr.name} onChange={(e) => setTrainer(i, { name: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`te${i}`}>E-Mail für Anmeldelink</label>
              <input id={`te${i}`} type="email" value={emails[tr.id] ?? ''} onChange={(e) => setEmails((p) => ({ ...p, [tr.id]: e.target.value }))} />
            </div>
          </div>
          <details open={tr.teamIds.length === 0}>
            <summary>Sieht Heimspiele von: {tr.teamIds.map((id) => data.team(id).name).join(', ') || 'noch keiner Mannschaft'}</summary>
            <div className="checks">
              {data.teams.map((t) => (
                <label className="check" key={t.id}>
                  <input type="checkbox" checked={tr.teamIds.includes(t.id)} onChange={(e) => toggleTeam(i, t.id, e.target.checked)} />
                  {t.name}
                </label>
              ))}
            </div>
          </details>
          <button className="btn ghost small" onClick={() => setManual((p) => p.filter((_, j) => j !== i))}>Trainer entfernen</button>
        </div>
      ))}
      <button className="btn ghost" onClick={() => setManual((p) => [...p, { id: `m${Date.now()}`, name: '', email: '', teamIds: [], source: 'manuell' }])}>
        Trainer hinzufügen
      </button>
      <button className="btn" onClick={save}>Speichern</button>
      <p className="note" role="status">{msg}</p>
    </main>
  );
}
