/**
 * Test de pagination des comptes rendus.
 *
 * Génère un dossier volumineux (NFS + électrophorèse + groupe sanguin) en A4
 * et en A5, puis permet de vérifier qu'aucun tableau, commentaire ou bloc
 * d'interprétation n'est coupé.
 *
 * Usage : ./node_modules/.bin/tsx scripts/render-pagination-test.tsx [dossier]
 */
import React from 'react';
import { renderToFile } from '@react-pdf/renderer';
import { ReportPDF } from '../src/components/print/ReportPDF';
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
  renseignementsCliniques: 'Fatigue et pâleur depuis deux semaines',
  dateCreation: '2026-11-04',
};

const settings: LabSettings = {
  labName: 'CHAPLAB',
  labCenter: 'Centre de Biologie Médicale',
  labAddress: 'Abidjan, Côte d’Ivoire',
  labPhone: '+225 27 00 00 00',
  labEmail: 'contact@chaplab.test',
  labAgrement: 'AGR-TEST',
  labWebsite: 'https://chaplab.test',
  labBiologist: 'Dr. Ivane B. Kouassi',
};

const dossier: DossierReport = {
  id: 'DOS-261105-002',
  patientId: patient.id,
  date: '2026-11-05',
  heurePrelevement: '10:34',
  technicien: 'Technicien Test',
  nomExamen: 'Bilan hématologique complet',
  type: 'MULTIPLE',
  sampleType: 'Sang total EDTA',
  automateType: 'Sysmex XN-L 550',
  prescripteur: 'Dr. Amadou Fall',
  service: 'Consultation Externe',
  statut: 'VALIDE',
  biologisteValidateur: 'Dr. Ivane B. Kouassi',
  dateValidation: '2026-11-05T10:40:00.000Z',
  examensInclus: ['EXM-NFS', 'EXM-ELECTRO-HB', 'EXM-HEMATO-GS-RH'],
  resultats: {
    NFS_WBC: 6.4,
    NFS_RBC: 4.2,
    NFS_HGB: 10.8,
    NFS_HCT: 33.5,
    NFS_MCV: 79.8,
    NFS_MCH: 25.7,
    NFS_MCHC: 32.2,
    NFS_PLT: 245,
    NFS_MPV: 9.4,
    NFS_RDW: 14.2,
    NFS_PDW: 11.8,
    NFS_NEUT_PCT: 54,
    NFS_NEUT_ABS: 3.46,
    NFS_LYM_PCT: 34,
    NFS_LYM_ABS: 2.18,
    NFS_MONO_PCT: 7,
    NFS_MONO_ABS: 0.45,
    NFS_EOS_PCT: 4,
    NFS_EOS_ABS: 0.26,
    NFS_BASO_PCT: 1,
    NFS_BASO_ABS: 0.06,
    'COMMENT_TECH_EXM-NFS':
      'Prélèvement EDTA contrôlé, absence de caillot. Analyse effectuée sur automate Sysmex XN-L 550 avec contrôle de qualité interne.',
    'COMMENT_INTERP_EXM-NFS':
      'Anémie microcytaire hypochrome. Numération leucocytaire et plaquettaire dans les limites.',
    'COMMENT_CONCLUSION_EXM-NFS':
      'Anémie microcytaire à explorer (ferritine, CRP, électrophorèse de l’hémoglobine).',
    ELEC_PROFIL: 'AS',
    ELEC_A1: 55,
    ELEC_A2: 2.5,
    ELEC_S: 40,
    ELEC_C: 0,
    ELEC_F: 1,
    ELEC_CONCLUSION:
      'Profil AS compatible avec un trait drépanocytaire. Conseil génétique proposé.',
    'COMMENT_TECH_EXM-ELECTRO-HB':
      'Électrophorèse sur acétate de cellulose à pH alcalin 8,6.',
    'COMMENT_INTERP_EXM-ELECTRO-HB':
      'Profil AS : HbA1 55 %, HbS 40 %, HbA2 2,5 %, HbF 1 %.',
    'COMMENT_CONCLUSION_EXM-ELECTRO-HB':
      'Porteur hétérozygote AS. Dépistage du conjoint recommandé avant grossesse.',
    GS_ABO: 'A',
    GS_RH: 'Positif',
    'COMMENT_TECH_EXM-HEMATO-GS-RH':
      'Prélèvement EDTA vérifié, absence d’hémolyse macroscopique.',
    'COMMENT_INTERP_EXM-HEMATO-GS-RH':
      'Groupe A Rhésus D positif. Contrôle de concordance effectué.',
    'COMMENT_CONCLUSION_EXM-HEMATO-GS-RH':
      'Groupe sanguin ABO/RhD : A positif.',
  },
  observations:
    'Patiente à revoir après bilan martial. Contrôle de l’hémogramme à 4 semaines.',
};

const exams = EXAM_CATALOG.filter((exam) =>
  dossier.examensInclus.includes(exam.id)
);

async function main() {
  const prefix = process.argv[2] || '/tmp/chaplab-pagination';
  for (const format of ['A4', 'A5'] as const) {
    const output = `${prefix}-${format}.pdf`;
    await renderToFile(
      <ReportPDF
        patient={patient}
        dossier={dossier}
        settings={settings}
        exams={exams}
        format={format}
      />,
      output
    );
    console.log(output);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
