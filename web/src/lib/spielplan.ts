import type { Game, Team } from '../types';

/**
 * Spielplan aus dem Repo wiesel-spielplan: wird dort täglich per GitHub Action von
 * basketball-bund.net geholt und unter GitHub Pages als JSON veröffentlicht.
 */
export const SPIELPLAN_URL =
  import.meta.env.VITE_SPIELPLAN_URL ?? 'https://wieselbasketball.github.io/wiesel-spielplan/data/spiele.json';

/** Öffentliches Spielplan-Portal (Repo wiesel-spielplan) */
export const SPIELPLAN_PORTAL_URL = import.meta.env.VITE_SPIELPLAN_PORTAL_URL ?? 'https://wieselbasketball.github.io/wiesel-spielplan/';

/** Ein Spiel, wie es in spiele.json steht. */
export interface SpielplanSpiel {
  id: number;
  datum: string;
  zeit: string;
  teamId: number | null;
  team: string | null;
  /** Teamname aus dem Control Panel der Website */
  cpName?: string | null;
  ak: string | null;
  geschlecht: string | null;
  liga: string | null;
  spielNr: number | null;
  heim: string | null;
  gast: string | null;
  heimspiel: boolean;
  abgesagt: boolean;
  verzicht: boolean;
  halle: string | null;
}

export interface SpielplanDatei {
  stand: string;
  clubId: number;
  spiele: SpielplanSpiel[];
}

/** "Weddinger Wiesel 2", Senioren I, m -> "Herren 2"; U14, w -> "wU14 1"; U10, mix -> "U10 3" */
export function teamName(s: Pick<SpielplanSpiel, 'team' | 'ak' | 'geschlecht'>): string {
  const nr = s.team?.match(/(\d+)\s*$/)?.[1] ?? (s.team?.includes('e. V.') ? '1' : '');
  const suffix = nr ? ` ${nr}` : '';
  const ak = s.ak ?? '';
  if (/^Senioren/i.test(ak)) return (s.geschlecht === 'w' ? 'Damen' : 'Herren') + suffix;
  const prefix = s.geschlecht === 'w' ? 'w' : '';
  return `${prefix}${ak || 'Team'}${suffix}`;
}

/** Reihenfolge für Listen: Herren, Damen, dann Jugend von alt nach jung. */
function sortKey(t: Team): string {
  const m = t.name.match(/^([mw]?)U(\d+)/);
  if (m) return `2-${String(99 - Number(m[2])).padStart(2, '0')}-${m[1]}-${t.name}`;
  return t.name.startsWith('Herren') ? `0-${t.name}` : `1-${t.name}`;
}

/** Leitet aus der Spielplan-Datei die eigenen Mannschaften und deren Heimspiele ab. */
export function fromSpielplan(datei: SpielplanDatei): { teams: Team[]; games: Game[] } {
  const teams = new Map<string, Team>();
  const games: Game[] = [];

  for (const s of datei.spiele) {
    if (s.teamId == null) continue;
    const id = String(s.teamId);
    let t = teams.get(id);
    if (!t) {
      const name = s.cpName?.trim() || teamName(s);
      t = { id, name, ligen: [], kategorie: `SR-Kosten ${name}` };
      teams.set(id, t);
    }
    if (s.liga && !t.ligen.includes(s.liga)) t.ligen.push(s.liga);

    if (!s.heimspiel || s.abgesagt || s.verzicht) continue;
    games.push({
      id: String(s.id),
      teamId: id,
      date: s.datum,
      time: s.zeit?.slice(0, 5) ?? '',
      liga: s.liga ?? '',
      spielNr: s.spielNr,
      home: s.heim ?? s.team ?? 'Weddinger Wiesel',
      away: s.gast ?? '',
      halle: s.halle ?? '',
    });
  }

  // Teams ohne ein einziges Heimspiel (z. B. nur Pokal auswärts) brauchen keine Quittungen
  const withHome = new Set(games.map((g) => g.teamId));
  const list = [...teams.values()].filter((t) => withHome.has(t.id));
  list.sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'de'));
  return { teams: list, games };
}

export async function loadSpielplan(url = SPIELPLAN_URL): Promise<SpielplanDatei> {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`Spielplan nicht erreichbar (HTTP ${r.status})`);
  return (await r.json()) as SpielplanDatei;
}
