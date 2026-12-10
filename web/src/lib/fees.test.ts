import { describe, expect, it } from 'vitest';
import { feeClassFor, feeRuleFor, isDeviating, receiptTotal, suggestedFee, validateRefs } from './fees';
import { parseAmount } from './format';
import type { FeeRule, RefereeEntry } from '../types';

const rules: FeeRule[] = [{ klasse: 'Erwachsene sonstige', pro: 25, allein: 37.5, fahrt: 0 }];
const ref = (p: Partial<RefereeEntry> = {}): RefereeEntry => ({
  name: 'Max', lizenz: '', gebuehr: 25, fahrt: 0, signature: 'data:x', ...p,
});

describe('Gebührenklasse aus Liganame', () => {
  it.each([
    ['2. Regionalliga Herren Ost', 'Regionalliga'],
    ['2. Regionalliga Damen Ost', 'Regionalliga'],
    ['Damen Oberliga', 'Erwachsene Oberliga'],
    ['Herren Landesliga A', 'Erwachsene sonstige'],
    ['Herren Kreisliga B', 'Erwachsene sonstige'],
    ['Damen BBV-Pokal', 'Erwachsene sonstige'],
    ['mu16 Oberliga 2', 'Jugend Oberliga'],
    ['wu12 Oberliga Rückrunde', 'Jugend Oberliga'],
    ['mu18 Landesliga B', 'Jugend sonstige'],
    ['wu14 Bezirksliga A', 'Jugend sonstige'],
    ['mu15 BBV-Pokal', 'Jugend sonstige'],
    ['Mini u10 Anfänger 2', 'Mini'],
    ['Mini wu10 Anfänger Rückrunde', 'Mini'],
    ['Mini u9 Anfänger', 'Mini'],
  ])('%s -> %s', (liga, klasse) => {
    expect(feeClassFor(liga)).toBe(klasse);
  });
});

describe('Gebührenvorschlag', () => {
  it('nimmt den Satz je Schiri bei zwei Schiris', () => {
    expect(suggestedFee(feeRuleFor(rules, 'Herren Bezirksliga A'), 2)).toBe(25);
  });
  it('nimmt den Allein-Satz bei einem Schiri', () => {
    expect(suggestedFee(feeRuleFor(rules, 'Herren Bezirksliga A'), 1)).toBe(37.5);
  });
  it('liefert 0, wenn für die Klasse nichts hinterlegt ist', () => {
    expect(suggestedFee(feeRuleFor(rules, 'Mini u9 Anfänger'), 2)).toBe(0);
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
