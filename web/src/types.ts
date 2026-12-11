/** Gebührenklasse, z. B. "Jugend Oberliga". Welche Liga in welche Klasse fällt, ergibt sich aus dem Liganamen. */
export type FeeClass =
  | 'Regionalliga'
  | 'Erwachsene Oberliga'
  | 'Erwachsene sonstige'
  | 'Jugend Oberliga'
  | 'Jugend sonstige'
  | 'Mini';

/** Gebührenvorschlag je Klasse (gepflegt vom Admin). */
export interface FeeRule {
  klasse: FeeClass;
  /** Spielleitungsgebühr je Schiri, wenn zwei pfeifen */
  pro: number;
  /** Spielleitungsgebühr, wenn ein Schiri allein pfeift */
  allein: number;
  /** Vorschlag Fahrtkosten je Schiri */
  fahrt: number;
}

/** Eine eigene Mannschaft (aus dem Spielplan) plus Vereinseinstellungen. */
export interface Team {
  /** teamPermanentId bei basketball-bund.net */
  id: string;
  /** Anzeigename, z. B. "Herren 2" oder "wU14 1" */
  name: string;
  /** Ligen der laufenden Saison (aus dem Spielplan) */
  ligen: string[];
  /** easyVerein-Buchungskategorie, auf die SR-Kosten gebucht werden */
  kategorie: string;
}

export interface Trainer {
  id: string;
  name: string;
  /** E-Mail für den Anmeldelink; steht nicht im CP, der Admin trägt sie nach */
  email: string;
  teamIds: string[];
  /** 'cp': aus dem Control Panel der Website (Name und Teams dort pflegen); 'manuell': in der App angelegt */
  source: 'cp' | 'manuell';
}

export type User = { kind: 'trainer'; trainer: Trainer } | { kind: 'admin'; name: string };

/** Ein Heimspiel aus dem Spielplan. */
export interface Game {
  /** matchId bei basketball-bund.net */
  id: string;
  teamId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  liga: string;
  spielNr: number | null;
  home: string;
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
  geaendertVon?: string;
  geaendertAm?: string; // ISO
  status: ExportStatus;
}
