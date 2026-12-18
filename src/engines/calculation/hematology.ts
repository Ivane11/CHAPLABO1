/**
 * Moteur de calcul hématologique.
 *
 * Règle : une valeur calculée est toujours identifiée comme telle
 * (`calculated: true`) et n'est jamais présentée comme une mesure d'automate.
 */

export function toNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * Valeur absolue (G/L) = pourcentage (%) × leucocytes (G/L) / 100.
 * Retourne null si l'une des deux valeurs est absente ou invalide.
 */
export function calculateAbsoluteFromPercent(
  percent: unknown,
  whiteBloodCells: unknown,
  decimals = 2
): number | null {
  const pct = toNumber(percent);
  const wbc = toNumber(whiteBloodCells);
  if (pct === null || wbc === null) return null;
  return parseFloat(((pct * wbc) / 100).toFixed(decimals));
}

/**
 * Complète les valeurs absolues de la NFS à partir des pourcentages.
 * Ne remplace jamais une valeur déjà saisie.
 */
export function applyNfsDerivedValues(
  results: Record<string, any>
): Record<string, any> {
  const next = { ...results };
  const wbc = next['NFS_WBC'];

  const pairs: Array<[string, string]> = [
    ['NFS_NEUT_PCT', 'NFS_NEUT_ABS'],
    ['NFS_LYM_PCT', 'NFS_LYM_ABS'],
    ['NFS_MONO_PCT', 'NFS_MONO_ABS'],
    ['NFS_EOS_PCT', 'NFS_EOS_ABS'],
    ['NFS_BASO_PCT', 'NFS_BASO_ABS'],
    // Formule 3-part (Mindray BC-30S et automates équivalents).
    ['NFS_MID_PCT', 'NFS_MID_ABS'],
    ['NFS_GRA_PCT', 'NFS_GRA_ABS'],
  ];

  for (const [pctKey, absKey] of pairs) {
    if (next[absKey] === undefined || next[absKey] === '') {
      const computed = calculateAbsoluteFromPercent(next[pctKey], wbc);
      if (computed !== null) next[absKey] = computed;
    }
  }

  return next;
}

/**
 * Recalcule systématiquement toutes les valeurs absolues dérivées.
 * Utilisé lorsqu'un pourcentage ou le nombre de leucocytes change.
 */
export function recomputeNfsDerivedValues(
  results: Record<string, any>
): Record<string, any> {
  const next = { ...results };
  const wbc = next['NFS_WBC'];
  const pairs: Array<[string, string]> = [
    ['NFS_NEUT_PCT', 'NFS_NEUT_ABS'],
    ['NFS_LYM_PCT', 'NFS_LYM_ABS'],
    ['NFS_MONO_PCT', 'NFS_MONO_ABS'],
    ['NFS_EOS_PCT', 'NFS_EOS_ABS'],
    ['NFS_BASO_PCT', 'NFS_BASO_ABS'],
    // Formule 3-part (Mindray BC-30S et automates équivalents).
    ['NFS_MID_PCT', 'NFS_MID_ABS'],
    ['NFS_GRA_PCT', 'NFS_GRA_ABS'],
  ];
  for (const [pctKey, absKey] of pairs) {
    const computed = calculateAbsoluteFromPercent(next[pctKey], wbc);
    if (computed !== null) next[absKey] = computed;
    else if (next[pctKey] === undefined || next[pctKey] === '') delete next[absKey];
  }
  return next;
}

export interface NfsConsistencyIssue {
  code: string;
  severity: 'warning' | 'error';
  message: string;
}

/**
 * Contrôles de cohérence internes de la NFS.
 * Les tolérances sont des règles de contrôle de saisie, pas des intervalles de référence.
 */
export function checkNfsConsistency(
  results: Record<string, any>,
  formulaMode: '3-part' | '5-part' | 'manual' = '5-part'
): {
  issues: NfsConsistencyIssue[];
  missingRequired: string[];
} {
  const issues: NfsConsistencyIssue[] = [];
  const get = (key: string) => toNumber(results[key]);

  const rbc = get('NFS_RBC');
  const hgb = get('NFS_HGB');
  const hct = get('NFS_HCT');
  const mcv = get('NFS_MCV');
  const mch = get('NFS_MCH');
  const mchc = get('NFS_MCHC');

  if (rbc && hct) {
    const expectedMcv = (hct / rbc) * 10;
    if (mcv !== null && Math.abs(mcv - expectedMcv) > 2) {
      issues.push({
        code: 'MCV_INCOHERENT',
        severity: 'warning',
        message: `VGM saisi (${mcv}) incohérent avec HCT/RBC (${expectedMcv.toFixed(1)} fL).`,
      });
    }
  }

  if (rbc && hgb) {
    const expectedMch = (hgb / rbc) * 10;
    if (mch !== null && Math.abs(mch - expectedMch) > 1.5) {
      issues.push({
        code: 'MCH_INCOHERENT',
        severity: 'warning',
        message: `TCMH saisi (${mch}) incohérent avec HGB/RBC (${expectedMch.toFixed(1)} pg).`,
      });
    }
  }

  if (hgb && hct) {
    const expectedMchc = (hgb / hct) * 100;
    if (mchc !== null && Math.abs(mchc - expectedMchc) > 1.5) {
      issues.push({
        code: 'MCHC_INCOHERENT',
        severity: 'warning',
        message: `CCMH saisi (${mchc}) incohérent avec HGB/HCT (${expectedMchc.toFixed(1)} g/dL).`,
      });
    }
  }

  const pct = validateLeukocytePercentages(results, formulaMode);
  if (pct.isComplete && !pct.isCoherent) {
    issues.push({
      code: 'LEUKO_SUM',
      // Alerte de saisie : elle ne bloque jamais l'enregistrement et ne doit
      // pas être confondue avec une anomalie biologique.
      severity: 'warning',
      message: `La somme des pourcentages leucocytaires vaut ${pct.sum?.toFixed(1)} % au lieu de 100 % (±1).`,
    });
  }

  const wbc = get('NFS_WBC');
  const absKeys =
    formulaMode === '3-part'
      ? ['NFS_LYM_ABS', 'NFS_MID_ABS', 'NFS_GRA_ABS']
      : ['NFS_NEUT_ABS', 'NFS_LYM_ABS', 'NFS_MONO_ABS', 'NFS_EOS_ABS', 'NFS_BASO_ABS'];
  const absValues = absKeys.map(get).filter((v): v is number => v !== null);
  if (wbc !== null && absValues.length === absKeys.length) {
    const sum = absValues.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - wbc) > 0.2) {
      issues.push({
        code: 'LEUKO_ABS_SUM',
        severity: 'warning',
        message: `La somme des valeurs absolues (${sum.toFixed(2)} G/L) diffère des leucocytes totaux (${wbc} G/L).`,
      });
    }
  }

  const required: Array<[string, string]> = [
    ['NFS_WBC', 'Leucocytes'],
    ['NFS_RBC', 'Érythrocytes'],
    ['NFS_HGB', 'Hémoglobine'],
    ['NFS_HCT', 'Hématocrite'],
    ['NFS_MCV', 'VGM'],
    ['NFS_MCH', 'TCMH'],
    ['NFS_MCHC', 'CCMH'],
    ['NFS_PLT', 'Plaquettes'],
  ];
  const missingRequired = required
    .filter(([key]) => get(key) === null)
    .map(([, label]) => label);

  return { issues, missingRequired };
}

/**
 * Contrôle de cohérence de la formule leucocytaire.
 * La somme des pourcentages doit être proche de 100 %.
 */
export function validateLeukocytePercentages(
  results: Record<string, any>,
  formulaMode: '3-part' | '5-part' | 'manual' = '5-part'
): {
  sum: number | null;
  isComplete: boolean;
  isCoherent: boolean;
  missing: string[];
} {
  const keys: Array<[string, string]> =
    formulaMode === '3-part'
      ? [
          ['NFS_LYM_PCT', 'Lymphocytes'],
          ['NFS_MID_PCT', 'Cellules MID'],
          ['NFS_GRA_PCT', 'Granulocytes'],
        ]
      : [
          ['NFS_NEUT_PCT', 'Neutrophiles'],
          ['NFS_LYM_PCT', 'Lymphocytes'],
          ['NFS_MONO_PCT', 'Monocytes'],
          ['NFS_EOS_PCT', 'Éosinophiles'],
          ['NFS_BASO_PCT', 'Basophiles'],
        ];

  const missing = keys
    .filter(([key]) => toNumber(results[key]) === null)
    .map(([, label]) => label);

  const sum = keys.reduce<number | null>((acc, [key]) => {
    const v = toNumber(results[key]);
    if (v === null) return acc;
    return (acc ?? 0) + v;
  }, null);

  return {
    sum,
    isComplete: missing.length === 0,
    isCoherent: sum !== null && Math.abs(sum - 100) <= 1,
    missing,
  };
}
