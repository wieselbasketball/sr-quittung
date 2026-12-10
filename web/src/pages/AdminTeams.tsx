import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { Header } from '../components/Layout';
import type { Trainer } from '../types';
import type { TeamSettings } from '../data/store';

export function AdminTeams() {
  const data = useAppData();
  const [kategorien, setKategorien] = useState<Record<string, string>>(
    () => Object.fromEntries(data.teams.map((t) => [t.id, t.kategorie])));
  const [trainers, setTrainers] = useState<Trainer[]>(() => structuredClone(data.trainers));
  const [msg, setMsg] = useState('');

  const setTrainer = (i: number, patch: Partial<Trainer>) => setTrainers((p) => p.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const toggleTeam = (i: number, teamId: string, on: boolean) =>
    setTrainer(i, { teamIds: on ? [...trainers[i].teamIds, teamId] : trainers[i].teamIds.filter((x) => x !== teamId) });

  const save = async () => {
    if (trainers.some((t) => !t.name.trim() || !t.email.trim())) return setMsg('Jeder Trainer braucht Name und E-Mail.');
    const settings: TeamSettings = Object.fromEntries(Object.entries(kategorien).map(([id, k]) => [id, { kategorie: k.trim() }]));
    await data.saveTeamsAndTrainers(settings, trainers);
    setMsg('Gespeichert.');
  };

  return (
    <main className="app">
      <Header title="Teams & Trainer" note={`${data.teams.length} Mannschaften mit Heimspielen, automatisch aus dem Spielplan. Hier legst du fest, auf welche easyVerein-Kategorie gebucht wird und welcher Trainer welche Spiele sieht.`} />

      <h2>Mannschaften</h2>
      <div className="card">
        {data.teams.map((t) => (
          <div className="team-row" key={t.id}>
            <div>
              <b>{t.name}</b>
              <div className="meta">{t.ligen.join(' · ')}</div>
            </div>
            <div>
              <label htmlFor={`kat-${t.id}`}>easyVerein-Kategorie</label>
              <input id={`kat-${t.id}`} value={kategorien[t.id] ?? ''} onChange={(e) => setKategorien((p) => ({ ...p, [t.id]: e.target.value }))} />
            </div>
          </div>
        ))}
      </div>

      <h2>Trainer</h2>
      {trainers.map((tr, i) => (
        <div className="card" key={tr.id}>
          <div className="grid">
            <div>
              <label htmlFor={`tn${i}`}>Name</label>
              <input id={`tn${i}`} value={tr.name} onChange={(e) => setTrainer(i, { name: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`te${i}`}>E-Mail für Anmeldelink</label>
              <input id={`te${i}`} type="email" value={tr.email} onChange={(e) => setTrainer(i, { email: e.target.value })} />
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
          <button className="btn ghost small" onClick={() => setTrainers((p) => p.filter((_, j) => j !== i))}>Trainer entfernen</button>
        </div>
      ))}
      <button className="btn ghost" onClick={() => setTrainers((p) => [...p, { id: `t${Date.now()}`, name: '', email: '', teamIds: [] }])}>
        Trainer hinzufügen
      </button>
      <button className="btn" onClick={save}>Speichern</button>
      <p className="note" role="status">{msg}</p>
    </main>
  );
}
