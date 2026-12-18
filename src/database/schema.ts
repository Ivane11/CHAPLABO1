/**
 * Schéma Dexie CHAPLAB.
 *
 * v1 (2.5.0) : 6 tables historiques.
 * v2 (3.0)   : ajout des tables relationnelles, sans suppression des tables v1.
 * v3 (3.0)   : ajout des tables du module Comptabilité (additif).
 *
 * La migration est additive : les tables historiques restent la source de vérité
 * tant que l'interface n'a pas basculé sur le modèle cible. Les nouvelles tables
 * sont alimentées par `src/database/sync.ts`.
 */
import Dexie, { Table } from 'dexie';
import { migrateV1ToV2 } from './migrate';
import {
  AccountingEmployee,
  AccountingExpense,
  AccountingMonth,
  AccountingPayroll,
  AccountingPrescriber,
  AccountingSettings,
  AuditLogRecord,
  BackupRecord,
  DossierExamRecord,
  DossierReport,
  Equipment,
  ExamDefinition,
  ExamParameterRecord,
  LabSettings,
  MethodRecord,
  Patient,
  Prescriber,
  ReferenceRangeRecord,
  ReferenceVersionRecord,
  ResultRecord,
  ValidationRecord,
} from '../types';

export const DB_NAME = 'ChaplabDB';
export const DB_VERSION = 3;

export const STORES_V1 = {
  patients: 'id, nom, prenom, matricule',
  dossiers: 'id, patientId, statut, date',
  catalog: 'id, category, name',
  equipments: 'id, name',
  prescribers: 'id, name',
  settings: 'id',
} as const;

export const STORES_V2 = {
  ...STORES_V1,
  // Modèle cible 3.0
  dossierExams: 'id, dossierId, examId, statut',
  examParameters: 'id, examId, parameterId, type',
  results: 'id, dossierId, dossierExamId, examId, parameterId, status',
  referenceRanges: 'id, examId, parameterId, status, method, sampleType',
  referenceVersions: 'id, version, approvedAt',
  validations: 'id, dossierId, dossierExamId, validatedAt',
  auditLogs: 'id, action, entity, entityId, createdAt',
  methods: 'id, code, name, equipmentId',
  backups: 'id, createdAt, schemaVersion',
} as const;

/**
 * v3 (3.0) : module Comptabilité. Ajout additif de tables dédiées ; aucune
 * table existante n'est modifiée ni supprimée (migration sans perte).
 */
export const STORES_V3 = {
  ...STORES_V2,
  accountingSettings: 'id',
  accountingMonths: 'id, month',
  accountingExpenses: 'id, month, category, status',
  accountingEmployees: 'id, name, active',
  accountingPayroll: 'id, month, employeeId, status',
  accountingPrescribers: 'id, name',
} as const;

export class ChaplabDatabase extends Dexie {
  // ── Tables 2.5.0 ──────────────────────────────────────────────
  patients!: Table<Patient, string>;
  dossiers!: Table<DossierReport, string>;
  catalog!: Table<ExamDefinition, string>;
  equipments!: Table<Equipment, string>;
  prescribers!: Table<Prescriber, string>;
  settings!: Table<LabSettings, string>;

  // ── Tables 3.0 ────────────────────────────────────────────────
  dossierExams!: Table<DossierExamRecord, string>;
  examParameters!: Table<ExamParameterRecord, string>;
  results!: Table<ResultRecord, string>;
  referenceRanges!: Table<ReferenceRangeRecord, string>;
  referenceVersions!: Table<ReferenceVersionRecord, string>;
  validations!: Table<ValidationRecord, string>;
  auditLogs!: Table<AuditLogRecord, string>;
  methods!: Table<MethodRecord, string>;
  backups!: Table<BackupRecord, string>;

  // ── Tables Comptabilité (v3) ─────────────────────────────────
  accountingSettings!: Table<AccountingSettings, string>;
  accountingMonths!: Table<AccountingMonth, string>;
  accountingExpenses!: Table<AccountingExpense, string>;
  accountingEmployees!: Table<AccountingEmployee, string>;
  accountingPayroll!: Table<AccountingPayroll, string>;
  accountingPrescribers!: Table<AccountingPrescriber, string>;

  constructor() {
    super(DB_NAME);

    this.version(1).stores(STORES_V1);

    this.version(2)
      .stores(STORES_V2)
      .upgrade(async (tx) => {
        await migrateV1ToV2(tx);
      });

    this.version(3).stores(STORES_V3);
  }
}

export const db = new ChaplabDatabase();
