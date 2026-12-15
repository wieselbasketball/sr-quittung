import { initializeApp } from 'firebase-admin/app';
// Stand: 2026-12-14 – erneut ausgerollt, damit die Aufruf-Freigabe gesetzt wird.
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import { EasyVereinClient, EasyVereinError, matchContacts, type EvContact } from './easyverein.js';
import { needsTransfer, runTransfer, type TransferResult } from './transfer.js';
import type { Receipt, TeamSettings, TrainerContacts } from './types.js';

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: 'europe-west3', maxInstances: 2 });

/** Admin-Konto; die zweite Adresse ist die bisherige und gilt übergangsweise weiter. */
const ADMIN_EMAILS = ['spielbetrieb@weddinger-wiesel.de', 'kassenwart@weddinger-wiesel.de'];
const DAY = 86_400_000;
/** easyVerein: Schlüssel 30 Tage gültig, ab Tag 15 erneuerbar */
const REFRESH_AFTER_DAYS = 15;

// Server-only: keine Firestore-Regel erlaubt Clients den Zugriff
const secretRef = db.doc('secrets/easyverein');
// Nur für das Kassenwart-Konto lesbar (firestore.rules)
const statusRef = db.doc('status/easyverein');

function requireAdmin(req: CallableRequest) {
  if (!ADMIN_EMAILS.includes(req.auth?.token.email ?? '')) {
    throw new HttpsError('permission-denied', 'Nur mit dem Kassenwart-Zugang möglich.');
  }
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function saveToken(token: string) {
  await secretRef.set({ token, issuedAt: Date.now() });
  await statusRef.set({ tokenIssuedAt: Date.now() }, { merge: true });
}

async function client(): Promise<{ ev: EasyVereinClient; issuedAt: number }> {
  const snap = await secretRef.get();
  const data = snap.data() as { token?: string; issuedAt?: number } | undefined;
  if (!data?.token) throw new HttpsError('failed-precondition', 'easyVerein ist noch nicht verbunden (Zugänge → easyVerein).');
  return { ev: new EasyVereinClient(data.token, saveToken), issuedAt: data.issuedAt ?? 0 };
}

async function transferAll(trigger: 'sofort' | 'nacht' | 'manuell', onlyNr?: string): Promise<TransferResult> {
  const { ev, issuedAt } = await client();
  if (Date.now() - issuedAt >= REFRESH_AFTER_DAYS * DAY) {
    try {
      await ev.refreshToken();
      logger.info('easyVerein-Schlüssel erneuert');
    } catch (e) {
      logger.warn('Schlüssel-Erneuerung fehlgeschlagen', e);
    }
  }

  const receipts = db.collection('receipts');
  const result = await runTransfer({
    ev,
    async listPending() {
      if (onlyNr) {
        const one = (await receipts.doc(onlyNr).get()).data() as Receipt | undefined;
        return one && (one.status === 'wartet' || one.status === 'fehler') ? [one] : [];
      }
      const snap = await receipts.where('status', 'in', ['wartet', 'fehler']).get();
      return snap.docs.map((d) => d.data() as Receipt);
    },
    async getSignatures(nr) {
      return ((await db.doc(`signatures/${nr}`).get()).data() ?? {}) as Record<string, string>;
    },
    async getTeamSettings() {
      return ((await db.doc('config/teamSettings').get()).data()?.settings ?? {}) as TeamSettings;
    },
    async getTrainerContacts() {
      return ((await db.doc('config/trainerContacts').get()).data()?.map ?? {}) as TrainerContacts;
    },
    async setInvoiceId(nr, invoiceId) {
      await receipts.doc(nr).update({ ev: { invoiceId } });
    },
    async markDone(nr, invoiceId) {
      await receipts.doc(nr).update({ status: 'uebertragen', fehler: FieldValue.delete(), ev: { invoiceId, at: new Date().toISOString() } });
    },
    async markError(nr, msg) {
      await receipts.doc(nr).update({ status: 'fehler', fehler: msg });
    },
  });

  const auth401 = result.failed.find((f) => f.error.includes('Schlüssel ungültig'));
  await statusRef.set({
    lastRun: {
      at: new Date().toISOString(), trigger,
      transferred: result.transferred.length, failed: result.failed.length,
    },
    ...(auth401 ? { connected: false, error: auth401.error } : { error: null }),
  }, { merge: true });
  logger.info('Übertragung', { trigger, ...result });
  return result;
}

/** Für die App: Ist die Anbindung auf dem Server bereit? (Feld „easyVerein“ unter Zugänge) */
export const easyvereinReady = onCall(async (req) => {
  requireAdmin(req);
  return { ready: true };
});

/** Kassenwart fügt den easyVerein-Schlüssel ein: prüfen, Buchungskonten laden, sicher speichern. */
export const connectEasyverein = onCall(async (req) => {
  requireAdmin(req);
  const token = String((req.data as { token?: unknown })?.token ?? '').trim();
  if (token.length < 20) throw new HttpsError('invalid-argument', 'Das sieht nicht nach einem easyVerein-Schlüssel aus.');
  let accounts;
  try {
    accounts = await new EasyVereinClient(token, saveToken).listBillingAccounts();
  } catch (e) {
    throw new HttpsError('failed-precondition', e instanceof EasyVereinError ? e.message : `Verbindung fehlgeschlagen: ${message(e)}`);
  }
  await secretRef.set({ token, issuedAt: Date.now() });
  await statusRef.set({
    connected: true, connectedAt: new Date().toISOString(), tokenIssuedAt: Date.now(), accounts, error: null,
  }, { merge: true });
  return { accounts: accounts.length };
});

/** Buchungskonten neu aus easyVerein laden (z. B. nachdem dort eines angelegt wurde). */
export const reloadEasyvereinAccounts = onCall(async (req) => {
  requireAdmin(req);
  const { ev } = await client();
  try {
    const accounts = await ev.listBillingAccounts();
    await statusRef.set({ accounts, error: null }, { merge: true });
    return { accounts: accounts.length };
  } catch (e) {
    throw new HttpsError('failed-precondition', message(e));
  }
});

// Kontakte nur kurz im Speicher halten (nicht in Firestore), damit die Suche schnell bleibt
let contactCache: { at: number; list: EvContact[] } | null = null;

/** Kassenwart sucht den easyVerein-Kontakt eines Trainers (liefert nur Name + ID). */
export const searchEasyvereinContacts = onCall(async (req) => {
  requireAdmin(req);
  const query = String((req.data as { query?: unknown })?.query ?? '').trim().slice(0, 100);
  if (!query) return { contacts: [] };
  try {
    if (!contactCache || Date.now() - contactCache.at > 5 * 60_000) {
      const { ev } = await client();
      contactCache = { at: Date.now(), list: await ev.listContacts() };
    }
    return { contacts: matchContacts(contactCache.list, query) };
  } catch (e) {
    throw new HttpsError('failed-precondition', message(e));
  }
});

/** Verbindung trennen: Schlüssel löschen. */
export const disconnectEasyverein = onCall(async (req) => {
  requireAdmin(req);
  await secretRef.delete();
  await statusRef.set({ connected: false, error: null }, { merge: true });
  return { ok: true };
});

/** „Jetzt übertragen“ in der App. */
export const transferNow = onCall({ timeoutSeconds: 300 }, async (req) => {
  requireAdmin(req);
  const r = await transferAll('manuell');
  return { transferred: r.transferred.length, failed: r.failed };
});

/**
 * Sofort-Übertragung: sobald eine Quittung abgeschlossen oder von Trainer/Kassenwart geändert wird.
 * Schreibt der Server selbst nur Status/Fehler/Beleg-ID, löst das keine neue Übertragung aus.
 */
export const transferOnSave = onDocumentWritten({ document: 'receipts/{nr}', timeoutSeconds: 120 }, async (event) => {
  const before = event.data?.before.data() as Receipt | undefined;
  const after = event.data?.after.data() as Receipt | undefined;
  if (!needsTransfer(before, after)) return;
  if (!(await secretRef.get()).exists) {
    logger.info('easyVerein nicht verbunden – Quittung wartet', { nr: event.params.nr });
    return;
  }
  try {
    await transferAll('sofort', event.params.nr);
  } catch (e) {
    logger.error('Sofort-Übertragung fehlgeschlagen', e);
  }
});

/** Jede Nacht um 3 Uhr: Schlüssel bei Bedarf erneuern, liegengebliebene Quittungen nachholen. */
export const nightlyTransfer = onSchedule({ schedule: '0 3 * * *', timeZone: 'Europe/Berlin', timeoutSeconds: 540 }, async () => {
  const connected = (await secretRef.get()).exists;
  if (!connected) {
    logger.info('easyVerein nicht verbunden – nichts zu tun');
    return;
  }
  try {
    await transferAll('nacht');
  } catch (e) {
    await statusRef.set({ error: message(e), lastRun: { at: new Date().toISOString(), trigger: 'nacht', transferred: 0, failed: 0 } }, { merge: true });
    throw e;
  }
});
