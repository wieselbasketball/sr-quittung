import type { Trainer } from '../types';

/**
 * Team-API des Control Panels (CP) der Vereinswebsite. Dieselbe Quelle nutzt wiesel-spielplan,
 * um zu entscheiden, welche Teams abgerufen werden. Liefert u. a. Trainer je Team (nur Namen).
 */
export const CP_TEAMS_URL =
  import.meta.env.VITE_CP_TEAMS_URL ?? 'https://weddinger-wiesel.de/wp-json/wiesel/v1/teams?aktiv=1';

export interface CpTeam {
  slug: string;
  name: string;
  aktiv?: boolean;
  /** Freitext oder Liste, z. B. "Frank" oder "Anna & Tobias"; kann fehlen */
  trainer?: string | string[] | null;
  dbb?: { teamPermanentId?: string | number | null } | null;
}

export async function loadCpTeams(url = CP_TEAMS_URL): Promise<CpTeam[]> {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Control Panel nicht erreichbar (HTTP ${r.status})`);
  const d = (await r.json()) as { teams?: CpTeam[] };
  if (!Array.isArray(d.teams)) throw new Error('Control Panel: Antwort ohne Teams');
  return d.teams;
}

/** "Anna & Tobias, Frank / Lea und Max" -> ["Anna", "Tobias", "Frank", "Lea", "Max"] */
export function splitTrainerNames(v: CpTeam['trainer']): string[] {
  const raw = Array.isArray(v) ? v.join(',') : (v ?? '');
  return raw
    .split(/\s*(?:,|;|&|\/|\+|\bund\b|\n)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s && s !== '-' && !/^(n\.?\s?n\.?|tba|offen)$/i.test(s));
}

const idFor = (name: string) => `cp:${name.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-')}`;

/**
 * Trainer aus dem CP: ein Eintrag je Name, mit allen Teams, die er trainiert.
 * Teams ohne DBB-ID oder ohne Heimspiele (nicht in knownTeamIds) werden ignoriert.
 * E-Mail-Adressen stehen nicht im CP; die trägt der Admin in der App nach.
 */
export function trainersFromCp(cpTeams: CpTeam[], knownTeamIds: Set<string>): Trainer[] {
  const byId = new Map<string, Trainer>();
  for (const t of cpTeams) {
    if (t.aktiv === false) continue;
    const teamId = String(t.dbb?.teamPermanentId ?? '').trim();
    if (!knownTeamIds.has(teamId)) continue;
    for (const name of splitTrainerNames(t.trainer)) {
      const id = idFor(name);
      const tr = byId.get(id) ?? { id, name, email: '', teamIds: [], source: 'cp' as const };
      if (!tr.teamIds.includes(teamId)) tr.teamIds.push(teamId);
      byId.set(id, tr);
    }
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
