import type { FeeRule, Trainer } from '../types';

// Startwerte, solange noch nichts gepflegt ist. Mannschaften und Heimspiele kommen echt
// aus dem Spielplan (wiesel-spielplan); Gebühren und Trainer pflegt später der Admin in Firestore.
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

/** Erfundene Trainer zum Testen; teamIds sind echte Team-IDs aus dem Spielplan. */
export const sampleTrainers: Trainer[] = [
  { id: 't1', name: 'Test-Trainer Herren 2', email: 'herren2@beispiel.de', teamIds: ['313394'] },
  { id: 't2', name: 'Test-Trainerin Damen', email: 'damen@beispiel.de', teamIds: ['158933', '167907'] },
  { id: 't3', name: 'Test-Trainer U16', email: 'u16@beispiel.de', teamIds: ['313615', '316665', '321038'] },
  { id: 't4', name: 'Test-Trainerin Minis', email: 'minis@beispiel.de', teamIds: ['313304', '313339', '262404', '323436'] },
];
