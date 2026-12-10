import type { FeeClass, FeeRule, RefereeEntry } from '../types';

export const FEE_CLASSES: FeeClass[] = [
  'Regionalliga',
  'Erwachsene Oberliga',
  'Erwachsene sonstige',
  'Jugend Oberliga',
  'Jugend sonstige',
  'Mini',
];

/** Ordnet einen Liganamen aus dem Spielplan einer Gebührenklasse zu. */
export function feeClassFor(liga: string): FeeClass {
  const l = liga.toLowerCase();
  if (l.includes('regionalliga')) return 'Regionalliga';
  if (l.startsWith('mini') || /\b[mw]?u(8|9|10|11)\b/.test(l)) return 'Mini';
  const youth = /\b[mw]?u\d{2}\b/.test(l);
  const oberliga = l.includes('oberliga');
  if (youth) return oberliga ? 'Jugend Oberliga' : 'Jugend sonstige';
  return oberliga ? 'Erwachsene Oberliga' : 'Erwachsene sonstige';
}

export function feeRuleFor(rules: FeeRule[], liga: string): FeeRule {
  const klasse = feeClassFor(liga);
  return rules.find((r) => r.klasse === klasse) ?? { klasse, pro: 0, allein: 0, fahrt: 0 };
}

/** Vorgeschlagene Spielleitungsgebühr je Schiri, abhängig von der Anzahl. */
export function suggestedFee(rule: FeeRule, count: 1 | 2): number {
  return count === 1 ? rule.allein : rule.pro;
}

export function isDeviating(entry: RefereeEntry, suggestion: number): boolean {
  return Math.round(entry.gebuehr * 100) !== Math.round(suggestion * 100);
}

/** Gesamtbetrag der Quittung in Euro, auf Cent gerundet. */
export function receiptTotal(refs: RefereeEntry[]): number {
  const cents = refs.reduce((sum, r) => sum + Math.round(r.gebuehr * 100) + Math.round(r.fahrt * 100), 0);
  return cents / 100;
}

/** Fehlende Pflichtangaben als lesbare Liste. */
export function validateRefs(refs: RefereeEntry[]): string[] {
  const errors: string[] = [];
  refs.forEach((r, i) => {
    if (!r.name.trim()) errors.push(`Name ${i + 1}. Schiri fehlt`);
    if (!r.signature) errors.push(`Unterschrift ${i + 1}. Schiri fehlt`);
    if (r.gebuehr < 0 || r.fahrt < 0) errors.push(`Negative Beträge beim ${i + 1}. Schiri`);
  });
  return errors;
}
