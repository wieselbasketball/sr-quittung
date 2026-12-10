/** Eine Liga mit den Gebührenvorschlägen (gepflegt vom Admin). */
export interface FeeRule {
  liga: string;
  /** Spielleitungsgebühr je Schiri, wenn zwei pfeifen */
  pro: number;
  /** Spielleitungsgebühr, wenn ein Schiri allein pfeift */
  allein: number;
  /** Vorschlag Fahrtkosten je Schiri */
  fahrt: number;
}

/** Eine eigene Mannschaft des Vereins. */
export interface Team {
  id: string;
  name: string;
  liga: string;
  /** easyVerein-Buchungskategorie, auf die SR-Kosten gebucht werden */
  kategorie: string;
}

export interface Trainer {
  id: string;
  name: string;
  email: string;
  teamIds: string[];
}

export type User = { kind: 'trainer'; trainer: Trainer } | { kind: 'admin'; name: string };

/** Ein Heimspiel aus dem Spielplan. */
export interface Game {
  id: string;
  teamId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  away: string;
  halle: string;
}

export interface RefereeEntry {
  name: string;
  lizenz: string;
  gebuehr: number;
  fahrt: number;
  /** Unterschrift als PNG data URL */
  signature: string | null;
}

export type ExportStatus = 'wartet' | 'uebertragen' | 'fehler';

/** Eine abgeschlossene Quittung (ein Spiel, ein oder zwei Schiris). */
export interface Receipt {
  nr: string;
  game: Game;
  teamId: string;
  kategorie: string;
  refs: RefereeEntry[];
  grund: string;
  total: number;
  quittiertVon: string;
  quittiertAm: string; // ISO
  status: ExportStatus;
}
