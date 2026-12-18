import React from 'react';
import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';
import {
  DossierReport,
  ExamDefinition,
  ExamParameter,
  LabSettings,
  Patient,
} from '../../types';
import {
  evaluateParameterValue,
  interpretElectroHb,
  ValueStatus,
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
import {
  buildAgeReferenceNote,
  FICHE_AGE_BANDS,
  FICHE_AGE_BAND_LABELS,
  FicheAgeBand,
  FicheReferenceCell,
  formatReferenceRange,
  getFicheReferenceCells,
  getPatientAgeBand,
  isGeneralReferenceFallback,
  isMergedGeneralReference,
  isProfileBasedExam,
} from '../../utils/ficheReferences';

Font.registerHyphenationCallback((word) => [word]);

interface Props {
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  exams: ExamDefinition[];
  curveDataUrl?: string;
}

const PAGE_WIDTH = 841.89;
const PAGE_HEIGHT = 595.28;
const SHEET_WIDTH = 419.53;
const SHEET_HEIGHT = 595.28;

const CATEGORY_COLORS: Record<string, string> = {
  Hématologie: '#DC2626',
  Biochimie: '#059669',
  Sérologie: '#CA8A04',
  Parasitologie: '#EA580C',
  Hormonologie: '#DB2777',
  Microbiologie: '#0891B2',
  'Immuno-Hémostase': '#7C3AED',
  Autre: '#475569',
};

const styles = StyleSheet.create({
  page: {
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  sheet: {
    width: SHEET_WIDTH,
    height: SHEET_HEIGHT,
    paddingTop: 14,
    paddingBottom: 12,
    paddingLeft: 16,
    paddingRight: 16,
    flexDirection: 'column',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  sheetBody: {
    flex: 1,
  },
  cutLine: {
    position: 'absolute',
    left: PAGE_WIDTH / 2 - 0.35,
    top: 0,
    height: PAGE_HEIGHT,
    width: 0.7,
    borderLeftWidth: 0.7,
    borderLeftColor: '#94A3B8',
    borderStyle: 'dashed',
  },
  cropMark: {
    position: 'absolute',
    left: PAGE_WIDTH / 2 - 6,
    width: 12,
    height: 0.8,
    backgroundColor: '#64748B',
  },
  cropMarkTop: { top: 0 },
  cropMarkBottom: { bottom: 0 },

  // ── En-tête minimal : centre, logo, coordonnées, code patient/dossier ──
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: '#5B46F6',
  },
  headerLeft: {
    flexDirection: 'row',
    flex: 1,
    paddingRight: 8,
  },
  logo: {
    width: 32,
    height: 32,
    objectFit: 'contain',
    marginRight: 6,
  },
  labText: { flex: 1 },
  labName: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#1F2937',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  labCenter: {
    fontSize: 6.6,
    fontFamily: 'Helvetica-Bold',
    color: '#5B46F6',
    marginTop: 1,
  },
  labInfo: {
    fontSize: 5.1,
    color: '#6B7280',
    marginTop: 1,
    lineHeight: 1.3,
  },
  headerRight: { width: 94 },
  idBox: {
    borderWidth: 0.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 3,
    paddingVertical: 1.5,
    marginBottom: 2,
    backgroundColor: '#F8FAFC',
  },
  idLabel: {
    fontSize: 4.4,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  idValue: {
    fontSize: 6.4,
    fontFamily: 'Courier-Bold',
    color: '#1F2937',
  },

  reportTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 5,
    marginBottom: 3,
  },
  reportTitle: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#1F2937',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  editionText: {
    fontSize: 5,
    color: '#6B7280',
  },

  patientBlock: {
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 2,
    borderLeftColor: '#5B46F6',
    paddingHorizontal: 5,
    paddingVertical: 3,
    marginBottom: 4,
  },
  patientLine: {
    fontSize: 6.1,
    color: '#1F2937',
    lineHeight: 1.35,
  },
  patientLabel: {
    fontSize: 5.3,
    color: '#64748B',
  },
  patientName: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.8,
  },

  examHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingVertical: 3.5,
    marginBottom: 3,
    borderTopWidth: 1,
    borderBottomWidth: 0.6,
    borderBottomColor: '#E5E7EB',
  },
  examAccent: {
    width: 2.5,
    height: 10,
    marginRight: 5,
  },
  examName: {
    fontSize: 7.1,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    flex: 1,
    paddingRight: 6,
  },
  examMeta: {
    fontSize: 5,
    color: '#6B7280',
    fontFamily: 'Helvetica',
    textAlign: 'right',
    maxWidth: 170,
  },

  // ── Tableau : PARAMÈTRES | RÉSULTATS | VALEURS NORMALES ──
  table: {
    borderWidth: 0.5,
    borderColor: '#CBD5E1',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#EEF2FF',
    borderBottomWidth: 0.5,
    borderBottomColor: '#CBD5E1',
  },
  paramHeader: {
    width: '38%',
    paddingHorizontal: 3,
    paddingVertical: 2,
    fontSize: 5.2,
    fontFamily: 'Helvetica-Bold',
    color: '#3730A3',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    borderRightWidth: 0.3,
    borderRightColor: '#C7D2FE',
  },
  paramHeaderSparse: {
    fontSize: 6.2,
    paddingVertical: 3,
  },
  resultHeader: {
    width: '19%',
    paddingHorizontal: 3,
    paddingVertical: 2,
    fontSize: 5.2,
    fontFamily: 'Helvetica-Bold',
    color: '#3730A3',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    textAlign: 'right',
  },
  resultHeaderSparse: {
    fontSize: 6.2,
    paddingVertical: 3,
  },
  normHeader: {
    width: '43%',
    borderLeftWidth: 0.5,
    borderLeftColor: '#CBD5E1',
  },
  normHeaderTitle: {
    fontSize: 5.2,
    fontFamily: 'Helvetica-Bold',
    color: '#3730A3',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    textAlign: 'center',
    paddingTop: 1.5,
  },
  normHeaderTitleSparse: {
    fontSize: 6.2,
    paddingTop: 2.5,
  },
  ageHeaderRow: {
    flexDirection: 'row',
    borderTopWidth: 0.3,
    borderTopColor: '#C7D2FE',
  },
  ageHeaderCell: {
    width: '33.333%',
    paddingVertical: 1,
    fontSize: 4.7,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textAlign: 'center',
    borderLeftWidth: 0.3,
    borderLeftColor: '#E2E8F0',
  },
  ageHeaderCellSparse: {
    fontSize: 5.6,
    paddingVertical: 2,
  },
  ageHeaderCellActive: {
    backgroundColor: '#5B46F6',
    color: '#FFFFFF',
  },
  profileHeaderRow: {
    borderTopWidth: 0.3,
    borderTopColor: '#C7D2FE',
  },
  profileHeaderText: {
    paddingVertical: 1,
    fontSize: 4.7,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textAlign: 'center',
  },
  sectionRow: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 4,
    paddingVertical: 0.7,
    borderBottomWidth: 0.3,
    borderBottomColor: '#CBD5E1',
  },
  sectionText: {
    fontSize: 4.5,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 0.3,
    borderBottomColor: '#E2E8F0',
    alignItems: 'stretch',
  },
  rowAlt: { backgroundColor: '#FAFBFC' },
  paramCell: {
    width: '38%',
    paddingHorizontal: 3,
    justifyContent: 'center',
    borderRightWidth: 0.3,
    borderRightColor: '#E2E8F0',
  },
  paramText: {
    fontSize: 6.1,
    color: '#1F2937',
    lineHeight: 1.15,
  },
  paramUnit: {
    fontSize: 4.9,
    color: '#64748B',
  },
  resultCell: {
    width: '19%',
    paddingHorizontal: 3,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  resultValue: {
    fontSize: 7,
    fontFamily: 'Courier-Bold',
    color: '#1F2937',
    textAlign: 'right',
    lineHeight: 1.1,
  },
  resultValueHigh: { color: '#991B1B' },
  resultValueLow: { color: '#92400E' },
  resultValueEmpty: { color: '#D1D5DB', fontFamily: 'Courier' },
  normGroup: {
    width: '43%',
    flexDirection: 'row',
    borderLeftWidth: 0.5,
    borderLeftColor: '#E2E8F0',
  },
  normCell: {
    width: '33.333%',
    paddingHorizontal: 1.5,
    justifyContent: 'center',
    borderLeftWidth: 0.3,
    borderLeftColor: '#E2E8F0',
  },
  normCellActive: { backgroundColor: '#F5F3FF' },
  normMergedCell: {
    width: '100%',
    paddingHorizontal: 3,
    justifyContent: 'center',
  },
  normText: {
    fontSize: 5.2,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 1.2,
  },
  normTextActive: {
    color: '#3730A3',
    fontFamily: 'Helvetica-Bold',
  },
  normTextMuted: { color: '#9CA3AF' },
  profileNormCell: {
    width: '43%',
    paddingHorizontal: 3,
    justifyContent: 'center',
    alignItems: 'center',
    borderLeftWidth: 0.5,
    borderLeftColor: '#E2E8F0',
  },

  ageNote: {
    fontSize: 4.4,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 1.3,
  },

  // ── Commentaires et observations ──
  commentBlock: {
    marginTop: 3,
    paddingHorizontal: 4,
    paddingVertical: 2.5,
    backgroundColor: '#FAFAFA',
    borderLeftWidth: 2,
    borderLeftColor: '#CBD5E1',
  },
  commentLabel: {
    fontSize: 4.8,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 1,
  },
  commentText: {
    fontSize: 5.3,
    color: '#1F2937',
    lineHeight: 1.3,
  },
  textareaBlock: {
    marginTop: 3,
    paddingHorizontal: 4,
    paddingVertical: 2.5,
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 2,
    borderLeftColor: '#94A3B8',
  },
  textareaLabel: {
    fontSize: 4.8,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 1,
  },
  textareaText: {
    fontSize: 5.3,
    color: '#1F2937',
    lineHeight: 1.3,
  },
  noticeBlock: {
    marginTop: 2,
    paddingHorizontal: 4,
    paddingVertical: 2,
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 2,
    borderLeftColor: '#94A3B8',
  },
  noticeText: {
    fontSize: 4.8,
    color: '#475569',
    fontFamily: 'Helvetica-Oblique',
    lineHeight: 1.3,
  },

  // ── Électrophorèse ──
  curveBlock: {
    marginTop: 3,
    padding: 3,
    backgroundColor: '#FAFBFC',
    borderTopWidth: 0.3,
    borderTopColor: '#E2E8F0',
  },
  curveLabel: {
    fontSize: 4.8,
    fontFamily: 'Helvetica-Bold',
    color: '#374151',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 1,
  },
  curveImage: {
    width: '100%',
    height: 116,
    objectFit: 'contain',
  },
  interpBlock: {
    marginTop: 3,
    padding: 3,
    backgroundColor: '#FAFAFA',
    borderLeftWidth: 2,
    borderLeftColor: '#94A3B8',
  },
  interpLabel: {
    fontSize: 4.8,
    fontFamily: 'Helvetica-Bold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  interpName: {
    fontSize: 5.9,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
    marginTop: 1,
  },
  interpText: {
    fontSize: 5,
    color: '#4B5563',
    marginTop: 1,
    lineHeight: 1.3,
  },
  interpAdvice: {
    fontSize: 4.9,
    color: '#374151',
    marginTop: 1,
    lineHeight: 1.3,
  },
  interpFamily: {
    marginTop: 2,
    paddingHorizontal: 3,
    paddingVertical: 1.5,
    backgroundColor: '#F3F4F6',
    borderLeftWidth: 1.5,
    borderLeftColor: '#9CA3AF',
  },
  interpFamilyText: {
    fontSize: 4.8,
    color: '#374151',
    fontFamily: 'Helvetica-Bold',
  },

  observationsBlock: {
    marginTop: 6,
    padding: 5,
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 2,
    borderLeftColor: '#475569',
  },
  observationsLabel: {
    fontSize: 5.2,
    fontFamily: 'Helvetica-Bold',
    color: '#374151',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  observationsText: {
    fontSize: 6,
    color: '#1F2937',
    lineHeight: 1.4,
  },

  footer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    paddingTop: 2.5,
    borderTopWidth: 0.5,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  footerLeft: { flex: 1, paddingRight: 8 },
  footerText: {
    fontSize: 4.6,
    color: '#6B7280',
    lineHeight: 1.35,
  },
  footerPage: {
    fontSize: 4.9,
    fontFamily: 'Helvetica-Bold',
    color: '#5B46F6',
  },
  signature: { width: 118, alignItems: 'flex-end' },
  signatureLine: {
    width: 100,
    height: 0.5,
    backgroundColor: '#CBD5E1',
    marginBottom: 1.5,
  },
  signatureLabel: {
    fontSize: 4.3,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  signatureName: {
    fontSize: 5,
    fontFamily: 'Helvetica-Bold',
    color: '#1F2937',
  },
});

interface PreparedRow {
  param: ExamParameter;
  raw: string | number | undefined;
  isEmpty: boolean;
  status: ValueStatus | null;
  cells: Record<FicheAgeBand, FicheReferenceCell>;
}

interface PreparedSection {
  title: string;
  rows: PreparedRow[];
}

function prepareRow(
  param: ExamParameter,
  exam: ExamDefinition,
  patient: Patient,
  dossier: DossierReport,
  suppressInterpretation: boolean,
  resultats: Record<string, any> = dossier.resultats
): PreparedRow {
  const raw = resultats[param.id];
  const isEmpty = raw === undefined || raw === null || raw === '';
  const status =
    isEmpty || suppressInterpretation
      ? null
      : evaluateParameterValue(
          raw,
          param,
          patient,
          exam.id,
          resultats
        ).status;

  return {
    param,
    raw,
    isEmpty,
    status,
    cells: getFicheReferenceCells(param, patient, exam.id, resultats),
  };
}

const formatDate = (date: string): string => {
  if (!date) return '—';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('fr-FR');
};

const displayValue = (value: string | number | undefined): string => {
  if (value === undefined || value === null || value === '') return '—';
  return String(value);
};

const FicheHeader: React.FC<{
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
}> = ({ patient, dossier, settings }) => (
  <>
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {settings.logoUrl && settings.logoUrl.startsWith('data:image') ? (
          <Image src={settings.logoUrl} style={styles.logo} cache={false} />
        ) : null}
        <View style={styles.labText}>
          <Text style={styles.labName}>
            {settings.labName || settings.labCenter || 'Laboratoire'}
          </Text>
          {settings.labCenter ? (
            <Text style={styles.labCenter}>{settings.labCenter}</Text>
          ) : null}
          <Text style={styles.labInfo}>{getReportHeaderTagline(settings)}</Text>
          {settings.labAddress ? (
            <Text style={styles.labInfo}>{settings.labAddress}</Text>
          ) : null}
          <Text style={styles.labInfo}>
            {[
              settings.labPhone,
              settings.labEmail,
              settings.labWebsite,
            ]
              .filter(Boolean)
              .join(' · ') || ' '}
          </Text>
          {settings.labAgrement ? (
            <Text style={styles.labInfo}>
              N° Agrément : {settings.labAgrement}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.headerRight}>
        <View style={styles.idBox}>
          <Text style={styles.idLabel}>CODE PATIENT</Text>
          <Text style={styles.idValue}>{patient.id || '—'}</Text>
        </View>
        <View style={styles.idBox}>
          <Text style={styles.idLabel}>DOSSIER</Text>
          <Text style={styles.idValue}>{dossier.id || '—'}</Text>
        </View>
      </View>
    </View>

    <View style={styles.reportTitleRow}>
      <Text style={styles.reportTitle}>{getReportHeaderTitle(settings)}</Text>
      <Text style={styles.editionText}>
        Édité le {new Date().toLocaleDateString('fr-FR')}
      </Text>
    </View>

    <View style={styles.patientBlock}>
      <Text style={styles.patientLine}>
        <Text style={styles.patientLabel}>PATIENT : </Text>
        <Text style={styles.patientName}>
          {patient.nom} {patient.prenom}
        </Text>
        {'  ·  '}
        {patient.age} an{patient.age > 1 ? 's' : ''} ·{' '}
        {patient.sexe === 'F' ? 'Féminin' : 'Masculin'}
      </Text>
      <Text style={styles.patientLine}>
        <Text style={styles.patientLabel}>PRÉLÈVEMENT : </Text>
        {formatDate(dossier.date)}
        {dossier.heurePrelevement ? ` à ${dossier.heurePrelevement}` : ''}
        {'  ·  '}
        <Text style={styles.patientLabel}>PRESCRIPTEUR : </Text>
        {dossier.prescripteur || '—'}
        {'  ·  '}
        <Text style={styles.patientLabel}>SERVICE : </Text>
        {dossier.service || '—'}
      </Text>
    </View>
  </>
);

const FicheFooter: React.FC<{
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  index: number;
  total: number;
}> = ({ patient, dossier, settings, index, total }) => {
  const biologiste =
    dossier.biologisteValidateur || settings.labBiologist || '—';
  return (
    <View style={styles.footer}>
      <View style={styles.footerRow}>
        <View style={styles.footerLeft}>
          <Text style={styles.footerText}>
            Dossier N° {dossier.id} · {patient.nom} {patient.prenom} · Édité le{' '}
            {new Date().toLocaleDateString('fr-FR')}
          </Text>
          <Text style={styles.footerText}>
            {getReportFooterNote(settings)} ·{' '}
            <Text style={styles.footerPage}>
              Fiche {index + 1} / {total}
            </Text>
          </Text>
          {getReportFooterLegal(settings) ? (
            <Text style={styles.footerText}>{getReportFooterLegal(settings)}</Text>
          ) : null}
        </View>
        <View style={styles.signature}>
          <View style={styles.signatureLine} />
          <Text style={styles.signatureLabel}>Le biologiste responsable</Text>
          <Text style={styles.signatureName}>{biologiste}</Text>
        </View>
      </View>
    </View>
  );
};

const TableHeader: React.FC<{
  profileBased: boolean;
  activeBand: FicheAgeBand;
  sparse: boolean;
}> = ({ profileBased, activeBand, sparse }) => (
  <View style={styles.tableHeader}>
    <Text
      style={[styles.paramHeader, sparse ? styles.paramHeaderSparse : undefined]}
    >
      Paramètres
    </Text>
    <Text
      style={[
        styles.resultHeader,
        sparse ? styles.resultHeaderSparse : undefined,
      ]}
    >
      Résultats
    </Text>
    <View style={styles.normHeader}>
      <Text
        style={[
          styles.normHeaderTitle,
          sparse ? styles.normHeaderTitleSparse : undefined,
        ]}
      >
        Valeurs normales
      </Text>
      {profileBased ? (
        <View style={styles.profileHeaderRow}>
          <Text style={styles.profileHeaderText}>Profil hémoglobinique</Text>
        </View>
      ) : (
        <View style={styles.ageHeaderRow}>
          {FICHE_AGE_BANDS.map((band) => (
            <Text
              key={band}
              style={[
                styles.ageHeaderCell,
                sparse ? styles.ageHeaderCellSparse : undefined,
                band === activeBand ? styles.ageHeaderCellActive : undefined,
              ]}
            >
              {FICHE_AGE_BAND_LABELS[band]}
            </Text>
          ))}
        </View>
      )}
    </View>
  </View>
);

const TableRow: React.FC<{
  row: PreparedRow;
  index: number;
  profileBased: boolean;
  activeBand: FicheAgeBand;
  rowPadding: number;
  paramFontSize: number;
  valueFontSize: number;
  normFontSize: number;
}> = ({
  row,
  index,
  profileBased,
  activeBand,
  rowPadding,
  paramFontSize,
  valueFontSize,
  normFontSize,
}) => {
  const { param, raw, isEmpty, status, cells } = row;
  const displayName = getNfsPrintLabel(param);
  const mergedNorm = isMergedGeneralReference(cells);
  const mergedNormText = formatReferenceRange(cells.adult.reference);
  const valueStyle =
    status === 'HIGH' || status === 'CRITICAL'
      ? styles.resultValueHigh
      : status === 'LOW'
      ? styles.resultValueLow
      : isEmpty
      ? styles.resultValueEmpty
      : undefined;

  const renderNormCell = (band: FicheAgeBand) => {
    const cell = cells[band];
    const generalFallback = isGeneralReferenceFallback(cell, band);
    const text = formatReferenceRange(cell.reference);
    return (
      <View
        key={band}
        style={[
          styles.normCell,
          band === activeBand ? styles.normCellActive : undefined,
        ]}
      >
        <Text
          style={[
            styles.normText,
            { fontSize: normFontSize },
            band === activeBand ? styles.normTextActive : undefined,
            text === '—' ? styles.normTextMuted : undefined,
          ]}
        >
          {text}
          {generalFallback ? ' *' : ''}
        </Text>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.row,
        index % 2 === 1 ? styles.rowAlt : undefined,
      ]}
    >
      <View style={[styles.paramCell, { paddingVertical: rowPadding }]}>
        <Text style={[styles.paramText, { fontSize: paramFontSize }]}>
          {displayName}
          {param.unit && param.unit !== '—' ? (
            <Text style={[styles.paramUnit, { fontSize: paramFontSize - 1.3 }]}>
              {'  '}
              {param.unit}
            </Text>
          ) : null}
        </Text>
      </View>

      <View style={[styles.resultCell, { paddingVertical: rowPadding }]}>
        <Text
          style={[
            styles.resultValue,
            { fontSize: valueFontSize },
            valueStyle,
          ]}
        >
          {displayValue(raw)}
        </Text>
      </View>

      {profileBased ? (
        <View style={[styles.profileNormCell, { paddingVertical: rowPadding }]}>
          <Text
            style={[
              styles.normText,
              { fontSize: normFontSize },
              param.id === 'ELEC_PROFIL'
                ? styles.normTextActive
                : undefined,
            ]}
          >
            {param.id === 'ELEC_PROFIL' ? 'Profil qualitatif' : 'Selon profil'}
          </Text>
        </View>
      ) : (
        <View style={styles.normGroup}>
          {mergedNorm ? (
            <View style={[styles.normMergedCell, { paddingVertical: rowPadding }]}>
              <Text style={[styles.normText, { fontSize: normFontSize }]}>
                {mergedNormText}
              </Text>
            </View>
          ) : (
            FICHE_AGE_BANDS.map(renderNormCell)
          )}
        </View>
      )}
    </View>
  );
};

const ExamSheet: React.FC<{
  exam: ExamDefinition;
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  curveDataUrl?: string;
  index: number;
  total: number;
}> = ({ exam, patient, dossier, settings, curveDataUrl, index, total }) => {
  const isNfs = exam.id === 'EXM-NFS';
  const isWidal = exam.id.includes('WIDAL');
  const profileBased = isProfileBasedExam(exam.id);
  const nfsMode = getNfsDifferentialMode(
    dossier.examAutomates?.['EXM-NFS']
  );
  // En 3-part, la ligne Monocytes reprend MID% ; en 5-part, la ligne
  // Granulocytes reprend NEUT%. Les résultats stockés restent inchangés.
  const printedResultats = isNfs
    ? buildNfsPrintResults(dossier.resultats, nfsMode)
    : dossier.resultats;
  const activeBand = getPatientAgeBand(patient.age);

  const visibleSections: PreparedSection[] = exam.sections
    .map((section) => ({
      title: section.title,
      rows: section.parameters
        .filter((param) =>
          isPrintableReportParameter(param, printedResultats, isNfs)
        )
        .map((param) =>
          prepareRow(param, exam, patient, dossier, isWidal, printedResultats)
        )
        .sort((left, right) =>
          isNfs
            ? getNfsPrintOrder(left.param.id) -
              getNfsPrintOrder(right.param.id)
            : 0
        ),
    }))
    .filter((section) => section.rows.length > 0);

  const textParams = exam.sections
    .flatMap((section) => section.parameters)
    .filter((param) => param.type === 'textarea')
    .map((param) => ({
      param,
      value: dossier.resultats[param.id],
    }))
    .filter(
      ({ value }) => value !== undefined && value !== null && value !== ''
    );

  const comment = getExamCommentText(dossier.resultats, exam.id);
  const rowCount = visibleSections.reduce(
    (count, section) => count + section.rows.length,
    0
  );
  const hasLongText = textParams.some(
    ({ value }) => String(value).length > 240
  );
  const dense =
    rowCount > 18 ||
    comment.length > 500 ||
    hasLongText ||
    Boolean(curveDataUrl && profileBased);
  // Fiche aérée : peu de lignes et commentaire court. On augmente les corps
  // plutôt que de laisser une page à moitié vide avec un texte minuscule.
  const sparse = !dense && rowCount <= 14;

  const rowPadding = dense ? 0.7 : sparse ? 3.5 : 1.3;
  const paramFontSize = dense ? 5.5 : sparse ? 7.2 : 6.1;
  const valueFontSize = dense ? 6.4 : sparse ? 9 : 7;
  const normFontSize = dense ? 4.9 : sparse ? 6.3 : 5.2;
  const sectionFontSize = dense ? 4.3 : sparse ? 5.2 : 4.5;
  const commentFontSize =
    comment.length > 1200
      ? 4.2
      : comment.length > 600
      ? 4.7
      : dense
      ? 5
      : sparse
      ? 5.8
      : 5.3;

  const hasGeneralFallback = visibleSections.some((section) =>
    section.rows.some(
      (row) =>
        !isMergedGeneralReference(row.cells) &&
        FICHE_AGE_BANDS.some((band) =>
          isGeneralReferenceFallback(row.cells[band], band)
        )
    )
  );

  const headerColor = CATEGORY_COLORS[exam.category] || '#475569';
  const automate = dossier.examAutomates?.[exam.id];
  const meta = [automate, exam.sampleTypeDefault].filter(Boolean).join(' · ');

  return (
    <View style={styles.sheet} wrap={false}>
      <View style={styles.sheetBody}>
        <FicheHeader patient={patient} dossier={dossier} settings={settings} />

        <View style={[styles.examHeader, { borderTopColor: headerColor }]}>
          <View style={[styles.examAccent, { backgroundColor: headerColor }]} />
          <Text style={styles.examName}>{exam.name}</Text>
          {meta ? <Text style={styles.examMeta}>{meta}</Text> : null}
        </View>

        {visibleSections.length > 0 ? (
          <View style={styles.table}>
            <TableHeader
              profileBased={profileBased}
              activeBand={activeBand}
              sparse={sparse}
            />
            {visibleSections.map((section) => (
              <React.Fragment key={section.title}>
                {visibleSections.length > 1 && !isNfs ? (
                  <View style={styles.sectionRow}>
                    <Text
                      style={[
                        styles.sectionText,
                        { fontSize: sectionFontSize },
                      ]}
                    >
                      {section.title}
                    </Text>
                  </View>
                ) : null}
                {section.rows.map((row, rowIndex) => (
                  <TableRow
                    key={row.param.id}
                    row={row}
                    index={rowIndex}
                    profileBased={profileBased}
                    activeBand={activeBand}
                    rowPadding={rowPadding}
                    paramFontSize={paramFontSize}
                    valueFontSize={valueFontSize}
                    normFontSize={normFontSize}
                  />
                ))}
              </React.Fragment>
            ))}
          </View>
        ) : null}

        {!profileBased ? (
          <Text
            style={[
              styles.ageNote,
              sparse ? { fontSize: 5.2 } : undefined,
            ]}
          >
            {buildAgeReferenceNote(patient, hasGeneralFallback)}
          </Text>
        ) : null}

        {isWidal ? (
          <View style={styles.noticeBlock}>
            <Text style={styles.noticeText}>{WIDAL_REPORT_NOTICE}</Text>
          </View>
        ) : null}

        {textParams.map(({ param, value }) => (
          <View key={param.id} style={styles.textareaBlock}>
            <Text style={styles.textareaLabel}>{param.name}</Text>
            <Text style={styles.textareaText}>{String(value)}</Text>
          </View>
        ))}

        {comment ? (
          <View style={styles.commentBlock}>
            <Text
              style={[
                styles.commentLabel,
                sparse ? { fontSize: 5.4 } : undefined,
              ]}
            >
              {isNfs
                ? 'Commentaire morphologique et biologique'
                : 'Commentaire'}
            </Text>
            <Text style={[styles.commentText, { fontSize: commentFontSize }]}>
              {comment}
            </Text>
          </View>
        ) : null}

        {exam.id.includes('ELECTRO') && curveDataUrl ? (
          <View style={styles.curveBlock}>
            <Text style={styles.curveLabel}>
              Courbe d’électrophorèse — profil hémoglobinique
            </Text>
            <Image src={curveDataUrl} style={styles.curveImage} />
          </View>
        ) : null}

        {exam.id.includes('ELECTRO') &&
        (() => {
          const profil = String(dossier.resultats['ELEC_PROFIL'] || 'AUTRE');
          if (!profil || profil === 'AUTRE') return null;
          const interp = interpretElectroHb(profil, {
            age: patient.age || 30,
            sexe: patient.sexe,
          });
          return (
            <View style={styles.interpBlock}>
              <Text style={styles.interpLabel}>
                Interprétation électrophorèse
              </Text>
              <Text style={styles.interpName}>{interp.nomClinique}</Text>
              <Text style={styles.interpText}>{interp.details}</Text>
              {interp.conseil ? (
                <Text style={styles.interpAdvice}>
                  Conseil : {interp.conseil}
                </Text>
              ) : null}
              {interp.conseilFamilial ? (
                <View style={styles.interpFamily}>
                  <Text style={styles.interpFamilyText}>
                    {interp.conseilFamilial}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })()}
      </View>

      <FicheFooter
        patient={patient}
        dossier={dossier}
        settings={settings}
        index={index}
        total={total}
      />
    </View>
  );
};

const ObservationsSheet: React.FC<{
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  index: number;
  total: number;
}> = ({ patient, dossier, settings, index, total }) => (
  <View style={styles.sheet} wrap={false}>
    <View style={styles.sheetBody}>
      <FicheHeader patient={patient} dossier={dossier} settings={settings} />
      <View
        style={[styles.examHeader, { borderTopColor: CATEGORY_COLORS.Autre }]}
      >
        <View
          style={[
            styles.examAccent,
            { backgroundColor: CATEGORY_COLORS.Autre },
          ]}
        />
        <Text style={styles.examName}>Observations générales du dossier</Text>
      </View>
      <View style={styles.observationsBlock}>
        <Text style={styles.observationsLabel}>Observations</Text>
        <Text style={styles.observationsText}>{dossier.observations}</Text>
      </View>
    </View>
    <FicheFooter
      patient={patient}
      dossier={dossier}
      settings={settings}
      index={index}
      total={total}
    />
  </View>
);

const EmptySheet: React.FC<{
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  index: number;
  total: number;
}> = ({ patient, dossier, settings, index, total }) => (
  <View style={styles.sheet} wrap={false}>
    <View style={styles.sheetBody}>
      <FicheHeader patient={patient} dossier={dossier} settings={settings} />
      <View
        style={[styles.examHeader, { borderTopColor: CATEGORY_COLORS.Autre }]}
      >
        <View
          style={[
            styles.examAccent,
            { backgroundColor: CATEGORY_COLORS.Autre },
          ]}
        />
        <Text style={styles.examName}>Aucun examen à imprimer</Text>
      </View>
      <Text style={styles.ageNote}>
        Ce dossier ne contient aucun examen validé ou inclus dans le compte
        rendu.
      </Text>
    </View>
    <FicheFooter
      patient={patient}
      dossier={dossier}
      settings={settings}
      index={index}
      total={total}
    />
  </View>
);

export const ReportSheetsPDF: React.FC<Props> = ({
  patient,
  dossier,
  settings,
  exams,
  curveDataUrl,
}) => {
  const hasObservations = Boolean(
    dossier.observations && dossier.observations.trim()
  );
  const totalSheets = Math.max(exams.length + (hasObservations ? 1 : 0), 1);

  const sheets: React.ReactNode[] = exams.map((exam, index) => (
    <ExamSheet
      key={exam.id}
      exam={exam}
      patient={patient}
      dossier={dossier}
      settings={settings}
      curveDataUrl={curveDataUrl}
      index={index}
      total={totalSheets}
    />
  ));

  if (hasObservations) {
    sheets.push(
      <ObservationsSheet
        key="observations"
        patient={patient}
        dossier={dossier}
        settings={settings}
        index={sheets.length}
        total={totalSheets}
      />
    );
  }

  if (sheets.length === 0) {
    sheets.push(
      <EmptySheet
        key="empty"
        patient={patient}
        dossier={dossier}
        settings={settings}
        index={0}
        total={1}
      />
    );
  }

  const pages: React.ReactNode[] = [];
  for (let index = 0; index < sheets.length; index += 2) {
    pages.push(
      <Page
        key={`sheet-page-${index}`}
        size="A4"
        orientation="landscape"
        style={styles.page}
        wrap={false}
      >
        {sheets[index]}
        {sheets[index + 1] ?? <View style={styles.sheet} />}
        <View style={styles.cutLine} />
        <View style={[styles.cropMark, styles.cropMarkTop]} />
        <View style={[styles.cropMark, styles.cropMarkBottom]} />
      </Page>
    );
  }

  return <Document>{pages}</Document>;
};
