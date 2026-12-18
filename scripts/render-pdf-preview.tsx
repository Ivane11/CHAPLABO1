/**
 * Outil de contrôle visuel : rend un compte rendu A4 et A5 représentatif.
 * Usage : npx tsx scripts/render-pdf-preview.tsx
 */
import React from 'react';
import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToBuffer } from '@react-pdf/renderer';
import { ReportPDF } from '../src/components/print/ReportPDF';
import { ReportSheetsPDF } from '../src/components/print/ReportSheetsPDF';
import { EXAM_CATALOG } from '../src/data/initialData';
import type { DossierReport, LabSettings, Patient } from '../src/types';

const patient: Patient = {
  id: 'CHP-2026-00001',
  nom: 'Kouassi',
  prenom: 'Ama',
  sexe: 'F',
  age: 30,
  dateNaissance: '1996-04-12',
  telephone: '+225 0700000000',
  prescripteur: 'Dr. Amadou Fall',
  service: 'Consultation Externe',
  prelevement: 'Sang total EDTA',
  renseignementsCliniques: 'Fatigue',
  dateCreation: '2026-11-04',
};

const settings: LabSettings = {
  labName: 'CHAPLAB',
  labCenter: 'Centre de Biologie Médicale',
  labAddress: 'Abidjan',
  labPhone: '+225 27 00 00 00',
  labEmail: 'contact@chaplab.test',
  labAgrement: 'AGR-TEST',
  labWebsite: 'https://chaplab.test',
  labBiologist: 'Dr. Test',
};

const nfs = EXAM_CATALOG.find((exam) => exam.id === 'EXM-NFS')!;
const electro = EXAM_CATALOG.find((exam) => exam.id === 'EXM-ELECTRO-HB')!;
const groupe = EXAM_CATALOG.find((exam) => exam.id === 'EXM-HEMATO-GS-RH')!;
const widal = EXAM_CATALOG.find((exam) => exam.id === 'EXM-SERO-WIDAL')!;

const nfsResults: Record<string, number> = {};
for (const section of nfs.sections) {
  for (const param of section.parameters) nfsResults[param.id] = 1;
}
nfsResults.NFS_HGB = 10.8;
nfsResults.NFS_WBC = 6.4;
nfsResults.NFS_PLT = 245;

const dossier: DossierReport = {
  id: 'DOS-261105-002',
  patientId: patient.id,
  date: '2026-11-05',
  heurePrelevement: '10:34',
  technicien: 'Technicien Test',
  nomExamen: 'Bilan hématologique complet',
  type: 'MULTIPLE',
  sampleType: 'Sang total EDTA',
  automateType: 'Mindray BC-30S',
  prescripteur: 'Dr. Amadou Fall',
  service: 'Consultation Externe',
  statut: 'VALIDE',
  biologisteValidateur: 'Dr. Ivane B. Kouassi',
  dateValidation: '2026-11-05T10:40:00.000Z',
  examensInclus: [nfs.id, electro.id, groupe.id, widal.id],
  examAutomates: { 'EXM-NFS': 'Mindray BC-30S' },
  resultats: {
    ...nfsResults,
    'COMMENT_EXM-NFS': 'Anémie microcytaire hypochrome à explorer.',
    'COMMENT_TECH_EXM-NFS': 'Prélèvement EDTA contrôlé, absence de caillot.',
    'COMMENT_INTERP_EXM-NFS': 'Anémie microcytaire hypochrome.',
    'COMMENT_CONCLUSION_EXM-NFS': 'Bilan martial à compléter.',
    ELEC_PROFIL: 'AS',
    ELEC_A1: 55,
    ELEC_A2: 2.5,
    ELEC_S: 40,
    ELEC_C: 0,
    ELEC_F: 1,
    ELEC_CONCLUSION: 'Profil AS compatible avec un trait drépanocytaire.',
    'COMMENT_TECH_EXM-ELECTRO-HB': 'Électrophorèse sur acétate de cellulose.',
    'COMMENT_INTERP_EXM-ELECTRO-HB': 'Profil AS : HbA1 55 %, HbS 40 %.',
    'COMMENT_CONCLUSION_EXM-ELECTRO-HB': 'Conseil génétique proposé.',
    GS_ABO: 'A',
    GS_RH: 'Positif',
    'COMMENT_TECH_EXM-HEMATO-GS-RH': 'Prélèvement EDTA vérifié.',
    'COMMENT_INTERP_EXM-HEMATO-GS-RH': 'Groupe A Rhésus D positif.',
    'COMMENT_CONCLUSION_EXM-HEMATO-GS-RH': 'Groupe sanguin ABO/RhD : A positif.',
    WIDAL_TO: '1/160',
    WIDAL_TH: 'Négatif',
    'COMMENT_TECH_EXM-SERO-WIDAL': 'Technique de microagglutination.',
  },
};

async function main() {
  mkdirSync('/tmp/chaplab-preview', { recursive: true });
  for (const format of ['A4', 'A5'] as const) {
    const buffer = await renderToBuffer(
      React.createElement(ReportPDF as React.ComponentType<any>, {
        patient,
        dossier,
        settings,
        exams: [nfs, electro, groupe, widal],
        format,
      })
    );
    const path = `/tmp/chaplab-preview/rapport-${format}.pdf`;
    writeFileSync(path, buffer);
    console.log(`${path} (${buffer.length} octets)`);
  }

  const fiches = await renderToBuffer(
    React.createElement(ReportSheetsPDF as React.ComponentType<any>, {
      patient,
      dossier,
      settings,
      exams: [nfs, electro, groupe, widal],
    })
  );
  const fichesPath = '/tmp/chaplab-preview/fiches-A5-sur-A4.pdf';
  writeFileSync(fichesPath, fiches);
  console.log(`${fichesPath} (${fiches.length} octets)`);

  // Cas le plus dense : NFS 5-part complète, commentaires compris.
  const nfsFivePart = await renderToBuffer(
    React.createElement(ReportSheetsPDF as React.ComponentType<any>, {
      patient,
      dossier: { ...dossier, examensInclus: [nfs.id], examAutomates: {} },
      settings,
      exams: [nfs],
    })
  );
  const nfsFichesPath = '/tmp/chaplab-preview/fiche-NFS-5-part.pdf';
  writeFileSync(nfsFichesPath, nfsFivePart);
  console.log(`${nfsFichesPath} (${nfsFivePart.length} octets)`);

  // Profil BC-30S : MID% doit alimenter la ligne Monocytes du modèle.
  const nfsThreePart = await renderToBuffer(
    React.createElement(ReportSheetsPDF as React.ComponentType<any>, {
      patient,
      dossier: {
        ...dossier,
        examensInclus: [nfs.id],
        examAutomates: { 'EXM-NFS': 'Mindray BC-30S' },
        resultats: {
          ...dossier.resultats,
          NFS_LYM_PCT: 36.2,
          NFS_MID_PCT: 6.8,
          NFS_GRA_PCT: 57,
          NFS_MONO_PCT: '',
        },
      },
      settings,
      exams: [nfs],
    })
  );
  const nfsThreePartPath = '/tmp/chaplab-preview/fiche-NFS-3-part.pdf';
  writeFileSync(nfsThreePartPath, nfsThreePart);
  console.log(`${nfsThreePartPath} (${nfsThreePart.length} octets)`);
}

main();
