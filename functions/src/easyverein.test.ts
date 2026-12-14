import { describe, expect, it, vi } from 'vitest';
import { EasyVereinClient, matchContacts, memberIdOf } from './easyverein.js';

type Call = { url: string; init: RequestInit };
function fakeFetch(responses: Array<{ status?: number; body?: unknown; headers?: Record<string, string> }>) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = responses.shift() ?? { status: 200, body: {} };
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status ?? 200, headers: r.headers });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('easyVerein-Client', () => {
  it('schickt den Schlüssel als Bearer und liest Buchungskonten seitenweise', async () => {
    const f = fakeFetch([
      { body: { results: [{ id: 2, name: 'SR-Kosten Jugend', number: 4711 }], next: 'https://easyverein.com/api/v2.0/billing-account?page=2' } },
      { body: { results: [{ id: 1, name: 'SR-Kosten Herren', number: 4710 }], next: null } },
    ]);
    const ev = new EasyVereinClient('tok', async () => {}, f.fn);
    const acc = await ev.listBillingAccounts();
    expect(acc.map((a) => a.name)).toEqual(['SR-Kosten Herren', 'SR-Kosten Jugend']);
    expect((f.calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(f.calls[1].url).toBe('https://easyverein.com/api/v2.0/billing-account?page=2');
  });

  it('wartet bei 429 und versucht es erneut', async () => {
    const f = fakeFetch([{ status: 429, headers: { 'Retry-After': '1' } }, { body: { results: [], next: null } }]);
    const sleep = vi.fn(async () => {});
    await new EasyVereinClient('tok', async () => {}, f.fn, sleep).listBillingAccounts();
    expect(sleep).toHaveBeenCalledWith(1000);
    expect(f.calls).toHaveLength(2);
  });

  it('erneuert den Schlüssel, wenn easyVerein es verlangt, und nutzt ihn danach', async () => {
    const f = fakeFetch([
      { body: { results: [], next: null }, headers: { tokenRefreshNeeded: 'True' } },
      { body: { Bearer: 'neu' } },
      { body: { results: [], next: null } },
    ]);
    const saved: string[] = [];
    const ev = new EasyVereinClient('alt', async (t) => { saved.push(t); }, f.fn);
    await ev.listBillingAccounts();
    await ev.listBillingAccounts();
    expect(f.calls[1].url).toBe('https://easyverein.com/api/v2.0/refresh-token');
    expect(saved).toEqual(['neu']);
    expect((f.calls[2].init.headers as Record<string, string>).Authorization).toBe('Bearer neu');
  });

  it('legt Ausgabenbeleg als Entwurf an, setzt Positionen mit Buchungskonto, hängt PDF an und schließt ab', async () => {
    const f = fakeFetch([{ status: 201, body: { id: 99 } }, { status: 201, body: { id: 1 } }, { body: {} }, { body: {} }]);
    const created = vi.fn(async () => {});
    const id = await new EasyVereinClient('tok', async () => {}, f.fn).createExpenseWithPdf(
      { invNumber: 'SRQ-1', totalPrice: 50, date: '2026-12-12', dateItHappend: '2026-12-12', receiver: 'Frank', description: 'x', relatedAddress: 42 },
      [{ title: 'SR 1: Max', unitPrice: 50, billingAccount: 7 }],
      new Uint8Array([37, 80, 68, 70]), 'SRQ-1.pdf', created);
    expect(id).toBe(99);
    expect(created).toHaveBeenCalledWith(99);
    expect(f.calls.map((c) => `${c.init.method} ${c.url.replace('https://easyverein.com/api/v2.0', '')}`))
      .toEqual(['POST /invoice', 'POST /invoice-item', 'PATCH /invoice/99', 'PATCH /invoice/99']);
    expect(JSON.parse(f.calls[0].init.body as string)).toMatchObject({ kind: 'expense', isDraft: true, gross: true, taxRate: 0, isRequest: true, totalPrice: 50, relatedAddress: 42 });
    expect(JSON.parse(f.calls[1].init.body as string)).toEqual({ relatedInvoice: 99, quantity: 1, unitPrice: 50, title: 'SR 1: Max', gross: true, taxRate: 0, billingAccount: 7 });
    expect((f.calls[2].init.body as FormData).get('path')).toBeInstanceOf(Blob);
    expect(JSON.parse(f.calls[3].init.body as string)).toEqual({ isDraft: false });
  });

  it('räumt bei einem alten Entwurf die Positionen ab und setzt sie neu', async () => {
    const f = fakeFetch([{ body: {} }, { body: { results: [{ id: 5 }], next: null } }, { status: 204 }, { status: 201, body: { id: 6 } }, { body: {} }, { body: {} }]);
    await new EasyVereinClient('tok', async () => {}, f.fn).createExpenseWithPdf(
      { invNumber: 'SRQ-1', totalPrice: 50, date: '2026-12-12', dateItHappend: '2026-12-12', receiver: 'Frank', description: 'x' },
      [{ title: 'SR 1: Max', unitPrice: 50, billingAccount: 7 }], new Uint8Array([1]), 'a.pdf', undefined, 99);
    expect(f.calls.map((c) => `${c.init.method} ${c.url.replace('https://easyverein.com/api/v2.0', '').split('?')[0]}`))
      .toEqual(['PATCH /invoice/99', 'GET /invoice-item', 'DELETE /invoice-item/5', 'POST /invoice-item', 'PATCH /invoice/99', 'PATCH /invoice/99']);
  });

  it('übersetzt 401 und 403 in verständliche Meldungen', async () => {
    const f = fakeFetch([{ status: 401, body: { detail: 'x' } }]);
    await expect(new EasyVereinClient('tok', async () => {}, f.fn).listBillingAccounts()).rejects.toMatchObject({ status: 401, message: expect.stringMatching(/Schlüssel ungültig/) });
    const g = fakeFetch([{ status: 403, body: { detail: 'no' } }]);
    await expect(new EasyVereinClient('tok', async () => {}, g.fn).listBillingAccounts()).rejects.toThrow(/fehlt ein Recht/);
  });
});

describe('Kontakte', () => {
  it('liest nur Name und ID', async () => {
    const f = fakeFetch([{ body: { results: [{ id: 1, firstName: 'Frank', familyName: 'Müller' }, { id: 2, companyName: 'Halle GmbH' }, { id: 3 }], next: null } }]);
    const c = await new EasyVereinClient('tok', async () => {}, f.fn).listContacts();
    expect(c).toEqual([{ id: 1, name: 'Frank Müller' }, { id: 2, name: 'Halle GmbH' }]);
    expect(f.calls[0].url).toContain('query={id,firstName,familyName,companyName}');
  });
  it('findet per Vorname, ohne Akzente, Vornamen-Treffer zuerst', () => {
    const all = [{ id: 1, name: 'Anna Frank' }, { id: 2, name: 'Frank Müller' }, { id: 3, name: 'Zoë Groß' }];
    expect(matchContacts(all, 'frank').map((c) => c.id)).toEqual([2, 1]);
    expect(matchContacts(all, 'zoe gross').map((c) => c.id)).toEqual([3]);
    expect(matchContacts(all, '')).toEqual([]);
  });
});

describe('memberIdOf', () => {
  it('liest Zahl, URL und Objekt', () => {
    expect(memberIdOf(12)).toBe(12);
    expect(memberIdOf('https://easyverein.com/api/v2.0/member/345')).toBe(345);
    expect(memberIdOf({ id: 7 })).toBe(7);
    expect(memberIdOf(null)).toBeNull();
  });
});
