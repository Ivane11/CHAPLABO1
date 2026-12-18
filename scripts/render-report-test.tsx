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
  renseignementsCliniques: 'Fièvre depuis 3 jours',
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
  id: 'DOS-261104-002',
  patientId: patient.id,
  date: '2026-11-04',
  heurePrelevement: '10:34',
  technicien: 'Technicien Test',
  nomExamen: 'Bilan infectieux et métabolique',
  type: 'MULTIPLE',
  sampleType: 'Sang total EDTA + Sérum',
  automateType: '',
  prescripteur: 'Dr. Amadou Fall',
  service: 'Consultation Externe',
  statut: 'VALIDE',
  biologisteValidateur: 'Dr. Ivane B. Kouassi',
  dateValidation: '2026-11-04T10:40:00.000Z',
  examensInclus: ['EXM-GOUTTE-EPAISSE', 'EXM-BIO-GLYCEMIE'],
  resultats: {
    GE_RESULTAT: 'Positif',
    GE_ESPECE: 'Plasmodium falciparum',
    GE_FORMES: 'Trophozoïtes',
    GE_DENSITE: 12000,
    'COMMENT_MICRO_EXM-GOUTTE-EPAISSE':
      'Goutte épaisse : trophozoïtes de Plasmodium falciparum, densité 12 000/µL.',
    'COMMENT_INTERP_EXM-GOUTTE-EPAISSE':
      'Paludisme à Plasmodium falciparum documenté sur le prélèvement.',
    'COMMENT_CONCLUSION_EXM-GOUTTE-EPAISSE':
      'Traitement antipaludique à discuter avec le clinicien.',
    GLYC_TAUX: 1.25,
    'COMMENT_INTERP_EXM-BIO-GLYCEMIE':
      'Hyperglycémie à confirmer par un second dosage à jeun.',
    'COMMENT_CONCLUSION_EXM-BIO-GLYCEMIE':
      'Corréler à l’HbA1c et au contexte clinique.',
  },
};

const exams = EXAM_CATALOG.filter((exam) => dossier.examensInclus.includes(exam.id));

async function main() {
  const output = process.argv[2] || '/tmp/chaplab-report.pdf';
  await renderToFile(<ReportPDF patient={patient} dossier={dossier} settings={settings} exams={exams} />, output);
  console.log(output);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
