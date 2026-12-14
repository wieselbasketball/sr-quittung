// Spiegel der Typen aus web/src/types.ts (nur was der Server braucht)

export interface Game {
  id: string;
  teamId: string;
  date: string;
  time: string;
  liga: string;
  spielNr: number | null;
  home: string;
  away: string;
  halle: string;
}

export interface StoredRef {
  name: string;
  lizenz: string;
  gebuehr: number;
  fahrt: number;
  signed?: boolean;
}

export interface Receipt {
  nr: string;
  game: Game;
  teamId: string;
  kategorie: string;
  refs: StoredRef[];
  grund: string;
  total: number;
  quittiertVon: string;
  quittiertAm: string;
  geaendertVon?: string;
  geaendertAm?: string;
  status: 'wartet' | 'uebertragen' | 'fehler';
  fehler?: string;
  ev?: { invoiceId: number; at?: string };
}

/** config/teamSettings.settings */
export type TeamSettings = Record<string, { kategorie?: string; kontoId?: number; teamName?: string }>;
