import type { FeeRule, Game, Team, Trainer } from '../types';

// Beispieldaten für die lokale Entwicklung.
// Später: Spiele aus dem Spielplan-Import, alles andere aus der Admin-Pflege im Backend.

export const sampleFeeRules: FeeRule[] = [
  { liga: 'Landesliga Herren', pro: 35, allein: 52.5, fahrt: 0 },
  { liga: 'Bezirksliga Herren', pro: 25, allein: 37.5, fahrt: 0 },
  { liga: 'U16 Oberliga', pro: 30, allein: 45, fahrt: 0 },
  { liga: 'U12 Mini', pro: 16, allein: 24, fahrt: 0 },
];

export const sampleTeams: Team[] = [
  { id: 'h1', name: 'Herren 1', liga: 'Landesliga Herren', kategorie: 'SR-Kosten Herren 1' },
  { id: 'h2', name: 'Herren 2', liga: 'Bezirksliga Herren', kategorie: 'SR-Kosten Herren 2' },
  { id: 'u16', name: 'U16', liga: 'U16 Oberliga', kategorie: 'SR-Kosten U16' },
  { id: 'u12', name: 'U12', liga: 'U12 Mini', kategorie: 'SR-Kosten U12' },
];

export const sampleTrainers: Trainer[] = [
  { id: 't1', name: 'David', email: 'david@beispiel.de', teamIds: ['h2'] },
  { id: 't2', name: 'Anna K.', email: 'anna@beispiel.de', teamIds: ['u16', 'u12'] },
  { id: 't3', name: 'Marco S.', email: 'marco@beispiel.de', teamIds: ['h1'] },
];

export const sampleGames: Game[] = [
  { id: '4711', teamId: 'h2', date: '2026-12-12', time: '14:00', away: 'TuS Lichterfelde 4', halle: 'Sporthalle Wiesenstr.' },
  { id: '4730', teamId: 'u16', date: '2026-12-13', time: '11:00', away: 'ALBA Berlin U16 3', halle: 'Sporthalle Wiesenstr.' },
  { id: '4762', teamId: 'h1', date: '2026-12-13', time: '16:30', away: 'BG Zehlendorf 2', halle: 'Ernst-Reuter-Halle' },
  { id: '4790', teamId: 'u12', date: '2026-12-14', time: '10:00', away: 'Pfeffersport U12', halle: 'Sporthalle Wiesenstr.' },
  { id: '4815', teamId: 'h2', date: '2026-12-19', time: '18:00', away: 'SV Pfefferwerk 3', halle: 'Sporthalle Wiesenstr.' },
  { id: '4842', teamId: 'u16', date: '2027-01-10', time: '12:00', away: 'Spandau Basketball U16', halle: 'Sporthalle Wiesenstr.' },
];
