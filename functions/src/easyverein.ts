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
export interface EvContact { id: number; name: string }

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
  /** Kontakt des Trainers (contact-details id), an den erstattet wird */
  relatedAddress?: number;
  /** Mitglied, das ausgelegt hat – Pflicht für Erstattungsanträge (isRequest) */
  payedFromUser?: number;
}

/** Rechnungsposition; das Buchungskonto hängt in easyVerein an der Position, nicht am Beleg. */
export interface ExpenseItem {
  title: string;
  description?: string;
  unitPrice: number;
  /** Buchungskonto (billing-account id) */
  billingAccount?: number;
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

  /** Alle Seiten einer Liste (max. 100 pro Seite) */
  private async listAll<T>(path: string, maxPages = 50): Promise<T[]> {
    const out: T[] = [];
    let next: string | null = path;
    for (let page = 0; next && page < maxPages; page++) {
      const r = (await this.request('GET', next)) as { results: T[]; next: string | null };
      out.push(...r.results);
      next = r.next ? r.next.replace(/^https?:\/\/[^/]+\/api\/v2\.0/, '') : null;
    }
    return out;
  }

  async listBillingAccounts(): Promise<BillingAccount[]> {
    const raw = await this.listAll<BillingAccount>('/billing-account?limit=100&query={id,name,number}');
    return raw.map((a) => ({ id: a.id, name: a.name, number: a.number ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /**
   * Mitglieds-ID zu einem Kontakt – aus dem Kontakt selbst (Feld `member`),
   * damit die App kein Recht auf die Mitgliederverwaltung braucht.
   */
  async findMemberId(contactId: number): Promise<number | null> {
    const r = (await this.request('GET', `/contact-details/${contactId}?query={id,member}`)) as { member?: unknown };
    return memberIdOf(r.member);
  }

  /** Kontakte, nur Name und ID (keine Adressen, Bank- oder Kontaktdaten). */
  async listContacts(): Promise<EvContact[]> {
    type Raw = { id: number; firstName?: string | null; familyName?: string | null; companyName?: string | null };
    const raw = await this.listAll<Raw>('/contact-details?limit=100&query={id,firstName,familyName,companyName}');
    return raw
      .map((c) => ({ id: c.id, name: [c.firstName, c.familyName].filter(Boolean).join(' ').trim() || (c.companyName ?? '').trim() }))
      .filter((c) => c.name);
  }

  /**
   * Legt einen Ausgabenbeleg als Entwurf an, setzt die Positionen (mit Buchungskonto),
   * hängt das PDF an und schließt den Entwurf ab.
   * Beleg und Positionen: brutto, 0 % Steuer (Schiri-Gebühren sind Auslagen ohne Umsatzsteuer).
   */
  async createExpenseWithPdf(inv: ExpenseInvoice, items: ExpenseItem[], pdf: Uint8Array, filename: string,
    onCreated?: (id: number) => Promise<void>, existingId?: number): Promise<number> {
    // isRequest: landet in easyVerein als Erstattungsantrag (zu prüfen), der Kassenwart genehmigt dort.
    const head = { ...inv, kind: 'expense', gross: true, taxRate: 0, isRequest: true };
    let id = existingId;
    if (id) {
      // Entwurf aus einem abgebrochenen Lauf: Kopf aktualisieren, alte Positionen entfernen
      await this.request('PATCH', `/invoice/${id}`, head);
      const old = await this.listAll<{ id: number }>(`/invoice-item?relatedInvoice=${id}&limit=100&query={id}`, 5);
      for (const it of old) await this.request('DELETE', `/invoice-item/${it.id}`);
    } else {
      const created = (await this.request('POST', '/invoice', { ...head, isDraft: true })) as { id: number };
      id = created.id;
      await onCreated?.(id);
    }
    for (const it of items) {
      await this.request('POST', '/invoice-item', {
        relatedInvoice: id, quantity: 1, unitPrice: it.unitPrice, title: it.title,
        ...(it.description ? { description: it.description } : {}),
        gross: true, taxRate: 0,
        ...(it.billingAccount ? { billingAccount: it.billingAccount } : {}),
      });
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

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

/** Kontakte, deren Name alle Wörter der Suche enthält; exakte Treffer und Vornamen-Treffer zuerst. */
export function matchContacts(contacts: EvContact[], query: string, limit = 8): EvContact[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return contacts
    .map((c) => ({ c, n: norm(c.name) }))
    .filter(({ n }) => words.every((w) => n.includes(w)))
    .map(({ c, n }) => ({ c, score: (n === words.join(' ') ? 0 : 2) + (n.startsWith(words[0]) ? 0 : 1) }))
    .sort((a, b) => a.score - b.score || a.c.name.localeCompare(b.c.name, 'de'))
    .slice(0, limit)
    .map(({ c }) => c);
}

/** `member` kommt je nach API als Zahl, als URL ".../member/123" oder als Objekt {id}. */
export function memberIdOf(m: unknown): number | null {
  if (typeof m === 'number') return m;
  if (typeof m === 'string') { const x = m.match(/(\d+)\/?$/); return x ? Number(x[1]) : null; }
  if (m && typeof m === 'object' && typeof (m as { id?: unknown }).id === 'number') return (m as { id: number }).id;
  return null;
}
