/**
 * Schlanker Client für die easyVerein-API (v2.0).
 * Grundlage: python-easyverein (Endpunkte, Token-Erneuerung, Anhang-Upload).
 *  - Auth: Header "Authorization: Bearer <token>"
 *  - Antwort-Header "tokenRefreshNeeded: True" -> GET /refresh-token liefert { Bearer: "<neuer token>" }
 *  - Ausgabenbeleg = invoice mit kind "expense"; Anhang nur im Entwurf: PATCH multipart Feld "path"
 *  - 429 -> Retry-After abwarten
 */

export const EV_BASE = 'https://easyverein.com/api/v2.0';

export interface BillingAccount { id: number; name: string; number: number | null }

export interface ExpenseInvoice {
  invNumber: string;
  totalPrice: number;
  /** Rechnungsdatum (YYYY-MM-DD) */
  date: string;
  /** Leistungsdatum = Spieltag (YYYY-MM-DD) */
  dateItHappend: string;
  /** Empfänger der Erstattung (Trainer) */
  receiver: string;
  description: string;
  /** Buchungskonto (billing-account id) */
  selectionAcc: number;
}

export class EasyVereinError extends Error {
  constructor(message: string, readonly status: number, readonly body?: string) {
    super(message);
  }
}

type FetchFn = typeof fetch;

export class EasyVereinClient {
  private refreshing = false;

  constructor(
    private token: string,
    /** Wird aufgerufen, sobald easyVerein einen neuen Schlüssel ausgegeben hat */
    private readonly onNewToken: (token: string) => Promise<void>,
    private readonly fetchFn: FetchFn = fetch,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  private async request(method: string, path: string, body?: unknown, form?: FormData, attempt = 0): Promise<unknown> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.token}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await this.fetchFn(`${EV_BASE}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });

    if (res.status === 429 && attempt < 3) {
      const wait = Number(res.headers.get('Retry-After')) || 5;
      await this.sleep(Math.min(wait, 60) * 1000);
      return this.request(method, path, body, form, attempt + 1);
    }
    if (res.headers.get('tokenRefreshNeeded') === 'True' && !this.refreshing) {
      await this.refreshToken();
    }
    const text = await res.text();
    if (!res.ok) {
      throw new EasyVereinError(describeError(res.status, text), res.status, text);
    }
    return text ? JSON.parse(text) : null;
  }

  /** Neuen Schlüssel holen (laut easyVerein ab Tag 15 möglich) und dem Aufrufer melden. */
  async refreshToken(): Promise<string> {
    this.refreshing = true;
    try {
      const r = (await this.request('GET', '/refresh-token')) as { Bearer?: string };
      if (!r?.Bearer) throw new EasyVereinError('easyVerein hat keinen neuen Schlüssel geliefert.', 500);
      this.token = r.Bearer;
      await this.onNewToken(r.Bearer);
      return r.Bearer;
    } finally {
      this.refreshing = false;
    }
  }

  async listBillingAccounts(): Promise<BillingAccount[]> {
    const out: BillingAccount[] = [];
    let path: string | null = '/billing-account?limit=100&query={id,name,number}';
    for (let page = 0; path && page < 20; page++) {
      const r = (await this.request('GET', path)) as { results: BillingAccount[]; next: string | null };
      out.push(...r.results.map((a) => ({ id: a.id, name: a.name, number: a.number ?? null })));
      path = r.next ? r.next.replace(/^https?:\/\/[^/]+\/api\/v2\.0/, '') : null;
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /** Legt einen Ausgabenbeleg als Entwurf an, hängt das PDF an und schließt den Entwurf ab. */
  async createExpenseWithPdf(inv: ExpenseInvoice, pdf: Uint8Array, filename: string,
    onCreated?: (id: number) => Promise<void>, existingId?: number): Promise<number> {
    let id = existingId;
    if (id) {
      // Entwurf aus einem abgebrochenen Lauf: Daten auf den neuesten Stand bringen
      await this.request('PATCH', `/invoice/${id}`, { ...inv, kind: 'expense' });
    } else {
      const created = (await this.request('POST', '/invoice', { ...inv, kind: 'expense', isDraft: true, gross: true })) as { id: number };
      id = created.id;
      await onCreated?.(id);
    }
    const form = new FormData();
    form.append('path', new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }), filename);
    await this.request('PATCH', `/invoice/${id}`, undefined, form);
    await this.request('PATCH', `/invoice/${id}`, { isDraft: false });
    return id;
  }
}

export function describeError(status: number, body: string): string {
  const detail = body.slice(0, 300).replace(/\s+/g, ' ').trim();
  if (status === 401) return 'easyVerein-Schlüssel ungültig oder abgelaufen. Bitte unter „Zugänge“ neu verbinden.';
  if (status === 403) return `easyVerein verweigert den Zugriff – der Gruppe „SR-Quittung-App“ fehlt ein Recht. (${detail})`;
  if (status === 400) return `easyVerein lehnt die Daten ab: ${detail}`;
  return `easyVerein-Fehler ${status}: ${detail}`;
}
