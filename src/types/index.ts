export type PatientGender = 'M' | 'F';

export interface Patient {
  id: string;
  nom: string;
  prenom: string;
  sexe: PatientGender;
  age: number;
  dateNaissance: string;
  telephone: string;
  prescripteur: string;
  service: string;
  prelevement: string;
  renseignementsCliniques: string;
  groupeSanguin?: string;
  dateCreation: string;
  /** État physiologique déclaré, utilisé par le moteur de références (CHAPLAB 3.0). */
  grossesse?: boolean;
  /** Trimestre de grossesse (1 à 3), uniquement si `grossesse` est vrai. */
  trimestre?: 1 | 2 | 3;
  /** Période post-partum, lorsque des références spécifiques existent. */
  postPartum?: boolean;
  /** Autre état physiologique pertinent (ex. insuffisance rénale connue). */
  etatPhysiologique?: string;
}

export type ExamCategory =
  | 'Hématologie'
  | 'Biochimie'
  | 'Sérologie'
  | 'Parasitologie'
  | 'Hormonologie'
  | 'Microbiologie'
  | 'Immuno-Hémostase'
  | 'Autre';

export interface ReferenceRange {
  min?: number;
  max?: number;
  expected?: string;
  text?: string;
}

export interface AgeReference extends ReferenceRange {
  minAge?: number;
  maxAge?: number;
  sex?: 'M' | 'F';
  /** Condition physiologique. Absent = population générale. */
  condition?: 'PREGNANCY' | 'POSTPARTUM';
  /** Trimestre de grossesse (1 à 3), requis lorsque `condition` vaut PREGNANCY. */
  trimester?: 1 | 2 | 3;
  /**
   * Autorise explicitement l'usage de cette référence pour une femme enceinte
   * lorsque aucune référence obstétricale spécifique n'est disponible.
   * Par défaut `false` : on n'applique jamais une plage adulte à une grossesse.
   */
  allowDuringPregnancy?: boolean;
}

export interface ExamParameter {
  id: string;
  name: string;
  unit?: string;
  type: 'number' | 'text' | 'select' | 'textarea';
  options?: string[];
  reference?: ReferenceRange;
  femaleRef?: ReferenceRange;
  maleRef?: ReferenceRange;
  childRef?: ReferenceRange;
  ageReferences?: AgeReference[];
  highlightColor?: string;
  /** Paramètre historique conservé pour la lecture des anciens dossiers, masqué des nouveaux formulaires. */
  legacy?: boolean;
  /** Valeur calculée par l'application et non mesurée par un automate. */
  calculated?: boolean;
  /** Paramètre dérivé par l'automate (ex. HCT, MCH, RDW-CV), non mesuré directement. */
  automateCalculated?: boolean;
  /** Identifiant du paramètre utilisé pour le calcul, le cas échéant. */
  calculatedFrom?: string[];
}

export interface ExamSection {
  title: string;
  parameters: ExamParameter[];
}

export interface ExamDefinition {
  id: string;
  code: string;
  category: ExamCategory;
  name: string;
  shortName?: string;
  description?: string;
  sampleTypeDefault: string;
  price: number;
  active: boolean;
  sections: ExamSection[];
}

export type ReportStatus = 'BROUILLON' | 'EN_COURS' | 'A_VALIDER' | 'VALIDE' | 'IMPRIME';

export type BilanType = 
  | 'STANDARD'
  | 'PACK_BPN'
  | 'BILAN_METABOLIQUE'
  | 'BILAN_PEDIATRIQUE'
  | 'MULTIPLE'
  | 'URGENT';

export interface DossierReport {
  id: string;
  patientId: string;
  date: string;
  nomExamen: string;
  type: BilanType;
  sampleType: string;
  automateType: string;
  prescripteur: string;
  service: string;
  statut: ReportStatus;
  biologisteValidateur?: string;
  dateValidation?: string;
  observations?: string;
  autoInterpretation?: string;
  examensInclus: string[];
  resultats: Record<string, string | number>;
  examAutomates?: Record<string, string>; // Maps exam ID to automate name
  printFormatDefault?: 'A4' | 'DOUBLE_A5';
  /** Heure de prélèvement (HH:mm), distincte de la date du dossier. */
  heurePrelevement?: string;
  /** Technicien ayant réalisé la saisie. */
  technicien?: string;
  /** Version du référentiel appliquée au moment de la validation. */
  referenceVersion?: number;
}

export interface LabSettings {
  labName: string;
  labCenter: string;
  labAddress: string;
  labPhone: string;
  labEmail: string;
  labAgrement: string;
  labWebsite: string;
  labBiologist: string;
  logoUrl?: string;
  signatureUrl?: string;
  /** Titre imprimé au-dessus du tableau patient (A4, A5, fiches). */
  reportHeaderTitle?: string;
  /** Mention courte affichée à droite de l'en-tête (ex. Biologie Médicale). */
  reportHeaderTagline?: string;
  /** Note de confidentialité du pied de page. */
  reportFooterNote?: string;
  /** Mention légale ou qualité complémentaire, facultative. */
  reportFooterLegal?: string;
}

export interface Equipment {
  id: string;
  nom: string;
  type: string;
  technique: string;
  echantillon: string;
  status: 'ONLINE' | 'STANDBY' | 'MAINTENANCE';
  assignedExams: string[];
  lastSync?: string;
}

export interface Prescriber {
  id: string;
  nom: string;
  titre: string;
  service: string;
  dossiersCount: number;
}

/* ═══════════════════════════════════════════════════════════════
   MODÈLE CIBLE 3.0 — tables relationnelles (Dexie v2)
   Ces entités coexistent avec les tables 2.5.0 pendant la migration.
   ═══════════════════════════════════════════════════════════════ */

export type ReferenceStatus = 'DRAFT' | 'VERIFIED' | 'APPROVED' | 'RETIRED';

export type ReferenceCondition = 'NONE' | 'PREGNANCY' | 'POSTPARTUM' | 'OTHER';

export interface ReferenceRangeRecord {
  id: string;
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
  /** Autorise explicitement l'usage pendant la grossesse si aucune référence dédiée n'existe. */
  allowDuringPregnancy?: boolean;
  method?: string;
  sampleType?: string;
  population?: string;
  source?: string;
  sourceVersion?: string;
  publishedAt?: string;
  locallyValidatedAt?: string;
  status: ReferenceStatus;
  version: number;
}

export interface ReferenceVersionRecord {
  id: string;
  version: number;
  createdAt: string;
  approvedAt?: string;
  approvedBy?: string;
  comment?: string;
  source: string;
}

export interface ExamParameterRecord {
  id: string;           // `${examId}::${parameterId}`
  examId: string;
  parameterId: string;
  name: string;
  unit?: string;
  type: ExamParameter['type'];
  legacy: boolean;
  calculated: boolean;
}

export interface DossierExamRecord {
  id: string;           // `${dossierId}::${examId}`
  dossierId: string;
  examId: string;
  statut: ReportStatus;
  automate?: string;
  technician?: string;
  sampleType?: string;
  /** Commentaire historique 2.5.0 (texte libre). */
  comment?: string;
  /** Commentaires typés 3.0. */
  comments?: {
    technique?: string;
    microscopic?: string;
    interpretation?: string;
    conclusion?: string;
    method?: string;
    limitation?: string;
  };
}

export type ResultStatus = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL' | 'UNDEFINED';

export interface ResultRecord {
  id: string;           // `${dossierId}::${examId}::${parameterId}`
  dossierId: string;
  dossierExamId: string;
  examId: string;
  parameterId: string;
  value: string | number;
  unit?: string;
  status: ResultStatus;
  calculated: boolean;
  referenceId?: string;
  referenceVersion?: number;
  comment?: string;
  updatedAt: string;
}

export interface ValidationRecord {
  id: string;           // `${dossierId}::${validatedAt}`
  dossierId: string;
  dossierExamId?: string;
  biologistName: string;
  validatedAt: string;
  status: ReportStatus;
  observations?: string;
  referenceVersion?: number;
}

export type AuditAction =
  | 'PATIENT_CREATED'
  | 'PATIENT_UPDATED'
  | 'PATIENT_DELETED'
  | 'DOSSIER_CREATED'
  | 'DOSSIER_UPDATED'
  | 'RESULT_UPDATED'
  | 'DOSSIER_VALIDATED'
  | 'DOSSIER_PRINTED'
  | 'BACKUP_EXPORTED'
  | 'BACKUP_IMPORTED'
  | 'DATABASE_RESET'
  | 'MIGRATION_COMPLETED'
  | 'REFERENCE_CREATED'
  | 'REFERENCE_UPDATED'
  | 'REFERENCE_VALIDATED'
  | 'REFERENCE_RETIRED';

export interface AuditLogRecord {
  id: string;
  action: AuditAction;
  entity: 'patient' | 'dossier' | 'result' | 'reference' | 'backup' | 'database';
  entityId: string;
  actor: string;
  createdAt: string;
  details?: Record<string, unknown>;
}

export interface MethodRecord {
  id: string;
  code: string;
  name: string;
  technique?: string;
  equipmentId?: string;
  sampleType?: string;
}

export interface BackupRecord {
  id: string;
  createdAt: string;
  schemaVersion: number;
  size?: number;
  checksum?: string;
  filename?: string;
  counts?: Record<string, number>;
}

export interface MigrationReport {
  fromVersion: number;
  toVersion: number;
  startedAt: string;
  finishedAt: string;
  counts: Record<string, number>;
  warnings: string[];
  success: boolean;
}

export * from './accounting';
