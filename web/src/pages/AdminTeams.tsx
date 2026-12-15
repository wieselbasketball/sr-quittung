import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { Header } from '../components/Layout';
import type { Trainer } from '../types';
import type { TeamSettings } from '../data/store';
import { accountLabel, useEvStatus } from '../lib/easyverein';
import { ContactPicker } from '../components/ContactPicker';
import type { TrainerContacts } from '../types';

export function AdminTeams() {
  const data = useAppData();
  const cpTrainers = data.trainers.filter((t) => t.source === 'cp');
  const ev = useEvStatus(false);
  const accounts = ev?.accounts ?? [];
  const [konten, setKonten] = useState<TeamSettings>(
    () => Object.fromEntries(data.teams.map((t) => [t.id, { kategorie: t.kategorie, kontoId: t.kontoId }])));
  const [manual, setManual] = useState<Trainer[]>(() => structuredClone(data.trainers.filter((t) => t.source === 'manuell')));
  const [contacts, setContacts] = useState<TrainerContacts>(() => ({ ...data.trainerContacts }));
  const setContact = (id: string, c?: { id: number; name: string }) =>
    setContacts((p) => { const n = { ...p }; if (c) n[id] = c; else delete n[id]; return n; });
  const evOn = Boolean(ev?.connected);
  const [msg, setMsg] = useState('');
  const [editKonto, setEditKonto] = useState<string | null>(null);

  const setTrainer = (i: number, patch: Partial<Trainer>) => setManual((p) => p.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const toggleTeam = (i: number, teamId: string, on: boolean) =>
    setTrainer(i, { teamIds: on ? [...manual[i].teamIds, teamId] : manual[i].teamIds.filter((x) => x !== teamId) });

  const save = async () => {
    if (manual.some((t) => !t.name.trim())) return setMsg('Jeder zusätzliche Trainer braucht einen Namen.');
    const settings: TeamSettings = Object.fromEntries(Object.entries(konten).filter(([, k]) => k.kontoId));
    setMsg('Speichern …');
    try {
      await data.saveTeamsAndTrainers(settings, manual.map((t) => ({ ...t, email: '' })), contacts);
      setMsg('Gespeichert.');
    } catch (e) {
      const code = (e as { code?: string })?.code;
      setMsg(`Speichern hat nicht geklappt: ${code ?? (e instanceof Error ? e.message : String(e))}`);
    }
  };

  return (
    <main className="app">
      <Header title="Teams & Trainer" note="Mannschaften und Trainer kommen automatisch aus dem Control Panel der Website und dem Spielplan. Hier ordnest du jeder Mannschaft ein easyVerein-Buchungskonto zu und ergänzt Vertretungen." />

      {!ev && <p className="note" role="status">easyVerein-Verbindung wird geladen …</p>}
      <h2>Mannschaften</h2>
      {ev && !accounts.length && <p className="note">Die Buchungskonten kommen aus easyVerein. Erst unter „Zugänge“ → „easyVerein“ verbinden.</p>}
      {accounts.length > 0 && <p className="note">{data.teams.filter((t) => !konten[t.id]?.kontoId).length} von {data.teams.length} Mannschaften haben noch kein Konto. Das ist optional – ohne Konto kommen die Belege trotzdem an, nur ohne Buchungskonto.</p>}
      <div className="team-list">
        {data.teams.map((t) => (
          <div className="card team-row" key={t.id}>
            <div>
              <b>{t.name}</b>
              <div className="meta">{t.ligen.join(' · ')}</div>
              <div className="meta">Trainer: {data.trainers.filter((x) => x.teamIds.includes(t.id)).map((x) => x.name).join(', ') || '–'}</div>
            </div>
            <div>
              <span className="label">easyVerein-Buchungskonto (optional)</span>
              {editKonto === t.id ? (
                // Nur eine Auswahlliste auf einmal: euer Kontenrahmen hat sehr viele Konten,
                // eine volle Liste je Mannschaft hat Handys und Browser überfordert.
                <select aria-label={`Buchungskonto für ${t.name}`} autoFocus value={konten[t.id]?.kontoId ?? ''}
                  onChange={(e) => {
                    const a = accounts.find((x) => x.id === Number(e.target.value));
                    setKonten((p) => ({ ...p, [t.id]: a ? { kontoId: a.id, kategorie: accountLabel(a) } : {} }));
                    setEditKonto(null);
                  }}
                  onBlur={() => setEditKonto(null)}>
                  <option value="">– kein Konto –</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
                </select>
              ) : (
                <div className="contact">
                  <span className="meta">{konten[t.id]?.kategorie || 'kein Konto'}</span>
                  {accounts.length > 0 && <button type="button" className="link" onClick={() => setEditKonto(t.id)}>{konten[t.id]?.kontoId ? 'ändern' : 'Konto wählen'}</button>}
                </div>
              )}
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
          {evOn && ` ${cpTrainers.filter((t) => !contacts[t.id]).length} noch ohne easyVerein-Kontakt – ihre Belege gehen nur mit Namen raus.`}
        </p>
      )}
      {cpTrainers.length > 0 && (
        <div className="team-list">
          {cpTrainers.map((t) => (
            <div className="card team-row" key={t.id}>
              <div>
                <b>{t.name}</b>
                <div className="meta">{t.teamIds.map((id) => data.team(id).name).join(', ')}</div>
              </div>
              <ContactPicker trainerName={t.name} value={contacts[t.id]} enabled={evOn} onChange={(c) => setContact(t.id, c)} />
            </div>
          ))}
        </div>
      )}

      <h2>Zusätzliche Trainer</h2>
      <p className="note">Für Vertretungen oder Personen, die nicht im Control Panel stehen.</p>
      {manual.map((tr, i) => (
        <div className="card" key={tr.id}>
          <div>
            <div>
              <label htmlFor={`tn${i}`}>Name</label>
              <input id={`tn${i}`} value={tr.name} onChange={(e) => setTrainer(i, { name: e.target.value })} />
            </div>
          </div>
          <span className="label">easyVerein-Kontakt (Erstattung)</span>
          <ContactPicker trainerName={tr.name} value={contacts[tr.id]} enabled={evOn} onChange={(c) => setContact(tr.id, c)} />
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
