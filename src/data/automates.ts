import { ExamCategory, ExamDefinition } from '../types';

/**
 * Liste unique des automates utilisés par les formulaires.
 *
 * Elle remplace les listes locales qui divergeaient entre `NfsForm`,
 * `ExamFormFrame` et `ResultGrid`. Un automate absent de cette liste ne peut
 * pas être sélectionné dans l'interface.
 */
export const AUTOMATES_BY_CATEGORY: Record<ExamCategory, string[]> = {
  Hématologie: [
    'Mindray BC-30S',
    'Sysmex XN-L 550',
    'Sysmex XN-1000',
    'Mindray BC-6800',
    'Interlab G26 / Sebia Densitometer',
    'Microscopie',
  ],
  Biochimie: [
    'Selectra ProM',
    'Interlab G26',
    'Cobas c311',
    'Mindray BS-240',
  ],
  Sérologie: [
    'Architect i1000SR',
    'Cobas e411',
    'Mini Vidas',
    'Lecteur de microplaques',
  ],
  Parasitologie: ['Microscopie'],
  Microbiologie: ['Microscopie', 'Lecture visuelle'],
  Hormonologie: ['Cobas e411', 'Architect i1000SR', 'Mini Vidas'],
  'Immuno-Hémostase': ['Sysmex CS-5100', 'STA Compact Max', 'Microscopie'],
  Autre: ['Microscopie', 'Lecture visuelle'],
};

/** Automates réellement pertinents pour la NFS. */
export const NFS_AUTOMATES = [
  'Mindray BC-30S',
  'Sysmex XN-L 550',
  'Sysmex XN-1000',
  'Mindray BC-6800',
  'Microscopie',
] as const;

export type NfsDifferentialMode = '3-part' | '5-part' | 'manual';

/**
 * Paramètres NFS imprimés sur les comptes rendus et les fiches A5.
 *
 * La liste est volontairement réduite aux onze lignes du modèle de compte
 * rendu du laboratoire. Les autres paramètres restent saisis, stockés et
 * interprétés dans l'application ; ils ne sont simplement plus imprimés.
 * L'ordre de ce tableau est l'ordre d'impression.
 */
export const NFS_PRINT_PARAM_IDS = [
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
] as const;

export const NFS_PRINT_PARAM_ID_SET = new Set<string>(NFS_PRINT_PARAM_IDS);

/** Rang d'impression d'un paramètre NFS, ou -1 s'il n'est pas imprimé. */
export function getNfsPrintOrder(parameterId: string): number {
  return NFS_PRINT_PARAM_IDS.indexOf(
    parameterId as (typeof NFS_PRINT_PARAM_IDS)[number]
  );
}

/**
 * Ces paramètres 5-part restent stockés, mais le formulaire simplifié et les
 * comptes rendus ne montrent que les onze lignes du modèle. Le mapping des
 * valeurs (MID% → Monocytes, NEUT% → Granulocytes) est centralisé dans
 * `src/utils/nfsPrint.ts`.
 */
const NFS_PROFILES: Record<string, NfsDifferentialMode> = {
  'Mindray BC-30S': '3-part',
  'Sysmex XN-L 550': '5-part',
  'Sysmex XN-1000': '5-part',
  'Mindray BC-6800': '5-part',
  Microscopie: 'manual',
};

/**
 * Retourne la liste complète et pertinente pour un examen donné.
 * Les examens qui ne sont pas des NFS gardent la liste de leur catégorie.
 */
export function getAutomatesForExam(
  exam: Pick<ExamDefinition, 'id' | 'category'>
): string[] {
  if (exam.id === 'EXM-NFS') return [...NFS_AUTOMATES];
  return AUTOMATES_BY_CATEGORY[exam.category] ?? AUTOMATES_BY_CATEGORY.Autre;
}

/**
 * Profil de formule leucocytaire de l'automate.
 * Sans automate sélectionné, la formule 5-part est affichée par défaut afin
 * de ne masquer aucun paramètre au moment de la saisie.
 */
export function getNfsDifferentialMode(
  automate?: string
): NfsDifferentialMode {
  if (!automate) return '5-part';
  return NFS_PROFILES[automate] ?? '5-part';
}

export function getNfsProfileLabel(automate?: string): string {
  const mode = getNfsDifferentialMode(automate);
  if (mode === '3-part') return 'formule 3-part (LYM / MID / GRA)';
  if (mode === 'manual') return 'lecture manuelle (formule 5-part)';
  return 'formule 5-part';
}
