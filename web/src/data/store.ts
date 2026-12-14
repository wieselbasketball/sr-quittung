import type { ExportStatus, FeeRule, Game, Receipt, Team, Trainer, TrainerContacts } from '../types';
import { FEE_CLASSES } from '../lib/fees';
import { fromSpielplan, loadSpielplan } from '../lib/spielplan';
import { loadCpTeams, trainersFromCp } from '../lib/cp';
import { sampleFeeRules } from './sample';

export interface Spielplan {
  teams: Team[];
  games: Game[];
  /** Trainer aus dem Control Panel; null, wenn das CP nicht erreichbar war */
  cpTrainers: Trainer[] | null;
  cpError: string | null;
  /** Zeitpunkt des letzten Abrufs bei basketball-bund.net (ISO) */
  stand: string;
}

/** Vereinseinstellungen je Mannschaft (Team-ID -> Einstellungen) */
export type TeamSettings = Record<string, { kategorie?: string; kontoId?: number }>;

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
  /** In der App angelegte Trainer (zusätzlich zu denen aus dem CP) */
  getManualTrainers(): Promise<Trainer[]>;
  saveManualTrainers(trainers: Trainer[]): Promise<void>;
  /** E-Mail je Trainer-ID (auch für CP-Trainer) */
  getTrainerContacts(): Promise<TrainerContacts>;
  saveTrainerContacts(c: TrainerContacts): Promise<void>;
  getTrainerEmails(): Promise<Record<string, string>>;
  saveTrainerEmails(emails: Record<string, string>): Promise<void>;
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
    const [datei, cp] = await Promise.all([
      loadSpielplan(),
      loadCpTeams().then((t) => ({ t, err: null }), (e: unknown) => ({ t: null, err: e instanceof Error ? e.message : String(e) })),
    ]);
    const plan = fromSpielplan(datei);
    const ids = new Set(plan.teams.map((t) => t.id));
    return { ...plan, stand: datei.stand, cpTrainers: cp.t ? trainersFromCp(cp.t, ids) : null, cpError: cp.err };
  }
  async getTeamSettings() { return read<TeamSettings>('teamSettings', {}); }
  async saveTeamSettings(s: TeamSettings) { write('teamSettings', s); }
  async getFeeRules() {
    // Alte oder unvollständige Einträge auf alle Klassen auffüllen
    const saved = read<FeeRule[]>('fees', sampleFeeRules).filter((r) => FEE_CLASSES.includes(r.klasse));
    return FEE_CLASSES.map((k) => saved.find((r) => r.klasse === k) ?? sampleFeeRules.find((r) => r.klasse === k)!);
  }
  async saveFeeRules(rules: FeeRule[]) { write('fees', rules); }
  async getManualTrainers() { return read<Trainer[]>('manualTrainers', []); }
  async saveManualTrainers(trainers: Trainer[]) { write('manualTrainers', trainers); }
  async getTrainerContacts() { return read<TrainerContacts>('trainerContacts', {}); }
  async saveTrainerContacts(c: TrainerContacts) { write('trainerContacts', c); }
  async getTrainerEmails() { return read<Record<string, string>>('trainerEmails', {}); }
  async saveTrainerEmails(emails: Record<string, string>) { write('trainerEmails', emails); }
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
