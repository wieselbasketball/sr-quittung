const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

export const eur = (n: number) => euro.format(Number.isFinite(n) ? n : 0);

/** "12,50" oder "12.5" -> 12.5; Ungültiges -> 0 */
export function parseAmount(v: string): number {
  const n = parseFloat(v.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export const formatAmount = (n: number) => String(n).replace('.', ',');

export function shortDate(iso: string): { weekday: string; day: string } {
  const d = new Date(`${iso}T12:00:00`);
  return {
    weekday: d.toLocaleDateString('de-DE', { weekday: 'short' }),
    day: d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }),
  };
}

export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
