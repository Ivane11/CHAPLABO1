import {
  ExamParameter,
  Patient,
  ReferenceRange,
  ReferenceRangeRecord,
} from '../types';
import { selectReference } from '../engines/reference/selector';
import { pickMostSpecificAgeReference } from './ageReferences';

/**
 * Référentiel validé chargé en mémoire pour l'interprétation synchrone.
 *
 * Compatibilité 2.5.0 : tant qu'aucune plage n'est approuvée pour un paramètre,
 * le catalogue historique reste utilisé. Dès qu'au moins une plage approuvée
 * existe pour ce paramètre, seules les plages approuvées sont applicables :
 * un contexte non couvert devient « non interprété », jamais « normal ».
 */
const runtimeReferences = new Map<string, ReferenceRangeRecord[]>();
/**
 * Paramètres déjà entrés dans le référentiel gouverné : dès qu'une plage a
 * été approuvée, révisée ou retirée, le catalogue 2.5.0 ne doit plus servir de
 * repli silencieux pour ce paramètre.
 */
const governedParameters = new Set<string>();

const runtimeKey = (examId: string, parameterId: string) =>
  `${examId}::${parameterId}`;

export function setRuntimeReferences(records: ReferenceRangeRecord[]): void {
  runtimeReferences.clear();
  governedParameters.clear();
  for (const record of records) {
    const key = runtimeKey(record.examId, record.parameterId);
    if (record.status !== 'DRAFT' || record.version > 1) {
      governedParameters.add(key);
    }
    if (record.status !== 'APPROVED' && record.status !== 'VERIFIED') continue;
    const list = runtimeReferences.get(key) ?? [];
    list.push(record);
    runtimeReferences.set(key, list);
  }
}

export function clearRuntimeReferences(): void {
  runtimeReferences.clear();
  governedParameters.clear();
}

export function getRuntimeReferenceCount(): number {
  let count = 0;
  for (const list of runtimeReferences.values()) count += list.length;
  return count;
}

export function getEffectiveReference(
  param: ExamParameter,
  patient: Patient,
  examId?: string,
  values?: Record<string, any>
): ReferenceRange | undefined {
  // CAS SPÉCIAL : Électrophorèse Hb
  if (examId && examId.includes('ELECTRO') && param.ageReferences) {
    // Tenter de récupérer la valeur depuis values (pour ResultGrid)
    // ou depuis window.__ELEC_PROFIL__ en fallback / solution temporaire
    let profilValue = 'AA';
    if (values && values['ELEC_PROFIL']) {
      profilValue = String(values['ELEC_PROFIL']);
    } else if (typeof window !== 'undefined' && (window as any).__ELEC_PROFIL__) {
      profilValue = String((window as any).__ELEC_PROFIL__);
    }

    // Extraction du préfixe profil au cas où la valeur est longue ex: "SS (Drépanocytose)"
    let normalizedProfil = profilValue;
    if (profilValue.startsWith('AA')) normalizedProfil = 'AA';
    else if (profilValue.startsWith('AS')) normalizedProfil = 'AS';
    else if (profilValue.startsWith('SS')) normalizedProfil = 'SS';
    else if (profilValue.startsWith('SC')) normalizedProfil = 'SC';
    else if (profilValue.startsWith('AC')) normalizedProfil = 'AC';
    else if (profilValue.startsWith('CC')) normalizedProfil = 'CC';
    else if (profilValue.toUpperCase().includes('THAL')) normalizedProfil = 'BETA-THAL';

    const PROFIL_TO_CODE: Record<string, number> = {
      'AA': 0, 'AS': 1, 'SS': 2, 'AC': 3,
      'SC': 4, 'CC': 5, 'BETA-THAL': 6,
    };
    const code = PROFIL_TO_CODE[normalizedProfil] ?? 0;
    
    const match = param.ageReferences.find(ar =>
      ar.minAge === code && ar.maxAge === code
    );
    if (match) return match;
  }

  const isPregnant = Boolean(patient.grossesse);
  const isPostpartum = Boolean(patient.postPartum);
  const trimester = patient.trimestre;

  // Référentiel 3.0 validé. L'électrophorèse garde son interprétation
  // spécifique par profil : ses « âges » encodent le profil, pas l'âge réel.
  if (examId && !examId.includes('ELECTRO')) {
    const key = runtimeKey(examId, param.id);
    if (governedParameters.has(key)) {
      const validated = runtimeReferences.get(key) ?? [];
      const selection = selectReference(validated, {
        age: patient.age,
        sex: patient.sexe,
        pregnant: isPregnant,
        trimester,
        postpartum: isPostpartum,
        unit: param.unit,
      });
      if (!selection.reference) return undefined;
      return {
        min: selection.reference.min,
        max: selection.reference.max,
        expected: selection.reference.expected,
        text: selection.reference.text,
      };
    }
  }

  const ageOk = (ar: { minAge?: number; maxAge?: number }) =>
    (ar.minAge === undefined || patient.age >= ar.minAge) &&
    (ar.maxAge === undefined || patient.age <= ar.maxAge);

  // 1. Priorité : ageReferences (le plus précis)
  if (param.ageReferences && param.ageReferences.length > 0) {
    // 1a. Grossesse : seules les références obstétricales sont applicables.
    if (isPregnant) {
      const pregnancyMatches = param.ageReferences.filter((ar) => {
        if (ar.condition !== 'PREGNANCY') return false;
        if (trimester !== undefined && ar.trimester !== undefined) {
          return ar.trimester === trimester && ageOk(ar);
        }
        return ar.trimester === undefined && ageOk(ar);
      });
      const match = pickMostSpecificAgeReference(pregnancyMatches);
      if (match) return match;
      // Une référence générale explicitement autorisée pour la grossesse reste utilisable.
      const allowed = pickMostSpecificAgeReference(
        param.ageReferences.filter(
          (ar) =>
            ar.allowDuringPregnancy === true &&
            ar.condition !== 'PREGNANCY' &&
            ar.condition !== 'POSTPARTUM' &&
            ageOk(ar) &&
            (!ar.sex || ar.sex === patient.sexe)
        )
      );
      if (allowed) return allowed;
      // Aucune référence obstétricale : on n'applique pas la plage adulte.
      return undefined;
    }

    // 1b. Post-partum : références dédiées uniquement.
    if (isPostpartum) {
      const match = pickMostSpecificAgeReference(
        param.ageReferences.filter(
          (ar) => ar.condition === 'POSTPARTUM' && ageOk(ar)
        )
      );
      if (match) return match;
      return undefined;
    }

    // 1c. Population générale : exclure explicitement les références obstétricales.
    // En cas de chevauchement (0 an+ / 18 ans+), la plage la plus spécifique
    // gagne : un adulte n'est pas interprété avec une norme pédiatrique.
    const match = pickMostSpecificAgeReference(
      param.ageReferences.filter((ar) => {
        if (ar.condition === 'PREGNANCY' || ar.condition === 'POSTPARTUM') {
          return false;
        }
        const sexOk = !ar.sex || ar.sex === patient.sexe;
        return ageOk(ar) && sexOk;
      })
    );
    if (match) return match;
  }

  // 2. Fallback : anciens champs (jamais utilisés pendant une grossesse ou un post-partum)
  if (isPregnant || isPostpartum) return undefined;

  const isChild = patient.age < 15;
  const isFemale = patient.sexe === 'F';
  if (isChild && param.childRef) return param.childRef;
  if (isFemale && param.femaleRef) return param.femaleRef;
  if (!isFemale && param.maleRef) return param.maleRef;
  return param.reference;
}

export type ValueStatus = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL' | 'UNDEFINED';

/** Normalise une valeur qualitative : minuscules, sans accents, espaces réduits. */
function normalizeQualitative(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Transforme une référence qualitative en liste de valeurs autorisées.
 * Exemples : « A, B, AB ou O » → [a, b, ab, o] ;
 *            « Positif ou Négatif » → [positif, negatif] ;
 *            « Négatif (< 1/80) » → [negatif].
 */
function parseExpectedValues(expected: string): string[] {
  return expected
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/\s*(?:,|\/|\bou\b|\bet\b)\s*/i)
    .map(normalizeQualitative)
    .filter(Boolean);
}

export function evaluateParameterValue(
  value: string | number | undefined,
  param: ExamParameter,
  patient: Patient,
  examId?: string,
  values?: Record<string, any>
): { status: ValueStatus; label: string; color: string } {
  if (value === undefined || value === '' || value === null) {
    return { status: 'UNDEFINED', label: 'Non dosé', color: 'text-slate-400' };
  }

  // ═══ CAS SPÉCIAL : WIDAL ═══
  // Aucune conclusion diagnostique automatique avant intégration et validation
  // des règles de lecture TO/TH. Le titre saisi reste affiché tel quel.
  if (param.id.startsWith('WIDAL_') || param.id.startsWith('FELIX_')) {
    return {
      status: 'UNDEFINED',
      label: 'Non interprété',
      color: 'bg-[#F1F5F9] text-[#475569]',
    };
  }

  // ═══ CAS SPÉCIAL : PROFIL D'ÉLECTROPHORÈSE ═══
  // Le profil est qualitatif : sa signification clinique est portée par
  // interpretElectroHb, pas par une comparaison textuelle à « AA (Normal) ».
  if (param.id === 'ELEC_PROFIL' && examId?.includes('ELECTRO')) {
    const interp = interpretElectroHb(String(value), {
      age: patient.age,
      sexe: patient.sexe,
    });
    const statusMap: Record<string, ValueStatus> = {
      NORMAL: 'NORMAL',
      ATTENTION: 'HIGH',
      ANORMAL: 'HIGH',
      URGENT: 'CRITICAL',
    };
    return {
      status: statusMap[interp.level] ?? 'UNDEFINED',
      label: interp.profil,
      color:
        interp.level === 'NORMAL'
          ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]/50'
          : interp.level === 'URGENT'
          ? 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]/50'
          : 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]/50',
    };
  }

  // Text/Select type matching
  if (param.type === 'select' || param.type === 'text') {
    const strVal = normalizeQualitative(String(value));
    const expectedRaw = param.reference?.expected;

    // Sans valeur attendue, aucune classification médicale n'est possible.
    if (!expectedRaw) {
      return {
        status: 'UNDEFINED',
        label: String(value),
        color: 'text-slate-600',
      };
    }

    const allowed = parseExpectedValues(expectedRaw);

    // « Faible (Du) » est un phénotype RhD légitime, à confirmer, pas une
    // anomalie critique.
    if (param.id === 'GS_RH' && strVal.includes('faible')) {
      return {
        status: 'HIGH',
        label: 'Faible (Du) — à confirmer',
        color: 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]/50',
      };
    }

    if (allowed.includes(strVal)) {
      return { status: 'NORMAL', label: 'Normal', color: 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]/50' };
    }
    if (strVal === 'positif' || strVal === 'positive' || strVal === 'reactif') {
      return { status: 'HIGH', label: 'Positif', color: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]/50' };
    }
    if (strVal === 'negatif' || strVal === 'negative' || strVal === 'non-reactif') {
      // Un négatif n'est normal que si la référence l'autorise. Pour un test
      // dont le résultat attendu est positif, un négatif est un écart.
      if (allowed.some((item) => item === 'positif' || item === 'reactif')) {
        return { status: 'LOW', label: 'Négatif inattendu', color: 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]/50' };
      }
      return { status: 'NORMAL', label: 'Négatif', color: 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]/50' };
    }
    return { status: 'CRITICAL', label: String(value), color: 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]/50' };
  }

  // Number evaluation
  const num = typeof value === 'number' ? value : parseFloat(String(value).replace(',', '.'));
  if (isNaN(num)) {
    // Valeur non numérique dans un champ numérique → non interprétable, jamais classée comme normale
    return { status: 'UNDEFINED', label: String(value), color: 'text-slate-500' };
  }

  const ref = getEffectiveReference(param, patient, examId, values);
  if (!ref || (ref.min === undefined && ref.max === undefined)) {
    // Pas de plage de référence définie → afficher la valeur sans statut médical
    return { status: 'UNDEFINED', label: String(value), color: 'text-slate-600' };
  }

  const { min, max } = ref;

  if (min !== undefined && num < min) {
    // Critical Low check
    const isCritical = min !== 0 && num < min * 0.65;
    return {
      status: isCritical ? 'CRITICAL' : 'LOW',
      label: 'Bas',
      color: 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]/50',
    };
  }

  if (max !== undefined && num > max) {
    const isCritical = num > max * 1.5;
    return {
      status: isCritical ? 'CRITICAL' : 'HIGH',
      label: 'Élevé',
      color: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]/50',
    };
  }

  return {
    status: 'NORMAL',
    label: 'Normal',
    color: 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]/50',
  };
}

/**
 * Expert clinical reasoning for Hemogram / NFS (Numération Formule Sanguine)
 */
export function interpretHematologyNFS(
  results: Record<string, string | number>,
  patient: Patient
): { summary: string; items: string[]; alertLevel: 'NOMINAL' | 'WARNING' | 'CRITICAL' } {
  const items: string[] = [];

  const getNum = (key: string): number | null => {
    const v = results[key];
    if (v === undefined || v === '') return null;
    const parsed = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    return isNaN(parsed) ? null : parsed;
  };

  const hb = getNum('NFS_HGB');
  const wbc = getNum('NFS_WBC');
  const plt = getNum('NFS_PLT');
  const vgm = getNum('NFS_MCV');
  const ccmh = getNum('NFS_MCHC');
  const tcmh = getNum('NFS_MCH');
  const neutAbs = getNum('NFS_NEUT_ABS') ?? (getNum('NFS_NEUT_PCT') && wbc ? (getNum('NFS_NEUT_PCT')! * wbc) / 100 : null);
  const lymAbs = getNum('NFS_LYM_ABS') ?? (getNum('NFS_LYM_PCT') && wbc ? (getNum('NFS_LYM_PCT')! * wbc) / 100 : null);
  const eosAbs = getNum('NFS_EOS_ABS') ?? (getNum('NFS_EOS_PCT') && wbc ? (getNum('NFS_EOS_PCT')! * wbc) / 100 : null);

  const hbMin = patient.age < 15 ? 11.5 : patient.sexe === 'F' ? 12.0 : 13.0;
  const hbMax = patient.age < 15 ? 14.5 : patient.sexe === 'F' ? 16.0 : 17.5;

  let alertLevel: 'NOMINAL' | 'WARNING' | 'CRITICAL' = 'NOMINAL';

  // 1. Red blood cells / Hemoglobin
  if (hb !== null) {
    if (hb < 7.0) {
      alertLevel = 'CRITICAL';
      items.push(`Anémie sévère (${hb.toFixed(1)} g/dL) — Surveillance transfusionnelle requise`);
    } else if (hb < hbMin) {
      alertLevel = 'WARNING';
      let desc = 'Anémie ';
      if (vgm !== null) {
        if (vgm < 80) desc += 'microcytaire ';
        else if (vgm > 100) desc += 'macrocytaire ';
        else desc += 'normocytaire ';
      }
      if (tcmh !== null || ccmh !== null) {
        const isHypo = (tcmh !== null && tcmh < 27) || (ccmh !== null && ccmh < 32);
        desc += isHypo ? 'hypochrome' : 'normochrome';
      }
      items.push(desc.trim() + ` (${hb.toFixed(1)} g/dL)`);
    } else if (hb > hbMax) {
      items.push(`Polyglobulie suspectée (Hb élevée à ${hb.toFixed(1)} g/dL)`);
    }
  }

  // 2. White blood cells / Leucocytes
  if (wbc !== null) {
    if (wbc > 10.0) {
      if (alertLevel !== 'CRITICAL') alertLevel = 'WARNING';
      items.push(`Hyperleucocytose (${wbc.toFixed(2)} G/L)`);
    } else if (wbc < 4.0) {
      if (alertLevel !== 'CRITICAL') alertLevel = 'WARNING';
      items.push(`Leucopénie (${wbc.toFixed(2)} G/L)`);
    }
  }

  // 3. Formula Leucocytaire
  if (neutAbs !== null) {
    if (neutAbs > 7.5) items.push(`Neutrophilie (${neutAbs.toFixed(2)} G/L)`);
    else if (neutAbs < 1.5) {
      if (neutAbs < 0.5) alertLevel = 'CRITICAL';
      items.push(`Agranulocytose/Neutropénie (${neutAbs.toFixed(2)} G/L)`);
    }
  }

  if (lymAbs !== null) {
    if (lymAbs > 4.0) items.push(`Lymphocytose (${lymAbs.toFixed(2)} G/L)`);
    else if (lymAbs < 1.0) items.push(`Lymphopénie (${lymAbs.toFixed(2)} G/L)`);
  }

  if (eosAbs !== null && eosAbs > 0.5) {
    items.push(`Hyperéosinophilie (${eosAbs.toFixed(2)} G/L)`);
  }

  // 4. Platelets / Plaquettes
  if (plt !== null) {
    if (plt < 50) {
      alertLevel = 'CRITICAL';
      items.push(`Thrombopénie sévère (${plt} G/L) — Risque hémorragique`);
    } else if (plt < 150) {
      if (alertLevel !== 'CRITICAL') alertLevel = 'WARNING';
      items.push(`Thrombopénie modérée (${plt} G/L)`);
    } else if (plt > 450) {
      items.push(`Thrombocytose (${plt} G/L)`);
    }
  }

  if (items.length === 0) {
    return {
      summary:
        'Aucune anomalie détectée par les seuils de décision du laboratoire. ' +
        'Interprétation à confirmer par le biologiste.',
      items: ['Absence d’anomalie cytologique quantitative selon les seuils de décision.'],
      alertLevel: 'NOMINAL',
    };
  }

  return {
    summary: items.join(' · '),
    items,
    alertLevel,
  };
}

export interface ElectroInterpretation {
  level: 'NORMAL' | 'ATTENTION' | 'ANORMAL' | 'URGENT';
  profil: string;
  nomClinique: string;
  conclusion: string;
  details: string;
  conseil?: string;
  conseilFamilial?: string;
}

export function interpretElectroHb(
  profil: string,
  patient: { age: number; sexe: 'M' | 'F' }
): ElectroInterpretation {
  const P = profil.toUpperCase().trim();

  const PROFILS: Record<string, ElectroInterpretation> = {
    'AA': {
      level: 'NORMAL',
      profil: 'AA',
      nomClinique: 'Profil hémoglobinique normal',
      conclusion: 'Aucune hémoglobinopathie détectée',
      details: 'HbA1 majoritaire, HbA2 et HbF en proportions normales. '
             + 'Aucune Hb anormale (S, C, D, E).',
      conseil: 'Aucun suivi particulier nécessaire.',
    },
    'AS': {
      level: 'ATTENTION',
      profil: 'AS',
      nomClinique: 'Trait drépanocytaire (porteur sain)',
      conclusion: 'Porteur hétérozygote du gène de la drépanocytose',
      details: 'HbA1 (50-60%) et HbS (35-45%) présentes. '
             + 'Pas de maladie, mais risque de transmission à la descendance.',
      conseil: 'Aucun traitement nécessaire. Éviter les efforts extrêmes '
             + 'en altitude ou en plongée. Hydratation correcte recommandée.',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE INDISPENSABLE : '
             + 'Si le conjoint est également AS, le risque est de '
             + '25% d\'enfant SS (malade), 50% AS (porteur), 25% AA (sain). '
             + 'Dépistage du conjoint vivement recommandé.',
    },
    'SS': {
      level: 'URGENT',
      profil: 'SS',
      nomClinique: 'Drépanocytose homozygote (majeure)',
      conclusion: 'Drépanocytose majeure confirmée',
      details: 'HbS largement majoritaire (>80%), HbF variable, HbA absente. '
             + 'Maladie génétique grave avec anémie hémolytique chronique, '
             + 'crises vaso-occlusives, risque infectieux élevé.',
      conseil: 'SUIVI HÉMATOLOGIQUE SPÉCIALISÉ À VIE :\n'
             + '• Vaccinations renforcées (pneumocoque, méningocoque, '
             + 'Haemophilus, hépatites)\n'
             + '• Acide folique quotidien\n'
             + '• Hydratation abondante (3L/j)\n'
             + '• Éviter : altitude >1500m, froid, efforts intenses, '
             + 'déshydratation\n'
             + '• Consultation en urgence si fièvre >38.5°C ou douleur '
             + 'thoracique\n'
             + '• Traitement par hydroxyurée à discuter selon sévérité',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE INDISPENSABLE : '
             + 'Les deux parents sont porteurs (AS). '
             + 'Risque de 25% à chaque grossesse. '
             + 'Dépistage de la fratrie OBLIGATOIRE.',
    },
    'AC': {
      level: 'ATTENTION',
      profil: 'AC',
      nomClinique: 'Trait HbC (porteur sain)',
      conclusion: 'Porteur hétérozygote du gène HbC',
      details: 'HbA1 (50-60%) et HbC (35-45%) présentes. '
             + 'Pas de maladie, mais risque de transmission.',
      conseil: 'Aucun traitement nécessaire. Suivi standard.',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE : '
             + 'Si le conjoint est porteur (AS ou AC), risque d\'enfant '
             + 'SC (drépanocytose modérée) ou CC (maladie HbC). '
             + 'Dépistage du conjoint recommandé.',
    },
    'SC': {
      level: 'ANORMAL',
      profil: 'SC',
      nomClinique: 'Drépanocytose SC (double hétérozygote)',
      conclusion: 'Drépanocytose de forme modérée (SC)',
      details: 'HbS (~50%) et HbC (~50%). Forme moins sévère que SS '
             + 'mais avec complications possibles : crises vaso-occlusives, '
             + 'rétinopathie, priapisme, nécrose osseuse.',
      conseil: 'SUIVI HÉMATOLOGIQUE RÉGULIER :\n'
             + '• Vaccinations renforcées\n'
             + '• Hydratation abondante\n'
             + '• Examen ophtalmologique annuel\n'
             + '• Éviter les facteurs déclenchants (froid, altitude, effort)',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE INDISPENSABLE : '
             + 'Les deux parents sont porteurs (AS et AC). '
             + 'Risque de 25% à chaque grossesse.',
    },
    'CC': {
      level: 'ANORMAL',
      profil: 'CC',
      nomClinique: 'Maladie HbC homozygote',
      conclusion: 'Maladie HbC (anémie hémolytique modérée)',
      details: 'HbC majoritaire (>90%). Anémie hémolytique chronique '
             + 'modérée, splénomégalie possible, cristaux HbC dans les '
             + 'globules rouges.',
      conseil: 'SUIVI HÉMATOLOGIQUE RÉGULIER :\n'
             + '• Acide folique\n'
             + '• Surveillance de la rate\n'
             + '• Bilan hépatique périodique',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE : '
             + 'Les deux parents sont porteurs du gène HbC (AC).',
    },
    'BETA-THAL': {
      level: 'ANORMAL',
      profil: 'BETA-THAL',
      nomClinique: 'Bêta-thalassémie',
      conclusion: 'Anémie hémolytique héréditaire (bêta-thalassémie)',
      details: 'Augmentation de HbA2 (>4%) et/ou HbF. '
             + 'Forme mineure (trait) ou majeure (maladie) selon '
             + 'l\'homozygotie. Anémie microcytaire hypochrome.',
      conseil: 'SUIVI HÉMATOLOGIQUE :\n'
             + '• Dosage ferritine (éliminer carence martiale)\n'
             + '• Acide folique si anémie\n'
             + '• Forme majeure : transfusions régulières, '
             + 'chélation du fer, greffe de moelle à discuter',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE INDISPENSABLE : '
             + 'Si les deux parents sont porteurs (bêta-thal mineure), '
             + 'risque de 25% d\'enfant thalassémique majeur.',
    },
    'S-BETA': {
      level: 'URGENT',
      profil: 'S-BETA',
      nomClinique: 'Drépanocytose S/bêta-thalassémie',
      conclusion: 'Association S + bêta-thalassémie (forme sévère)',
      details: 'HbS majoritaire avec HbA2 augmentée. '
             + 'Tableau clinique proche de la drépanocytose SS.',
      conseil: 'SUIVI HÉMATOLOGIQUE SPÉCIALISÉ À VIE '
             + '(même protocole que SS).',
      conseilFamilial: '⚠️ CONSEIL GÉNÉTIQUE : '
             + 'Un parent AS, l\'autre bêta-thal mineur.',
    },
    'HPFH': {
      level: 'ATTENTION',
      profil: 'HPFH',
      nomClinique: 'Persistance héréditaire de l\'HbF',
      conclusion: 'Persistance de l\'HbF (généralement bénigne)',
      details: 'HbF élevée de façon isolée, HbA2 normale. '
             + 'Généralement asymptomatique.',
      conseil: 'Aucun suivi particulier. Bilan familial conseillé.',
    },
    'AE': {
      level: 'ATTENTION',
      profil: 'AE',
      nomClinique: 'Trait HbE',
      conclusion: 'Porteur hétérozygote HbE',
      details: 'HbA1 et HbE présentes. Asymptomatique.',
      conseil: 'Suivi standard. Conseil génétique si conjoint porteur.',
      conseilFamilial: '⚠️ Si conjoint porteur (AE ou bêta-thal), '
             + 'risque d\'enfant E/bêta-thal (sévère).',
    },
  };

  return PROFILS[P] || {
    level: 'NORMAL',
    profil: P,
    nomClinique: 'Profil non déterminé',
    conclusion: `Profil "${P}" non répertorié`,
    details: 'Profil hémoglobinique non interprétable automatiquement. '
           + 'Consulter un biologiste pour interprétation manuelle.',
  };
}

export interface WidalInterpretation {
  level: 'NORMAL' | 'ATTENTION' | 'ANORMAL' | 'URGENT';
  conclusion: string;
  details: string;
  conseil?: string;
}

/**
 * Interprétation Widal — volontairement désactivée.
 *
 * Les règles de lecture des six réactions (TO, TH, AO, AH, BO, BH) doivent être fournies et
 * validées par le biologiste avant toute conclusion automatique. Tant que
 * ce jeu de règles n'est pas intégré, aucune interprétation diagnostique
 * n'est produite : la fonction retourne `null`.
 */
export function interpretWidal(
  _data: Record<string, any>
): WidalInterpretation | null {
  return null;
}
