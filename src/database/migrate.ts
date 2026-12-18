/**
 * Migration additive Dexie v1 (2.5.0) → v2 (3.0).
 *
 * Aucune table historique n'est supprimée ni vidée.
 * Les nouvelles tables sont alimentées à partir des données existantes.
 */
import type { Transaction } from 'dexie';
import {
  AuditLogRecord,
  DossierReport,
  Equipment,
  ExamDefinition,
  MigrationReport,
  Patient,
  Prescriber,
  ReferenceVersionRecord,
} from '../types';
import {
  buildDossierExamRecords,
  buildExamParameterRecords,
  buildMethodRecords,
  buildReferenceRecords,
  buildResultRecords,
  buildValidationRecords,
  LEGACY_REFERENCE_SOURCE,
  LEGACY_REFERENCE_VERSION,
} from './builders';

export const MIGRATION_STORAGE_KEY = 'chaplab:migration:v2';

export async function migrateV1ToV2(tx: Transaction): Promise<MigrationReport> {
  const startedAt = new Date().toISOString();

  const patients = (await tx.table('patients').toArray()) as Patient[];
  const dossiers = (await tx.table('dossiers').toArray()) as DossierReport[];
  const catalog = (await tx.table('catalog').toArray()) as ExamDefinition[];
  const equipments = (await tx.table('equipments').toArray()) as Equipment[];
  const prescribers = (await tx.table('prescribers').toArray()) as Prescriber[];

  const examParameters = buildExamParameterRecords(catalog);
  const referenceRanges = buildReferenceRecords(catalog);
  const dossierExams = buildDossierExamRecords(dossiers, catalog);
  const results = buildResultRecords(dossiers, patients, catalog);
  const validations = buildValidationRecords(dossiers);
  const methods = buildMethodRecords(equipments);

  const referenceVersion: ReferenceVersionRecord = {
    id: `REFV-${LEGACY_REFERENCE_VERSION}`,
    version: LEGACY_REFERENCE_VERSION,
    createdAt: startedAt,
    source: LEGACY_REFERENCE_SOURCE,
    comment:
      'Import initial des intervalles hérités de la version 2.5.0. ' +
      'Statut DRAFT : validation biologiste requise avant usage clinique.',
  };

  // Écritures additives : les identifiants sont déterministes, donc rejouables.
  if (examParameters.length) await tx.table('examParameters').bulkPut(examParameters);
  if (referenceRanges.length) await tx.table('referenceRanges').bulkPut(referenceRanges);
  if (dossierExams.length) await tx.table('dossierExams').bulkPut(dossierExams);
  if (results.length) await tx.table('results').bulkPut(results);
  if (validations.length) await tx.table('validations').bulkPut(validations);
  if (methods.length) await tx.table('methods').bulkPut(methods);
  await tx.table('referenceVersions').put(referenceVersion);

  const catalogIds = new Set(catalog.map((e) => e.id));
  const warnings: string[] = [];

  for (const dossier of dossiers) {
    for (const examId of dossier.examensInclus) {
      if (!catalogIds.has(examId)) {
        warnings.push(
          `Dossier ${dossier.id} : examen "${examId}" absent du catalogue (résultat non migré).`
        );
      }
    }
  }

  const report: MigrationReport = {
    fromVersion: 1,
    toVersion: 2,
    startedAt,
    finishedAt: new Date().toISOString(),
    counts: {
      patients: patients.length,
      dossiers: dossiers.length,
      catalog: catalog.length,
      equipments: equipments.length,
      prescribers: prescribers.length,
      examParameters: examParameters.length,
      referenceRanges: referenceRanges.length,
      dossierExams: dossierExams.length,
      results: results.length,
      validations: validations.length,
      methods: methods.length,
    },
    warnings,
    success: true,
  };

  const audit: AuditLogRecord = {
    id: `AUDIT-MIGRATION-${startedAt}`,
    action: 'MIGRATION_COMPLETED',
    entity: 'database',
    entityId: 'ChaplabDB',
    actor: 'migration-v2',
    createdAt: startedAt,
    details: report.counts,
  };
  await tx.table('auditLogs').put(audit);

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(MIGRATION_STORAGE_KEY, JSON.stringify(report));
    } catch {
      // Le rapport ne doit jamais faire échouer la migration.
    }
  }

  return report;
}
