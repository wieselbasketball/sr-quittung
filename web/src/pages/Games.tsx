import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { GameCard, Header } from '../components/Layout';
import { dateTime } from '../lib/format';
import { go } from '../lib/router';
import { SPIELPLAN_PORTAL_URL } from '../lib/spielplan';

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function Games() {
  const { user, games, receipts, teams, visibleTeamIds, loadError, spielplanStand } = useAppData();
  const [teamFilter, setTeamFilter] = useState('alle');
  const [days, setDays] = useState(28);

  const today = new Date();
  // Vergangene Spiele der letzten 14 Tage bleiben sichtbar, falls die Quittung nachgetragen werden muss
  const from = iso(new Date(today.getTime() - 14 * DAY));
  const until = iso(new Date(today.getTime() + days * DAY));
  const done = new Set(receipts.map((r) => r.game.id));
  const mine = teams.filter((t) => visibleTeamIds.includes(t.id));
  const candidates = games
    .filter((g) => visibleTeamIds.includes(g.teamId) && !done.has(g.id) && g.date >= from)
    .filter((g) => teamFilter === 'alle' || g.teamId === teamFilter)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const shown = candidates.filter((g) => g.date <= until);
  const isAdmin = user?.kind === 'admin';

  return (
    <main className="app">
      <Header
        title={isAdmin ? 'Alle Heimspiele' : 'Deine Heimspiele'}
        note={isAdmin
          ? 'Offene Heimspiele aller Mannschaften.'
          : `Heimspiele von ${mine.map((t) => t.name).join(', ') || '–'}. Spiel antippen, Schiris bar bezahlen und quittieren lassen.`}
      />
      {loadError && <p className="err" role="alert">Spielplan konnte nicht geladen werden: {loadError}</p>}

      {mine.length > 1 && (
        <>
          <label htmlFor="team">Mannschaft</label>
          <select id="team" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
            <option value="alle">Alle ({mine.length})</option>
            {mine.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </>
      )}

      {!loadError && shown.length === 0 && <p className="empty">Keine offenen Heimspiele in den nächsten {days} Tagen.</p>}
      {shown.map((g) => (
        <GameCard key={g.id} game={g} onClick={() => go({ name: 'formular', gameId: g.id })}
          action={<span className="pill">{g.date < iso(today) ? 'Nachtragen' : 'Quittieren'}</span>} />
      ))}
      {candidates.length > shown.length && (
        <button className="btn ghost" onClick={() => setDays((d) => d + 28)}>
          Weitere {candidates.length - shown.length} Spiele anzeigen
        </button>
      )}
      <a className="portal" href={SPIELPLAN_PORTAL_URL} target="_blank" rel="noopener">Zum Spielplan-Portal (Kampfgericht, alle Spiele) ↗</a>
      {spielplanStand && <p className="note">Spielplan von basketball-bund.net, Stand {dateTime(spielplanStand)}.</p>}
    </main>
  );
}
