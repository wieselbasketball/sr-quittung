import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app, db } from '../firebase';

/** Server-Funktionen der easyVerein-Anbindung (functions/src/index.ts), Region Frankfurt. */
const fns = getFunctions(app, 'europe-west3');
const call = <I, O>(name: string) => async (data?: I) => (await httpsCallable<I, O>(fns, name)(data as I)).data;

export const evReady = call<void, { ready: boolean }>('easyvereinReady');
export const evConnect = call<{ token: string }, { accounts: number }>('connectEasyverein');
export const evReloadAccounts = call<void, { accounts: number }>('reloadEasyvereinAccounts');
export const evDisconnect = call<void, { ok: boolean }>('disconnectEasyverein');
export const evSearchContacts = call<{ query: string }, { contacts: { id: number; name: string }[] }>('searchEasyvereinContacts');
export const evTransferNow = call<{ nr?: string } | void, { transferred: number; failed: { nr: string; error: string }[] }>('transferNow');

export interface EvAccount { id: number; name: string; number: number | null }
export interface EvStatus {
  connected?: boolean;
  connectedAt?: string;
  tokenIssuedAt?: number;
  accounts?: EvAccount[];
  error?: string | null;
  lastRun?: { at: string; trigger: string; transferred: number; failed: number };
}

export const accountLabel = (a: EvAccount) => (a.number ? `${a.number} ${a.name}` : a.name);

/** Live-Status aus Firestore (nur für das Kassenwart-Konto lesbar). */
export function useEvStatus(): EvStatus | null {
  const [s, setS] = useState<EvStatus | null>(null);
  useEffect(() => onSnapshot(doc(db, 'status', 'easyverein'),
    (snap) => setS((snap.data() as EvStatus | undefined) ?? {}),
    () => setS({})), []);
  return s;
}

/** Fehlermeldung einer Server-Funktion für Menschen. */
export function evError(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  return m.replace(/^(FirebaseError: )?/, '');
}

/** Live-Übertragungsstatus einer Quittung, damit „Wartet“ ohne Neuladen umspringt. */
export function useLiveReceiptStatus(nr: string): { status?: string; fehler?: string; ev?: { at?: string } } | null {
  const [s, setS] = useState<{ status?: string; fehler?: string; ev?: { at?: string } } | null>(null);
  useEffect(() => {
    try {
      return onSnapshot(doc(db, 'receipts', nr), (snap) => {
        const d = snap.data();
        setS(d ? { status: d.status, fehler: d.fehler, ev: d.ev } : null);
      }, () => setS(null));
    } catch { return undefined; }
  }, [nr]);
  return s;
}
