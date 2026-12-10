import { useAppData } from '../data/AppData';
import { GameCard, Header } from '../components/Layout';
import { go } from '../lib/router';

export function Games() {
  const { user, games, receipts, visibleTeamIds, team } = useAppData();
  const done = new Set(receipts.map((r) => r.game.id));
  const open = games
    .filter((g) => visibleTeamIds.includes(g.teamId) && !done.has(g.id))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const isAdmin = user?.kind === 'admin';
  const teamNames = visibleTeamIds.map((id) => team(id).name).join(' und ');

  return (
    <main className="app">
      <Header
        title={isAdmin ? 'Alle Heimspiele' : 'Deine Heimspiele'}
        note={isAdmin ? 'Alle offenen Heimspiele des Vereins.' : `Heimspiele von ${teamNames}. Spiel antippen, Schiris bar bezahlen und quittieren lassen.`}
      />
      {open.length === 0 && <p className="empty">Alle Heimspiele sind quittiert.</p>}
      {open.map((g) => (
        <GameCard key={g.id} game={g} onClick={() => go({ name: 'formular', gameId: g.id })}
          action={<span className="pill">Quittieren</span>} />
      ))}
    </main>
  );
}
