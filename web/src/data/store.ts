import type { ExportStatus, FeeRule, Game, Receipt, Team, Trainer } from '../types';
import { FEE_CLASSES } from '../lib/fees';
import { fromSpielplan, loadSpielplan } from '../lib/spielplan';
import { sampleFeeRules, sampleTrainers } from './sample';

export interface Spielplan {
  teams: Team[];
  games: Game[];
  /** Zeitpunkt des letzten Abrufs bei basketball-bund.net (ISO) */
  stand: string;
}

/** Vereinseinstellungen je Mannschaft (Team-ID -> Einstellungen) */
export type TeamSettings = Record<string, { kategorie: string }>;

/**
 * Alles, was die Oberfläche an Daten braucht.
 * Heute: LocalStore (Spielplan aus wiesel-spielplan, Rest im Browser-Speicher).
 * Später: FirestoreStore mit denselben Methoden.
 */
export interface DataStore {
  getSpielplan(): Promise<Spielplan>;
  getTeamSettings(): Promise<TeamSettings>;
  saveTeamSettings(settings: TeamSettings): Promise<void>;
  getFeeRules(): Promise<FeeRule[]>;
  saveFeeRules(rules: FeeRule[]): Promise<void>;
  getTrainers(): Promise<Trainer[]>;
  saveTrainers(trainers: Trainer[]): Promise<void>;
  getReceipts(): Promise<Receipt[]>;
  saveReceipt(receipt: Receipt): Promise<void>;
  deleteReceipt(nr: string): Promise<void>;
  setReceiptStatus(nr: string, status: ExportStatus): Promise<void>;
}

const KEY = 'srq2';

function read<T>(name: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${KEY}:${name}`);
    return raw ? (JSON.parse(raw) as T) : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function write(name: string, value: unknown) {
  try {
    localStorage.setItem(`${KEY}:${name}`, JSON.stringify(value));
  } catch {
    /* Speicher voll oder gesperrt: Daten bleiben nur bis zum Neuladen */
  }
}

export class LocalStore implements DataStore {
  async getSpielplan() {
    const datei = await loadSpielplan();
    return { ...fromSpielplan(datei), stand: datei.stand };
  }
  async getTeamSettings() { return read<TeamSettings>('teamSettings', {}); }
  async saveTeamSettings(s: TeamSettings) { write('teamSettings', s); }
  async getFeeRules() {
    // Alte oder unvollständige Einträge auf alle Klassen auffüllen
    const saved = read<FeeRule[]>('fees', sampleFeeRules).filter((r) => FEE_CLASSES.includes(r.klasse));
    return FEE_CLASSES.map((k) => saved.find((r) => r.klasse === k) ?? sampleFeeRules.find((r) => r.klasse === k)!);
  }
  async saveFeeRules(rules: FeeRule[]) { write('fees', rules); }
  async getTrainers() { return read('trainers', sampleTrainers); }
  async saveTrainers(trainers: Trainer[]) { write('trainers', trainers); }
  async getReceipts() { return read<Receipt[]>('receipts', []); }
  async saveReceipt(receipt: Receipt) {
    const all = (await this.getReceipts()).filter((r) => r.nr !== receipt.nr);
    write('receipts', [receipt, ...all]);
  }
  async deleteReceipt(nr: string) {
    write('receipts', (await this.getReceipts()).filter((r) => r.nr !== nr));
  }
  async setReceiptStatus(nr: string, status: ExportStatus) {
    write('receipts', (await this.getReceipts()).map((r) => (r.nr === nr ? { ...r, status } : r)));
  }
}
