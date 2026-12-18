/**
 * Construction des enregistrements du modèle 3.0 à partir des données 2.5.0.
 * Ces fonctions sont pures : elles ne touchent ni à Dexie ni au DOM.
 */
import {
  DossierExamRecord,
  DossierReport,
  Equipment,
  ExamDefinition,
  ExamParameterRecord,
  MethodRecord,
  Patient,
  ReferenceRange,
  ReferenceRangeRecord,
  ResultRecord,
  ValidationRecord,
} from '../types';
import { evaluateParameterValue } from '../utils/interpretation';
import { applyNfsDerivedValues } from '../engines/calculation/hematology';
import { getExamComments, getExamCommentText } from '../utils/examComments';

export const LEGACY_REFERENCE_SOURCE = 'Héritage CHAPLAB 2.5.0';
export const LEGACY_REFERENCE_VERSION = 1;

export function buildExamParameterRecords(
  catalog: ExamDefinition[]
): ExamParameterRecord[] {
  const records: ExamParameterRecord[] = [];
  for (const exam of catalog) {
    for (const section of exam.sections) {
      for (const param of section.parameters) {
        records.push({
          id: `${exam.id}::${param.id}`,
          examId: exam.id,
          parameterId: param.id,
          name: param.name,
          unit: param.unit,
          type: param.type,
          legacy: Boolean(param.legacy),
          calculated: Boolean(param.calculated),
        });
      }
    }
  }
  return records;
}

function rangeToRecord(
  examId: string,
  parameterId: string,
  range: ReferenceRange,
  index: number,
  overrides: Partial<ReferenceRangeRecord> = {}
): ReferenceRangeRecord {
  const id = `${examId}::${parameterId}::ref::${index}`;
  return {
    id,
    examId,
    parameterId,
    unit: overrides.unit,
    min: range.min,
    max: range.max,
    expected: range.expected,
    text: range.text,
    condition: 'NONE',
    status: 'DRAFT',
    source: LEGACY_REFERENCE_SOURCE,
    sourceVersion: String(LEGACY_REFERENCE_VERSION),
    version: LEGACY_REFERENCE_VERSION,
    population: 'À valider par le biologiste',
    ...overrides,
  };
}

export function buildReferenceRecords(
  catalog: ExamDefinition[]
): ReferenceRangeRecord[] {
  const records: ReferenceRangeRecord[] = [];
  for (const exam of catalog) {
    for (const section of exam.sections) {
      for (const param of section.parameters) {
        let index = 0;
        const base = { unit: param.unit };

        for (const ar of param.ageReferences ?? []) {
          records.push(
            rangeToRecord(exam.id, param.id, ar, index++, {
              ...base,
              minAge: ar.minAge,
              maxAge: ar.maxAge,
              sex: ar.sex,
              condition:
                ar.condition === 'PREGNANCY'
                  ? 'PREGNANCY'
                  : ar.condition === 'POSTPARTUM'
                  ? 'POSTPARTUM'
                  : 'NONE',
              trimester: ar.trimester,
              allowDuringPregnancy: ar.allowDuringPregnancy,
            })
          );
        }
        if (param.femaleRef) {
          records.push(
            rangeToRecord(exam.id, param.id, param.femaleRef, index++, {
              ...base,
              sex: 'F',
            })
          );
        }
        if (param.maleRef) {
          records.push(
            rangeToRecord(exam.id, param.id, param.maleRef, index++, {
              ...base,
              sex: 'M',
            })
          );
        }
        if (param.childRef) {
          records.push(
            rangeToRecord(exam.id, param.id, param.childRef, index++, {
              ...base,
              maxAge: 14,
            })
          );
        }
        if (param.reference) {
          records.push(
            rangeToRecord(exam.id, param.id, param.reference, index++, { ...base })
          );
        }
      }
    }
  }
  return records;
}

export function buildDossierExamRecords(
  dossiers: DossierReport[],
  catalog: ExamDefinition[]
): DossierExamRecord[] {
  const examsById = new Map(catalog.map((e) => [e.id, e]));
  const records: DossierExamRecord[] = [];

  for (const dossier of dossiers) {
    for (const examId of dossier.examensInclus) {
      const exam = examsById.get(examId);
      if (!exam) continue; // identifiant orphelin : signalé par l'audit
      const { general: _general, ...typedComments } = getExamComments(
        dossier.resultats,
        examId
      );
      const consolidatedComment = getExamCommentText(dossier.resultats, examId);
      records.push({
        id: `${dossier.id}::${examId}`,
        dossierId: dossier.id,
        examId,
        statut: dossier.statut,
        automate: dossier.examAutomates?.[examId] ?? dossier.automateType,
        technician: dossier.technicien,
        sampleType: dossier.sampleType ?? exam.sampleTypeDefault,
        comment: consolidatedComment || undefined,
        comments: Object.keys(typedComments).length > 0 ? typedComments : undefined,
      });
    }
  }
  return records;
}

export function buildResultRecords(
  dossiers: DossierReport[],
  patients: Patient[],
  catalog: ExamDefinition[]
): ResultRecord[] {
  const examsById = new Map(catalog.map((e) => [e.id, e]));
  const patientsById = new Map(patients.map((p) => [p.id, p]));
  const records: ResultRecord[] = [];

  for (const dossier of dossiers) {
    const patient = patientsById.get(dossier.patientId);
    if (!patient) continue;

    for (const examId of dossier.examensInclus) {
      const exam = examsById.get(examId);
      if (!exam) continue;

      const values = applyNfsDerivedValues(dossier.resultats ?? {});

      for (const section of exam.sections) {
        for (const param of section.parameters) {
          const raw = values[param.id];
          if (raw === undefined || raw === '') continue;

          const evaluation = evaluateParameterValue(
            raw,
            param,
            patient,
            exam.id,
            values
          );

          records.push({
            id: `${dossier.id}::${examId}::${param.id}`,
            dossierId: dossier.id,
            dossierExamId: `${dossier.id}::${examId}`,
            examId,
            parameterId: param.id,
            value: raw,
            unit: param.unit,
            status: evaluation.status,
            calculated: Boolean(param.calculated),
            referenceVersion: LEGACY_REFERENCE_VERSION,
            updatedAt: dossier.dateValidation ?? dossier.date,
          });
        }
      }
    }
  }
  return records;
}

export function buildValidationRecords(dossiers: DossierReport[]): ValidationRecord[] {
  return dossiers
    .filter(
      (d) =>
        (d.statut === 'VALIDE' || d.statut === 'IMPRIME') &&
        Boolean(d.biologisteValidateur) &&
        Boolean(d.dateValidation)
    )
    .map((d) => ({
      id: `${d.id}::${d.dateValidation}`,
      dossierId: d.id,
      biologistName: d.biologisteValidateur as string,
      validatedAt: d.dateValidation as string,
      status: d.statut,
      observations: d.observations,
      referenceVersion: LEGACY_REFERENCE_VERSION,
    }));
}

export function buildMethodRecords(equipments: Equipment[]): MethodRecord[] {
  return equipments.map((eq) => ({
    id: `MTH-${eq.id}`,
    code: eq.id,
    name: eq.nom,
    technique: eq.technique,
    equipmentId: eq.id,
    sampleType: eq.echantillon,
  }));
}
