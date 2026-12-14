import {
  collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { FEE_CLASSES } from '../lib/fees';
import type { ExportStatus, FeeRule, Receipt, Trainer, TrainerContacts } from '../types';
import { sampleFeeRules } from './sample';
import { LocalStore, type DataStore, type TeamSettings } from './store';

/**
 * Platzhalter für eine vorhandene Unterschrift, wenn der Nutzer sie nicht lesen darf (Trainer).
 * Beim Speichern bleibt die gespeicherte Unterschrift dann unverändert.
 */
export const STORED_SIGNATURE = 'stored:signature';

/**
 * Datenmodell in Firestore:
 *   config/fees            { rules: FeeRule[] }
 *   config/teamSettings    { settings: TeamSettings }
 *   config/manualTrainers  { trainers: Trainer[] }
 *   config/trainerContacts { map: Trainer-ID -> easyVerein-Kontakt }
 *   receipts/{nr}          Quittung ohne Unterschriften (refs[].signed: boolean)
 *   signatures/{nr}        { "0": dataUrl, "1": dataUrl }  – nur Admin darf lesen
 * Spielplan und Trainer aus dem CP bleiben öffentlich abgerufen (wie im LocalStore).
 */
export class FirestoreStore implements DataStore {
  constructor(private readonly canReadSignatures: () => boolean) {}

  private readonly publicData = new LocalStore();
  getSpielplan() { return this.publicData.getSpielplan(); }

  private async getConfig<T>(id: string, key: string, fallback: T): Promise<T> {
    const snap = await getDoc(doc(db, 'config', id));
    return snap.exists() && snap.data()[key] !== undefined ? (snap.data()[key] as T) : fallback;
  }
  private setConfig(id: string, key: string, value: unknown) {
    return setDoc(doc(db, 'config', id), { [key]: value });
  }

  async getFeeRules() {
    const saved = await this.getConfig<FeeRule[]>('fees', 'rules', sampleFeeRules);
    return FEE_CLASSES.map((k) => saved.find((r) => r.klasse === k) ?? sampleFeeRules.find((r) => r.klasse === k)!);
  }
  saveFeeRules(rules: FeeRule[]) { return this.setConfig('fees', 'rules', rules); }
  getTeamSettings() { return this.getConfig<TeamSettings>('teamSettings', 'settings', {}); }
  saveTeamSettings(s: TeamSettings) { return this.setConfig('teamSettings', 'settings', s); }
  getManualTrainers() { return this.getConfig<Trainer[]>('manualTrainers', 'trainers', []); }
  saveManualTrainers(t: Trainer[]) { return this.setConfig('manualTrainers', 'trainers', t); }
  getTrainerContacts() { return this.getConfig<TrainerContacts>('trainerContacts', 'map', {}); }
  saveTrainerContacts(c: TrainerContacts) { return this.setConfig('trainerContacts', 'map', c); }
  // E-Mails werden mit dem zentralen Passwort nicht mehr gebraucht
  async getTrainerEmails() { return {}; }
  async saveTrainerEmails() { /* nicht mehr verwendet */ }

  async getReceipts(): Promise<Receipt[]> {
    const [rs, sigs] = await Promise.all([
      getDocs(collection(db, 'receipts')),
      this.canReadSignatures() ? getDocs(collection(db, 'signatures')) : Promise.resolve(null),
    ]);
    const sigByNr = new Map(sigs?.docs.map((d) => [d.id, d.data() as Record<string, string>]) ?? []);
    return rs.docs
      .map((d) => {
        type StoredRef = Omit<Receipt['refs'][number], 'signature'> & { signed?: boolean };
        const r = d.data() as Omit<Receipt, 'refs'> & { refs: StoredRef[] };
        const s = sigByNr.get(d.id);
        return {
          ...r,
          refs: r.refs.map(({ signed, ...ref }: StoredRef, i: number) => ({
            ...ref,
            signature: s?.[String(i)] ?? (signed ? STORED_SIGNATURE : null),
          })),
        };
      })
      .sort((a, b) => b.quittiertAm.localeCompare(a.quittiertAm));
  }

  async saveReceipt(r: Receipt) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'receipts', r.nr), {
      ...r,
      refs: r.refs.map(({ signature, ...ref }) => ({ ...ref, signed: Boolean(signature) })),
    });
    // Nur neue Unterschriften schreiben; unveränderte (Platzhalter) bleiben, wie sie sind
    const fresh = Object.fromEntries(
      r.refs.map((ref, i) => [String(i), ref.signature]).filter(([, s]) => s && s !== STORED_SIGNATURE),
    );
    if (Object.keys(fresh).length) batch.set(doc(db, 'signatures', r.nr), fresh, { merge: true });
    await batch.commit();
  }

  async deleteReceipt(nr: string) {
    await deleteDoc(doc(db, 'signatures', nr));
    await deleteDoc(doc(db, 'receipts', nr));
  }

  async setReceiptStatus(nr: string, status: ExportStatus) {
    await updateDoc(doc(db, 'receipts', nr), { status });
  }
}
