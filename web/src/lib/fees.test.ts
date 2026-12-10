import { describe, expect, it } from 'vitest';
import { feeRuleFor, isDeviating, receiptTotal, suggestedFee, validateRefs } from './fees';
import { parseAmount } from './format';
import type { RefereeEntry } from '../types';

const rules = [{ liga: 'Bezirksliga Herren', pro: 25, allein: 37.5, fahrt: 0 }];
const ref = (p: Partial<RefereeEntry> = {}): RefereeEntry => ({
  name: 'Max', lizenz: '', gebuehr: 25, fahrt: 0, signature: 'data:x', ...p,
});

describe('Gebührenvorschlag', () => {
  it('nimmt den Satz je Schiri bei zwei Schiris', () => {
    expect(suggestedFee(feeRuleFor(rules, 'Bezirksliga Herren'), 2)).toBe(25);
  });
  it('nimmt den Allein-Satz bei einem Schiri', () => {
    expect(suggestedFee(feeRuleFor(rules, 'Bezirksliga Herren'), 1)).toBe(37.5);
  });
  it('liefert 0, wenn die Liga fehlt', () => {
    expect(suggestedFee(feeRuleFor(rules, 'Unbekannt'), 2)).toBe(0);
  });
  it('erkennt Abweichungen centgenau', () => {
    expect(isDeviating(ref({ gebuehr: 25 }), 25)).toBe(false);
    expect(isDeviating(ref({ gebuehr: 25.01 }), 25)).toBe(true);
  });
});

describe('Gesamtbetrag', () => {
  it('summiert Gebühr und Fahrt ohne Rundungsfehler', () => {
    expect(receiptTotal([ref({ gebuehr: 0.1, fahrt: 0.2 }), ref({ gebuehr: 25, fahrt: 4.35 })])).toBe(29.65);
  });
});

describe('Pflichtfelder', () => {
  it('meldet fehlenden Namen und Unterschrift', () => {
    expect(validateRefs([ref({ name: ' ', signature: null })])).toEqual([
      'Name 1. Schiri fehlt',
      'Unterschrift 1. Schiri fehlt',
    ]);
  });
  it('akzeptiert vollständige Angaben', () => {
    expect(validateRefs([ref(), ref({ name: 'Eva' })])).toEqual([]);
  });
});

describe('Beträge einlesen', () => {
  it('versteht Komma und Punkt', () => {
    expect(parseAmount('12,50')).toBe(12.5);
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('abc')).toBe(0);
  });
});
