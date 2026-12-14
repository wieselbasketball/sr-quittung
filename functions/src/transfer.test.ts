import { describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { EasyVereinError, type EasyVereinClient } from './easyverein.js';
import { buildReceiptPdf } from './pdf.js';
import { invoiceDescription, needsTransfer, runTransfer, toInvoice, toItems, type TransferDeps } from './transfer.js';
import type { Receipt } from './types.js';

// 1x1 PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const receipt = (p: Partial<Receipt> = {}): Receipt => ({
  nr: 'SRQ-4711', teamId: '313394', kategorie: '', grund: '', total: 50, status: 'wartet',
  quittiertVon: 'Frank', quittiertVonId: 'cp:frank', quittiertAm: '2026-12-12T13:05:00.000Z',
  game: { id: '4711', teamId: '313394', date: '2026-12-12', time: '14:00', liga: 'Herren Landesliga A', spielNr: 12,
    home: 'Weddinger Wiesel 2', away: 'TuS Lichterfelde 4', halle: 'Sporthalle Wiesenstraße' },
  refs: [{ name: 'Jürgen Groß', lizenz: '123', gebuehr: 25, fahrt: 0, signed: true }, { name: 'Eva', lizenz: '', gebuehr: 25, fahrt: 0, signed: true }],
  ...p,
});

function deps(over: Partial<TransferDeps> & { ev?: Partial<EasyVereinClient> } = {}) {
  const calls: string[] = [];
  const d: TransferDeps = {
    ev: { createExpenseWithPdf: vi.fn(async () => 99), findMemberId: vi.fn(async () => 777) } as unknown as EasyVereinClient,
    listPending: async () => [receipt()],
    getSignatures: async () => ({ 0: PNG, 1: PNG }),
    getTeamSettings: async () => ({ 313394: { kontoId: 7 } }),
    getTrainerContacts: async () => ({ 'cp:frank': { id: 42, name: 'Frank Müller' } }),
    setInvoiceId: async (nr, id) => { calls.push(`id ${nr} ${id}`); },
    markDone: async (nr, id) => { calls.push(`done ${nr} ${id}`); },
    markError: async (nr, m) => { calls.push(`error ${nr} ${m}`); },
    ...over,
  } as TransferDeps;
  return { d, calls };
}

describe('Übertragung', () => {
  it('überträgt offene Quittungen mit Buchungskonto der Mannschaft', async () => {
    const { d, calls } = deps();
    const r = await runTransfer(d);
    expect(r.transferred).toEqual(['SRQ-4711']);
    expect(calls).toEqual(['done SRQ-4711 99']);
    const [inv, items, pdf, name] = (d.ev.createExpenseWithPdf as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(inv).toMatchObject({ invNumber: 'SRQ-4711', totalPrice: 50, receiver: 'Frank Müller', dateItHappend: '2026-12-12' });
    expect(items).toEqual([
      { title: 'SR 1: Jürgen Groß', description: 'Spielleitung 25,00 € + Fahrt 0,00 € · Lizenz 123', unitPrice: 25, billingAccount: 7 },
      { title: 'SR 2: Eva', description: 'Spielleitung 25,00 € + Fahrt 0,00 €', unitPrice: 25, billingAccount: 7 },
    ]);
    expect(name).toBe('SRQ-4711.pdf');
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(1);
  });

  it('überträgt auch ohne Buchungskonto (Positionen dann ohne Konto)', async () => {
    const { d } = deps({ getTeamSettings: async () => ({}) });
    const r = await runTransfer(d);
    expect(r.failed).toHaveLength(0);
    expect(toItems(receipt()).every((i) => !('billingAccount' in i))).toBe(true);
  });

  it('hört bei ungültigem Schlüssel auf', async () => {
    const ev = { findMemberId: vi.fn(async () => 777), createExpenseWithPdf: vi.fn(async () => { throw new EasyVereinError('Schlüssel ungültig', 401); }) };
    const { d } = deps({ ev: ev as unknown as EasyVereinClient, listPending: async () => [receipt(), receipt({ nr: 'SRQ-2' })] });
    const r = await runTransfer(d);
    expect(r.failed).toHaveLength(1);
    expect(ev.createExpenseWithPdf).toHaveBeenCalledTimes(1);
  });

  it('nutzt einen schon angelegten Entwurf weiter', async () => {
    const { d } = deps({ listPending: async () => [receipt({ status: 'fehler', ev: { invoiceId: 55 } })] });
    await runTransfer(d);
    expect((d.ev.createExpenseWithPdf as ReturnType<typeof vi.fn>).mock.calls[0][5]).toBe(55);
  });

  it('schreibt einen prüfbaren Belegtext', () => {
    const t = invoiceDescription({ ...receipt({ grund: 'Doppeleinsatz' }), teamName: 'Herren 2' } as Receipt);
    expect(t).toContain('Schiedsrichterkosten Herren 2 · Spiel-Nr. 12');
    expect(t).toContain('1. SR: Jürgen Groß (Lizenz 123) – 25,00 € + Fahrt 0,00 €');
    expect(t).toContain('Erstattung an: Frank');
    expect(t).toContain('Abweichend vom Gebührensatz: Doppeleinsatz');
    expect(toInvoice(receipt()).date).toBe('2026-12-12');
  });

  it('erzeugt das PDF auch mit Sonderzeichen und ohne Unterschrift', async () => {
    const pdf = await buildReceiptPdf(receipt({ quittiertVon: 'Zoë 😀 Łukasz' }), {}, 'Herren 2');
    expect(pdf.length).toBeGreaterThan(1000);
  });
});

describe('Sofort-Übertragung auslösen', () => {
  it('bei neuer Quittung', () => expect(needsTransfer(undefined, receipt())).toBe(true));
  it('bei Änderung durch Trainer, auch nach Fehler', () => {
    expect(needsTransfer(receipt({ status: 'fehler', fehler: 'x' }), receipt({ status: 'fehler', fehler: 'x', total: 60 }))).toBe(true);
  });
  it('nicht, wenn nur der Server Status/Fehler/Beleg schreibt (keine Schleife)', () => {
    expect(needsTransfer(receipt(), receipt({ status: 'fehler', fehler: 'kein Konto' }))).toBe(false);
    expect(needsTransfer(receipt(), receipt({ ev: { invoiceId: 5 } }))).toBe(false);
  });
  it('nicht nach Übertragung oder Löschen', () => {
    expect(needsTransfer(receipt(), receipt({ status: 'uebertragen' }))).toBe(false);
    expect(needsTransfer(receipt(), undefined)).toBe(false);
  });
});

describe('Verknüpfung mit dem Trainer-Kontakt', () => {
  it('setzt Kontakt und Empfänger, wenn der Trainer verknüpft ist', async () => {
    const { d } = deps({ listPending: async () => [receipt({ quittiertVonId: 'cp:frank' })] });
    await runTransfer(d);
    expect((d.ev.createExpenseWithPdf as ReturnType<typeof vi.fn>).mock.calls[0][0]).toMatchObject({ relatedAddress: 42, payedFromUser: 777, receiver: 'Frank Müller' });
  });
  it('meldet fehlende Verknüpfung als Fehler an der Quittung', async () => {
    const { d } = deps({ listPending: async () => [receipt({ quittiertVonId: 'cp:lea' })] });
    const r = await runTransfer(d);
    expect(r.failed[0].error).toMatch(/keinem easyVerein-Kontakt zugeordnet/);
  });
});
