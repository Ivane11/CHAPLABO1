import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChaplabDatabase, DB_NAME } from '../src/database/schema';
import { EXAM_CATALOG } from '../src/data/initialData';
import { syncCatalog } from '../src/database/sync';
import {
  approveReference,
  createReference,
  referenceApprovalErrors,
  refreshReferenceRuntime,
  retireReference,
  updateReference,
} from '../src/database/references';
import {
  clearRuntimeReferences,
  getEffectiveReference,
  getRuntimeReferenceCount,
} from '../src/utils/interpretation';
import type { ExamParameter, Patient } from '../src/types';

const patient = (sexe: 'M' | 'F', age = 30): Patient => ({
  id: sexe === 'F' ? 'CHP-F' : 'CHP-M',
  nom: 'Test',
  prenom: sexe === 'F' ? 'Femme' : 'Homme',
  sexe,
  age,
  dateNaissance: '1996-01-01',
  telephone: '',
  prescripteur: 'Dr Test',
  service: 'Consultation',
  prelevement: 'Sang total EDTA',
  renseignementsCliniques: '',
  dateCreation: '2026-11-05',
});

const hgbParameter = (): ExamParameter =>
  EXAM_CATALOG.find((exam) => exam.id === 'EXM-NFS')!
    .sections.flatMap((section) => section.parameters)
    .find((parameter) => parameter.id === 'NFS_HGB')!;

let db: ChaplabDatabase;

beforeEach(async () => {
  await Dexie.delete(DB_NAME);
  db = new ChaplabDatabase();
  await db.open();
  await syncCatalog(db, EXAM_CATALOG);
  clearRuntimeReferences();
});

afterEach(async () => {
  clearRuntimeReferences();
  db.close();
  await Dexie.delete(DB_NAME);
});

async function adultFemaleHgb() {
  const records = await db.referenceRanges.toArray();
  return records.find(
    (record) =>
      record.examId === 'EXM-NFS' &&
      record.parameterId === 'NFS_HGB' &&
      record.minAge === 18 &&
      record.maxAge === 65 &&
      record.sex === 'F'
  );
}

describe('administration du référentiel', () => {
  it('refuse une approbation sans source ni population documentées', async () => {
    const reference = await adultFemaleHgb();
    expect(reference).toBeTruthy();

    const errors = referenceApprovalErrors(reference!);
    expect(errors.join(' ')).toMatch(/source/i);
    expect(errors.join(' ')).toMatch(/population/i);

    await expect(
      approveReference(db, reference!.id, 'Dr Test')
    ).rejects.toThrow(/source/i);
  });

  it('approuve une plage documentée, la versionne et la journalise', async () => {
    const reference = await adultFemaleHgb();
    const updated = await updateReference(
      db,
      reference!.id,
      {
        source: 'OMS — valeurs de référence biologiques 2024',
        sourceVersion: '2024.1',
        publishedAt: '2024-01-01',
        population: 'Femmes adultes de 18 à 65 ans',
      },
      'Dr Test'
    );
    expect(updated.status).toBe('DRAFT');
    expect(updated.version).toBe(reference!.version + 1);

    const approved = await approveReference(
      db,
      reference!.id,
      'Dr Test',
      'Validation de test'
    );
    expect(approved.status).toBe('APPROVED');
    expect(approved.locallyValidatedAt).toBeTruthy();
    expect(approved.version).toBe(updated.version + 1);

    const version = await db.referenceVersions.get(
      `${reference!.id}::v${approved.version}`
    );
    expect(version?.approvedBy).toBe('Dr Test');
    expect(version?.source).toContain('OMS');

    const audit = await db.auditLogs
      .where('action')
      .equals('REFERENCE_VALIDATED')
      .first();
    expect(audit?.actor).toBe('Dr Test');
    expect(audit?.entity).toBe('reference');

    const approvedCount = await refreshReferenceRuntime(db);
    expect(approvedCount).toBe(1);
    expect(getRuntimeReferenceCount()).toBe(1);

    const femaleReference = getEffectiveReference(
      hgbParameter(),
      patient('F'),
      'EXM-NFS'
    );
    expect(femaleReference).toMatchObject({ min: 12, max: 18 });

    // Le paramètre est désormais gouverné : une plage non approuvée ne peut
    // plus être remplacée silencieusement par le catalogue 2.5.0.
    expect(
      getEffectiveReference(hgbParameter(), patient('M'), 'EXM-NFS')
    ).toBeUndefined();
    expect(
      getEffectiveReference(hgbParameter(), patient('F', 70), 'EXM-NFS')
    ).toBeUndefined();
  });

  it('réinitialise la validation après révision et la retire du moteur', async () => {
    const reference = await adultFemaleHgb();
    await updateReference(
      db,
      reference!.id,
      {
        source: 'Source initiale',
        population: 'Femmes adultes',
      },
      'Dr Test'
    );
    await approveReference(db, reference!.id, 'Dr Test');
    await refreshReferenceRuntime(db);
    expect(
      getEffectiveReference(hgbParameter(), patient('F'), 'EXM-NFS')
    ).toBeDefined();

    const revised = await updateReference(
      db,
      reference!.id,
      { source: 'Source révisée 2025' },
      'Dr Test'
    );
    expect(revised.status).toBe('DRAFT');
    expect(revised.locallyValidatedAt).toBeUndefined();
    expect(getRuntimeReferenceCount()).toBe(0);
    expect(
      getEffectiveReference(hgbParameter(), patient('F'), 'EXM-NFS')
    ).toBeUndefined();
  });

  it('retire une plage et conserve la trace du motif', async () => {
    const reference = await adultFemaleHgb();
    await updateReference(
      db,
      reference!.id,
      { source: 'Source test', population: 'Femmes adultes' },
      'Dr Test'
    );
    await approveReference(db, reference!.id, 'Dr Test');

    const retired = await retireReference(
      db,
      reference!.id,
      'Dr Test',
      'Remplacée par la version 2025 du fournisseur'
    );
    expect(retired.status).toBe('RETIRED');
    expect(getRuntimeReferenceCount()).toBe(0);
    expect(
      getEffectiveReference(hgbParameter(), patient('F'), 'EXM-NFS')
    ).toBeUndefined();

    const audit = await db.auditLogs
      .where('action')
      .equals('REFERENCE_RETIRED')
      .first();
    expect(audit?.actor).toBe('Dr Test');

    const version = await db.referenceVersions.get(
      `${reference!.id}::v${retired.version}`
    );
    expect(version?.comment).toContain('2025');
  });

  it('applique une référence de grossesse uniquement au bon trimestre', async () => {
    const created = await createReference(
      db,
      {
        examId: 'EXM-NFS',
        parameterId: 'NFS_HGB',
        unit: 'g/dL',
        min: 11.5,
        max: 15.5,
        condition: 'PREGNANCY',
        trimester: 2,
        source: 'Recommandation obstétricale test',
        population: 'Femmes enceintes au 2e trimestre',
      },
      'Dr Test'
    );
    expect(created.status).toBe('DRAFT');

    await approveReference(db, created.id, 'Dr Test');
    await refreshReferenceRuntime(db);

    const pregnantT2: Patient = {
      ...patient('F'),
      grossesse: true,
      trimestre: 2,
    };
    const pregnantT1: Patient = {
      ...patient('F'),
      grossesse: true,
      trimestre: 1,
    };

    expect(
      getEffectiveReference(hgbParameter(), pregnantT2, 'EXM-NFS')
    ).toMatchObject({ min: 11.5, max: 15.5 });
    expect(
      getEffectiveReference(hgbParameter(), pregnantT1, 'EXM-NFS')
    ).toBeUndefined();
    expect(
      getEffectiveReference(hgbParameter(), patient('F'), 'EXM-NFS')
    ).toBeUndefined();
  });
});
