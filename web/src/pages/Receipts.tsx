import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { GameCard, Header, StatusPill } from '../components/Layout';
import { eur } from '../lib/format';
import { go } from '../lib/router';

export function Receipts() {
  const { user, receipts, teams, visibleTeamIds } = useAppData();
  const [filter, setFilter] = useState('alle');
  const mine = teams.filter((t) => visibleTeamIds.includes(t.id));
  const visible = receipts.filter((r) => visibleTeamIds.includes(r.teamId));
  const list = filter === 'alle' ? visible : visible.filter((r) => r.teamId === filter);
  const sums = mine.map((t) => ({ t, sum: visible.filter((r) => r.teamId === t.id).reduce((a, r) => a + r.total, 0) }));
  const max = Math.max(1, ...sums.map((s) => s.sum));

  return (
    <main className="app">
      <Header title="Quittungen" note={user?.kind === 'admin'
        ? 'Alle Quittungen des Vereins, je Mannschaft auf ihre easyVerein-Kategorie gebucht.'
        : 'Deine abgeschlossenen Quittungen.'} />

      <div className="card">
        <div className="meta">SR-Kosten je Mannschaft</div>
        {sums.map(({ t, sum }) => (
          <div className="bar" key={t.id}>
            <span>{t.name}</span>
            <span><i style={{ width: `${(sum / max) * 100}%` }} /></span>
            <b>{eur(sum)}</b>
          </div>
        ))}
      </div>

      {mine.length > 1 && (
        <>
          <label htmlFor="flt">Mannschaft</label>
          <select id="flt" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="alle">Alle</option>
            {mine.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </>
      )}

      {list.length === 0 && <p className="empty">Noch keine Quittungen.</p>}
      {list.map((r) => (
        <GameCard key={r.nr} game={r.game} onClick={() => go({ name: 'quittung', nr: r.nr })}
          meta={<>{r.refs.map((x) => x.name).join(' & ')} · {eur(r.total)} · von {r.quittiertVon}</>}
          action={<StatusPill r={r} />} />
      ))}
    </main>
  );
}
