import type { ReactNode } from 'react';
import { useAppData } from '../data/AppData';
import { HelpButton } from './Help';
import { go, href, type Route } from '../lib/router';
import { shortDate } from '../lib/format';
import type { Game, Receipt } from '../types';

export function Header({ title, note }: { title: string; note?: ReactNode }) {
  const { user, logout } = useAppData();
  const name = user?.kind === 'admin' ? user.name : user?.trainer.name;
  return (
    <>
      <header className="top">
        <div>
          <div className="club">Weddinger Wiesel e.V.</div>
          <h1>{title}</h1>
        </div>
        {user && (
          <div className="top-actions">
            <HelpButton />
            <button className="who" onClick={() => { logout(); go({ name: 'spiele' }); }}>
              {name} · Abmelden
            </button>
          </div>
        )}
      </header>
      {note && <p className="note">{note}</p>}
    </>
  );
}

export function BottomNav({ active }: { active: Route['name'] }) {
  const { user } = useAppData();
  if (!user) return null;
  const items: [Route['name'], string][] = user.kind === 'admin'
    ? [['spiele', 'Spiele'], ['quittungen', 'Quittungen'], ['gebuehren', 'Gebühren'], ['teams', 'Teams'], ['zugaenge', 'Zugänge']]
    : [['spiele', 'Heimspiele'], ['quittungen', 'Quittungen']];
  const current = active === 'formular' ? 'spiele' : active === 'quittung' || active === 'bearbeiten' ? 'quittungen' : active;
  return (
    <nav className="bottom">
      {items.map(([name, label]) => (
        <a key={name} href={href({ name } as Route)} aria-current={name === current ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
  );
}

export function GameCard({ game, action, onClick, meta }: {
  game: Game; action: ReactNode; onClick(): void; meta?: ReactNode;
}) {
  const { team } = useAppData();
  const t = team(game.teamId);
  const d = shortDate(game.date);
  return (
    <button className="card game" onClick={onClick}>
      <div className="date"><b>{game.time}</b><span>{d.weekday}, {d.day}</span></div>
      <div>
        <div className="teams"><span className="tag">{t.name}</span>gegen {game.away}</div>
        <div className="meta">{meta ?? <>{game.liga}{game.halle ? ` · ${game.halle}` : ''}</>}</div>
      </div>
      {action}
    </button>
  );
}

export function StatusPill({ r }: { r: Receipt }) {
  if (r.status === 'uebertragen') return <span className="pill ok">Übertragen</span>;
  if (r.status === 'fehler') return <span className="pill">Fehler</span>;
  return <span className="pill wait">Wartet</span>;
}
