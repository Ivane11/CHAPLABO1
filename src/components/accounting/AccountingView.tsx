import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Loader2,
  Lock,
  Receipt,
  RefreshCw,
  Users,
} from 'lucide-react';
import type {
  AccountingData,
  AccountingEmployee,
  AccountingExpense,
  AccountingMonth,
  AccountingPrescriber,
  AccountingSettings,
  DossierReport,
  ExamDefinition,
  LabSettings,
} from '../../types';
import {
  computeMonthSummary,
  computePrescriberYearRows,
  computeYearSummaries,
  currentMonthKey,
  formatFcfa,
  generateAccountingId,
  monthKeyFromDate,
  monthLabel,
  monthsOfYear,
  normalizePercentage,
  prescriberKey,
  roundMoney,
  shortMonthLabel,
} from '../../accounting/calculations';
import {
  DEFAULT_ACCOUNTING_SETTINGS,
  loadAccountingData,
  putAccountingEmployee,
  putAccountingExpense,
  putAccountingPayroll,
  putAccountingPrescriber,
  removeAccountingEmployee,
  removeAccountingExpense,
  saveAccountingMonth,
  saveAccountingSettings,
} from '../../accounting/storage';
import { AccountingLogin } from './AccountingLogin';
import { AccountingOverviewTab } from './AccountingOverviewTab';
import { AccountingActivityTab } from './AccountingActivityTab';
import { AccountingPrescribersTab } from './AccountingPrescribersTab';
import { AccountingChargesTab } from './AccountingChargesTab';
import { AccountingSheetTab } from './AccountingSheetTab';
import type { AccountingTab, AccountingWorkspaceActions } from './accountingTypes';

interface AccountingViewProps {
  dossiers: DossierReport[];
  catalog: ExamDefinition[];
  settings: LabSettings;
}

const TABS: Array<{
  id: AccountingTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  cellRef: string;
  formula: (month: string) => string;
}> = [
  {
    id: 'overview',
    label: "Vue d'ensemble",
    icon: BarChart3,
    cellRef: 'B4',
    formula: () =>
      '= SOMME(CA_examens; Autres_recettes; Ajustement) − Part_médecin − Ristournes − Salaires − Charges',
  },
  {
    id: 'activity',
    label: 'Activité & Recettes',
    icon: FlaskConical,
    cellRef: 'C5',
    formula: () => '= CA_examens + Autres_recettes + Ajustement',
  },
  {
    id: 'prescribers',
    label: 'Prescripteurs',
    icon: Users,
    cellRef: 'D3',
    formula: () => '= CA_prescripteur × Taux (personnalisé > mois > global)',
  },
  {
    id: 'charges',
    label: 'Employés & Charges',
    icon: Receipt,
    cellRef: 'E2',
    formula: () => '= SOMME(Salaires) + SOMME(Loyer; Consommables; Autres)',
  },
  {
    id: 'sheet',
    label: 'Fiche mensuelle',
    icon: FileText,
    cellRef: 'A1',
    formula: (month) => `= FICHE_MENSUELLE("${monthLabel(month)}")`,
  },
];

const EMPTY_DATA: AccountingData = {
  settings: DEFAULT_ACCOUNTING_SETTINGS,
  months: [],
  expenses: [],
  employees: [],
  payroll: [],
  prescribers: [],
};

function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

const ribbonSelectClass =
  'h-8 cursor-pointer rounded-lg bg-transparent px-1.5 text-[11.5px] font-bold text-slate-800 outline-none transition-colors hover:bg-[#F2EEFF] focus:bg-[#F2EEFF]';

export const AccountingView: React.FC<AccountingViewProps> = ({
  dossiers,
  catalog,
  settings,
}) => {
  // Toujours verrouillé à l'ouverture : l'état n'est jamais persisté, donc
  // chaque montage du module (entrée, retour, actualisation) redemande l'accès.
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [data, setData] = useState<AccountingData>(EMPTY_DATA);

  // Nettoie l'ancienne clé de session des versions précédentes : l'accès
  // reste toujours verrouillé à l'ouverture du module.
  useEffect(() => {
    try {
      sessionStorage.removeItem('chaplab.accounting.session');
    } catch {
      // Stockage de session indisponible : rien à nettoyer.
    }
  }, []);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [activeTab, setActiveTab] = useState<AccountingTab>('overview');

  const [selectedMonth, setSelectedMonth] = useState<string>(() => currentMonthKey());
  const selectedYear = selectedMonth.slice(0, 4);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const loaded = await loadAccountingData();
      setData(loaded);
    } catch (error) {
      console.error('Chargement comptabilité impossible', error);
      setLoadError('Impossible de charger les données comptables locales.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    void refresh();
  }, [authenticated, refresh, reloadTick]);

  const persist = useCallback(
    async (operation: () => Promise<void>): Promise<boolean> => {
      try {
        await operation();
        return true;
      } catch (error) {
        console.error('Enregistrement comptable impossible', error);
        return false;
      }
    },
    []
  );

  const actions: AccountingWorkspaceActions = useMemo(
    () => ({
      saveMonth: async (month, patch) => {
        const existing = data.months.find((record) => record.month === month);
        const base: AccountingMonth = existing ?? {
          id: month,
          month,
          otherRevenue: 0,
          revenueAdjustment: 0,
          updatedAt: new Date().toISOString(),
        };
        const merged: AccountingMonth = {
          ...base,
          ...patch,
          id: month,
          month,
        };
        return persist(async () => {
          const saved = await saveAccountingMonth(merged);
          setData((previous) => ({
            ...previous,
            months: existing
              ? previous.months.map((record) =>
                  record.month === month ? saved : record
                )
              : [...previous.months, saved],
          }));
        });
      },
      updateSettings: async (patch: Partial<AccountingSettings>) => {
        const next: AccountingSettings = {
          ...data.settings,
          ...patch,
          id: 'main',
        };
        return persist(async () => {
          const saved = await saveAccountingSettings(next);
          setData((previous) => ({ ...previous, settings: saved }));
        });
      },
      addExpense: async (input) => {
        const now = new Date().toISOString();
        const expense: AccountingExpense = {
          id: generateAccountingId('DEP'),
          month: selectedMonth,
          label: input.label,
          category: input.category,
          amount: roundMoney(input.amount),
          status: input.status,
          paidAt: input.status === 'PAYE' ? now : undefined,
          createdAt: now,
        };
        return persist(async () => {
          const saved = await putAccountingExpense(expense);
          setData((previous) => ({ ...previous, expenses: [...previous.expenses, saved] }));
        });
      },
      updateExpense: async (expense) =>
        persist(async () => {
          const saved = await putAccountingExpense(expense);
          setData((previous) => ({
            ...previous,
            expenses: previous.expenses.map((item) =>
              item.id === saved.id ? saved : item
            ),
          }));
        }),
      deleteExpense: async (id) =>
        persist(async () => {
          await removeAccountingExpense(id);
          setData((previous) => ({
            ...previous,
            expenses: previous.expenses.filter((item) => item.id !== id),
          }));
        }),
      toggleExpenseStatus: async (expense) => {
        const status = expense.status === 'PAYE' ? 'A_PAYER' : 'PAYE';
        const updated: AccountingExpense = {
          ...expense,
          status,
          paidAt: status === 'PAYE' ? new Date().toISOString() : undefined,
        };
        return persist(async () => {
          const saved = await putAccountingExpense(updated);
          setData((previous) => ({
            ...previous,
            expenses: previous.expenses.map((item) =>
              item.id === saved.id ? saved : item
            ),
          }));
        });
      },
      saveEmployee: async (employee) =>
        persist(async () => {
          const saved = await putAccountingEmployee(employee);
          setData((previous) => {
            const exists = previous.employees.some((item) => item.id === saved.id);
            return {
              ...previous,
              employees: exists
                ? previous.employees.map((item) => (item.id === saved.id ? saved : item))
                : [...previous.employees, saved],
            };
          });
        }),
      deleteEmployee: async (id) =>
        persist(async () => {
          await removeAccountingEmployee(id);
          setData((previous) => ({
            ...previous,
            employees: previous.employees.filter((item) => item.id !== id),
            payroll: previous.payroll.filter((record) => record.employeeId !== id),
          }));
        }),
      setPayrollStatus: async (employee, status) => {
        const id = `${selectedMonth}::${employee.id}`;
        const now = new Date().toISOString();
        const record = {
          id,
          month: selectedMonth,
          employeeId: employee.id,
          status,
          amount: status === 'PAYE' ? roundMoney(employee.monthlySalary) : undefined,
          paidAt: status === 'PAYE' ? now : undefined,
          updatedAt: now,
        };
        return persist(async () => {
          const saved = await putAccountingPayroll(record);
          setData((previous) => {
            const exists = previous.payroll.some((item) => item.id === saved.id);
            return {
              ...previous,
              payroll: exists
                ? previous.payroll.map((item) => (item.id === saved.id ? saved : item))
                : [...previous.payroll, saved],
            };
          });
        });
      },
      setPrescriberPercentage: async (name, percentage, meta) => {
        const key = prescriberKey(name);
        const existing = data.prescribers.find(
          (item) => prescriberKey(item.name) === key
        );
        const now = new Date().toISOString();
        const record: AccountingPrescriber = {
          id: existing?.id ?? generateAccountingId('PRESC'),
          name: existing?.name ?? name,
          titre: meta?.titre ?? existing?.titre,
          service: meta?.service ?? existing?.service,
          percentage:
            percentage === null ? null : normalizePercentage(percentage),
          notes: existing?.notes,
          updatedAt: now,
        };
        return persist(async () => {
          const saved = await putAccountingPrescriber(record);
          setData((previous) => {
            const exists = previous.prescribers.some((item) => item.id === saved.id);
            return {
              ...previous,
              prescribers: exists
                ? previous.prescribers.map((item) =>
                    item.id === saved.id ? saved : item
                  )
                : [...previous.prescribers, saved],
            };
          });
        });
      },
    }),
    [data.months, data.prescribers, data.settings, persist, selectedMonth]
  );

  // ── Années disponibles ───────────────────────────────────────
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<string>();
    for (let offset = -4; offset <= 1; offset += 1) {
      years.add(String(currentYear + offset));
    }
    years.add(selectedYear);
    for (const dossier of dossiers) {
      const year = monthKeyFromDate(dossier.date).slice(0, 4);
      if (year) years.add(year);
    }
    for (const record of data.months) {
      if (record.month) years.add(record.month.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [data.months, dossiers, selectedYear]);

  const yearSummary = useMemo(
    () =>
      computeYearSummaries(selectedYear, {
        dossiers,
        catalog,
        settings: data.settings,
        months: data.months,
        expenses: data.expenses,
        employees: data.employees,
        payroll: data.payroll,
        prescribers: data.prescribers,
      }),
    [
      catalog,
      data.employees,
      data.expenses,
      data.months,
      data.payroll,
      data.prescribers,
      data.settings,
      dossiers,
      selectedYear,
    ]
  );

  const summary = useMemo(() => {
    const existing = yearSummary.months.find((item) => item.month === selectedMonth);
    if (existing) return existing;
    return computeMonthSummary({
      month: selectedMonth,
      dossiers,
      catalog,
      settings: data.settings,
      months: data.months,
      expenses: data.expenses,
      employees: data.employees,
      payroll: data.payroll,
      prescribers: data.prescribers,
    });
  }, [
    catalog,
    data.employees,
    data.expenses,
    data.months,
    data.payroll,
    data.prescribers,
    data.settings,
    dossiers,
    selectedMonth,
    yearSummary.months,
  ]);

  const monthRecord = useMemo(
    () => data.months.find((record) => record.month === selectedMonth),
    [data.months, selectedMonth]
  );

  const prescriberRows = useMemo(
    () =>
      computePrescriberYearRows({
        year: selectedYear,
        month: selectedMonth,
        dossiers,
        catalog,
        settings: data.settings,
        months: data.months,
        prescribers: data.prescribers,
      }),
    [
      catalog,
      data.months,
      data.prescribers,
      data.settings,
      dossiers,
      selectedMonth,
      selectedYear,
    ]
  );

  const selectMonth = (month: string) => {
    setSelectedMonth(month);
  };

  const handleChangeYear = (year: string) => {
    const suffix = selectedMonth.slice(5, 7);
    setSelectedMonth(`${year}-${suffix}`);
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setActiveTab('overview');
    setData(EMPTY_DATA);
  };

  if (!authenticated) {
    return (
      <div className="fade-in">
        <AccountingLogin
          onSuccess={() => setAuthenticated(true)}
          labName={settings?.labName || 'CHAPLAB'}
        />
      </div>
    );
  }

  const months = monthsOfYear(selectedYear);
  const activeTabMeta = TABS.find((tab) => tab.id === activeTab) ?? TABS[0];
  const activeTabIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.id === activeTab)
  );
  const positiveNet = summary.netResult >= 0;

  const liveChip = (() => {
    switch (activeTab) {
      case 'activity':
        return {
          label: 'CA total',
          value: formatFcfa(summary.totalRevenue),
          toneClass: 'border-[#DDD6FE] bg-[#F5F2FF] text-[#5B21B6]',
        };
      case 'prescribers':
        return {
          label: 'Ristournes du mois',
          value: formatFcfa(summary.prescriberCommissions),
          toneClass: 'border-[#FBCFE8] bg-[#FDF2F8] text-[#BE185D]',
        };
      case 'charges':
        return {
          label: 'Charges du mois',
          value: formatFcfa(summary.totalCharges),
          toneClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
        };
      case 'sheet':
      case 'overview':
      default:
        return {
          label: 'Résultat net',
          value: formatFcfa(summary.netResult),
          toneClass: positiveNet
            ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
            : 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]',
        };
    }
  })();

  return (
    <div className="space-y-4 fade-in">
      {/* En-tête façon classeur : ruban, barre de formule, onglets de feuilles */}
      <div className="glass-panel relative overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#3B1E8F] via-[#5832E5] to-[#22D3EE]" />
        <div className="relative p-5 pb-4 sm:p-6 sm:pb-4">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-gradient-to-br from-[#5832E5]/10 to-[#22D3EE]/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#F472B6]/10 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#3B1E8F] via-[#5832E5] to-[#7C3AED] text-white shadow-lg shadow-indigo-600/25">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#DDD6FE] bg-[#F5F2FF] px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#5B21B6]">
                    <FileSpreadsheet className="h-2.5 w-2.5" /> Classeur comptable
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#047857]">
                    <Lock className="h-2.5 w-2.5" /> Session Chapmed
                  </span>
                </div>
                <h1 className="mt-1.5 text-[22px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[25px]">
                  Comptabilité
                </h1>
                <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-slate-500">
                  Classeur de gestion du laboratoire : recettes, ristournes, salaires et charges,
                  calculés localement à partir des dossiers.
                </p>
              </div>
            </div>

            {/* Ruban : période & classeur */}
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <span className="mb-1 block px-1 text-[8px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  Période
                </span>
                <div className="flex items-center gap-1 rounded-xl border border-[#DDD6FE] bg-white p-1 shadow-sm">
                  <button
                    type="button"
                    onClick={() => selectMonth(shiftMonth(selectedMonth, -1))}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center text-slate-500 transition-colors hover:bg-[#F2EEFF] hover:text-[#5B21B6]"
                    title="Mois précédent"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <select
                    value={selectedMonth.slice(5, 7)}
                    onChange={(event) =>
                      selectMonth(`${selectedYear}-${event.target.value}`)
                    }
                    className={ribbonSelectClass}
                    title="Choisir le mois"
                  >
                    {months.map((monthKey) => (
                      <option key={monthKey} value={monthKey.slice(5, 7)}>
                        {shortMonthLabel(monthKey)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedYear}
                    onChange={(event) => handleChangeYear(event.target.value)}
                    className={ribbonSelectClass}
                    title="Choisir l'année"
                  >
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => selectMonth(shiftMonth(selectedMonth, 1))}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center text-slate-500 transition-colors hover:bg-[#F2EEFF] hover:text-[#5B21B6]"
                    title="Mois suivant"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="hidden h-11 w-px bg-slate-200/80 sm:block" />

              <div>
                <span className="mb-1 block px-1 text-[8px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  Classeur
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReloadTick((tick) => tick + 1)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition-colors hover:border-[#DDD6FE] hover:bg-[#FAF8FF] hover:text-[#5B21B6]"
                    title="Recharger les données comptables"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Actualiser
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    title="Verrouiller l'espace comptable"
                  >
                    <Lock className="h-3.5 w-3.5" /> Verrouiller
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Barre de formule */}
          <div className="relative mt-4 flex items-stretch gap-2">
            <div
              className="flex w-16 shrink-0 items-center justify-center rounded-xl border border-[#DDD6FE] bg-white font-mono text-[11px] font-extrabold text-[#5B21B6] shadow-sm"
              title="Cellule active"
            >
              {activeTabMeta.cellRef}
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[#D9D4F2] bg-white/90 px-3 py-2 shadow-[inset_0_1px_3px_rgba(59,30,143,0.06)]">
              <span className="shrink-0 font-serif text-[13px] font-bold italic text-[#7C3AED]">
                fx
              </span>
              <span className="h-4 w-px shrink-0 bg-slate-200" />
              <span className="truncate font-mono text-[10.5px] text-slate-500">
                {activeTabMeta.formula(selectedMonth)}
              </span>
              <span
                className={`ml-auto hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold sm:inline-flex ${liveChip.toneClass}`}
              >
                {liveChip.label} · <span className="tabular-nums">{liveChip.value}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Onglets de feuilles */}
        <div className="relative flex items-end gap-1.5 overflow-x-auto border-t border-[#E9E4FF] bg-[#F6F4FF] px-4 pt-2.5 sm:px-6">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`sheet-tab inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-4 py-2 text-[11.5px] font-bold transition-all ${
                  isActive
                    ? 'bg-white text-[#4C1D95] shadow-[0_-6px_16px_-8px_rgba(88,50,229,0.4)]'
                    : 'bg-white/45 text-slate-500 hover:bg-white/80 hover:text-[#5B21B6]'
                }`}
              >
                <tab.icon
                  className={`h-3.5 w-3.5 ${isActive ? 'text-[#5832E5]' : 'text-slate-400'}`}
                />
                {tab.label}
              </button>
            );
          })}
          <span className="ml-auto hidden shrink-0 items-center gap-1.5 pb-2 pl-3 text-[10px] font-semibold text-slate-400 xl:inline-flex">
            Feuille {activeTabIndex + 1}/{TABS.length} · {monthLabel(selectedMonth)}
          </span>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-semibold text-rose-700">
          {loadError}
        </div>
      )}

      {loading && !data.settings.updatedAt && data.employees.length === 0 && data.months.length === 0 && data.expenses.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center gap-3 p-12">
          <Loader2 className="h-6 w-6 animate-spin text-[#5832E5]" />
          <span className="text-[12px] font-semibold text-slate-500">
            Chargement des données comptables…
          </span>
        </div>
      ) : activeTab === 'overview' ? (
        <AccountingOverviewTab
          summary={summary}
          yearSummary={yearSummary}
          year={selectedYear}
          onSelectMonth={selectMonth}
          onGoTab={setActiveTab}
        />
      ) : activeTab === 'activity' ? (
        <AccountingActivityTab
          summary={summary}
          yearSummary={yearSummary}
          month={selectedMonth}
          monthRecord={monthRecord}
          onSelectMonth={selectMonth}
          actions={actions}
        />
      ) : activeTab === 'prescribers' ? (
        <AccountingPrescribersTab
          rows={prescriberRows}
          settings={data.settings}
          month={selectedMonth}
          year={selectedYear}
          actions={actions}
        />
      ) : activeTab === 'charges' ? (
        <AccountingChargesTab
          summary={summary}
          yearSummary={yearSummary}
          employees={data.employees}
          month={selectedMonth}
          actions={actions}
        />
      ) : (
        <AccountingSheetTab
          summary={summary}
          monthRecord={monthRecord}
          settings={data.settings}
          labSettings={settings}
          month={selectedMonth}
          actions={actions}
        />
      )}

      {/* Barre d'état du classeur */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/90 bg-white/75 px-4 py-2.5 text-[10px] font-semibold text-slate-500 shadow-[0_12px_30px_-24px_rgba(59,30,143,0.4)] backdrop-blur-md">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]" />
          Prêt · Feuille {activeTabIndex + 1}/{TABS.length} « {activeTabMeta.label} »
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span>{monthLabel(selectedMonth)}</span>
          <span>
            CA : <b className="text-slate-700">{formatFcfa(summary.totalRevenue)}</b>
          </span>
          <span>
            Charges : <b className="text-slate-700">{formatFcfa(summary.totalCharges)}</b>
          </span>
          <span>
            Résultat net :{' '}
            <b className={positiveNet ? 'text-emerald-700' : 'text-rose-700'}>
              {formatFcfa(summary.netResult)}
            </b>
          </span>
        </span>
      </div>
    </div>
  );
};
