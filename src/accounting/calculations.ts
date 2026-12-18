import type {
  AccountingEmployee,
  AccountingExpense,
  AccountingExpenseCategory,
  AccountingMonth,
  AccountingPayroll,
  AccountingPrescriber,
  AccountingSettings,
  DossierReport,
  ExamDefinition,
} from '../types';

export const UNKNOWN_EXAM_ID = '__EXAMEN_NON_RENSEIGNE__';
export const NON_RENSEIGNE_PRESCRIBER = 'Non renseigné';
export const NFS_EXAM_ID = 'EXM-NFS';

const SHORT_MONTHS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

const LONG_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export const EXPENSE_CATEGORY_LABELS: Record<AccountingExpenseCategory, string> = {
  LOYER: 'Loyer',
  CONSOMMABLES: 'Consommables',
  AUTRE: 'Autres charges',
};

export const roundMoney = (value: number): number =>
  Number.isFinite(value) ? Math.round(value) : 0;

export const normalizePercentage = (value: number | null | undefined): number => {
  if (value === null || value === undefined) return 0;
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n * 100) / 100));
};

export const formatFcfa = (amount: number): string =>
  `${roundMoney(amount).toLocaleString('fr-FR')} FCFA`;

/** Extrait la clé 'YYYY-MM' d'une date ISO (ou d'une date parsable). */
export function monthKeyFromDate(date: string): string {
  if (!date) return '';
  const match = /^(\d{4})-(\d{2})/.exec(date);
  if (match) return `${match[1]}-${match[2]}`;
  const parsed = new Date(date);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
  }
  return '';
}

export function yearKeyFromDate(date: string): string {
  return monthKeyFromDate(date).slice(0, 4);
}

export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return monthKey;
  const label = `${LONG_MONTHS[month - 1]} ${year}`;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function shortMonthLabel(monthKey: string): string {
  const month = Number(monthKey.slice(5, 7));
  return SHORT_MONTHS[month - 1] ?? monthKey;
}

export function monthsOfYear(year: string): string[] {
  return Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`);
}

export function currentMonthKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Clé stable et lisible pour rapprocher un nom de prescripteur. */
export function prescriberKey(name: string): string {
  const normalized = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'non-renseigne';
}

export function generateAccountingId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

export const isBillableDossier = (dossier: DossierReport): boolean =>
  dossier.statut !== 'BROUILLON';

/**
 * Examens réellement contenus dans un dossier. Un dossier sans liste
 * d'examens est conservé dans les statistiques sous une ligne dédiée, avec
 * un tarif nul (aucun prix n'est inventé).
 */
export function getDossierExamIds(dossier: DossierReport): string[] {
  const ids = Array.isArray(dossier.examensInclus)
    ? dossier.examensInclus.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  if (ids.length === 0) return [UNKNOWN_EXAM_ID];
  return Array.from(new Set(ids));
}

function getExamUnitPrice(exam: ExamDefinition | undefined): number {
  if (!exam) return 0;
  const price = Number(exam.price);
  return Number.isFinite(price) ? Math.max(0, Math.round(price)) : 0;
}

function examDisplayName(exam: ExamDefinition | undefined, examId: string): string {
  if (exam) return exam.shortName || exam.name;
  if (examId === UNKNOWN_EXAM_ID) return 'Examen non renseigné';
  return `Examen inconnu (${examId})`;
}

function getExamRevenue(
  dossier: DossierReport,
  catalogById: Map<string, ExamDefinition>
): { examCount: number; revenue: number } {
  const ids = getDossierExamIds(dossier);
  let revenue = 0;
  for (const examId of ids) {
    revenue += getExamUnitPrice(catalogById.get(examId));
  }
  return { examCount: ids.length, revenue };
}

export interface ExamActivityRow {
  examId: string;
  code: string;
  name: string;
  fullName: string;
  category: string;
  patientsCount: number;
  examCount: number;
  unitPrice: number;
  revenue: number;
  missing: boolean;
}

export interface MonthActivity {
  month: string;
  dossiersCount: number;
  draftsExcluded: number;
  patientsCount: number;
  examCount: number;
  nfsCount: number;
  byExam: ExamActivityRow[];
  examRevenue: number;
  otherRevenue: number;
  adjustment: number;
  totalRevenue: number;
}

/**
 * Activité et recettes d'un mois : les dossiers brouillons sont exclus,
 * chaque examen est valorisé au tarif courant du catalogue.
 */
export function computeMonthActivity(
  month: string,
  dossiers: DossierReport[],
  catalog: ExamDefinition[],
  monthRecord?: AccountingMonth
): MonthActivity {
  const catalogById = new Map(catalog.map((exam) => [exam.id, exam]));
  const monthDossiers = dossiers.filter((dossier) => monthKeyFromDate(dossier.date) === month);
  const draftsExcluded = monthDossiers.filter((dossier) => dossier.statut === 'BROUILLON').length;
  const billable = monthDossiers.filter(isBillableDossier);

  const patientsAll = new Set<string>();
  const stats = new Map<string, { patients: Set<string>; count: number }>();
  let examCount = 0;

  for (const dossier of billable) {
    patientsAll.add(dossier.patientId);
    for (const examId of getDossierExamIds(dossier)) {
      let entry = stats.get(examId);
      if (!entry) {
        entry = { patients: new Set<string>(), count: 0 };
        stats.set(examId, entry);
      }
      entry.patients.add(dossier.patientId);
      entry.count += 1;
      examCount += 1;
    }
  }

  const byExam: ExamActivityRow[] = Array.from(stats.entries())
    .map(([examId, entry]) => {
      const exam = catalogById.get(examId);
      const unitPrice = getExamUnitPrice(exam);
      return {
        examId,
        code: exam?.code ?? '—',
        name: examDisplayName(exam, examId),
        fullName: exam?.name ?? examDisplayName(exam, examId),
        category: exam?.category ?? 'Autre',
        patientsCount: entry.patients.size,
        examCount: entry.count,
        unitPrice,
        revenue: unitPrice * entry.count,
        missing: !exam,
      };
    })
    .sort(
      (a, b) =>
        b.examCount - a.examCount ||
        b.revenue - a.revenue ||
        a.name.localeCompare(b.name, 'fr')
    );

  const examRevenue = byExam.reduce((sum, row) => sum + row.revenue, 0);
  const otherRevenue = roundMoney(monthRecord?.otherRevenue ?? 0);
  const adjustment = roundMoney(monthRecord?.revenueAdjustment ?? 0);

  return {
    month,
    dossiersCount: billable.length,
    draftsExcluded,
    patientsCount: patientsAll.size,
    examCount,
    nfsCount: stats.get(NFS_EXAM_ID)?.count ?? 0,
    byExam,
    examRevenue,
    otherRevenue,
    adjustment,
    totalRevenue: examRevenue + otherRevenue + adjustment,
  };
}

export interface PrescriberPeriodRow {
  key: string;
  name: string;
  titre: string;
  service: string;
  dossiersCount: number;
  patientsCount: number;
  examCount: number;
  revenue: number;
  percentage: number;
  hasCustomPercentage: boolean;
  commission: number;
}

/**
 * Statistiques et ristournes par prescripteur sur un ensemble de dossiers
 * (un mois ou une année). Le taux personnalisé du prescripteur prime sur le
 * taux par défaut transmis.
 */
export function computePrescriberStats(
  dossiers: DossierReport[],
  catalog: ExamDefinition[],
  prescribers: AccountingPrescriber[],
  defaultPercentage: number
): PrescriberPeriodRow[] {
  const catalogById = new Map(catalog.map((exam) => [exam.id, exam]));
  const registryByKey = new Map(
    prescribers.map((prescriber) => [prescriberKey(prescriber.name), prescriber])
  );
  const fallbackPct = normalizePercentage(defaultPercentage);

  interface Bucket {
    name: string;
    dossiers: Set<string>;
    patients: Set<string>;
    services: Map<string, number>;
    examCount: number;
    revenue: number;
  }

  const buckets = new Map<string, Bucket>();
  for (const dossier of dossiers) {
    if (!isBillableDossier(dossier)) continue;
    const rawName = (dossier.prescripteur || '').trim();
    const name = rawName || NON_RENSEIGNE_PRESCRIBER;
    const key = prescriberKey(name);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        name,
        dossiers: new Set(),
        patients: new Set(),
        services: new Map(),
        examCount: 0,
        revenue: 0,
      };
      buckets.set(key, bucket);
    }
    bucket.dossiers.add(dossier.id);
    bucket.patients.add(dossier.patientId);
    const service = (dossier.service || '').trim();
    if (service) bucket.services.set(service, (bucket.services.get(service) ?? 0) + 1);
    const { examCount, revenue } = getExamRevenue(dossier, catalogById);
    bucket.examCount += examCount;
    bucket.revenue += revenue;
  }

  const rows: PrescriberPeriodRow[] = Array.from(buckets.entries()).map(([key, bucket]) => {
    const registry = registryByKey.get(key);
    const custom =
      registry !== undefined &&
      registry.percentage !== null &&
      registry.percentage !== undefined &&
      Number.isFinite(Number(registry.percentage));
    const percentage = custom ? normalizePercentage(registry?.percentage) : fallbackPct;
    const topService = Array.from(bucket.services.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')
    )[0]?.[0];

    return {
      key,
      name: bucket.name,
      titre: registry?.titre || 'Prescripteur',
      service: registry?.service || topService || '—',
      dossiersCount: bucket.dossiers.size,
      patientsCount: bucket.patients.size,
      examCount: bucket.examCount,
      revenue: bucket.revenue,
      percentage,
      hasCustomPercentage: custom,
      commission: roundMoney((bucket.revenue * percentage) / 100),
    };
  });

  return rows.sort(
    (a, b) =>
      b.revenue - a.revenue ||
      b.commission - a.commission ||
      a.name.localeCompare(b.name, 'fr')
  );
}

export interface PayrollLine {
  employeeId: string;
  name: string;
  role: string;
  phone?: string;
  active: boolean;
  amount: number;
  status: 'A_PAYER' | 'PAYE';
  paidAt?: string;
}

export interface MonthSummary {
  month: string;
  monthLabel: string;
  activity: MonthActivity;
  dossiersCount: number;
  draftsExcluded: number;
  patientsCount: number;
  examCount: number;
  nfsCount: number;
  examRevenue: number;
  otherRevenue: number;
  adjustment: number;
  totalRevenue: number;
  doctorPercentage: number;
  doctorShare: number;
  prescribers: PrescriberPeriodRow[];
  prescriberCommissions: number;
  expenses: AccountingExpense[];
  expensesTotal: number;
  expensesUnpaid: number;
  payrollLines: PayrollLine[];
  payrollTotal: number;
  payrollUnpaid: number;
  totalCharges: number;
  netResult: number;
  totalUnpaid: number;
  notes: string;
}

export interface MonthSummaryInput {
  month: string;
  dossiers: DossierReport[];
  catalog: ExamDefinition[];
  settings: AccountingSettings;
  months: AccountingMonth[];
  expenses: AccountingExpense[];
  employees: AccountingEmployee[];
  payroll: AccountingPayroll[];
  prescribers: AccountingPrescriber[];
}

export function getMonthRecord(
  months: AccountingMonth[],
  month: string
): AccountingMonth | undefined {
  return months.find((record) => record.month === month);
}

/**
 * Synthèse complète d'un mois :
 * recettes (examens + compléments) − part médecin − ristournes prescripteurs
 * − salaires − charges (loyer, consommables, autres) = résultat net.
 */
export function computeMonthSummary(input: MonthSummaryInput): MonthSummary {
  const monthRecord = getMonthRecord(input.months, input.month);
  const activity = computeMonthActivity(
    input.month,
    input.dossiers,
    input.catalog,
    monthRecord
  );

  const doctorPercentage = normalizePercentage(
    monthRecord?.doctorPercentage ?? input.settings.doctorPercentage
  );
  const prescriberPercentage = normalizePercentage(
    monthRecord?.prescriberPercentage ?? input.settings.prescriberPercentage
  );
  const doctorShare = roundMoney((activity.totalRevenue * doctorPercentage) / 100);

  const monthDossiers = input.dossiers.filter(
    (dossier) => monthKeyFromDate(dossier.date) === input.month
  );
  const prescribers = computePrescriberStats(
    monthDossiers,
    input.catalog,
    input.prescribers,
    prescriberPercentage
  );
  const prescriberCommissions = prescribers.reduce((sum, row) => sum + row.commission, 0);

  const expenses = input.expenses
    .filter((expense) => expense.month === input.month)
    .slice()
    .sort(
      (a, b) =>
        a.category.localeCompare(b.category) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.label.localeCompare(b.label, 'fr')
    );
  const expensesTotal = expenses.reduce((sum, expense) => sum + roundMoney(expense.amount), 0);
  const expensesUnpaid = expenses
    .filter((expense) => expense.status === 'A_PAYER')
    .reduce((sum, expense) => sum + roundMoney(expense.amount), 0);

  const payrollByEmployee = new Map(
    input.payroll
      .filter((record) => record.month === input.month)
      .map((record) => [record.employeeId, record])
  );
  const payrollLines: PayrollLine[] = input.employees
    .filter((employee) => employee.active || payrollByEmployee.has(employee.id))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .map((employee) => {
      const record = payrollByEmployee.get(employee.id);
      const status = record?.status ?? 'A_PAYER';
      const paidAmount =
        status === 'PAYE' && record && typeof record.amount === 'number' && Number.isFinite(record.amount)
          ? roundMoney(record.amount)
          : undefined;
      return {
        employeeId: employee.id,
        name: employee.name,
        role: employee.role,
        phone: employee.phone,
        active: employee.active,
        amount: paidAmount ?? roundMoney(employee.monthlySalary),
        status,
        paidAt: record?.paidAt,
      };
    });
  const payrollTotal = payrollLines.reduce((sum, line) => sum + line.amount, 0);
  const payrollUnpaid = payrollLines
    .filter((line) => line.status === 'A_PAYER')
    .reduce((sum, line) => sum + line.amount, 0);

  const totalCharges =
    doctorShare + prescriberCommissions + expensesTotal + payrollTotal;

  return {
    month: input.month,
    monthLabel: monthLabel(input.month),
    activity,
    dossiersCount: activity.dossiersCount,
    draftsExcluded: activity.draftsExcluded,
    patientsCount: activity.patientsCount,
    examCount: activity.examCount,
    nfsCount: activity.nfsCount,
    examRevenue: activity.examRevenue,
    otherRevenue: activity.otherRevenue,
    adjustment: activity.adjustment,
    totalRevenue: activity.totalRevenue,
    doctorPercentage,
    doctorShare,
    prescribers,
    prescriberCommissions,
    expenses,
    expensesTotal,
    expensesUnpaid,
    payrollLines,
    payrollTotal,
    payrollUnpaid,
    totalCharges,
    netResult: activity.totalRevenue - totalCharges,
    totalUnpaid: expensesUnpaid + payrollUnpaid,
    notes: monthRecord?.notes ?? '',
  };
}

export interface YearSummary {
  year: string;
  months: MonthSummary[];
  dossiersCount: number;
  draftsExcluded: number;
  /** Patients distincts sur l'année entière. */
  patientsCount: number;
  examCount: number;
  nfsCount: number;
  totalRevenue: number;
  examRevenue: number;
  otherRevenue: number;
  adjustment: number;
  doctorShare: number;
  prescriberCommissions: number;
  expensesTotal: number;
  expensesUnpaid: number;
  payrollTotal: number;
  payrollUnpaid: number;
  expensesByCategory: Record<AccountingExpenseCategory, number>;
  totalCharges: number;
  netResult: number;
  totalUnpaid: number;
}

export interface YearSummaryInput {
  dossiers: DossierReport[];
  catalog: ExamDefinition[];
  settings: AccountingSettings;
  months: AccountingMonth[];
  expenses: AccountingExpense[];
  employees: AccountingEmployee[];
  payroll: AccountingPayroll[];
  prescribers: AccountingPrescriber[];
}

export function computeYearSummaries(year: string, input: YearSummaryInput): YearSummary {
  const monthSummaries = monthsOfYear(year).map((month) =>
    computeMonthSummary({ ...input, month })
  );

  const yearDossiers = input.dossiers.filter(
    (dossier) => yearKeyFromDate(dossier.date) === year
  );
  const draftsExcluded = yearDossiers.filter(
    (dossier) => dossier.statut === 'BROUILLON'
  ).length;
  const billable = yearDossiers.filter(isBillableDossier);
  const uniquePatients = new Set(billable.map((dossier) => dossier.patientId));

  const sum = (selector: (summary: MonthSummary) => number) =>
    monthSummaries.reduce((total, summary) => total + selector(summary), 0);

  const expensesByCategory: Record<AccountingExpenseCategory, number> = {
    LOYER: 0,
    CONSOMMABLES: 0,
    AUTRE: 0,
  };
  for (const expense of input.expenses) {
    if (!expense.month.startsWith(`${year}-`)) continue;
    const category: AccountingExpenseCategory =
      expense.category === 'LOYER' || expense.category === 'CONSOMMABLES'
        ? expense.category
        : 'AUTRE';
    expensesByCategory[category] += roundMoney(expense.amount);
  }

  const totalRevenue = sum((summary) => summary.totalRevenue);
  const doctorShare = sum((summary) => summary.doctorShare);
  const prescriberCommissions = sum((summary) => summary.prescriberCommissions);
  const expensesTotal = sum((summary) => summary.expensesTotal);
  const payrollTotal = sum((summary) => summary.payrollTotal);
  const totalCharges = doctorShare + prescriberCommissions + expensesTotal + payrollTotal;

  return {
    year,
    months: monthSummaries,
    dossiersCount: billable.length,
    draftsExcluded,
    patientsCount: uniquePatients.size,
    examCount: sum((summary) => summary.examCount),
    nfsCount: sum((summary) => summary.nfsCount),
    totalRevenue,
    examRevenue: sum((summary) => summary.examRevenue),
    otherRevenue: sum((summary) => summary.otherRevenue),
    adjustment: sum((summary) => summary.adjustment),
    doctorShare,
    prescriberCommissions,
    expensesTotal,
    expensesUnpaid: sum((summary) => summary.expensesUnpaid),
    payrollTotal,
    payrollUnpaid: sum((summary) => summary.payrollUnpaid),
    expensesByCategory,
    totalCharges,
    netResult: totalRevenue - totalCharges,
    totalUnpaid: sum((summary) => summary.totalUnpaid),
  };
}

export interface PrescriberYearRow extends PrescriberPeriodRow {
  /** Taux personnalisé sinon taux global (les dérogations mensuelles restent appliquées au calcul). */
  monthDossiersCount: number;
  monthPatientsCount: number;
  monthExamCount: number;
  monthRevenue: number;
  monthCommission: number;
  yearDossiersCount: number;
  yearPatientsCount: number;
  yearExamCount: number;
  yearRevenue: number;
  yearCommission: number;
}

export interface PrescriberYearInput {
  year: string;
  month: string;
  dossiers: DossierReport[];
  catalog: ExamDefinition[];
  settings: AccountingSettings;
  months: AccountingMonth[];
  prescribers: AccountingPrescriber[];
}

/**
 * Ristournes par prescripteur : mois sélectionné + cumul annuel.
 * Le cumul annuel additionne les commissions mois par mois afin de respecter
 * les éventuels taux spécifiques définis dans la fiche mensuelle.
 */
export function computePrescriberYearRows(input: PrescriberYearInput): PrescriberYearRow[] {
  const { year, month, dossiers, catalog, settings, months, prescribers } = input;
  const monthRecordMap = new Map(months.map((record) => [record.month, record]));
  const billable = dossiers.filter(isBillableDossier);
  const yearDossiers = billable.filter((dossier) => yearKeyFromDate(dossier.date) === year);
  const monthDossiers = billable.filter((dossier) => monthKeyFromDate(dossier.date) === month);

  const annualCommissions = new Map<string, number>();
  let selectedMonthDefault = normalizePercentage(settings.prescriberPercentage);

  for (const monthKey of monthsOfYear(year)) {
    const record = monthRecordMap.get(monthKey);
    const fallback = normalizePercentage(
      record?.prescriberPercentage ?? settings.prescriberPercentage
    );
    if (monthKey === month) selectedMonthDefault = fallback;
    const monthRows = computePrescriberStats(
      billable.filter((dossier) => monthKeyFromDate(dossier.date) === monthKey),
      catalog,
      prescribers,
      fallback
    );
    for (const row of monthRows) {
      annualCommissions.set(row.key, (annualCommissions.get(row.key) ?? 0) + row.commission);
    }
  }

  const yearRows = computePrescriberStats(
    yearDossiers,
    catalog,
    prescribers,
    normalizePercentage(settings.prescriberPercentage)
  );
  const monthRows = computePrescriberStats(
    monthDossiers,
    catalog,
    prescribers,
    selectedMonthDefault
  );
  const monthByKey = new Map(monthRows.map((row) => [row.key, row]));

  return yearRows.map((row) => {
    const monthRow = monthByKey.get(row.key);
    return {
      ...row,
      yearCommission: annualCommissions.get(row.key) ?? 0,
      monthDossiersCount: monthRow?.dossiersCount ?? 0,
      monthPatientsCount: monthRow?.patientsCount ?? 0,
      monthExamCount: monthRow?.examCount ?? 0,
      monthRevenue: monthRow?.revenue ?? 0,
      monthCommission: monthRow?.commission ?? 0,
      yearDossiersCount: row.dossiersCount,
      yearPatientsCount: row.patientsCount,
      yearExamCount: row.examCount,
      yearRevenue: row.revenue,
    };
  });
}
