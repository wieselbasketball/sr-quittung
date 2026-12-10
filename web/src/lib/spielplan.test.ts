import { describe, expect, it } from 'vitest';
import { fromSpielplan, teamName, type SpielplanSpiel } from './spielplan';

const spiel = (p: Partial<SpielplanSpiel>): SpielplanSpiel => ({
  id: 1, datum: '2026-12-12', zeit: '14:00', teamId: 313394, team: 'Weddinger Wiesel 2', ak: 'Senioren I',
  geschlecht: 'm', liga: 'Herren Landesliga A', spielNr: 7, heim: 'Weddinger Wiesel 2', gast: 'TuS Gast',
  heimspiel: true, abgesagt: false, verzicht: false, halle: 'Wiesenstraße', ...p,
});

describe('Mannschaftsname', () => {
  it.each([
    [{ team: 'Weddinger Wiesel 2', ak: 'Senioren I', geschlecht: 'm' }, 'Herren 2'],
    [{ team: 'Weddinger Wiesel e. V.', ak: 'Senioren I', geschlecht: 'w' }, 'Damen 1'],
    [{ team: 'Weddinger Wiesel 1', ak: 'U14', geschlecht: 'w' }, 'wU14 1'],
    [{ team: 'Weddinger Wiesel 3', ak: 'U10', geschlecht: 'mix' }, 'U10 3'],
    [{ team: 'Weddinger Wiesel', ak: 'U15', geschlecht: 'mix' }, 'U15'],
  ])('%o -> %s', (s, name) => {
    expect(teamName(s)).toBe(name);
  });
});

describe('Spielplan auswerten', () => {
  it('nimmt nur stattfindende Heimspiele und sammelt Ligen je Team', () => {
    const { teams, games } = fromSpielplan({
      stand: '', clubId: 1588,
      spiele: [
        spiel({ id: 1 }),
        spiel({ id: 2, heimspiel: false, heim: 'TuS Gast', gast: 'Weddinger Wiesel 2' }),
        spiel({ id: 3, abgesagt: true }),
        spiel({ id: 4, verzicht: true }),
        spiel({ id: 5, liga: 'Herren BBV-Pokal' }),
        // Team nur mit Auswärtsspiel -> keine Quittungen nötig
        spiel({ id: 6, teamId: 321928, team: 'Weddinger Wiesel 4', geschlecht: 'w', heimspiel: false }),
      ],
    });
    expect(games.map((g) => g.id)).toEqual(['1', '5']);
    expect(teams).toHaveLength(1);
    expect(teams[0]).toMatchObject({ id: '313394', name: 'Herren 2', ligen: ['Herren Landesliga A', 'Herren BBV-Pokal'] });
  });
});
