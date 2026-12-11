import type { FeeRule } from '../types';

// Startwerte, solange noch nichts gepflegt ist. Mannschaften und Heimspiele kommen echt
// aus dem Spielplan (wiesel-spielplan); Trainer kommen aus dem Control Panel der Website; Gebühren pflegt der Admin.
// Keine echten Personendaten hier: Das Repo ist öffentlich.

/** Beispielwerte – bitte mit der BBV-Ausschreibung abgleichen. */
export const sampleFeeRules: FeeRule[] = [
  { klasse: 'Regionalliga', pro: 45, allein: 67.5, fahrt: 0 },
  { klasse: 'Erwachsene Oberliga', pro: 35, allein: 52.5, fahrt: 0 },
  { klasse: 'Erwachsene sonstige', pro: 25, allein: 37.5, fahrt: 0 },
  { klasse: 'Jugend Oberliga', pro: 30, allein: 45, fahrt: 0 },
  { klasse: 'Jugend sonstige', pro: 20, allein: 30, fahrt: 0 },
  { klasse: 'Mini', pro: 16, allein: 24, fahrt: 0 },
];
