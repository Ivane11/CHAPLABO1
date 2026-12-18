/**
 * Contenu partagé par les trois modes d'impression.
 *
 * A4, A5 et fiches A5 2-up doivent présenter exactement les mêmes examens,
 * les mêmes paramètres et les mêmes commentaires : seules les dimensions et
 * la mise en page changent. Les règles de filtrage et les mentions communes
 * sont donc centralisées ici pour éviter toute divergence entre
 * `ReportPDF` et `ReportSheetsPDF`.
 */
import { ExamDefinition, ExamParameter } from '../types';
import { NFS_PRINT_PARAM_ID_SET } from '../data/automates';

/** Vrai si une valeur a réellement été saisie (zéro compris). */
export function hasReportValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

/**
 * Paramètres affichés dans un compte rendu.
 *
 * - Les zones de texte long sont rendues dans un bloc séparé.
 * - La NFS est strictement limitée aux onze lignes du modèle.
 * - Un paramètre historique n'apparaît que s'il possède une valeur, afin de
 *   conserver la lisibilité des anciens dossiers sans alourdir les nouveaux.
 */
export function isPrintableReportParameter(
  param: ExamParameter,
  results: Record<string, any>,
  isNfs: boolean
): boolean {
  if (param.type === 'textarea') return false;
  if (isNfs) return NFS_PRINT_PARAM_ID_SET.has(param.id);
  return !param.legacy || hasReportValue(results[param.id]);
}

/** Mention commune aux comptes rendus Widal, quel que soit le format. */
export const WIDAL_REPORT_NOTICE =
  'Sérologie de Widal : réactions TO, TH, AO, AH, BO et BH. L’interprétation automatique est désactivée jusqu’à validation des règles biologiques ; une positivité isolée ne constitue pas une preuve diagnostique.';

export const getReportHeaderTitle = (settings: {
  reportHeaderTitle?: string;
}): string =>
  settings.reportHeaderTitle?.trim() ||
  "Compte rendu d'analyses de biologie médicale";

export const getReportHeaderTagline = (settings: {
  reportHeaderTagline?: string;
}): string => settings.reportHeaderTagline?.trim() || 'Biologie Médicale';

export const getReportFooterNote = (settings: {
  reportFooterNote?: string;
}): string =>
  settings.reportFooterNote?.trim() || 'Document confidentiel · Ne pas modifier';

export const getReportFooterLegal = (settings: {
  reportFooterLegal?: string;
}): string => settings.reportFooterLegal?.trim() || '';

/** Vrai si l'examen ne comporte que des paramètres non imprimables. */
export function hasPrintableReportParameters(
  exam: ExamDefinition,
  results: Record<string, any>,
  isNfs: boolean
): boolean {
  return exam.sections.some((section) =>
    section.parameters.some((param) =>
      isPrintableReportParameter(param, results, isNfs)
    )
  );
}
