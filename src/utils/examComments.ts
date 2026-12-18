/**
 * Commentaires structurés rattachés à un examen.
 *
 * Pendant la transition 2.5.0 → 3.0, la source de vérité reste
 * `dossiers.resultats`. Les commentaires y sont stockés avec des clés
 * préfixées, puis recopiés dans `dossierExams.comments` par le miroir.
 *
 * Depuis la refonte des formulaires, la saisie utilise un seul champ par
 * examen (`COMMENT_UNIQUE_<examId>`). Les anciens commentaires typés
 * (2.5.0 et premières versions 3.0) restent en base : ils sont fusionnés à
 * l'affichage et dans le compte rendu tant qu'aucun commentaire unique n'a
 * été enregistré. Aucune clé historique n'est supprimée.
 */

export type ExamCommentKind =
  | 'general'
  | 'technique'
  | 'microscopic'
  | 'interpretation'
  | 'conclusion'
  | 'method'
  | 'limitation';

export type ExamComments = Partial<Record<ExamCommentKind, string>>;

const COMMENT_PREFIXES: Record<Exclude<ExamCommentKind, 'general'>, string> = {
  technique: 'COMMENT_TECH_',
  microscopic: 'COMMENT_MICRO_',
  interpretation: 'COMMENT_INTERP_',
  conclusion: 'COMMENT_CONCLUSION_',
  method: 'COMMENT_METHOD_',
  limitation: 'COMMENT_LIMIT_',
};

/** Clé du commentaire unique saisi dans les formulaires 3.0. */
export const CONSOLIDATED_COMMENT_PREFIX = 'COMMENT_UNIQUE_';

export const EXAM_COMMENT_LABELS: Record<ExamCommentKind, string> = {
  general: 'Commentaire',
  technique: 'Commentaire technique',
  microscopic: 'Commentaire microscopique',
  interpretation: 'Interprétation biologique',
  conclusion: 'Conclusion',
  method: 'Méthode',
  limitation: 'Limites de l’analyse',
};

const COMMENT_ORDER: ExamCommentKind[] = [
  'general',
  'technique',
  'microscopic',
  'interpretation',
  'conclusion',
  'method',
  'limitation',
];

const TYPED_COMMENT_ORDER = COMMENT_ORDER.filter(
  (kind): kind is Exclude<ExamCommentKind, 'general'> => kind !== 'general'
);

export function getExamCommentKey(examId: string, kind: ExamCommentKind): string {
  if (kind === 'general') return `COMMENT_${examId}`;
  return `${COMMENT_PREFIXES[kind]}${examId}`;
}

export function getConsolidatedExamCommentKey(examId: string): string {
  return `${CONSOLIDATED_COMMENT_PREFIX}${examId}`;
}

export function getExamComments(
  resultsData: Record<string, unknown> | undefined,
  examId: string
): ExamComments {
  const values = resultsData ?? {};
  const comments: ExamComments = {};

  for (const kind of COMMENT_ORDER) {
    const raw = values[getExamCommentKey(examId, kind)];
    if (raw === undefined || raw === null) continue;
    const text = String(raw).trim();
    if (text !== '') comments[kind] = text;
  }

  return comments;
}

/**
 * Fusionne les anciens commentaires en un texte unique lisible.
 * Le commentaire général (2.5.0) est conservé en premier, puis les
 * commentaires typés sont introduits par leur libellé pour ne pas perdre
 * leur contexte.
 */
export function mergeExamComments(comments: ExamComments): string {
  const parts: string[] = [];
  const general = comments.general?.trim();
  if (general) parts.push(general);

  for (const kind of TYPED_COMMENT_ORDER) {
    const text = comments[kind]?.trim();
    if (text) parts.push(`${EXAM_COMMENT_LABELS[kind]} : ${text}`);
  }

  return parts.join('\n');
}

/**
 * Texte du commentaire unique affiché dans le formulaire et le PDF.
 *
 * Un commentaire unique explicitement enregistré (même vide) prime sur les
 * anciennes clés : l'utilisateur peut ainsi effacer volontairement le champ
 * sans voir réapparaître les commentaires historiques. Tant qu'aucune clé
 * unique n'existe, tous les commentaires historiques sont fusionnés.
 */
export function getExamCommentText(
  resultsData: Record<string, unknown> | undefined,
  examId: string
): string {
  const values = resultsData ?? {};
  const consolidatedKey = getConsolidatedExamCommentKey(examId);
  if (values[consolidatedKey] !== undefined && values[consolidatedKey] !== null) {
    // Ne jamais trim ici : la valeur est liée à un textarea contrôlé. Un trim
    // à la lecture supprimerait l'espace à peine saisi et empêcherait de
    // séparer les mots. Les valeurs historiques sont nettoyées séparément.
    return String(values[consolidatedKey]);
  }

  return mergeExamComments(getExamComments(values, examId));
}

export function hasExamComments(
  resultsData: Record<string, unknown> | undefined,
  examId: string
): boolean {
  return getExamCommentText(resultsData, examId).trim() !== '';
}
