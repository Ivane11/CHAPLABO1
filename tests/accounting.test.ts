import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/database/schema';
import { EXAM_CATALOG, DEFAULT_LAB_SETTINGS } from '../src/data/initialData';
import {
  computeMonthActivity,
  computeMonthSummary,
  computePrescriberStats,
  computePrescriberYearRows,
  computeYearSummaries,
  formatFcfa,
  monthKeyFromDate,
  normalizePercentage,
  prescriberKey,
} from '../src/accounting/calculations';
import {
  DEFAULT_ACCOUNTING_SETTINGS,
  loadAccountingData,
  putAccountingEmployee,
  putAccountingExpense,
  putAccountingPayroll,
  putAccountingPrescriber,
  removeAccountingEmployee,
  saveAccountingMonth,
  saveAccountingSettings,
} from '../src/accounting/storage';
import {
  ACCOUNTING_PASSWORD,
  ACCOUNTING_USERNAME,
  verifyAccountingCredentials,
} from '../src/accounting/auth';
import {
  buildAccountingCsv,
  buildAccountingSheetHtml,
} from '../src/accounting/sheetExport';
import { StorageService } from '../src/utils/storage';
import type {
  AccountingEmployee,
  AccountingExpense,
  AccountingMonth,
  AccountingPayroll,
  AccountingPrescriber,
  AccountingSettings,
  DossierReport,
} from '../src/types';

const baseDossier = (
  id: string,
  patientId: string,
  date: string,
  prescripteur: string,
  exams: string[],
  statut: DossierReport['statut'] = 'VALIDE',
  service = 'Maternité'
): DossierReport => ({
  id,
  patientId,
  date,
  nomExamen: exams.includes('EXM-NFS') ? 'NFS' : 'Bilan',
  type: 'MULTIPLE',
  sampleType: 'Sang total EDTA',
  automateType: 'Sysmex XN',
  prescripteur,
  service,
  statut,
  examensInclus: exams,
  resultats: {},
});

const dossiers: DossierReport[] = [
  baseDossier('DOS-1', 'PAT-1', '2026-11-03', 'Dr Amadou Fall', ['EXM-NFS', 'EXM-INFLAM-CRP']),
  baseDossier('DOS-2', 'PAT-1', '2026-11-05', 'Dr Amadou Fall', ['EXM-NFS'], 'EN_COURS'),
  baseDossier('DOS-3', 'PAT-2', '2026-11-06', 'Dr Awa Bamba', ['EXM-NFS', 'EXM-BIO-GLYCEMIE'], 'A_VALIDER', 'Pédiatrie'),
  baseDossier('DOS-4', 'PAT-3', '2026-11-07', 'Dr Awa Bamba', ['EXM-NFS'], 'BROUILLON'),
  baseDossier('DOS-5', 'PAT-1', '2026-10-15', 'Dr Amadou Fall', ['EXM-INFLAM-CRP']),
  baseDossier('DOS-6', 'PAT-4', '2026-12-01', 'Dr Awa Bamba', ['EXM-NFS', 'EXM-INCONNU']),
];

const defaultSettings: AccountingSettings = {
  ...DEFAULT_ACCOUNTING_SETTINGS,
  doctorPercentage: 10,
  prescriberPercentage: 5,
};

const novemberRecord: AccountingMonth = {
  id: '2026-11',
  month: '2026-11',
  otherRevenue: 1000,
  revenueAdjustment: -500,
  doctorPercentage: 12,
  prescriberPercentage: 8,
  updatedAt: '2026-11-30T00:00:00.000Z',
};

const employees: AccountingEmployee[] = [
  {
    id: 'EMP-1',
    name: 'Awa Koné',
    role: 'Technicienne',
    monthlySalary: 15000,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'EMP-2',
    name: 'Moussa Traoré',
    role: 'Secrétaire',
    monthlySalary: 10000,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'EMP-3',
    name: 'Ancien employé',
    role: 'Stagiaire',
    monthlySalary: 5000,
    active: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const payroll: AccountingPayroll[] = [
  {
    id: '2026-11::EMP-2',
    month: '2026-11',
    employeeId: 'EMP-2',
    status: 'PAYE',
    amount: 12000,
    paidAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: '2026-10::EMP-3',
    month: '2026-10',
    employeeId: 'EMP-3',
    status: 'PAYE',
    amount: 4000,
    paidAt: '2026-10-30T10:00:00.000Z',
    updatedAt: '2026-10-30T10:00:00.000Z',
  },
];

const expenses: AccountingExpense[] = [
  {
    id: 'DEP-1',
    month: '2026-11',
    label: 'Loyer local',
    category: 'LOYER',
    amount: 20000,
    status: 'A_PAYER',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'DEP-2',
    month: '2026-11',
    label: 'Réactifs Sysmex',
    category: 'CONSOMMABLES',
    amount: 4000,
    status: 'PAYE',
    paidAt: '2026-11-12T09:00:00.000Z',
    createdAt: '2026-11-02T08:00:00.000Z',
  },
  {
    id: 'DEP-3',
    month: '2026-10',
    label: 'Loyer local',
    category: 'LOYER',
    amount: 20000,
    status: 'PAYE',
    paidAt: '2026-10-05T09:00:00.000Z',
    createdAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'DEP-4',
    month: '2026-11',
    label: 'Produit entretien',
    category: 'AUTRE',
    amount: 1500,
    status: 'A_PAYER',
    createdAt: '2026-11-03T08:00:00.000Z',
  },
];

const prescribers: AccountingPrescriber[] = [
  {
    id: 'PRESC-1',
    name: 'Dr Amadou Fall',
    titre: 'Gynécologue',
    service: 'Maternité',
    percentage: 10,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('Comptabilité — activité, recettes et NFS', () => {
  it('calcule patients distincts, actes, NFS et recettes par examen hors brouillons', () => {
    const activity = computeMonthActivity('2026-11', dossiers, EXAM_CATALOG, novemberRecord);

    expect(activity.dossiersCount).toBe(3);
    expect(activity.draftsExcluded).toBe(1);
    expect(activity.patientsCount).toBe(2);
    expect(activity.examCount).toBe(5);
    expect(activity.nfsCount).toBe(3);

    const nfs = activity.byExam.find((row) => row.examId === 'EXM-NFS')!;
    expect(nfs.patientsCount).toBe(2); // PAT-1 et PAT-2, pas PAT-3 (brouillon)
    expect(nfs.examCount).toBe(3); // DOS-1, DOS-2, DOS-3
    expect(nfs.unitPrice).toBe(3500);
    expect(nfs.revenue).toBe(10500);

    const crp = activity.byExam.find((row) => row.examId === 'EXM-INFLAM-CRP')!;
    expect(crp.examCount).toBe(1);
    expect(crp.revenue).toBe(2500);

    const gly = activity.byExam.find((row) => row.examId === 'EXM-BIO-GLYCEMIE')!;
    expect(gly.examCount).toBe(1);
    expect(gly.revenue).toBe(1500);

    expect(activity.examRevenue).toBe(14500);
    expect(activity.otherRevenue).toBe(1000);
    expect(activity.adjustment).toBe(-500);
    expect(activity.totalRevenue).toBe(15000);
  });

  it('utilise les tarifs courants du catalogue et ne valorise pas un examen inconnu', () => {
    const modifiedCatalog = EXAM_CATALOG.map((exam) =>
      exam.id === 'EXM-NFS' ? { ...exam, price: 5000 } : exam
    );
    const activity = computeMonthActivity('2026-11', dossiers, modifiedCatalog, novemberRecord);
    expect(activity.byExam.find((row) => row.examId === 'EXM-NFS')!.revenue).toBe(15000);
    expect(activity.examRevenue).toBe(19000);

    const december = computeMonthActivity('2026-12', dossiers, EXAM_CATALOG);
    const unknown = december.byExam.find((row) => row.examId === 'EXM-INCONNU')!;
    expect(unknown.missing).toBe(true);
    expect(unknown.unitPrice).toBe(0);
    expect(unknown.revenue).toBe(0);
    expect(december.examRevenue).toBe(3500); // seule la NFS est valorisée
  });

  it('gère un mois sans dossier sans division par zéro ni valeur inventée', () => {
    const summary = computeMonthSummary({
      month: '2026-03',
      dossiers,
      catalog: EXAM_CATALOG,
      settings: defaultSettings,
      months: [],
      expenses: [],
      employees: [],
      payroll: [],
      prescribers: [],
    });
    expect(summary.totalRevenue).toBe(0);
    expect(summary.examCount).toBe(0);
    expect(summary.nfsCount).toBe(0);
    expect(summary.netResult).toBe(0);
    expect(summary.totalCharges).toBe(0);
    // Aucun taux par défaut inventé : 0 % tant que l'utilisateur ne configure rien.
    const untouched = computeMonthSummary({
      month: '2026-03',
      dossiers,
      catalog: EXAM_CATALOG,
      settings: DEFAULT_ACCOUNTING_SETTINGS,
      months: [],
      expenses: [],
      employees: [],
      payroll: [],
      prescribers: [],
    });
    expect(untouched.doctorPercentage).toBe(0);
    expect(untouched.doctorShare).toBe(0);
    expect(untouched.prescriberCommissions).toBe(0);
  });

  it('extrait correctement les clés de mois et normalise les pourcentages', () => {
    expect(monthKeyFromDate('2026-11-03')).toBe('2026-11');
    expect(monthKeyFromDate('2026-11-03T12:30:00.000Z')).toBe('2026-11');
    expect(prescriberKey('Dr. Amadou Fall')).toBe('dr-amadou-fall');
    expect(prescriberKey('Dr Amadou Fall')).toBe('dr-amadou-fall');
    expect(normalizePercentage(12.345)).toBe(12.35);
    expect(normalizePercentage(-5)).toBe(0);
    expect(normalizePercentage(180)).toBe(100);
    expect(normalizePercentage(null)).toBe(0);
    expect(formatFcfa(1500).replace(/\s/g, ' ')).toBe('1 500 FCFA');
  });
});

describe('Comptabilité — prescripteurs, ristournes et parts', () => {
  it('applique la hiérarchie taux prescripteur > taux du mois > taux global', () => {
    const rows = computePrescriberStats(
      dossiers.filter((dossier) => dossier.date.startsWith('2026-11')),
      EXAM_CATALOG,
      prescribers,
      8 // taux du mois de novembre
    );
    const fall = rows.find((row) => row.name === 'Dr Amadou Fall')!;
    const bamba = rows.find((row) => row.name === 'Dr Awa Bamba')!;

    // Dr Amadou Fall : 2 dossiers, 9 500 FCFA de CA, taux dédié 10 %
    expect(fall.revenue).toBe(9500);
    expect(fall.dossiersCount).toBe(2);
    expect(fall.percentage).toBe(10);
    expect(fall.hasCustomPercentage).toBe(true);
    expect(fall.commission).toBe(950);

    // Dr Awa Bamba : 1 dossier facturable (brouillon exclu), 5 000 FCFA, taux du mois 8 %
    expect(bamba.revenue).toBe(5000);
    expect(bamba.dossiersCount).toBe(1);
    expect(bamba.percentage).toBe(8);
    expect(bamba.hasCustomPercentage).toBe(false);
    expect(bamba.commission).toBe(400);
    expect(bamba.service).toBe('Pédiatrie');
  });

  it('calcule la synthèse mensuelle complète (part médecin, charges, salaires, net)', () => {
    const summary = computeMonthSummary({
      month: '2026-11',
      dossiers,
      catalog: EXAM_CATALOG,
      settings: defaultSettings,
      months: [novemberRecord],
      expenses,
      employees,
      payroll,
      prescribers,
    });

    // Taux du mois : médecin 12 %, prescripteurs 8 % (dérogation mensuelle)
    expect(summary.doctorPercentage).toBe(12);
    expect(summary.doctorShare).toBe(1800); // 15 000 × 12 %
    expect(summary.prescriberCommissions).toBe(1350); // 950 + 400

    // Charges : 20 000 + 4 000 + 1 500 = 25 500, dont 21 500 à payer
    expect(summary.expenses).toHaveLength(3);
    expect(summary.expensesTotal).toBe(25500);
    expect(summary.expensesUnpaid).toBe(21500);

    // Salaires : EMP-1 15 000 (à payer) + EMP-2 12 000 payé (montant versé conservé)
    // EMP-3 inactif sans paie en novembre est exclu.
    expect(summary.payrollLines.map((line) => line.employeeId)).toEqual(['EMP-1', 'EMP-2']);
    const emp1 = summary.payrollLines.find((line) => line.employeeId === 'EMP-1')!;
    const emp2 = summary.payrollLines.find((line) => line.employeeId === 'EMP-2')!;
    expect(emp1.status).toBe('A_PAYER');
    expect(emp1.amount).toBe(15000);
    expect(emp2.status).toBe('PAYE');
    expect(emp2.amount).toBe(12000);
    expect(summary.payrollTotal).toBe(27000);
    expect(summary.payrollUnpaid).toBe(15000);

    expect(summary.totalCharges).toBe(1800 + 1350 + 25500 + 27000);
    expect(summary.totalCharges).toBe(55650);
    expect(summary.netResult).toBe(15000 - 55650);
    expect(summary.netResult).toBe(-40650);
    expect(summary.totalUnpaid).toBe(21500 + 15000);
    expect(summary.notes).toBe('');
  });

  it('cumule les ristournes annuelles mois par mois en respectant les dérogations', () => {
    const rows = computePrescriberYearRows({
      year: '2026',
      month: '2026-11',
      dossiers,
      catalog: EXAM_CATALOG,
      settings: defaultSettings,
      months: [novemberRecord],
      prescribers,
    });

    const fall = rows.find((row) => row.name === 'Dr Amadou Fall')!;
    // Novembre : 9 500 × 10 % = 950 ; octobre : 2 500 × 10 % (taux dédié) = 250
    expect(fall.monthRevenue).toBe(9500);
    expect(fall.monthCommission).toBe(950);
    expect(fall.yearRevenue).toBe(12000);
    expect(fall.yearCommission).toBe(1200);

    const bamba = rows.find((row) => row.name === 'Dr Awa Bamba')!;
    // Novembre : 5 000 × 8 % (dérogation du mois) = 400 ; décembre : 3 500 × 5 % (global) = 175
    expect(bamba.monthCommission).toBe(400);
    expect(bamba.yearCommission).toBe(575);
  });

  it('retire un taux personnalisé quand le taux redevient celui par défaut', () => {
    const rows = computePrescriberStats(
      dossiers.filter((dossier) => dossier.date.startsWith('2026-11')),
      EXAM_CATALOG,
      [{ ...prescribers[0], percentage: null }],
      8
    );
    const fall = rows.find((row) => row.name === 'Dr Amadou Fall')!;
    expect(fall.percentage).toBe(8);
    expect(fall.hasCustomPercentage).toBe(false);
    expect(fall.commission).toBe(760); // 9 500 × 8 %
  });
});

describe('Comptabilité — synthèse annuelle', () => {
  it('additionne les 12 mois et distingue patients annuels et mensuels', () => {
    const yearSummary = computeYearSummaries('2026', {
      dossiers,
      catalog: EXAM_CATALOG,
      settings: defaultSettings,
      months: [novemberRecord],
      expenses,
      employees,
      payroll,
      prescribers,
    });

    expect(yearSummary.months).toHaveLength(12);
    expect(yearSummary.dossiersCount).toBe(5); // 3 nov + 1 oct + 1 déc (brouillon exclu)
    expect(yearSummary.draftsExcluded).toBe(1);
    expect(yearSummary.patientsCount).toBe(3); // PAT-1, PAT-2, PAT-4
    expect(yearSummary.examCount).toBe(5 + 1 + 2);
    expect(yearSummary.nfsCount).toBe(3 + 0 + 1);

    // Novembre 15 000 + octobre 2 500 + décembre 3 500 (examen inconnu à 0)
    expect(yearSummary.totalRevenue).toBe(21000);
    expect(yearSummary.examRevenue).toBe(20500);
    expect(yearSummary.otherRevenue).toBe(1000);
    expect(yearSummary.adjustment).toBe(-500);

    // Octobre : médecin 10 % de 2 500 = 250, ristourne Dr Fall 10 % = 250
    // Novembre : médecin 1 800, ristournes 1 350
    // Décembre : médecin 350, ristourne Dr Bamba 175
    expect(yearSummary.doctorShare).toBe(250 + 1800 + 350);
    expect(yearSummary.prescriberCommissions).toBe(250 + 1350 + 175);

    expect(yearSummary.expensesByCategory).toEqual({
      LOYER: 40000,
      CONSOMMABLES: 4000,
      AUTRE: 1500,
    });
    expect(yearSummary.expensesTotal).toBe(45500);

    // Salaires : les 2 employés actifs sont rémunérés chaque mois (12 × 25 000),
    // + complément de 2 000 pour EMP-2 en novembre (12 000 payés) + 4 000 pour
    // EMP-3 (inactif mais payé) en octobre.
    expect(yearSummary.payrollTotal).toBe(12 * 25000 + 2000 + 4000);
    expect(yearSummary.payrollTotal).toBe(306000);
    const totalCharges =
      yearSummary.doctorShare +
      yearSummary.prescriberCommissions +
      yearSummary.expensesTotal +
      yearSummary.payrollTotal;
    expect(yearSummary.totalCharges).toBe(totalCharges);
    expect(yearSummary.netResult).toBe(21000 - totalCharges);
  });
});

describe('Comptabilité — authentification et exports', () => {
  it('accepte uniquement le compte Chapmed / chapmed2026', () => {
    expect(ACCOUNTING_USERNAME).toBe('Chapmed');
    expect(ACCOUNTING_PASSWORD).toBe('chapmed2026');
    expect(verifyAccountingCredentials('Chapmed', 'chapmed2026')).toBe(true);
    expect(verifyAccountingCredentials('chapmed', 'chapmed2026')).toBe(true);
    expect(verifyAccountingCredentials('  CHAPMED  ', 'chapmed2026')).toBe(true);
    expect(verifyAccountingCredentials('Chapmed', 'CHAPMED2026')).toBe(false);
    expect(verifyAccountingCredentials('admin', 'admin')).toBe(false);
    expect(verifyAccountingCredentials('Chapmed', '')).toBe(false);
  });

  it('génère une fiche HTML et un CSV contenant les données du mois', () => {
    const summary = computeMonthSummary({
      month: '2026-11',
      dossiers,
      catalog: EXAM_CATALOG,
      settings: defaultSettings,
      months: [novemberRecord],
      expenses,
      employees,
      payroll,
      prescribers,
    });
    const html = buildAccountingSheetHtml(summary, DEFAULT_LAB_SETTINGS);
    const flatHtml = html.replace(/\s/g, ' ');
    expect(flatHtml).toContain('Fiche comptable mensuelle');
    expect(flatHtml).toContain('Novembre 2026');
    expect(flatHtml).toContain('14 500 FCFA');
    expect(flatHtml).toContain('Dr Amadou Fall');
    expect(flatHtml).toContain('Loyer local');

    const csv = buildAccountingCsv(summary);
    expect(csv).toContain('CHAPLAB — Fiche comptable mensuelle;Novembre 2026');
    expect(csv).toContain('Résultat net;-40650');
    expect(csv).toContain('Awa Koné;Technicienne;À payer;15000');
    expect(csv).toContain('Dr Awa Bamba;1;5000;8;400');

    // Échappement HTML d'un libellé saisi par l'utilisateur
    const withHtmlExpense = {
      ...summary,
      notes: '<script>alert("x")</script>',
    };
    const safeHtml = buildAccountingSheetHtml(withHtmlExpense, DEFAULT_LAB_SETTINGS);
    expect(safeHtml).not.toContain('<script>alert');
    expect(safeHtml).toContain('&lt;script&gt;');
  });
});

describe('Comptabilité — persistance locale (Dexie v3)', () => {
  beforeEach(async () => {
    await db.open();
    await Promise.all([
      db.accountingSettings.clear(),
      db.accountingMonths.clear(),
      db.accountingExpenses.clear(),
      db.accountingEmployees.clear(),
      db.accountingPayroll.clear(),
      db.accountingPrescribers.clear(),
    ]);
  });

  it('charge des paramètres par défaut à 0 % quand rien n’est enregistré', async () => {
    const loaded = await loadAccountingData();
    expect(loaded.settings.doctorPercentage).toBe(0);
    expect(loaded.settings.prescriberPercentage).toBe(0);
    expect(loaded.months).toEqual([]);
    expect(loaded.employees).toEqual([]);
  });

  it('persiste paramètres, mois, charges, employés, paie et prescripteurs', async () => {
    const settings = await saveAccountingSettings({
      ...defaultSettings,
      id: 'main',
      updatedAt: '',
    });
    expect(settings.id).toBe('main');
    expect(settings.updatedAt).not.toBe('');

    await saveAccountingMonth({ ...novemberRecord, id: 'ignored' });
    await putAccountingExpense(expenses[0]);
    await putAccountingEmployee(employees[0]);
    await putAccountingPayroll(payroll[0]);
    // Même identifiant fonctionnel : la paie est mise à jour, pas dupliquée.
    await putAccountingPayroll({ ...payroll[0], status: 'A_PAYER', amount: undefined });
    await putAccountingPrescriber(prescribers[0]);

    const loaded = await loadAccountingData();
    expect(loaded.settings.doctorPercentage).toBe(10);
    expect(loaded.settings.prescriberPercentage).toBe(5);
    expect(loaded.months).toHaveLength(1);
    expect(loaded.months[0].id).toBe('2026-11');
    expect(loaded.months[0].doctorPercentage).toBe(12);
    expect(loaded.expenses).toHaveLength(1);
    expect(loaded.employees).toHaveLength(1);
    expect(loaded.payroll).toHaveLength(1);
    expect(loaded.payroll[0].id).toBe('2026-11::EMP-2');
    expect(loaded.payroll[0].status).toBe('A_PAYER');
    expect(loaded.prescribers[0].percentage).toBe(10);
  });

  it('supprime en cascade les paiements de salaire d’un employé supprimé', async () => {
    await putAccountingEmployee(employees[0]);
    await putAccountingPayroll({
      id: '2026-11::EMP-1',
      month: '2026-11',
      employeeId: 'EMP-1',
      status: 'PAYE',
      amount: 15000,
      updatedAt: '2026-11-30T00:00:00.000Z',
    });
    await putAccountingPayroll({ ...payroll[0] });
    await removeAccountingEmployee('EMP-1');

    const remaining = await db.accountingPayroll.toArray();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].employeeId).toBe('EMP-2');
  });
});

describe('Comptabilité — sauvegarde, restauration et réinitialisation', () => {
  beforeEach(async () => {
    await db.open();
  });

  it('accepte les champs comptables optionnels et refuse les types invalides', () => {
    expect(
      StorageService.validateBackup({
        version: '3.0.0',
        schemaVersion: 3,
        patients: [],
        dossiers: [],
        catalog: [],
        accountingSettings: [],
        accountingMonths: [],
        accountingExpenses: [],
        accountingEmployees: [],
        accountingPayroll: [],
        accountingPrescribers: [],
      })
    ).toEqual([]);

    // Sauvegarde antérieure au module : les clés absentes restent valides.
    expect(
      StorageService.validateBackup({ patients: [], dossiers: [], catalog: [] })
    ).toEqual([]);

    const errors = StorageService.validateBackup({
      accountingEmployees: { id: 'EMP-1' },
      accountingMonths: 'novembre',
    });
    expect(errors).toContain('Le champ "accountingEmployees" doit être un tableau.');
    expect(errors).toContain('Le champ "accountingMonths" doit être un tableau.');
  });

  it('restaure les tables comptables depuis une sauvegarde puis les efface au reset', async () => {
    const backup = {
      version: '3.0.0',
      schemaVersion: 3,
      exportDate: '2026-12-01T00:00:00.000Z',
      patients: [],
      dossiers: [],
      catalog: EXAM_CATALOG,
      equipments: [],
      settings: DEFAULT_LAB_SETTINGS,
      accountingSettings: [
        { ...defaultSettings, id: 'main', updatedAt: '2026-11-30T00:00:00.000Z' },
      ],
      accountingMonths: [novemberRecord],
      accountingExpenses: [expenses[0]],
      accountingEmployees: [employees[0]],
      accountingPayroll: [payroll[0]],
      accountingPrescribers: [prescribers[0]],
    };

    const result = await StorageService.importDatabaseBackup(JSON.stringify(backup));
    expect(result).toEqual({ success: true, errors: [] });

    const loaded = await loadAccountingData();
    expect(loaded.settings.doctorPercentage).toBe(10);
    expect(loaded.settings.prescriberPercentage).toBe(5);
    expect(loaded.months).toHaveLength(1);
    expect(loaded.months[0].month).toBe('2026-11');
    expect(loaded.expenses).toHaveLength(1);
    expect(loaded.employees).toHaveLength(1);
    expect(loaded.payroll).toHaveLength(1);
    expect(loaded.prescribers).toHaveLength(1);

    await StorageService.factoryReset();
    const cleared = await loadAccountingData();
    expect(cleared.settings.doctorPercentage).toBe(0);
    expect(cleared.months).toEqual([]);
    expect(cleared.expenses).toEqual([]);
    expect(cleared.employees).toEqual([]);
    expect(cleared.payroll).toEqual([]);
    expect(cleared.prescribers).toEqual([]);
  });
});
