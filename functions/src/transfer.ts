import type { EasyVereinClient, ExpenseInvoice, ExpenseItem } from './easyverein.js';
import { buildReceiptPdf } from './pdf.js';
import type { Receipt, TeamSettings, TrainerContacts } from './types.js';

export interface TransferDeps {
  ev: EasyVereinClient;
  /** Quittungen mit Status "wartet" oder "fehler" */
  listPending(): Promise<Receipt[]>;
  getSignatures(nr: string): Promise<Record<string, string>>;
  getTeamSettings(): Promise<TeamSettings>;
  getTrainerContacts(): Promise<TrainerContacts>;
  setInvoiceId(nr: string, invoiceId: number): Promise<void>;
  markDone(nr: string, invoiceId: number): Promise<void>;
  markError(nr: string, message: string): Promise<void>;
}

export interface TransferResult {
  transferred: string[];
  failed: { nr: string; error: string }[];
}

const eur = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }).replace(/ /g, ' ');
const de = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');

export function teamNameOf(r: Receipt & { teamName?: string }): string {
  return r.teamName || r.game.home || `Team ${r.teamId}`;
}

/** Belegtext: alles, was der Kassenwart zum Prüfen braucht. */
export function invoiceDescription(r: Receipt & { teamName?: string }): string {
  const lines = [
    `Schiedsrichterkosten ${teamNameOf(r)}${r.game.spielNr ? ` · Spiel-Nr. ${r.game.spielNr}` : ''}`,
    `${r.game.home} – ${r.game.away}, ${de(r.game.date)} ${r.game.time} Uhr, ${r.game.liga}`,
    ...r.refs.map((x, i) => `${i + 1}. SR: ${x.name}${x.lizenz ? ` (Lizenz ${x.lizenz})` : ''} – ${eur(x.gebuehr)} + Fahrt ${eur(x.fahrt)}`),
    `Erstattung an: ${r.quittiertVon}`,
  ];
  if (r.grund) lines.push(`Abweichend vom Gebührensatz: ${r.grund}`);
  if (r.geaendertVon) lines.push(`Geändert von ${r.geaendertVon}`);
  return lines.join('\n');
}

/** Eine Position je Schiri (Gebühr + Fahrt), auf das Buchungskonto der Mannschaft. */
export function toItems(r: Receipt, kontoId?: number): ExpenseItem[] {
  return r.refs.map((x, i) => ({
    title: `SR ${i + 1}: ${x.name}`.slice(0, 200),
    description: `Spielleitung ${eur(x.gebuehr)} + Fahrt ${eur(x.fahrt)}${x.lizenz ? ` · Lizenz ${x.lizenz}` : ''}`,
    unitPrice: Math.round((x.gebuehr + x.fahrt) * 100) / 100,
    ...(kontoId ? { billingAccount: kontoId } : {}),
  }));
}

export function toInvoice(r: Receipt, contact?: { id: number; name: string }, memberId?: number): ExpenseInvoice {
  return {
    ...(contact ? { relatedAddress: contact.id } : {}),
    ...(memberId ? { payedFromUser: memberId } : {}),
    invNumber: r.nr,
    totalPrice: r.total,
    date: r.quittiertAm.slice(0, 10),
    dateItHappend: r.game.date,
    receiver: contact?.name ?? r.quittiertVon,
    description: invoiceDescription(r),
  };
}

/** Felder, die nur der Server schreibt – Änderungen daran lösen keine Übertragung aus. */
const SERVER_FIELDS = new Set(['status', 'fehler', 'ev']);

/** Soll eine geschriebene Quittung (jetzt) übertragen werden? */
export function needsTransfer(before: Receipt | undefined, after: Receipt | undefined): boolean {
  if (!after || (after.status !== 'wartet' && after.status !== 'fehler')) return false;
  if (!before) return true;
  const strip = (r: Receipt) => JSON.stringify(Object.fromEntries(
    Object.entries(r).filter(([k]) => !SERVER_FIELDS.has(k)).sort(([a], [b]) => a.localeCompare(b))));
  return strip(before) !== strip(after);
}

/** Überträgt alle offenen Quittungen. Fehler einer Quittung halten die anderen nicht auf. */
export async function runTransfer(d: TransferDeps): Promise<TransferResult> {
  const [pending, settings, contacts] = await Promise.all([d.listPending(), d.getTeamSettings(), d.getTrainerContacts()]);
  const result: TransferResult = { transferred: [], failed: [] };

  for (const r of pending) {
    try {
      const kontoId = settings[r.teamId]?.kontoId;
      const sigs = await d.getSignatures(r.nr);
      const pdf = await buildReceiptPdf(r, sigs, teamNameOf(r));
      // Erstattungsantrag braucht das Mitglied, das ausgelegt hat
      const contact = r.quittiertVonId ? contacts[r.quittiertVonId] : undefined;
      if (!contact) {
        throw new Error(`${r.quittiertVon} ist noch keinem easyVerein-Kontakt zugeordnet (Admin → Teams, beim Trainer). Danach erneut übertragen.`);
      }
      const memberId = await d.ev.findMemberId(contact.id);
      if (!memberId) {
        throw new Error(`${contact.name} ist in easyVerein kein Mitglied – Erstattungsanträge gehen nur an Mitglieder.`);
      }
      const id = await d.ev.createExpenseWithPdf(
        toInvoice(r, contact, memberId), toItems(r, kontoId), pdf, `${r.nr}.pdf`,
        (newId) => d.setInvoiceId(r.nr, newId),
        r.ev?.invoiceId,
      );
      await d.markDone(r.nr, id);
      result.transferred.push(r.nr);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await d.markError(r.nr, msg);
      result.failed.push({ nr: r.nr, error: msg });
      // Schlüssel ungültig: weitere Versuche sind sinnlos
      if ((e as { status?: number }).status === 401) break;
    }
  }
  return result;
}
