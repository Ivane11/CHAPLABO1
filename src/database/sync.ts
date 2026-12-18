/**
 * Synchronisation du modèle relationnel 3.0 à partir des tables historiques.
 *
 * Pendant la transition, l'interface continue d'écrire dans les tables 2.5.0.
 * Ces fonctions maintiennent un miroir relationnel cohérent, utilisé par les
 * nouveaux modules (référentiel, audit, comptes rendus).
 */
import type { ChaplabDatabase } from './schema';
import {
  AuditAction,
  AuditLogRecord,
  DossierReport,
  ExamDefinition,
  MigrationReport,
  Patient,
} from '../types';
import {
  buildDossierExamRecords,
  buildExamParameterRecords,
  buildReferenceRecords,
  buildResultRecords,
  buildValidationRecords,
} from './builders';
import { MIGRATION_STORAGE_KEY } from './migrate';

/** Upsert des paramètres et des références nouvellement ajoutés au catalogue. */
export async function syncCatalog(
  database: ChaplabDatabase,
  catalog: ExamDefinition[]
): Promise<{ parametersAdded: number; referencesAdded: number }> {
  const parameters = buildExamParameterRecords(catalog);
  const references = buildReferenceRecords(catalog);

  // Le catalogue peut contenir plusieurs entrées partageant le même
  // identifiant (imports successifs, doublons historiques). Les identifiants
  // des références sont dérivés de `examId::parameterId` : sans déduplication,
  // `bulkAdd` échoue avec ConstraintError et bloque toute la synchronisation.
  // La lecture et l'écriture sont faites dans la même transaction pour éviter
  // qu'un démarrage concurrent n'insère deux fois la même plage.
  let referencesAdded = 0;
  await database.transaction(
    'rw',
    database.examParameters,
    database.referenceRanges,
    async () => {
      await database.examParameters.bulkPut(parameters);

      const existingReferences = new Set(
        (await database.referenceRanges.toCollection().primaryKeys()) as string[]
      );
      const newReferences = Array.from(
        new Map(
          references
            .filter((reference) => !existingReferences.has(reference.id))
            .map((reference) => [reference.id, reference])
        ).values()
      );

      if (newReferences.length > 0) {
        await database.referenceRanges.bulkAdd(newReferences);
      }
      referencesAdded = newReferences.length;
    }
  );

  return {
    parametersAdded: parameters.length,
    referencesAdded,
  };
}

/** Reconstruit le miroir relationnel des dossiers. Conserve les commentaires typés 3.0. */
export async function syncDossiers(
  database: ChaplabDatabase,
  dossiers: DossierReport[],
  patients: Patient[],
  catalog: ExamDefinition[]
): Promise<{ dossierExams: number; results: number; validations: number }> {
  const dossierExams = buildDossierExamRecords(dossiers, catalog);
  const results = buildResultRecords(dossiers, patients, catalog);
  const validations = buildValidationRecords(dossiers);

  // Fusionner les commentaires déjà saisis dans le modèle 3.0 avec ceux
  // présents dans `dossiers.resultats` (source de vérité 2.5.0).
  // Les valeurs issues de `resultats` priment, car elles viennent d'être saisies.
  const existingById = new Map((await database.dossierExams.toArray()).map((r) => [r.id, r]));
  for (const record of dossierExams) {
    const existing = existingById.get(record.id);
    if (!existing) continue;
    record.comment = record.comment ?? existing.comment;
    if (existing.comments) {
      record.comments = { ...existing.comments, ...record.comments };
    }
  }

  await database.transaction(
    'rw',
    database.dossierExams,
    database.results,
    database.validations,
    async () => {
      await database.dossierExams.clear();
      await database.results.clear();
      await database.validations.clear();
      if (dossierExams.length) await database.dossierExams.bulkAdd(dossierExams);
      if (results.length) await database.results.bulkAdd(results);
      if (validations.length) await database.validations.bulkAdd(validations);
    }
  );

  return {
    dossierExams: dossierExams.length,
    results: results.length,
    validations: validations.length,
  };
}

export async function syncAll(
  database: ChaplabDatabase,
  patients: Patient[],
  dossiers: DossierReport[],
  catalog: ExamDefinition[]
) {
  const catalogStats = await syncCatalog(database, catalog);
  const dossierStats = await syncDossiers(database, dossiers, patients, catalog);
  return { ...catalogStats, ...dossierStats };
}

let auditSequence = 0;

export function createAuditLog(
  action: AuditAction,
  entity: AuditLogRecord['entity'],
  entityId: string,
  actor = 'system',
  details?: Record<string, unknown>
): AuditLogRecord {
  auditSequence += 1;
  const now = new Date();
  return {
    id: `AUD-${now.getTime()}-${auditSequence}`,
    action,
    entity,
    entityId,
    actor,
    createdAt: now.toISOString(),
    details,
  };
}

export async function logAudit(
  database: ChaplabDatabase,
  action: AuditAction,
  entity: AuditLogRecord['entity'],
  entityId: string,
  actor = 'system',
  details?: Record<string, unknown>
): Promise<void> {
  try {
    await database.auditLogs.put(createAuditLog(action, entity, entityId, actor, details));
  } catch (error) {
    // Le journal ne doit jamais bloquer une action métier.
    console.error('Échec de l’écriture du journal d’audit', error);
  }
}

export function readMigrationReport(): MigrationReport | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MIGRATION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MigrationReport) : null;
  } catch {
    return null;
  }
}
