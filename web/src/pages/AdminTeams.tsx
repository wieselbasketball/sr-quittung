import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { Header } from '../components/Layout';
import type { Team, Trainer } from '../types';

export function AdminTeams() {
  const data = useAppData();
  const [teams, setTeams] = useState<Team[]>(() => structuredClone(data.teams));
  const [trainers, setTrainers] = useState<Trainer[]>(() => structuredClone(data.trainers));
  const [msg, setMsg] = useState('');

  const setTeam = (i: number, patch: Partial<Team>) => setTeams((p) => p.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const setTrainer = (i: number, patch: Partial<Trainer>) => setTrainers((p) => p.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const toggleTeam = (i: number, teamId: string, on: boolean) =>
    setTrainer(i, { teamIds: on ? [...trainers[i].teamIds, teamId] : trainers[i].teamIds.filter((x) => x !== teamId) });

  const save = async () => {
    const missing = trainers.filter((t) => !t.name.trim() || !t.email.trim());
    if (missing.length) return setMsg('Jeder Trainer braucht Name und E-Mail.');
    await data.saveTeamsAndTrainers(teams, trainers);
    setMsg('Gespeichert.');
  };

  return (
    <main className="app">
      <Header title="Teams & Trainer" note="Mannschaften kommen später aus dem Spielplan-Import. Hier legst du fest, auf welche easyVerein-Kategorie gebucht wird und welcher Trainer welche Spiele sieht." />

      <h2>Mannschaften</h2>
      {teams.map((t, i) => (
        <div className="card" key={t.id}>
          <b>{t.name}</b>
          <div className="grid">
            <div>
              <label htmlFor={`liga-${t.id}`}>Liga (für Gebührenvorschlag)</label>
              <select id={`liga-${t.id}`} value={t.liga} onChange={(e) => setTeam(i, { liga: e.target.value })}>
                {!data.feeRules.some((f) => f.liga === t.liga) && <option value={t.liga}>{t.liga || '– wählen –'}</option>}
                {data.feeRules.map((f) => <option key={f.liga} value={f.liga}>{f.liga}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`kat-${t.id}`}>easyVerein-Kategorie</label>
              <input id={`kat-${t.id}`} value={t.kategorie} onChange={(e) => setTeam(i, { kategorie: e.target.value })} />
            </div>
          </div>
        </div>
      ))}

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
          <span className="label">Sieht Heimspiele von</span>
          <div className="checks">{teams.map((t) => (
            <label className="check" key={t.id}>
              <input type="checkbox" checked={tr.teamIds.includes(t.id)} onChange={(e) => toggleTeam(i, t.id, e.target.checked)} />
              {t.name}
            </label>
          ))}</div>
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
