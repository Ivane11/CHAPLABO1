import type { ExamParameter, Patient, ReferenceRange } from '../types';
import { pickMostSpecificAgeReference } from './ageReferences';
import { getEffectiveReference } from './interpretation';

/**
 * Colonnes d'âge des fiches de résultats A5.
 *
 * La fiche présente trois colonnes de normes : Adultes, Enfants et NNé.
 * Une colonne n'est remplie que si le catalogue contient une référence
 * exploitable. Quand seule une référence générale existe, elle est affichée
 * avec un astérisque : elle n'est jamais présentée comme spécifique de l'âge.
 * Aucune plage n'est inventée.
 */
export type FicheAgeBand = 'adult' | 'child' | 'newborn';

export const FICHE_AGE_BANDS: readonly FicheAgeBand[] = [
  'adult',
  'child',
  'newborn',
] as const;

export const FICHE_AGE_BAND_LABELS: Record<FicheAgeBand, string> = {
  adult: 'Adultes',
  child: 'Enfants',
  newborn: 'NNé',
};

export type FicheReferenceSource =
  | 'age'
  | 'child'
  | 'sex'
  | 'general'
  | 'applied'
  | 'expected'
  | 'none';

export interface FicheReferenceCell {
  reference?: ReferenceRange;
  /** Vrai lorsque la plage est explicitement rattachée à une tranche d'âge. */
  ageSpecific: boolean;
  source: FicheReferenceSource;
}

const hasRange = (reference?: ReferenceRange): boolean =>
  Boolean(
    reference &&
      (reference.min !== undefined ||
        reference.max !== undefined ||
        reference.expected ||
        reference.text)
  );

/** Tranche d'âge réellement applicable au patient. */
export function getPatientAgeBand(age: number): FicheAgeBand {
  if (age < 1) return 'newborn';
  if (age < 18) return 'child';
  return 'adult';
}

/**
 * Âge représentatif utilisé dans chaque colonne.
 *
 * Pour la tranche du patient, on utilise son âge réel afin que la colonne
 * surlignée montre exactement la norme appliquée. Pour les autres colonnes,
 * on prend un âge pédiatrique ou adulte usuel, sans jamais extrapoler.
 */
export function getBandReferenceAge(
  band: FicheAgeBand,
  patientAge: number
): number {
  if (band === 'newborn') return 0;
  if (band === 'child') {
    return patientAge >= 1 && patientAge < 18 ? patientAge : 8;
  }
  return patientAge >= 18 ? patientAge : 30;
}

function ageMatches(
  reference: { minAge?: number; maxAge?: number },
  age: number
): boolean {
  return (
    (reference.minAge === undefined || age >= reference.minAge) &&
    (reference.maxAge === undefined || age <= reference.maxAge)
  );
}

/**
 * Sélectionne la référence du catalogue pour un âge donné.
 *
 * L'ordre reprend celui de `getEffectiveReference`, afin que la colonne
 * surlignée soit cohérente avec le statut affiché sous le résultat.
 */
export function selectCatalogReferenceForAge(
  param: ExamParameter,
  patient: Patient,
  age: number
): FicheReferenceCell {
  const ageReference = pickMostSpecificAgeReference(
    (param.ageReferences ?? []).filter((reference) => {
      if (
        reference.condition === 'PREGNANCY' ||
        reference.condition === 'POSTPARTUM'
      ) {
        return false;
      }
      if (reference.sex && reference.sex !== patient.sexe) return false;
      return ageMatches(reference, age);
    })
  );

  if (ageReference) {
    return {
      reference: ageReference,
      ageSpecific: true,
      source: 'age',
    };
  }

  if (age < 18 && param.childRef) {
    return {
      reference: param.childRef,
      ageSpecific: true,
      source: 'child',
    };
  }

  // Valeurs qualitatives : la valeur attendue est universelle, elle n'est pas
  // une norme numérique dépendante de l'âge.
  if (
    (param.type === 'select' || param.type === 'text') &&
    (param.reference?.expected || param.reference?.text)
  ) {
    return {
      reference: param.reference,
      ageSpecific: true,
      source: 'expected',
    };
  }

  if (patient.sexe === 'F' && param.femaleRef) {
    return {
      reference: param.femaleRef,
      ageSpecific: false,
      source: 'sex',
    };
  }
  if (patient.sexe === 'M' && param.maleRef) {
    return {
      reference: param.maleRef,
      ageSpecific: false,
      source: 'sex',
    };
  }

  if (param.reference) {
    return {
      reference: param.reference,
      ageSpecific: false,
      source: 'general',
    };
  }

  return { reference: undefined, ageSpecific: false, source: 'none' };
}

/**
 * Construit les trois colonnes de normes d'une fiche.
 *
 * La colonne correspondant à l'âge du patient reçoit la référence réellement
 * appliquée par le moteur d'interprétation (référentiel validé, grossesse,
 * post-partum). Les autres colonnes restent issues du catalogue.
 */
export function getFicheReferenceCells(
  param: ExamParameter,
  patient: Patient,
  examId: string,
  values?: Record<string, any>
): Record<FicheAgeBand, FicheReferenceCell> {
  const cells: Record<FicheAgeBand, FicheReferenceCell> = {
    adult: selectCatalogReferenceForAge(
      param,
      patient,
      getBandReferenceAge('adult', patient.age)
    ),
    child: selectCatalogReferenceForAge(
      param,
      patient,
      getBandReferenceAge('child', patient.age)
    ),
    newborn: selectCatalogReferenceForAge(
      param,
      patient,
      getBandReferenceAge('newborn', patient.age)
    ),
  };

  const activeBand = getPatientAgeBand(patient.age);
  const applied = getEffectiveReference(param, patient, examId, values);

  if (applied) {
    const catalog = cells[activeBand];
    const sameAsCatalog = catalog.reference === applied;
    cells[activeBand] = {
      reference: applied,
      // Une référence gouvernée ou obstétricale n'est pas présumée
      // spécifique de l'âge : seule une correspondance de catalogue identique
      // conserve cette qualification.
      ageSpecific: sameAsCatalog
        ? catalog.ageSpecific
        : Boolean(patient.grossesse || patient.postPartum),
      source: sameAsCatalog ? catalog.source : 'applied',
    };
  } else {
    // Le moteur n'applique aucune référence (par exemple une grossesse sans
    // plage obstétricale documentée). La colonne surlignée reste vide : on
    // n'affiche pas une norme qui n'a pas servi à l'interprétation.
    cells[activeBand] = {
      reference: undefined,
      ageSpecific: false,
      source: 'none',
    };
  }

  return cells;
}

/** Les références de l'électrophorèse dépendent du profil, pas de l'âge. */
export function isProfileBasedExam(examId: string): boolean {
  return examId.includes('ELECTRO');
}

const formatNumber = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace('.', ',');
};

/** Formate une plage en français, sans inventer de borne manquante. */
export function formatReferenceRange(reference?: ReferenceRange): string {
  if (!reference) return '—';

  const { min, max, expected, text } = reference;
  if (min !== undefined && max !== undefined) {
    return min === max
      ? formatNumber(min)
      : `${formatNumber(min)} – ${formatNumber(max)}`;
  }
  if (min !== undefined) return `≥ ${formatNumber(min)}`;
  if (max !== undefined) return `≤ ${formatNumber(max)}`;
  if (expected) return expected;
  if (text) return text;
  return '—';
}

/** Vrai si la référence affichée dans une colonne est une référence générale. */
export function isGeneralReferenceFallback(
  cell: FicheReferenceCell,
  band: FicheAgeBand
): boolean {
  if (!hasRange(cell.reference)) return false;
  if (band === 'adult') return false;
  return !cell.ageSpecific && cell.source !== 'expected';
}

/**
 * Vrai lorsque les trois colonnes portent exactement la même référence
 * générale, sans rattachement à un âge. La fiche peut alors fusionner la
 * cellule de norme sur toute la largeur, comme sur le modèle papier du
 * laboratoire, au lieu de répéter trois fois la même valeur.
 */
export function isMergedGeneralReference(
  cells: Record<FicheAgeBand, FicheReferenceCell>
): boolean {
  const texts = FICHE_AGE_BANDS.map((band) =>
    formatReferenceRange(cells[band].reference)
  );
  return (
    texts[0] !== '—' &&
    texts.every((text) => text === texts[0]) &&
    FICHE_AGE_BANDS.every(
      (band) => !cells[band].ageSpecific && cells[band].source === 'general'
    )
  );
}

/** Texte de la note expliquant la colonne surlignée et les astérisques. */
export function buildAgeReferenceNote(
  patient: Patient,
  hasGeneralFallback: boolean
): string {
  const band = getPatientAgeBand(patient.age);
  const label = FICHE_AGE_BAND_LABELS[band];
  const ageLabel =
    band === 'newborn'
      ? '0 an'
      : `${patient.age} an${patient.age > 1 ? 's' : ''}`;
  const parts = [
    `Colonne surlignée : ${label} (${ageLabel}).`,
  ];
  if (hasGeneralFallback) {
    parts.push(
      '* Référence générale du catalogue, non spécifique de cette tranche d’âge.'
    );
  }
  if (patient.grossesse) {
    parts.push('Référence adaptée à la grossesse lorsqu’elle est documentée.');
  }
  if (patient.postPartum) {
    parts.push('Référence adaptée au post-partum lorsqu’elle est documentée.');
  }
  return parts.join(' ');
}
