import { describe, expect, it } from 'vitest';
import { splitTrainerNames, trainersFromCp, type CpTeam } from './cp';

describe('Trainernamen aus dem CP', () => {
  it.each([
    ['Frank', ['Frank']],
    ['Anna & Tobias', ['Anna', 'Tobias']],
    ['Lea, Max und Kim', ['Lea', 'Max', 'Kim']],
    ['Jo / Sam', ['Jo', 'Sam']],
    [['Ute', 'Ben'], ['Ute', 'Ben']],
    [null, []],
    ['N.N.', []],
  ])('%o -> %o', (v, names) => {
    expect(splitTrainerNames(v as CpTeam['trainer'])).toEqual(names);
  });
});

describe('Trainer aus CP-Teams', () => {
  const cp: CpTeam[] = [
    { slug: 'herren-2', name: 'Herren 2', aktiv: true, trainer: 'Frank', dbb: { teamPermanentId: '313394' } },
    { slug: 'u16', name: 'mU16', aktiv: true, trainer: 'Frank & Lea', dbb: { teamPermanentId: 313615 } },
    { slug: 'u9', name: 'U9', aktiv: true, trainer: 'Lea', dbb: { teamPermanentId: '' } },
    { slug: 'alt', name: 'Alt', aktiv: false, trainer: 'Max', dbb: { teamPermanentId: '313394' } },
  ];
  it('fasst Teams je Trainer zusammen und ignoriert Teams ohne Heimspiele/DBB-ID', () => {
    const t = trainersFromCp(cp, new Set(['313394', '313615']));
    expect(t.map((x) => [x.name, x.teamIds])).toEqual([
      ['Frank', ['313394', '313615']],
      ['Lea', ['313615']],
    ]);
    expect(t[0]).toMatchObject({ source: 'cp', email: '' });
  });
});
