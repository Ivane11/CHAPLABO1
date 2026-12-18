import type { AgeReference } from '../types';

/**
 * Choix de la plage d'âge la plus spécifique.
 *
 * Les catalogues contiennent parfois plusieurs plages qui se chevauchent
 * (par exemple « 0 an et plus » puis « 18 ans et plus »). Prendre la première
 * trouvée classerait un adulte avec la norme pédiatrique. On privilégie donc :
 *  1. l'âge de début le plus élevé ;
 *  2. la plage la plus étroite ;
 *  3. une plage sexuée plutôt que générale ;
 *  4. une plage de trimestre précis plutôt que générique.
 *
 * Aucune plage n'est inventée : on ne fait que choisir parmi celles présentes.
 */
export function compareAgeReferenceSpecificity(
  left: AgeReference,
  right: AgeReference
): number {
  const leftMinAge = left.minAge ?? 0;
  const rightMinAge = right.minAge ?? 0;
  if (leftMinAge !== rightMinAge) return rightMinAge - leftMinAge;

  const leftMaxAge = left.maxAge ?? Number.POSITIVE_INFINITY;
  const rightMaxAge = right.maxAge ?? Number.POSITIVE_INFINITY;
  const leftSpan = leftMaxAge - leftMinAge;
  const rightSpan = rightMaxAge - rightMinAge;
  if (leftSpan !== rightSpan) return leftSpan - rightSpan;

  if (Boolean(left.sex) !== Boolean(right.sex)) {
    return left.sex ? -1 : 1;
  }

  if (Boolean(left.trimester) !== Boolean(right.trimester)) {
    return left.trimester ? -1 : 1;
  }

  return 0;
}

/** Retourne la plage la plus spécifique d'une liste, sans la modifier. */
export function pickMostSpecificAgeReference(
  references: AgeReference[]
): AgeReference | undefined {
  if (references.length === 0) return undefined;
  return [...references].sort(compareAgeReferenceSpecificity)[0];
}
