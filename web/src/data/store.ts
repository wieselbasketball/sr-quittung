import type { ExportStatus, FeeRule, Game, Receipt, Team, Trainer } from '../types';
import { sampleFeeRules, sampleGames, sampleTeams, sampleTrainers } from './sample';

/**
 * Alles, was die Oberfläche an Daten braucht.
 * Heute: LocalStore (Browser-Speicher + Beispieldaten).
 * Später: ApiStore, der dieselben Methoden gegen das Backend aufruft.
 */
export interface DataStore {
  getFeeRules(): Promise<FeeRule[]>;
  saveFeeRules(rules: FeeRule[]): Promise<void>;
  getTeams(): Promise<Team[]>;
  saveTeams(teams: Team[]): Promise<void>;
  getTrainers(): Promise<Trainer[]>;
  saveTrainers(trainers: Trainer[]): Promise<void>;
  getGames(): Promise<Game[]>;
  getReceipts(): Promise<Receipt[]>;
  saveReceipt(receipt: Receipt): Promise<void>;
  deleteReceipt(nr: string): Promise<void>;
  setReceiptStatus(nr: string, status: ExportStatus): Promise<void>;
}

const KEY = 'srq';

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
  async getFeeRules() { return read('fees', sampleFeeRules); }
  async saveFeeRules(rules: FeeRule[]) { write('fees', rules); }
  async getTeams() { return read('teams', sampleTeams); }
  async saveTeams(teams: Team[]) { write('teams', teams); }
  async getTrainers() { return read('trainers', sampleTrainers); }
  async saveTrainers(trainers: Trainer[]) { write('trainers', trainers); }
  async getGames() { return structuredClone(sampleGames); }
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

export function resetLocalData() {
  for (const name of ['fees', 'teams', 'trainers', 'receipts']) {
    try { localStorage.removeItem(`${KEY}:${name}`); } catch { /* ignorieren */ }
  }
}
