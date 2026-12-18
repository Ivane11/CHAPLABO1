import type { ExamDefinition } from '../types';

export type PackId = 'PACK_BPN' | 'BILAN_METABOLIQUE' | 'BILAN_PEDIATRIQUE';

export interface ClinicalPackDefinition {
  id: PackId;
  title: string;
  category: string;
  highlight: string;
  color: string;
  description: string;
  /** Identifiants des examens réellement contenus dans le pack. */
  examIds: string[];
  discountPercentage: number;
}

/**
 * Définition unique des packs cliniques.
 *
 * Le prix n'est jamais stocké : il est toujours recalculé à partir du tarif
 * courant des examens du catalogue. Modifier le tarif d'un examen dans
 * « Configuration & Labo » met donc automatiquement à jour les packs qui le
 * contiennent, sans donnée à resynchroniser.
 */
export const CLINICAL_PACKS: ClinicalPackDefinition[] = [
  {
    id: 'PACK_BPN',
    title: 'BPN Maternité',
    category: 'Gynécologie & Obstétrique',
    highlight: '⭐ Le Plus Prescrit',
    color: 'purple',
    description:
      'Bilan de suivi prénatal systématique recommandé dès la première consultation (T1).',
    examIds: [
      'EXM-NFS',
      'EXM-HEMATO-GS-RH',
      'EXM-ELECTRO-HB',
      'EXM-GOUTTE-EPAISSE',
      'EXM-BIO-GLYCEMIE',
      'EXM-URINES-BANDELETTE',
      'EXM-SERO-TOXOPLASMOSE',
      'EXM-SERO-RUBEOLE',
      'EXM-SERO-AGHBS',
      'EXM-SERO-AGHBC',
      'EXM-SERO-HCV',
    ],
    discountPercentage: 30,
  },
  {
    id: 'BILAN_METABOLIQUE',
    title: 'Métabolique',
    category: 'Médecine Interne & Diabétologie',
    highlight: 'Suivi Diabète & HTA',
    color: 'blue',
    description:
      'Évaluation du risque cardiovasculaire, de l’équilibre glycémique et fonction rénale.',
    examIds: ['EXM-BIO-GLYCEMIE', 'EXM-BIO-UREE', 'EXM-BIO-CREATININE'],
    discountPercentage: 25,
  },
  {
    id: 'BILAN_PEDIATRIQUE',
    title: 'Pédiatrique',
    category: 'Pédiatrie & Néonatalogie',
    highlight: 'Spécial Enfant',
    color: 'emerald',
    description:
      'Bilan de santé global enfant : anémies, hémoglobinopathies et parasitoses.',
    examIds: ['EXM-NFS', 'EXM-ELECTRO-HB', 'EXM-GOUTTE-EPAISSE', 'EXM-HEMATO-GS-RH'],
    discountPercentage: 30,
  },
];

export interface PackExamLine {
  id: string;
  /** Libellé lisible issu du catalogue (nom court s'il existe). */
  label: string;
  /** Tarif courant dans le catalogue (0 si l'examen est introuvable). */
  price: number;
  /** Vrai si l'identifiant n'existe pas dans le catalogue courant. */
  missing: boolean;
}

export interface PackPricing {
  pack: ClinicalPackDefinition;
  includedExams: PackExamLine[];
  missingExamIds: string[];
  /** Somme des tarifs courants des examens contenus (prix barré). */
  subtotal: number;
  /** Montant de la remise du pack, arrondi à l'unité. */
  discountAmount: number;
  /** Prix final du pack : sous-total moins remise. */
  price: number;
}

export const getPackById = (packId: string): ClinicalPackDefinition | undefined =>
  CLINICAL_PACKS.find((pack) => pack.id === packId);

export const getPackExamIds = (packId: string): string[] => [
  ...(getPackById(packId)?.examIds ?? []),
];

/**
 * Calcule le prix d'un pack à partir du catalogue courant.
 *
 * Aucun tarif de repli n'est utilisé : si un examen est absent du catalogue,
 * il est signalé comme manquant et ne compte pas dans le total. Les calculs
 * se font en entiers pour éviter les erreurs d'arrondi flottant
 * (ex. 45 000 × 70 % = 31 500 et non 31 499).
 */
export function computePackPricing(
  pack: ClinicalPackDefinition,
  catalog: ExamDefinition[]
): PackPricing {
  const byId = new Map(catalog.map((exam) => [exam.id, exam]));
  const includedExams: PackExamLine[] = pack.examIds.map((examId) => {
    const exam = byId.get(examId);
    if (!exam) {
      return { id: examId, label: examId, price: 0, missing: true };
    }
    const price = Number.isFinite(exam.price) ? Math.max(0, Math.round(exam.price)) : 0;
    return {
      id: exam.id,
      label: exam.shortName || exam.name,
      price,
      missing: false,
    };
  });

  const subtotal = includedExams.reduce((sum, exam) => sum + exam.price, 0);
  const discountAmount = Math.round((subtotal * pack.discountPercentage) / 100);
  const price = subtotal - discountAmount;

  return {
    pack,
    includedExams,
    missingExamIds: includedExams.filter((exam) => exam.missing).map((exam) => exam.id),
    subtotal,
    discountAmount,
    price,
  };
}

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}
