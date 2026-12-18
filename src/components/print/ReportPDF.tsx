import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  Image,
} from '@react-pdf/renderer';
import {
  Patient,
  DossierReport,
  LabSettings,
  ExamDefinition,
  ExamParameter,
  ReferenceRange,
} from '../../types';
import {
  evaluateParameterValue,
  getEffectiveReference,
  interpretElectroHb,
} from '../../utils/interpretation';
import { getExamCommentText } from '../../utils/examComments';
import { buildNfsPrintResults, getNfsPrintLabel } from '../../utils/nfsPrint';
import {
  getNfsDifferentialMode,
  getNfsPrintOrder,
} from '../../data/automates';
import {
  getReportFooterLegal,
  getReportFooterNote,
  getReportHeaderTagline,
  getReportHeaderTitle,
  isPrintableReportParameter,
  WIDAL_REPORT_NOTICE,
} from '../../utils/reportContent';

Font.registerHyphenationCallback((word) => [word]);

interface Props {
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  exams: ExamDefinition[];
  curveDataUrl?: string;
  /** A4 par défaut ; A5 produit un compte rendu au format A5, imprimable en double sur une feuille A4. */
  format?: ReportFormat;
}

// ──────────────────────────────────────────────
// COULEURS PAR CATÉGORIE
// ──────────────────────────────────────────────
const CATEGORY_COLORS: Record<string, string> = {
  'Hématologie': '#DC2626',
  'Biochimie': '#059669',
  'Sérologie': '#CA8A04',
  'Parasitologie': '#EA580C',
  'Hormonologie': '#DB2777',
  'Microbiologie': '#0891B2',
  'Immuno-Hémostase': '#7C3AED',
  'Autre': '#475569',
};

// ──────────────────────────────────────────────
// STYLES PREMIUM
// ──────────────────────────────────────────────
type ReportFormat = 'A4' | 'A5';

const createStyles = (format: ReportFormat = 'A4') => {
  const compact = format === 'A5';
  return StyleSheet.create({
  // PAGE
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    paddingTop: compact ? 18 : 26,
    // Réserve la hauteur du pied de page fixe (coordonnées, pagination,
    // signature) pour qu'il ne chevauche jamais le contenu.
    paddingBottom: compact ? 64 : 80,
    paddingLeft: compact ? 22 : 34,
    paddingRight: compact ? 22 : 34,
    fontFamily: 'Helvetica',
    fontSize: compact ? 8.5 : 9.5,
    color: '#111827',
  },

  // ── EN-TÊTE LABO ──
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: compact ? 6 : 8,
    borderBottomWidth: 1.2,
    borderBottomColor: '#C7D2FE',
    marginBottom: compact ? 8 : 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
  },
  headerIdentity: { flex: 1 },
  headerRight: {
    width: compact ? 100 : 155,
    textAlign: 'right',
    paddingTop: 2,
  },
  labName: {
    fontSize: compact ? 11 : 14,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    color: '#111827',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  labCenter: {
    fontSize: compact ? 7.5 : 9,
    color: '#4F46E5',
    fontFamily: 'Helvetica-Bold',
    marginBottom: 2,
  },
  labInfo: {
    fontSize: compact ? 6.5 : 7.7,
    color: '#6B7280',
    marginBottom: 1,
    lineHeight: 1.4,
  },
  labInfoMono: {
    fontSize: compact ? 6.2 : 7.4,
    color: '#6B7280',
    fontFamily: 'Helvetica',
    marginBottom: 1,
    lineHeight: 1.4,
  },
  labAgrement: {
    fontSize: compact ? 6.5 : 7.5,
    color: '#6B7280',
    marginBottom: 2,
  },
  isoBadge: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#059669',
    borderWidth: 0.7,
    borderColor: '#059669',
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginTop: 2,
    alignSelf: 'flex-end',
  },
  automate: {
    fontSize: compact ? 7.5 : 8,
    color: '#6B7280',
    fontFamily: 'Courier',
    marginTop: 4,
  },

  // ── TITRE DU COMPTE RENDU ──
  reportTitleBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 0.8,
    borderBottomWidth: 0.8,
    borderColor: '#D1D5DB',
    paddingVertical: compact ? 5 : 7,
    marginBottom: compact ? 8 : 10,
  },
  reportTitle: {
    fontSize: compact ? 8.5 : 10.5,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    color: '#111827',
    letterSpacing: 0.9,
    textAlign: 'center',
  },
  reportSubtitle: {
    marginTop: 2,
    fontSize: compact ? 6.5 : 7.5,
    color: '#6B7280',
    fontFamily: 'Helvetica',
    letterSpacing: 0.2,
    textAlign: 'center',
  },

  // ── PATIENT ──
  patientBlock: {
    flexDirection: 'row',
    backgroundColor: '#FAFAFA',
    borderWidth: 0.4,
    borderColor: '#E5E7EB',
    borderLeftWidth: 2,
    borderLeftColor: '#C7D2FE',
    paddingHorizontal: compact ? 6 : 9,
    paddingVertical: compact ? 5 : 7,
    marginBottom: compact ? 8 : 10,
  },
  patientCol: { flex: 1, paddingRight: compact ? 8 : 14 },
  patientLine: {
    fontSize: compact ? 7.2 : 8.4,
    marginBottom: compact ? 1.5 : 2,
    lineHeight: 1.35,
  },
  patientLabel: {
    color: '#6B7280',
    fontSize: compact ? 6.4 : 7.4,
    fontFamily: 'Helvetica',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  patientValue: {
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
    fontSize: compact ? 7.2 : 8.4,
  },

  // ── BLOC EXAMEN ──
  examBlock: {
    marginBottom: compact ? 12 : 18,
  },
  examHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: compact ? 4 : 5,
    marginBottom: compact ? 4 : 5,
    borderTopWidth: 0.5,
    borderTopColor: '#E5E7EB',
    borderBottomWidth: 0.8,
    borderBottomColor: '#E5E7EB',
  },
  examAccent: {
    width: 3,
    height: compact ? 12 : 14,
    marginRight: compact ? 5 : 7,
  },
  examHeaderName: {
    fontSize: compact ? 8.5 : 10,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flex: 1,
    paddingRight: 8,
  },
  examHeaderSample: {
    fontSize: compact ? 6.8 : 7.5,
    fontFamily: 'Helvetica',
    color: '#6B7280',
    textAlign: 'right',
    maxWidth: '42%',
  },

  // ── TABLEAU ──
  // Une seule grille, claire et régulière : colonnes séparées, lignes fines,
  // en-tête discret. Aucun badge de statut à l'impression : la couleur de la
  // valeur suffit et le document reste lisible par le patient.
  sectionTitle: {
    fontSize: compact ? 6.5 : 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    backgroundColor: '#F9FAFB',
    paddingHorizontal: compact ? 4 : 6,
    paddingVertical: compact ? 2.5 : 3.5,
    borderBottomWidth: 0.4,
    borderBottomColor: '#E5E7EB',
  },
  tableBlock: {
    marginBottom: 2,
  },
  tableFrame: {
    borderLeftWidth: 0.6,
    borderRightWidth: 0.6,
    borderColor: '#D1D5DB',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderTopWidth: 0.6,
    borderTopColor: '#D1D5DB',
    borderBottomWidth: 0.6,
    borderBottomColor: '#D1D5DB',
  },
  tableHeaderCell: {
    paddingVertical: compact ? 3 : 4,
    paddingHorizontal: compact ? 3 : 5,
    justifyContent: 'center',
    borderRightWidth: 0.4,
    borderRightColor: '#E5E7EB',
  },
  tableHeaderText: {
    fontSize: compact ? 6.5 : 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#4B5563',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableHeaderCenter: {
    alignItems: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: 0.4,
    borderBottomColor: '#EEF2F7',
  },
  tableRowAlt: {
    backgroundColor: '#FCFCFD',
  },
  tableCell: {
    paddingVertical: compact ? 2.6 : 4.2,
    paddingHorizontal: compact ? 3 : 5,
    justifyContent: 'center',
    borderRightWidth: 0.4,
    borderRightColor: '#EEF2F7',
  },
  tableCellCenter: {
    alignItems: 'center',
  },
  tableCellLast: {
    borderRightWidth: 0,
  },
  // Quatre colonnes : paramètre, résultat, unité, intervalle de référence.
  colParam: { width: compact ? '36%' : '35%' },
  colResult: { width: compact ? '18%' : '17%' },
  colUnit: { width: compact ? '11%' : '11%' },
  colRef: { width: compact ? '35%' : '37%' },

  cellParam: {
    fontSize: compact ? 7.2 : 8.8,
    color: '#111827',
    fontFamily: 'Helvetica',
    lineHeight: 1.25,
  },
  cellValue: {
    fontSize: compact ? 7.6 : 9.5,
    color: '#111827',
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
  },
  cellValueHigh: {
    fontSize: compact ? 7.6 : 9.5,
    color: '#B91C1C',
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
  },
  cellValueLow: {
    fontSize: compact ? 7.6 : 9.5,
    color: '#B45309',
    fontFamily: 'Helvetica-Bold',
    textAlign: 'center',
  },
  cellValueEmpty: {
    fontSize: compact ? 7.6 : 9.5,
    color: '#9CA3AF',
    fontFamily: 'Helvetica',
    textAlign: 'center',
  },
  cellRef: {
    fontSize: compact ? 6.5 : 7.8,
    color: '#4B5563',
    fontFamily: 'Helvetica',
    textAlign: 'center',
    lineHeight: 1.25,
  },
  cellUnit: {
    fontSize: compact ? 6.5 : 7.8,
    color: '#6B7280',
    fontFamily: 'Helvetica',
    textAlign: 'center',
  },

  // Badges
  badgeNormal: {
    fontSize: compact ? 7.5 : 8,
    fontFamily: 'Helvetica-Bold',
    color: '#065F46',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
  },
  badgeHigh: {
    fontSize: compact ? 7.5 : 8,
    fontFamily: 'Helvetica-Bold',
    color: '#991B1B',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
  },
  badgeLow: {
    fontSize: compact ? 7.5 : 8,
    fontFamily: 'Helvetica-Bold',
    color: '#92400E',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
  },
  badgeCritical: {
    fontSize: compact ? 7.5 : 8,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
    backgroundColor: '#B91C1C',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
  },
  badgeUndefined: {
    fontSize: compact ? 7.5 : 8,
    fontFamily: 'Helvetica-Oblique',
    color: '#6B7280',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 2,
  },
  badgeEmpty: {
    fontSize: compact ? 7.5 : 8,
    color: '#D1D5DB',
  },

  // ── CONCLUSION PAR EXAMEN ──
  commentBlock: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FEF9C3',
    borderTopWidth: 0.5,
    borderTopColor: '#FDE68A',
    borderLeftWidth: 3,
    borderLeftColor: '#EAB308',
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  commentLabel: {
    fontSize: compact ? 8.5 : 9,
    fontFamily: 'Helvetica-Bold',
    color: '#854D0E',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  commentText: {
    fontSize: compact ? 9 : 10.5,
    color: '#422006',
    lineHeight: 1.6,
    paddingLeft: 2,
  },
  typedCommentBlock: {
    paddingHorizontal: compact ? 8 : 10,
    paddingVertical: compact ? 5 : 7,
    backgroundColor: '#FAFAFA',
    borderLeftWidth: 2,
    borderLeftColor: '#CBD5E1',
    marginTop: compact ? 4 : 6,
  },
  typedCommentLabel: {
    fontSize: compact ? 6.5 : 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  typedCommentText: {
    fontSize: compact ? 7.5 : 8.8,
    color: '#1F2937',
    lineHeight: compact ? 1.45 : 1.55,
    marginTop: 2,
  },

  // ── INTERPRÉTATION ÉLECTROPHORÈSE ──
  electroBlock: {
    marginTop: 6,
    paddingHorizontal: compact ? 8 : 10,
    paddingVertical: compact ? 6 : 8,
    backgroundColor: '#FAFAFA',
    borderLeftWidth: 2,
    borderLeftColor: '#94A3B8',
  },
  electroLabel: {
    fontSize: compact ? 6.5 : 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  electroName: {
    fontSize: compact ? 8.5 : 9.5,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
    marginTop: 2,
  },
  electroText: {
    fontSize: compact ? 7.5 : 8.5,
    color: '#4B5563',
    marginTop: 2,
    lineHeight: 1.45,
  },
  electroAdvice: {
    fontSize: compact ? 7.5 : 8.5,
    color: '#374151',
    marginTop: 3,
    lineHeight: 1.45,
  },
  electroFamily: {
    marginTop: 5,
    paddingHorizontal: compact ? 6 : 8,
    paddingVertical: compact ? 4 : 5,
    backgroundColor: '#F3F4F6',
    borderLeftWidth: 2,
    borderLeftColor: '#9CA3AF',
  },
  electroFamilyText: {
    fontSize: compact ? 7.5 : 8.5,
    color: '#374151',
    fontFamily: 'Helvetica-Bold',
    lineHeight: 1.45,
  },

  // ── WIDAL : MENTION SANS INTERPRÉTATION AUTOMATIQUE ──
  widalNotice: {
    marginTop: compact ? 4 : 5,
    paddingHorizontal: compact ? 7 : 9,
    paddingVertical: compact ? 4 : 5,
    backgroundColor: '#FAFAFA',
    borderLeftWidth: 2,
    borderLeftColor: '#CBD5E1',
  },
  widalNoticeText: {
    fontSize: compact ? 7 : 7.8,
    color: '#4B5563',
    fontFamily: 'Helvetica-Oblique',
    lineHeight: 1.45,
  },

  // ── TEXTAREA BLOCK (sous le tableau) ──
  textareaBlock: {
    paddingHorizontal: compact ? 8 : 10,
    paddingVertical: compact ? 5 : 6,
    borderLeftWidth: 2,
    borderLeftColor: '#CBD5E1',
    backgroundColor: '#FAFAFA',
    marginTop: compact ? 4 : 5,
  },
  textareaLabel: {
    fontSize: compact ? 6.5 : 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  textareaValue: {
    fontSize: compact ? 7.5 : 8.8,
    color: '#1F2937',
    lineHeight: compact ? 1.45 : 1.55,
    fontFamily: 'Helvetica',
  },

  // ── OBSERVATIONS GÉNÉRALES ──
  obsBlock: {
    marginTop: compact ? 8 : 10,
    paddingHorizontal: compact ? 8 : 10,
    paddingVertical: compact ? 6 : 8,
    backgroundColor: '#FAFAFA',
    borderLeftWidth: 2,
    borderLeftColor: '#9CA3AF',
  },
  obsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  obsLabel: {
    fontSize: compact ? 6.5 : 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  obsText: {
    fontSize: compact ? 8 : 9,
    color: '#1F2937',
    lineHeight: compact ? 1.45 : 1.55,
  },

  // ── PIED DE PAGE ──
  footer: {
    position: 'absolute',
    bottom: compact ? 14 : 20,
    left: compact ? 20 : 28,
    right: compact ? 20 : 28,
    paddingTop: compact ? 5 : 8,
    borderTopWidth: 0.8,
    borderTopColor: '#E2E8F0',
  },
  footerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: compact ? 7 : 7.5,
    color: '#9CA3AF',
    marginBottom: 3,
    fontFamily: 'Helvetica',
  },
  footerLegal: {
    fontSize: compact ? 6.2 : 6.8,
    color: '#9CA3AF',
    marginBottom: 3,
    fontFamily: 'Helvetica',
    fontStyle: 'italic',
  },
  footerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: compact ? 7 : 7.5,
    color: '#9CA3AF',
    marginBottom: 7,
    fontFamily: 'Helvetica',
  },
  signature: {
    textAlign: 'right',
    paddingRight: 5,
  },
  signatureLine: {
    width: 100,
    height: 0.5,
    backgroundColor: '#D1D5DB',
    marginLeft: 'auto',
    marginBottom: 4,
  },
  signatureLabel: {
    fontSize: compact ? 6.5 : 7,
    fontFamily: 'Helvetica',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  signatureName: {
    fontSize: compact ? 7.5 : 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#374151',
    marginTop: 1,
  },
  signatureValid: {
    fontSize: compact ? 9.5 : 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#5B46F6',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
  },

  // ── BANDEAU RÉFÉRENCE PATIENT (pages suivantes) ──
  pageRefBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#5B46F6',
  },
  pageRefText: {
    fontSize: compact ? 8.5 : 9.5,
    fontFamily: 'Helvetica',
    color: '#475569',
  },

  // ── LOGO LABORATOIRE ──
  logoImage: {
    width: compact ? 34 : 42,
    height: compact ? 34 : 42,
    objectFit: 'contain',
    marginRight: compact ? 6 : 9,
  },

  // ── COURBE ELECTROPHORÈSE ──
  curveBlock: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FAFBFC',
    borderTopWidth: 0.5,
    borderTopColor: '#E2E8F0',
  },
  curveLabel: {
    fontSize: compact ? 9 : 10,
    fontFamily: 'Helvetica-Bold',
    color: '#374151',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  curveImage: {
    width: '100%',
    // Courbe agrandie pour une lecture confortable à l'impression : l'image
    // source est au ratio 2:1, ces hauteurs remplissent presque toute la
    // largeur utile et conservent des libellés proches du corps de texte.
    height: compact ? 190 : 240,
    objectFit: 'contain',
  },
  });
};

// ──────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────

/** Affiche une date ISO au format français, sans perdre la valeur brute. */
const formatReportDate = (date: string): string => {
  if (!date) return '—';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('fr-FR');
};

/**
 * Affiche la référence réellement appliquée au patient (âge, sexe, grossesse,
 * trimestre, post-partum, profil d'électrophorèse).
 */
const formatReference = (
  param: ExamParameter,
  patient: Patient,
  examId?: string,
  values?: Record<string, any>
): string => {
  // Le profil d'électrophorèse n'a pas d'intervalle : afficher « AA (Normal) »
  // à côté d'un profil AS serait trompeur.
  if (param.id === 'ELEC_PROFIL') {
    return 'Profil qualitatif';
  }

  const ref: ReferenceRange | undefined = getEffectiveReference(
    param,
    patient,
    examId,
    values
  );
  if (!ref) return '—';
  const formatNumber = (value: number): string =>
    String(Math.round(value * 100) / 100).replace('.', ',');
  if (ref.min !== undefined && ref.max !== undefined)
    return `${formatNumber(ref.min)} – ${formatNumber(ref.max)}`;
  if (ref.min !== undefined) return `≥ ${formatNumber(ref.min)}`;
  if (ref.max !== undefined) return `≤ ${formatNumber(ref.max)}`;
  if (ref.expected) return ref.expected;
  if (ref.text) return ref.text;
  return '—';
};

// ──────────────────────────────────────────────
// COMPOSANT
// ──────────────────────────────────────────────
export const ReportPDF: React.FC<Props> = ({
  patient,
  dossier,
  settings,
  exams,
  curveDataUrl,
  format = 'A4',
}) => {
  const styles = React.useMemo(() => createStyles(format), [format]);
  const compact = format === 'A5';

  /**
   * Évaluation unique, partagée avec l'interface : une valeur sans référence
   * applicable n'est jamais présentée comme normale. À l'impression, seule
   * la couleur distingue une valeur hors intervalle ; aucun badge de statut.
   */
  const valueStyleFor = (
    val: any,
    param: ExamParameter,
    patient: Patient,
    examId: string,
    values: Record<string, any>
  ) => {
    if (val === '' || val === undefined || val === null) {
      return styles.cellValueEmpty;
    }

    const evaluation = evaluateParameterValue(val, param, patient, examId, values);
    if (evaluation.status === 'HIGH' || evaluation.status === 'CRITICAL') {
      return styles.cellValueHigh;
    }
    if (evaluation.status === 'LOW') {
      return styles.cellValueLow;
    }
    return styles.cellValue;
  };

  const dateEdition = new Date().toLocaleDateString('fr-FR');

  // ─── Helpers réutilisables ───────────────────────────────────────
  const renderLabHeader = () => (
    <View style={styles.header} fixed>
      <View style={styles.headerLeft}>
        {/* Logo du laboratoire */}
        {settings.logoUrl && settings.logoUrl.startsWith('data:image') ? (
          <Image
            src={settings.logoUrl}
            style={styles.logoImage}
            cache={false}
          />
        ) : null}
        <View style={styles.headerIdentity}>
          {settings.labName ? <Text style={styles.labName}>{settings.labName}</Text> : null}
          {settings.labCenter || settings.labAddress ? (
            <Text style={styles.labCenter}>
              {[settings.labCenter, settings.labAddress].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          <Text style={styles.labInfo}>
            {[
              settings.labPhone ? `Tél. ${settings.labPhone}` : '',
              settings.labEmail,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </View>
      <View style={styles.headerRight}>
        {settings.labAgrement ? (
          <Text style={styles.labAgrement}>N° Agrément : {settings.labAgrement}</Text>
        ) : null}
        <Text style={styles.isoBadge}>{getReportHeaderTagline(settings)}</Text>
        {settings.labWebsite ? <Text style={styles.labInfo}>{settings.labWebsite}</Text> : null}
      </View>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footer} fixed>
      <View style={styles.footerTop}>
        <Text>Dossier N° {dossier.id} · {patient.nom} {patient.prenom}</Text>
        <Text>{getReportFooterNote(settings)}</Text>
      </View>
      {getReportFooterLegal(settings) ? (
        <Text style={styles.footerLegal}>{getReportFooterLegal(settings)}</Text>
      ) : null}
      <View style={styles.footerBottom}>
        <Text>Édité le {dateEdition}</Text>
        <Text
          render={({ pageNumber, totalPages }) =>
            `Page ${pageNumber} / ${totalPages}`
          }
        />
      </View>
      <View style={styles.signature}>
        <View style={styles.signatureLine} />
        <Text style={styles.signatureLabel}>LE BIOLOGISTE RESPONSABLE</Text>
        <Text style={styles.signatureName}>
          {dossier.biologisteValidateur || settings.labBiologist || ' '}
        </Text>
      </View>
    </View>
  );

  const renderExamContent = (exam: ExamDefinition) => {
    const headerColor = CATEGORY_COLORS[exam.category] || '#475569';
    const isWidal = exam.id.includes('WIDAL');
    const isNfs = exam.id === 'EXM-NFS';

    const allParams = exam.sections.flatMap((s) => s.parameters);
    const textParams = allParams.filter((p) => p.type === 'textarea');
    const comment = getExamCommentText(dossier.resultats, exam.id);

    const nfsMode = getNfsDifferentialMode(
      dossier.examAutomates?.['EXM-NFS']
    );
    // Le modèle ne comporte que onze lignes. En 3-part, Monocytes reprend
    // MID% ; en 5-part, Granulocytes reprend NEUT%. L'objet d'origine n'est
    // jamais modifié : l'écriture reste dans les clés natives de l'automate.
    const printedResultats = isNfs
      ? buildNfsPrintResults(dossier.resultats, nfsMode)
      : dossier.resultats;

    const visibleSectionParams = exam.sections.map((section) =>
      section.parameters
        .filter((p) =>
          isPrintableReportParameter(p, printedResultats, isNfs)
        )
        .sort((left, right) =>
          isNfs
            ? getNfsPrintOrder(left.id) - getNfsPrintOrder(right.id)
            : 0
        )
    );
    const visibleSections = exam.sections
      .map((section, index) => ({
        section,
        params: visibleSectionParams[index],
      }))
      .filter(({ params }) => params.length > 0);

    const renderTableRow = (param: ExamParameter, idx: number) => {
      const val = printedResultats[param.id] ?? '';
      const refStr = formatReference(param, patient, exam.id, printedResultats);
      const valueStyle = valueStyleFor(
        val,
        param,
        patient,
        exam.id,
        printedResultats
      );
      const isEmpty = val === '' || val === undefined || val === null;
      return (
        <View
          key={param.id}
          style={[
            styles.tableRow,
            idx % 2 === 1 ? styles.tableRowAlt : undefined,
          ]}
          wrap={false}
        >
          <View style={[styles.tableCell, styles.colParam]}>
            <Text style={styles.cellParam}>
              {isNfs ? getNfsPrintLabel(param) : param.name}
            </Text>
          </View>
          <View
            style={[styles.tableCell, styles.colResult, styles.tableCellCenter]}
          >
            <Text style={valueStyle}>{isEmpty ? '—' : String(val)}</Text>
          </View>
          <View
            style={[styles.tableCell, styles.colUnit, styles.tableCellCenter]}
          >
            <Text style={styles.cellUnit}>{param.unit || '—'}</Text>
          </View>
          <View
            style={[
              styles.tableCell,
              styles.colRef,
              styles.tableCellCenter,
              styles.tableCellLast,
            ]}
          >
            <Text style={styles.cellRef}>{refStr}</Text>
          </View>
        </View>
      );
    };

    const renderTableHeader = () => (
      <View style={styles.tableHeader}>
        <View style={[styles.tableHeaderCell, styles.colParam]}>
          <Text style={styles.tableHeaderText}>Paramètre analysé</Text>
        </View>
        <View
          style={[
            styles.tableHeaderCell,
            styles.colResult,
            styles.tableHeaderCenter,
          ]}
        >
          <Text style={styles.tableHeaderText}>Résultat</Text>
        </View>
        <View
          style={[
            styles.tableHeaderCell,
            styles.colUnit,
            styles.tableHeaderCenter,
          ]}
        >
          <Text style={styles.tableHeaderText}>Unité</Text>
        </View>
        <View
          style={[
            styles.tableHeaderCell,
            styles.colRef,
            styles.tableHeaderCenter,
            styles.tableCellLast,
          ]}
        >
          <Text style={styles.tableHeaderText}>Intervalle</Text>
        </View>
      </View>
    );

    // Une seule grille par examen dans le catalogue courant. Le découpage
    // défensif ne s'active que pour un examen futur très long : l'en-tête de
    // colonnes est alors répété, sans multiplier les titres de sections.
    type TableItem =
      | { kind: 'section'; title: string }
      | { kind: 'row'; param: ExamParameter };
    const tableItems: TableItem[] = [];
    for (const { section, params } of visibleSections) {
      if (exam.sections.length > 1) {
        tableItems.push({ kind: 'section', title: section.title });
      }
      for (const param of params) {
        tableItems.push({ kind: 'row', param });
      }
    }

    const maxRowsPerTable = compact ? 12 : 16;
    const tableChunks: TableItem[][] = [];
    let currentChunk: TableItem[] = [];
    let currentRowCount = 0;
    for (const item of tableItems) {
      if (item.kind === 'row' && currentRowCount >= maxRowsPerTable) {
        tableChunks.push(currentChunk);
        currentChunk = [];
        currentRowCount = 0;
      }
      currentChunk.push(item);
      if (item.kind === 'row') currentRowCount += 1;
    }
    if (currentChunk.length > 0) tableChunks.push(currentChunk);

    const tableBlocks: React.ReactNode[] = tableChunks.map(
      (items, chunkIndex) => (
        <View
          key={`table-${exam.id}-${chunkIndex}`}
          style={[styles.tableBlock, styles.tableFrame]}
          wrap={false}
        >
          {renderTableHeader()}
          {items.map((item, itemIndex) =>
            item.kind === 'section' ? (
              <Text
                key={`section-${item.title}-${chunkIndex}`}
                style={styles.sectionTitle}
              >
                {item.title}
              </Text>
            ) : (
              renderTableRow(item.param, itemIndex)
            )
          )}
        </View>
      )
    );

    const [firstTable, ...remainingTables] = tableBlocks;

    const examHeader = (
      <View style={styles.examHeader}>
        <View style={[styles.examAccent, { backgroundColor: headerColor }]} />
        <Text style={styles.examHeaderName}>{exam.name}</Text>
        <Text style={styles.examHeaderSample}>
          {[
            dossier.examAutomates?.[exam.id],
            exam.sampleTypeDefault,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
    );

    const commentBlock = comment ? (
      <View
        style={styles.typedCommentBlock}
        wrap={comment.length < 2000 ? false : true}
      >
        <Text style={styles.typedCommentLabel}>
          {exam.id === 'EXM-NFS'
            ? 'Commentaire morphologique et biologique'
            : 'Commentaire'}
        </Text>
        <Text style={styles.typedCommentText}>{comment}</Text>
      </View>
    ) : null;

    /**
     * Bloc de conclusion d'un examen. Pour les examens courts, il est placé
     * dans le même `View wrap={false}` que le tableau : un commentaire ne peut
     * plus se retrouver seul en haut de la page suivante, séparé de ses
     * résultats. L'électrophorèse est exclue car sa courbe et son
     * interprétation peuvent déjà occuper une page à elles seules en A5.
     */
    const examExtras = (
      <>
        {/* Paramètres textes longs */}
        {textParams.map((param) => {
          const val = dossier.resultats[param.id] ?? '';
          if (!val) return null;
          return (
            <View
              key={param.id}
              style={styles.textareaBlock}
              wrap={String(val).length < 2000 ? false : true}
            >
              <Text style={styles.textareaLabel}>{param.name} — {exam.name} :</Text>
              <Text style={styles.textareaValue}>{String(val)}</Text>
            </View>
          );
        })}

        {/* Commentaire unique rattaché à cet examen. Les anciens commentaires
            typés sont fusionnés par getExamCommentText, sans perte. */}
        {commentBlock}

        {/* Courbe électrophorèse (uniquement si examen ELECTRO et courbe capturée) */}
        {exam.id.includes('ELECTRO') && curveDataUrl ? (
          <View style={styles.curveBlock} wrap={false}>
            <Text style={styles.curveLabel}>Courbe d'électrophorèse — Profil hémoglobinique</Text>
            <Image src={curveDataUrl} style={styles.curveImage} />
          </View>
        ) : null}

        {/* Interprétation électrophorèse */}
        {exam.id.includes('ELECTRO') && (() => {
          const profilStr = String(dossier.resultats['ELEC_PROFIL'] || 'AUTRE');
          if (profilStr === 'AUTRE' || profilStr === '') return null;
          const interp = interpretElectroHb(profilStr, {
            age: patient.age || 30,
            sexe: patient.sexe as 'M'|'F' || 'M'
          });
          return (
            <View wrap={false} style={styles.electroBlock}>
              <Text style={styles.electroLabel}>
                Interprétation électrophorèse
              </Text>
              <Text style={styles.electroName}>{interp.nomClinique}</Text>
              <Text style={styles.electroText}>{interp.details}</Text>

              {interp.conseil && (
                <Text style={styles.electroAdvice}>
                  Conseil : {interp.conseil}
                </Text>
              )}

              {interp.conseilFamilial && (
                <View style={styles.electroFamily}>
                  <Text style={styles.electroFamilyText}>
                    {interp.conseilFamilial}
                  </Text>
                </View>
              )}
            </View>
          );
        })()}
      </>
    );

    const keepExtrasWithTable =
      remainingTables.length === 0 && !exam.id.includes('ELECTRO');

    return (
      <View key={exam.id} style={styles.examBlock}>
        <>
          {/* L'en-tête, le premier tableau et — pour les examens courts — la
              mention et le commentaire restent solidaires. La mention Widal
              reste sous son tableau, comme les autres interprétations, mais
              dans le même bloc : elle ne peut plus être orpheline. */}
          <View wrap={false}>
            {examHeader}
            {firstTable}
            {isWidal ? (
              <View style={styles.widalNotice}>
                <Text style={styles.widalNoticeText}>{WIDAL_REPORT_NOTICE}</Text>
              </View>
            ) : null}
            {keepExtrasWithTable ? examExtras : null}
          </View>
          {remainingTables}
          {!keepExtrasWithTable ? examExtras : null}
        </>
      </View>
    );
  };

  return (
    <Document>
      <Page size={format} style={styles.page} wrap>
        {renderLabHeader()}

        {/* Titre du compte rendu */}
        <View style={styles.reportTitleBox} wrap={false}>
          <Text style={styles.reportTitle}>
            {getReportHeaderTitle(settings)}
          </Text>
          <Text style={styles.reportSubtitle}>
            Dossier N° {dossier.id} · Prélèvement du{' '}
            {formatReportDate(dossier.date)}
          </Text>
        </View>

        {/* Patient */}
        <View style={styles.patientBlock} wrap={false}>
          <View style={styles.patientCol}>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>PATIENT : </Text>
              <Text style={styles.patientValue}>{patient.nom} {patient.prenom}</Text>
            </Text>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>IDENTIFIANT : </Text>
              <Text style={styles.patientValue}>{patient.id}</Text>
            </Text>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>ÂGE / SEXE : </Text>
              <Text style={styles.patientValue}>
                {patient.age} ans · {patient.sexe === 'F' ? 'Féminin' : 'Masculin'}
              </Text>
            </Text>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>TÉLÉPHONE : </Text>
              <Text style={styles.patientValue}>{patient.telephone}</Text>
            </Text>
          </View>
          <View style={styles.patientCol}>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>PRESCRIPTEUR : </Text>
              <Text style={styles.patientValue}>{dossier.prescripteur}</Text>
            </Text>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>SERVICE : </Text>
              <Text style={styles.patientValue}>{dossier.service}</Text>
            </Text>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>PRÉLÈVEMENT LE : </Text>
              <Text style={styles.patientValue}>
                {formatReportDate(dossier.date)}
              </Text>
            </Text>
            <Text style={styles.patientLine}>
              <Text style={styles.patientLabel}>ÉCHANTILLON : </Text>
              <Text style={styles.patientValue}>{dossier.sampleType}</Text>
            </Text>
          </View>
        </View>

        {/* Tous les examens dans un flux continu : react-pdf crée les pages
            suivantes et répète l'en-tête/pied fixes. Chaque tableau, commentaire
            et bloc d'interprétation est insécable. */}
        {exams.map((exam) => (
          <React.Fragment key={exam.id}>
            {renderExamContent(exam)}
          </React.Fragment>
        ))}

        {dossier.observations && dossier.observations.trim() ? (
          <View
            style={styles.obsBlock}
            wrap={dossier.observations.length < 2000 ? false : true}
          >
            <View style={styles.obsHeader}>
              <Text style={styles.obsLabel}>OBSERVATIONS GÉNÉRALES DU DOSSIER</Text>
            </View>
            <Text style={styles.obsText}>{dossier.observations}</Text>
          </View>
        ) : null}

        {renderFooter()}
      </Page>
    </Document>
  );
};