import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChaplabDatabase, DB_NAME, STORES_V1 } from '../src/database/schema';
import { syncCatalog } from '../src/database/sync';
import { EXAM_CATALOG } from '../src/data/initialData';
import type { DossierReport, Patient } from '../src/types';

const patient: Patient = {
  id: 'CHP-2026-00001',
  nom: 'Kouassi',
  prenom: 'Ama',
  sexe: 'F',
  age: 28,
  dateNaissance: '1998-04-12',
  telephone: '',
  prescripteur: 'Dr Test',
  service: 'Maternité',
  prelevement: 'Sang total EDTA',
  renseignementsCliniques: '',
  dateCreation: '2026-11-03',
};

const dossier: DossierReport = {
  id: 'DOS-261103-0001',
  patientId: patient.id,
  date: '2026-11-03',
  nomExamen: 'NFS',
  type: 'MULTIPLE',
  sampleType: 'Sang total EDTA',
  automateType: 'Sysmex XN',
  prescripteur: 'Dr Test',
  service: 'Maternité',
  statut: 'EN_COURS',
  examensInclus: ['EXM-NFS'],
  resultats: {
    NFS_WBC: 8,
    NFS_HGB: 11.2,
    NFS_NEUT_PCT: 60,
    'COMMENT_EXM-NFS': 'Commentaire historique',
    'COMMENT_TECH_EXM-NFS': 'Automate Sysmex XN-L 550',
    'COMMENT_INTERP_EXM-NFS': 'Anémie microcytaire à explorer',
  },
};

async function seedLegacyDatabase() {
  const legacy = new Dexie(DB_NAME);
  legacy.version(1).stores(STORES_V1);
  await legacy.open();
  await legacy.table('patients').put(patient);
  await legacy.table('dossiers').put(dossier);
  await legacy.table('catalog').bulkPut(EXAM_CATALOG);
  legacy.close();
}

describe('migration Dexie v1 → v2', () => {
  beforeEach(async () => {
    await Dexie.delete(DB_NAME);
    await seedLegacyDatabase();
  });

  afterEach(async () => {
    await Dexie.delete(DB_NAME);
  });

  it('préserve les données historiques et alimente le modèle 3.0', async () => {
    const db = new ChaplabDatabase();
    await db.open();

    expect(await db.patients.count()).toBe(1);
    expect(await db.dossiers.count()).toBe(1);

    const dossierExam = await db.dossierExams.get(`${dossier.id}::EXM-NFS`);
    expect(dossierExam?.comment).toContain('Commentaire historique');
    expect(dossierExam?.comment).toContain(
      'Commentaire technique : Automate Sysmex XN-L 550'
    );
    expect(dossierExam?.comment).toContain(
      'Interprétation biologique : Anémie microcytaire à explorer'
    );
    // Les commentaires typés restent conservés séparément pour l'audit.
    expect(dossierExam?.comments?.technique).toBe('Automate Sysmex XN-L 550');
    expect(dossierExam?.comments?.interpretation).toBe('Anémie microcytaire à explorer');

    const hgb = await db.results.get(`${dossier.id}::EXM-NFS::NFS_HGB`);
    expect(hgb?.value).toBe(11.2);
    // Référence femme adulte : 12–18 g/dL → valeur basse.
    expect(hgb?.status).toBe('LOW');

    // La valeur absolue neutrophiles est calculée mais identifiée comme telle.
    const neutAbs = await db.results.get(`${dossier.id}::EXM-NFS::NFS_NEUT_ABS`);
    expect(neutAbs?.value).toBe(4.8);
    expect(neutAbs?.calculated).toBe(true);

    const params = await db.examParameters.count();
    expect(params).toBeGreaterThan(0);

    const refs = await db.referenceRanges.count();
    expect(refs).toBeGreaterThan(0);

    const audit = await db.auditLogs
      .where('action')
      .equals('MIGRATION_COMPLETED')
      .first();
    expect(audit).toBeTruthy();

    db.close();
  });

  it('ne duplique pas les références lors de synchronisations répétées', async () => {
    const db = new ChaplabDatabase();
    await db.open();

    const nfs = EXAM_CATALOG.find((exam) => exam.id === 'EXM-NFS')!;
    // Un catalogue contenant deux fois le même examen reproduit les imports
    // successifs qui provoquaient ConstraintError sur referenceRanges.
    const duplicatedCatalog = [...EXAM_CATALOG, nfs];

    await syncCatalog(db, duplicatedCatalog);
    await syncCatalog(db, duplicatedCatalog);

    const references = await db.referenceRanges.toArray();
    expect(references.length).toBeGreaterThan(0);
    expect(new Set(references.map((reference) => reference.id)).size).toBe(
      references.length
    );

    db.close();
  });
});
