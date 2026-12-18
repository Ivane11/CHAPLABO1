import { describe, expect, it } from 'vitest';
import {
  applyNfsDerivedValues,
  calculateAbsoluteFromPercent,
  checkNfsConsistency,
  validateLeukocytePercentages,
} from '../src/engines/calculation/hematology';

describe('calcul hématologique', () => {
  it('calcule une valeur absolue à partir du pourcentage et des leucocytes', () => {
    expect(calculateAbsoluteFromPercent(60, 8)).toBe(4.8);
    expect(calculateAbsoluteFromPercent('60', '8')).toBe(4.8);
    expect(calculateAbsoluteFromPercent(1.5, 4.2)).toBe(0.06);
  });

  it('retourne null si une donnée manque ou est invalide', () => {
    expect(calculateAbsoluteFromPercent(undefined, 8)).toBeNull();
    expect(calculateAbsoluteFromPercent(60, '')).toBeNull();
    expect(calculateAbsoluteFromPercent('abc', 8)).toBeNull();
  });

  it('complète les valeurs absolues sans écraser une saisie existante', () => {
    const results = {
      NFS_WBC: 10,
      NFS_NEUT_PCT: 50,
      NFS_LYM_PCT: 30,
      NFS_EOS_ABS: 0.99,
    };
    const next = applyNfsDerivedValues(results);
    expect(next.NFS_NEUT_ABS).toBe(5);
    expect(next.NFS_LYM_ABS).toBe(3);
    expect(next.NFS_EOS_ABS).toBe(0.99);
  });

  it('détecte une formule leucocytaire incomplète', () => {
    const check = validateLeukocytePercentages({ NFS_NEUT_PCT: 50, NFS_LYM_PCT: 30 });
    expect(check.isComplete).toBe(false);
    expect(check.missing).toHaveLength(3);
  });

  it('vérifie la cohérence des pourcentages à ±1 %', () => {
    const ok = validateLeukocytePercentages({
      NFS_NEUT_PCT: 60,
      NFS_LYM_PCT: 30,
      NFS_MONO_PCT: 6,
      NFS_EOS_PCT: 3,
      NFS_BASO_PCT: 1,
    });
    expect(ok.isComplete).toBe(true);
    expect(ok.isCoherent).toBe(true);
    expect(ok.sum).toBe(100);

    const ko = validateLeukocytePercentages({
      NFS_NEUT_PCT: 60,
      NFS_LYM_PCT: 30,
      NFS_MONO_PCT: 6,
      NFS_EOS_PCT: 3,
      NFS_BASO_PCT: 6,
    });
    expect(ko.isCoherent).toBe(false);
  });

  it('détecte les incohérences entre indices érythrocytaires', () => {
    const report = checkNfsConsistency({
      NFS_RBC: 5,
      NFS_HGB: 15,
      NFS_HCT: 45,
      NFS_MCV: 90,
      NFS_MCH: 30,
      NFS_MCHC: 33,
    });
    expect(report.issues).toHaveLength(0);

    const incoherent = checkNfsConsistency({
      NFS_RBC: 5,
      NFS_HGB: 15,
      NFS_HCT: 45,
      NFS_MCV: 120,
      NFS_MCH: 45,
      NFS_MCHC: 40,
    });
    expect(incoherent.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['MCV_INCOHERENT', 'MCH_INCOHERENT', 'MCHC_INCOHERENT'])
    );
  });

  it('signale les paramètres obligatoires manquants', () => {
    const report = checkNfsConsistency({ NFS_WBC: 8 });
    expect(report.missingRequired).toContain('Hémoglobine');
    expect(report.missingRequired).toContain('Plaquettes');
  });
});
