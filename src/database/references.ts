/**
 * Administration du référentiel biologique 3.0.
 *
 * Toute modification est versionnée et journalisée. Une plage approuvée ne
 * peut l'être que si sa source et sa population sont documentées : aucune
 * validation implicite de l'héritage 2.5.0 n'est possible.
 */
import type { ChaplabDatabase } from './schema';
import type {
  ReferenceCondition,
  ReferenceRangeRecord,
  ReferenceVersionRecord,
} from '../types';
import { createAuditLog } from './sync';
import { LEGACY_REFERENCE_SOURCE } from './builders';
import { setRuntimeReferences } from '../utils/interpretation';

export interface ReferenceInput {
  examId: string;
  parameterId: string;
  unit?: string;
  min?: number;
  max?: number;
  expected?: string;
  text?: string;
  minAge?: number;
  maxAge?: number;
  sex?: 'M' | 'F';
  condition?: ReferenceCondition;
  trimester?: 1 | 2 | 3;
  allowDuringPregnancy?: boolean;
  method?: string;
  sampleType?: string;
  population?: string;
  source?: string;
  sourceVersion?: string;
  publishedAt?: string;
}

const clean = (value?: string): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const cleanNumber = (value?: number): number | undefined =>
  value === undefined || value === null || Number.isNaN(value)
    ? undefined
    : value;

/** Normalise une saisie : champs vides supprimés, nombres convertis. */
export function normalizeReferenceInput(
  input: Partial<ReferenceInput>
): Partial<ReferenceRangeRecord> {
  const condition = input.condition ?? 'NONE';
  return {
    unit: clean(input.unit),
    min: cleanNumber(input.min),
    max: cleanNumber(input.max),
    expected: clean(input.expected),
    text: clean(input.text),
    minAge: cleanNumber(input.minAge),
    maxAge: cleanNumber(input.maxAge),
    sex: input.sex,
    condition,
    trimester: condition === 'PREGNANCY' ? input.trimester : undefined,
    allowDuringPregnancy:
      condition === 'NONE' && input.allowDuringPregnancy
        ? true
        : undefined,
    method: clean(input.method),
    sampleType: clean(input.sampleType),
    population: clean(input.population),
    source: clean(input.source),
    sourceVersion: clean(input.sourceVersion),
    publishedAt: clean(input.publishedAt),
  };
}

/**
 * Contrôles bloquants avant approbation par le biologiste.
 * Le référentiel doit rester sourcé : la mention d'héritage 2.5.0 ne suffit pas.
 */
export function referenceApprovalErrors(
  record: ReferenceRangeRecord
): string[] {
  const errors: string[] = [];
  if (!clean(record.source)) {
    errors.push('La source bibliographique est obligatoire.');
  } else if (record.source === LEGACY_REFERENCE_SOURCE) {
    errors.push(
      'La source « Héritage CHAPLAB 2.5.0 » doit être remplacée par une source documentée avant validation.'
    );
  }
  if (!clean(record.population)) {
    errors.push('La population de référence est obligatoire.');
  } else if (record.population === 'À valider par le biologiste') {
    errors.push('La population doit être précisée avant validation.');
  }
  if (
    record.min === undefined &&
    record.max === undefined &&
    !clean(record.expected) &&
    !clean(record.text)
  ) {
    errors.push(
      'Renseignez au moins une borne, une valeur attendue ou un texte de référence.'
    );
  }
  if (
    record.min !== undefined &&
    record.max !== undefined &&
    record.min > record.max
  ) {
    errors.push('La borne minimale ne peut pas dépasser la borne maximale.');
  }
  if (
    record.condition === 'PREGNANCY' &&
    record.trimester !== undefined &&
    ![1, 2, 3].includes(record.trimester)
  ) {
    errors.push('Le trimestre doit être 1, 2 ou 3.');
  }
  return errors;
}

const versionRecord = (
  record: ReferenceRangeRecord,
  overrides: Partial<ReferenceVersionRecord> = {}
): ReferenceVersionRecord => ({
  id: `${record.id}::v${record.version}`,
  version: record.version,
  createdAt: new Date().toISOString(),
  source: record.source ?? 'Non renseignée',
  ...overrides,
});

/** Crée une nouvelle plage en brouillon. */
export async function createReference(
  database: ChaplabDatabase,
  input: ReferenceInput,
  actor = 'system'
): Promise<ReferenceRangeRecord> {
  if (!clean(input.examId) || !clean(input.parameterId)) {
    throw new Error("L'examen et le paramètre sont obligatoires.");
  }
  const normalized = normalizeReferenceInput(input);
  const now = new Date();
  const record: ReferenceRangeRecord = {
    id: `${input.examId}::${input.parameterId}::ref::manual-${now.getTime()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    examId: input.examId,
    parameterId: input.parameterId,
    status: 'DRAFT',
    version: 1,
    ...normalized,
  };

  await database.transaction(
    'rw',
    [database.referenceRanges, database.referenceVersions, database.auditLogs],
    async () => {
      await database.referenceRanges.add(record);
      await database.referenceVersions.add(versionRecord(record));
      await database.auditLogs.put(
        createAuditLog('REFERENCE_CREATED', 'reference', record.id, actor, {
          examId: record.examId,
          parameterId: record.parameterId,
        })
      );
    }
  );
  return record;
}

/**
 * Modifie une plage existante. Toute modification d'une plage approuvée la
 * remet en brouillon : l'ancienne validation ne couvre pas le nouveau contenu.
 */
export async function updateReference(
  database: ChaplabDatabase,
  id: string,
  patch: Partial<ReferenceInput>,
  actor = 'system'
): Promise<ReferenceRangeRecord> {
  const existing = await database.referenceRanges.get(id);
  if (!existing) throw new Error('Référence introuvable.');

  const normalized = normalizeReferenceInput({
    ...existing,
    ...patch,
    examId: existing.examId,
    parameterId: existing.parameterId,
  });
  const nextVersion = existing.version + 1;
  const updated: ReferenceRangeRecord = {
    ...existing,
    ...normalized,
    id: existing.id,
    examId: existing.examId,
    parameterId: existing.parameterId,
    status: 'DRAFT',
    version: nextVersion,
    locallyValidatedAt: undefined,
  };

  await database.transaction(
    'rw',
    [database.referenceRanges, database.referenceVersions, database.auditLogs],
    async () => {
      await database.referenceRanges.put(updated);
      await database.referenceVersions.add(
        versionRecord(updated, {
          comment:
            existing.status === 'APPROVED' || existing.status === 'VERIFIED'
              ? 'Révision : validation précédente réinitialisée.'
              : 'Modification du brouillon.',
        })
      );
      await database.auditLogs.put(
        createAuditLog('REFERENCE_UPDATED', 'reference', id, actor, {
          previousStatus: existing.status,
          newStatus: updated.status,
          version: nextVersion,
        })
      );
    }
  );
  await refreshReferenceRuntime(database);
  return updated;
}

/** Approuve une plage après contrôle des métadonnées obligatoires. */
export async function approveReference(
  database: ChaplabDatabase,
  id: string,
  actor: string,
  comment?: string
): Promise<ReferenceRangeRecord> {
  const existing = await database.referenceRanges.get(id);
  if (!existing) throw new Error('Référence introuvable.');
  const errors = referenceApprovalErrors(existing);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }
  if (!clean(actor)) {
    throw new Error('Le nom du biologiste validateur est obligatoire.');
  }

  const now = new Date().toISOString();
  const nextVersion = existing.version + 1;
  const updated: ReferenceRangeRecord = {
    ...existing,
    status: 'APPROVED',
    version: nextVersion,
    locallyValidatedAt: now,
  };

  await database.transaction(
    'rw',
    [database.referenceRanges, database.referenceVersions, database.auditLogs],
    async () => {
      await database.referenceRanges.put(updated);
      await database.referenceVersions.add(
        versionRecord(updated, {
          approvedAt: now,
          approvedBy: actor,
          comment: clean(comment),
        })
      );
      await database.auditLogs.put(
        createAuditLog(
          'REFERENCE_VALIDATED',
          'reference',
          id,
          actor,
          {
            version: nextVersion,
            source: updated.source,
            population: updated.population,
          }
        )
      );
    }
  );
  await refreshReferenceRuntime(database);
  return updated;
}

/** Retire une plage : elle n'est plus jamais appliquée, mais reste traçable. */
export async function retireReference(
  database: ChaplabDatabase,
  id: string,
  actor: string,
  reason: string
): Promise<ReferenceRangeRecord> {
  if (!clean(reason)) {
    throw new Error('Le motif de retrait est obligatoire.');
  }
  const existing = await database.referenceRanges.get(id);
  if (!existing) throw new Error('Référence introuvable.');
  if (existing.status === 'RETIRED') return existing;

  const nextVersion = existing.version + 1;
  const updated: ReferenceRangeRecord = {
    ...existing,
    status: 'RETIRED',
    version: nextVersion,
  };

  await database.transaction(
    'rw',
    [database.referenceRanges, database.referenceVersions, database.auditLogs],
    async () => {
      await database.referenceRanges.put(updated);
      await database.referenceVersions.add(
        versionRecord(updated, {
          approvedAt: new Date().toISOString(),
          approvedBy: actor,
          comment: reason.trim(),
        })
      );
      await database.auditLogs.put(
        createAuditLog('REFERENCE_RETIRED', 'reference', id, actor, {
          version: nextVersion,
          reason: reason.trim(),
        })
      );
    }
  );
  await refreshReferenceRuntime(database);
  return updated;
}

export async function listReferences(
  database: ChaplabDatabase
): Promise<ReferenceRangeRecord[]> {
  const records = await database.referenceRanges.toArray();
  return records.sort((a, b) => {
    const exam = a.examId.localeCompare(b.examId);
    if (exam !== 0) return exam;
    const param = a.parameterId.localeCompare(b.parameterId);
    if (param !== 0) return param;
    return a.id.localeCompare(b.id);
  });
}

export async function loadApprovedReferences(
  database: ChaplabDatabase
): Promise<ReferenceRangeRecord[]> {
  return database.referenceRanges
    .where('status')
    .anyOf('APPROVED', 'VERIFIED')
    .toArray();
}

/**
 * Recharge le référentiel utilisé par l'interprétation.
 *
 * Toutes les plages sont transmises pour distinguer un paramètre encore en
 * compatibilité 2.5.0 (uniquement des brouillons d'origine) d'un paramètre
 * gouverné (au moins une plage approuvée, révisée ou retirée).
 */
export async function refreshReferenceRuntime(
  database: ChaplabDatabase
): Promise<number> {
  const records = await database.referenceRanges.toArray();
  setRuntimeReferences(records);
  return records.filter(
    (record) => record.status === 'APPROVED' || record.status === 'VERIFIED'
  ).length;
}
