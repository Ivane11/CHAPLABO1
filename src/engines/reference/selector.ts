/**
 * Moteur de sélection des intervalles de référence (CHAPLAB 3.0).
 *
 * Règles non négociables :
 *  - on sélectionne la référence la plus spécifique disponible ;
 *  - aucune référence n'est inventée ni approximée ;
 *  - si aucune référence adaptée n'existe, on retourne `null` et le résultat
 *    ne doit jamais être classé comme normal.
 */
import type {
  ReferenceRangeRecord,
  ResultStatus,
} from '../../types';

export interface ReferenceContext {
  age: number;
  sex?: 'M' | 'F';
  pregnant?: boolean;
  trimester?: 1 | 2 | 3;
  postpartum?: boolean;
  method?: string;
  sampleType?: string;
  unit?: string;
}

export type ReferenceSelection = {
  reference: ReferenceRangeRecord | null;
  reason:
    | 'MATCH_METHOD_CONDITION'
    | 'MATCH_CONDITION'
    | 'MATCH_SEX_AGE'
    | 'MATCH_AGE'
    | 'MATCH_GENERAL'
    | 'MISSING';
};

const isApproved = (r: ReferenceRangeRecord) =>
  r.status === 'APPROVED' || r.status === 'VERIFIED';

function ageMatches(r: ReferenceRangeRecord, age: number): boolean {
  return (
    (r.minAge === undefined || age >= r.minAge) &&
    (r.maxAge === undefined || age <= r.maxAge)
  );
}

/**
 * Une plage sexuée ne s'applique jamais au sexe opposé. Si le sexe du patient
 * est inconnu, elle n'est pas appliquée non plus : mieux vaut « non interprété »
 * qu'une référence fausse.
 */
function sexMatches(r: ReferenceRangeRecord, sex?: 'M' | 'F'): boolean {
  return r.sex === undefined || r.sex === sex;
}

function conditionMatches(
  r: ReferenceRangeRecord,
  ctx: ReferenceContext
): boolean {
  if (ctx.pregnant) {
    if (r.condition === 'PREGNANCY') {
      if (r.trimester !== undefined && ctx.trimester !== undefined) {
        return r.trimester === ctx.trimester;
      }
      return r.trimester === undefined;
    }
    return false;
  }
  if (ctx.postpartum) return r.condition === 'POSTPARTUM';
  return r.condition === 'NONE' || r.condition === undefined;
}

/**
 * Sélectionne la référence applicable.
 * @param references toutes les références du paramètre (toutes versions confondues)
 */
export function selectReference(
  references: ReferenceRangeRecord[],
  ctx: ReferenceContext
): ReferenceSelection {
  const candidates = references.filter(
    (r) => isApproved(r) && ageMatches(r, ctx.age) && sexMatches(r, ctx.sex)
  );

  if (candidates.length === 0) {
    return { reference: null, reason: 'MISSING' };
  }

  const eligible = candidates.filter((r) => conditionMatches(r, ctx));

  // Une femme enceinte ne reçoit jamais une plage de population générale,
  // sauf autorisation explicite et documentée.
  const pregnancyFallback = ctx.pregnant
    ? candidates.filter(
        (r) =>
          r.condition !== 'PREGNANCY' &&
          r.condition !== 'POSTPARTUM' &&
          r.allowDuringPregnancy === true &&
          (r.sex === undefined || r.sex === ctx.sex)
      )
    : [];

  const pool = eligible.length > 0 ? eligible : pregnancyFallback;
  if (pool.length === 0) {
    return { reference: null, reason: 'MISSING' };
  }

  const specificity = (r: ReferenceRangeRecord): number => {
    let score = 0;
    if (ctx.method && r.method === ctx.method) score += 16;
    if (ctx.sampleType && r.sampleType === ctx.sampleType) score += 8;
    if (ctx.unit && r.unit === ctx.unit) score += 4;
    if (r.condition === 'PREGNANCY') score += 8;
    if (r.condition === 'POSTPARTUM') score += 8;
    if (r.sex) score += 2;
    if (r.minAge !== undefined || r.maxAge !== undefined) score += 1;
    return score;
  };

  const sorted = [...pool].sort((a, b) => {
    const diff = specificity(b) - specificity(a);
    if (diff !== 0) return diff;
    // À spécificité égale, la version la plus récente gagne.
    return (b.version ?? 0) - (a.version ?? 0);
  });

  const best = sorted[0];
  const reason: ReferenceSelection['reason'] =
    ctx.method && best.method === ctx.method
      ? 'MATCH_METHOD_CONDITION'
      : best.condition === 'PREGNANCY' || best.condition === 'POSTPARTUM'
      ? 'MATCH_CONDITION'
      : best.sex
      ? 'MATCH_SEX_AGE'
      : best.minAge !== undefined || best.maxAge !== undefined
      ? 'MATCH_AGE'
      : 'MATCH_GENERAL';

  return { reference: best, reason };
}

/** Évalue une valeur numérique par rapport à la référence sélectionnée. */
export function evaluateAgainstReference(
  value: number,
  reference: ReferenceRangeRecord | null
): ResultStatus {
  if (!reference || (reference.min === undefined && reference.max === undefined)) {
    return 'UNDEFINED';
  }
  if (reference.min !== undefined && value < reference.min) return 'LOW';
  if (reference.max !== undefined && value > reference.max) return 'HIGH';
  return 'NORMAL';
}
