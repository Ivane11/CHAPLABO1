import { describe, expect, it } from 'vitest';
import { NFS_PRINT_PARAM_IDS } from '../src/data/automates';
import {
  buildNfsPrintResults,
  getNfsModelSourceId,
} from '../src/utils/nfsPrint';

describe('NFS — sources des onze lignes du modèle', () => {
  it('imprime les onze lignes dans l’ordre du modèle', () => {
    expect(NFS_PRINT_PARAM_IDS).toHaveLength(11);
    expect(NFS_PRINT_PARAM_IDS).toEqual([
      'NFS_WBC',
      'NFS_RBC',
      'NFS_HGB',
      'NFS_HCT',
      'NFS_MCV',
      'NFS_MCH',
      'NFS_MCHC',
      'NFS_PLT',
      'NFS_GRA_PCT',
      'NFS_LYM_PCT',
      'NFS_MONO_PCT',
    ]);
  });

  it('présente MID% comme Monocytes en 3-part', () => {
    expect(getNfsModelSourceId('NFS_MONO_PCT', '3-part')).toBe(
      'NFS_MID_PCT'
    );
    expect(getNfsModelSourceId('NFS_GRA_PCT', '3-part')).toBe('NFS_GRA_PCT');

    const results = { NFS_MID_PCT: 8.4, NFS_MONO_PCT: '' };
    const printed = buildNfsPrintResults(results, '3-part');

    expect(printed.NFS_MONO_PCT).toBe(8.4);
    // L'objet stocké n'est jamais modifié.
    expect(results).toEqual({ NFS_MID_PCT: 8.4, NFS_MONO_PCT: '' });
  });

  it('présente NEUT% comme Granulocytes en 5-part', () => {
    expect(getNfsModelSourceId('NFS_GRA_PCT', '5-part')).toBe(
      'NFS_NEUT_PCT'
    );
    expect(getNfsModelSourceId('NFS_MONO_PCT', '5-part')).toBe(
      'NFS_MONO_PCT'
    );

    const printed = buildNfsPrintResults(
      { NFS_NEUT_PCT: 58.2, NFS_GRA_PCT: 44 },
      '5-part'
    );

    expect(printed.NFS_GRA_PCT).toBe(58.2);
  });

  it('conserve une valeur historique quand la source native est vide', () => {
    expect(
      buildNfsPrintResults(
        { NFS_MID_PCT: '', NFS_MONO_PCT: 5.5 },
        '3-part'
      ).NFS_MONO_PCT
    ).toBe(5.5);
    expect(
      buildNfsPrintResults(
        { NFS_NEUT_PCT: '', NFS_GRA_PCT: 45 },
        '5-part'
      ).NFS_GRA_PCT
    ).toBe(45);
  });
});
