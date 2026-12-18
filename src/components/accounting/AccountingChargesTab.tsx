import React, { useEffect, useMemo, useState } from 'react';
import {
  Pencil,
  Plus,
  Receipt,
  Save,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AccountingEmployee,
  AccountingExpense,
  AccountingExpenseCategory,
} from '../../types';
import type { MonthSummary, YearSummary } from '../../accounting/calculations';
import {
  EXPENSE_CATEGORY_LABELS,
  formatFcfa,
  generateAccountingId,
  monthLabel,
} from '../../accounting/calculations';
import {
  AccountingEmptyState,
  AccountingField,
  AccountingFormCard,
  AccountingMiniStat,
  AccountingPanel,
  AccountingSavedBadge,
  AccountingStatusPill,
  AccountingTableShell,
  AccountingTag,
  SheetColLetters,
  accountingGridTable,
  accountingInputClass,
  accountingSelectClass,
  sheetFootRowClass,
  sheetHeadRowClass,
  sheetRowNumClass,
  sheetTdClass,
  sheetThClass,
} from './accountingUi';
import type { AccountingWorkspaceActions } from './accountingTypes';

interface AccountingChargesTabProps {
  summary: MonthSummary;
  yearSummary: YearSummary;
  employees: AccountingEmployee[];
  month: string;
  actions: Pick<
    AccountingWorkspaceActions,
    | 'saveEmployee'
    | 'deleteEmployee'
    | 'setPayrollStatus'
    | 'addExpense'
    | 'updateExpense'
    | 'deleteExpense'
    | 'toggleExpenseStatus'
  >;
}

const parseMoney = (value: string): number => {
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
};

const emptyExpenseForm = {
  label: '',
  category: 'LOYER' as AccountingExpenseCategory,
  amount: '',
  status: 'A_PAYER' as 'A_PAYER' | 'PAYE',
};

const secondaryButtonClass =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-50';

export const AccountingChargesTab: React.FC<AccountingChargesTabProps> = ({
  summary,
  yearSummary,
  employees,
  month,
  actions,
}) => {
  // ── Employés ────────────────────────────────────────────────
  const [employeeFormOpen, setEmployeeFormOpen] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [employeeName, setEmployeeName] = useState('');
  const [employeeRole, setEmployeeRole] = useState('');
  const [employeeSalary, setEmployeeSalary] = useState('');
  const [employeePhone, setEmployeePhone] = useState('');
  const [employeeError, setEmployeeError] = useState('');
  const [savingEmployee, setSavingEmployee] = useState(false);
  const [employeeSaved, setEmployeeSaved] = useState(false);

  // ── Charges ─────────────────────────────────────────────────
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expenseForm, setExpenseForm] = useState(emptyExpenseForm);
  const [expenseError, setExpenseError] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseSaved, setExpenseSaved] = useState(false);

  useEffect(() => {
    setEmployeeFormOpen(false);
    setEditingEmployeeId(null);
    setEmployeeError('');
    setExpenseFormOpen(false);
    setEditingExpenseId(null);
    setExpenseForm(emptyExpenseForm);
    setExpenseError('');
  }, [month]);

  const payrollByEmployee = useMemo(
    () => new Map(summary.payrollLines.map((line) => [line.employeeId, line])),
    [summary.payrollLines]
  );

  const sortedEmployees = useMemo(
    () =>
      employees
        .slice()
        .sort(
          (a, b) =>
            Number(b.active) - Number(a.active) ||
            a.name.localeCompare(b.name, 'fr')
        ),
    [employees]
  );

  const resetEmployeeForm = () => {
    setEmployeeFormOpen(false);
    setEditingEmployeeId(null);
    setEmployeeName('');
    setEmployeeRole('');
    setEmployeeSalary('');
    setEmployeePhone('');
    setEmployeeError('');
  };

  const handleEditEmployee = (employee: AccountingEmployee) => {
    setEmployeeFormOpen(true);
    setEditingEmployeeId(employee.id);
    setEmployeeName(employee.name);
    setEmployeeRole(employee.role);
    setEmployeeSalary(String(employee.monthlySalary));
    setEmployeePhone(employee.phone ?? '');
    setEmployeeError('');
  };

  const handleSubmitEmployee = async () => {
    if (!employeeName.trim()) {
      setEmployeeError('Le nom de l’employé est obligatoire.');
      return;
    }
    const salary = parseMoney(employeeSalary);
    if (salary <= 0) {
      setEmployeeError('Le salaire mensuel doit être supérieur à 0 FCFA.');
      return;
    }
    const existing = editingEmployeeId
      ? employees.find((employee) => employee.id === editingEmployeeId)
      : undefined;
    const record: AccountingEmployee = {
      id: existing?.id ?? generateAccountingId('EMP'),
      name: employeeName.trim(),
      role: employeeRole.trim() || 'Employé',
      monthlySalary: salary,
      phone: employeePhone.trim() || undefined,
      active: existing?.active ?? true,
      notes: existing?.notes,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    setSavingEmployee(true);
    const ok = await actions.saveEmployee(record);
    setSavingEmployee(false);
    if (ok) {
      setEmployeeSaved(true);
      window.setTimeout(() => setEmployeeSaved(false), 2000);
      resetEmployeeForm();
    } else {
      setEmployeeError('Échec de l’enregistrement. Réessayez.');
    }
  };

  const handleToggleEmployeeActive = async (employee: AccountingEmployee) => {
    await actions.saveEmployee({ ...employee, active: !employee.active });
  };

  const handleDeleteEmployee = async (employee: AccountingEmployee) => {
    const confirmed = window.confirm(
      `Supprimer définitivement « ${employee.name} » et ses paiements de salaire enregistrés ?\n\nCette action ne supprime aucun dossier médical.`
    );
    if (!confirmed) return;
    await actions.deleteEmployee(employee.id);
    if (editingEmployeeId === employee.id) resetEmployeeForm();
  };

  const handleTogglePayroll = async (employee: AccountingEmployee, status: 'A_PAYER' | 'PAYE') => {
    await actions.setPayrollStatus(employee, status === 'PAYE' ? 'A_PAYER' : 'PAYE');
  };

  // ── Charges ─────────────────────────────────────────────────
  const resetExpenseForm = () => {
    setExpenseFormOpen(false);
    setEditingExpenseId(null);
    setExpenseForm(emptyExpenseForm);
    setExpenseError('');
  };

  const handleEditExpense = (expense: AccountingExpense) => {
    setExpenseFormOpen(true);
    setEditingExpenseId(expense.id);
    setExpenseForm({
      label: expense.label,
      category: expense.category,
      amount: String(expense.amount),
      status: expense.status,
    });
    setExpenseError('');
  };

  const handleSubmitExpense = async () => {
    if (!expenseForm.label.trim()) {
      setExpenseError('Le libellé de la charge est obligatoire.');
      return;
    }
    const amount = parseMoney(expenseForm.amount);
    if (amount <= 0) {
      setExpenseError('Le montant doit être supérieur à 0 FCFA.');
      return;
    }
    setSavingExpense(true);
    let ok = false;
    if (editingExpenseId) {
      const existing = summary.expenses.find((expense) => expense.id === editingExpenseId);
      if (!existing) {
        setExpenseError('Cette charge n’existe plus.');
        setSavingExpense(false);
        return;
      }
      const now = new Date().toISOString();
      const updated: AccountingExpense = {
        ...existing,
        label: expenseForm.label.trim(),
        category: expenseForm.category,
        amount,
        status: expenseForm.status,
        paidAt:
          expenseForm.status === 'PAYE'
            ? existing.status === 'PAYE' && existing.paidAt
              ? existing.paidAt
              : now
            : undefined,
      };
      ok = await actions.updateExpense(updated);
    } else {
      ok = await actions.addExpense({
        label: expenseForm.label.trim(),
        category: expenseForm.category,
        amount,
        status: expenseForm.status,
      });
    }
    setSavingExpense(false);
    if (ok) {
      setExpenseSaved(true);
      window.setTimeout(() => setExpenseSaved(false), 2000);
      resetExpenseForm();
    } else {
      setExpenseError('Échec de l’enregistrement. Réessayez.');
    }
  };

  const handleDeleteExpense = async (expense: AccountingExpense) => {
    const confirmed = window.confirm(`Supprimer la charge « ${expense.label} » ?`);
    if (!confirmed) return;
    await actions.deleteExpense(expense.id);
    if (editingExpenseId === expense.id) resetExpenseForm();
  };

  const totalOperating = summary.expensesTotal + summary.payrollTotal;
  const annualBase = Math.max(
    1,
    yearSummary.payrollTotal +
      yearSummary.expensesByCategory.LOYER +
      yearSummary.expensesByCategory.CONSOMMABLES +
      yearSummary.expensesByCategory.AUTRE
  );
  const annualRows = [
    {
      label: 'Loyer',
      value: yearSummary.expensesByCategory.LOYER,
      tone: 'violet' as const,
      bar: 'from-[#5832E5] to-[#A78BFA]',
    },
    {
      label: 'Consommables',
      value: yearSummary.expensesByCategory.CONSOMMABLES,
      tone: 'blue' as const,
      bar: 'from-[#2563EB] to-[#7DD3FC]',
    },
    {
      label: 'Autres charges',
      value: yearSummary.expensesByCategory.AUTRE,
      tone: 'slate' as const,
      bar: 'from-[#64748B] to-[#CBD5E1]',
    },
    {
      label: 'Salaires',
      value: yearSummary.payrollTotal,
      tone: 'emerald' as const,
      bar: 'from-[#047857] to-[#6EE7B7]',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AccountingMiniStat
          cell="B2"
          tone="violet"
          label="Salaires du mois"
          value={formatFcfa(summary.payrollTotal)}
          hint={`${summary.payrollLines.length} employé(s)`}
        />
        <AccountingMiniStat
          cell="C2"
          tone="blue"
          label="Loyer & consommables"
          value={formatFcfa(summary.expensesTotal)}
          hint={`${summary.expenses.length} charge(s)`}
        />
        <AccountingMiniStat
          cell="D2"
          tone="amber"
          label="Total charges d’exploitation"
          value={formatFcfa(totalOperating)}
          hint={monthLabel(month)}
        />
        <AccountingMiniStat
          cell="E2"
          tone="rose"
          label="Reste à payer"
          value={formatFcfa(summary.totalUnpaid)}
          hint="salaires + charges"
        />
      </div>

      {/* Formulaire employé */}
      {employeeFormOpen && (
        <AccountingFormCard
          tone="violet"
          step={editingEmployeeId ? 'Modification · Employé' : 'Saisie · Employé'}
          icon={UserPlus}
          title={editingEmployeeId ? 'Modifier l’employé' : 'Nouvel employé'}
          subtitle="Renseignez l’identité, le poste et le salaire mensuel. Le salaire est ensuite repris automatiquement dans la fiche du mois."
          footer={
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSubmitEmployee}
                  disabled={savingEmployee}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-4 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingEmployee
                    ? 'Enregistrement…'
                    : editingEmployeeId
                    ? 'Mettre à jour'
                    : 'Ajouter l’employé'}
                </button>
                <button type="button" onClick={resetEmployeeForm} className={secondaryButtonClass}>
                  Annuler
                </button>
              </div>
              <span className="text-right text-[10px] font-semibold text-slate-500">
                Coût annuel simulé
                <span className="block text-[13px] font-extrabold tabular-nums text-slate-900">
                  {formatFcfa(parseMoney(employeeSalary) * 12)}
                </span>
              </span>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AccountingField label="Nom complet" cell="B2" required>
              <input
                type="text"
                value={employeeName}
                onChange={(event) => setEmployeeName(event.target.value)}
                placeholder="Ex. Nom Prénom"
                className={accountingInputClass}
              />
            </AccountingField>
            <AccountingField label="Poste / fonction" cell="C2">
              <input
                type="text"
                value={employeeRole}
                onChange={(event) => setEmployeeRole(event.target.value)}
                placeholder="Ex. Technicienne de laboratoire"
                className={accountingInputClass}
              />
            </AccountingField>
            <AccountingField label="Salaire mensuel (FCFA)" cell="D2" required>
              <input
                type="number"
                min={0}
                step={1}
                value={employeeSalary}
                onChange={(event) => setEmployeeSalary(event.target.value)}
                placeholder="0"
                className={accountingInputClass}
              />
            </AccountingField>
            <AccountingField label="Téléphone (facultatif)" cell="E2">
              <input
                type="text"
                value={employeePhone}
                onChange={(event) => setEmployeePhone(event.target.value)}
                placeholder="+225 …"
                className={accountingInputClass}
              />
            </AccountingField>
          </div>
          {employeeError && (
            <div className="mt-3 rounded-[12px] border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
              {employeeError}
            </div>
          )}
        </AccountingFormCard>
      )}

      {/* Employés & salaires */}
      <AccountingPanel
        title={`Employés & salaires — ${monthLabel(month)}`}
        subtitle="Le salaire mensuel de chaque employé actif est automatiquement repris dans la fiche du mois. Le statut de paiement se règle en un clic."
        actions={
          <>
            {employeeSaved && <AccountingSavedBadge />}
            <button
              type="button"
              onClick={() => {
                resetEmployeeForm();
                setEmployeeFormOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-3.5 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Ajouter un employé
            </button>
          </>
        }
      >
        {sortedEmployees.length === 0 ? (
          <AccountingEmptyState
            title="Aucun employé enregistré"
            description="Ajoutez les salariés du laboratoire pour que leurs salaires alimentent automatiquement chaque fiche mensuelle."
          />
        ) : (
          <AccountingTableShell>
            <table className={`${accountingGridTable} min-w-[820px]`}>
              <thead>
                <SheetColLetters columns={['A', 'B', 'C', 'D', 'E', 'F']} />
                <tr className={sheetHeadRowClass}>
                  <th className={`${sheetThClass} w-9 !px-1`} aria-hidden="true" />
                  <th className={`${sheetThClass} text-left`}>Employé</th>
                  <th className={`${sheetThClass} text-right`}>Salaire mensuel</th>
                  <th className={`${sheetThClass} text-center`}>Statut du mois</th>
                  <th className={`${sheetThClass} text-left`}>Payé le</th>
                  <th className={`${sheetThClass} text-center`}>Actif</th>
                  <th className={`${sheetThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedEmployees.map((employee, index) => {
                  const line = payrollByEmployee.get(employee.id);
                  const status = line?.status ?? 'A_PAYER';
                  const canTrack = employee.active || line !== undefined;
                  return (
                    <tr
                      key={employee.id}
                      className="transition-colors even:bg-[#FCFBFF] hover:bg-[#F7F4FF]"
                    >
                      <td className={sheetRowNumClass}>{index + 1}</td>
                      <td className={sheetTdClass}>
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                              employee.active
                                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                                : 'border-slate-200 bg-slate-100 text-slate-400'
                            }`}
                          >
                            <Users className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="max-w-[220px] truncate font-bold text-slate-800">
                              {employee.name}
                            </div>
                            <div className="max-w-[220px] truncate text-[9.5px] text-slate-400">
                              {employee.role}
                              {employee.phone ? ` · ${employee.phone}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={`${sheetTdClass} text-right font-semibold tabular-nums text-slate-800`}>
                        {formatFcfa(employee.monthlySalary)}
                      </td>
                      <td className={`${sheetTdClass} text-center`}>
                        {canTrack ? (
                          <AccountingStatusPill
                            status={status}
                            onClick={() => handleTogglePayroll(employee, status)}
                            title="Cliquer pour changer le statut de paiement"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-300">—</span>
                        )}
                      </td>
                      <td className={`${sheetTdClass} text-[11px] text-slate-500`}>
                        {line?.paidAt
                          ? new Date(line.paidAt).toLocaleDateString('fr-FR')
                          : '—'}
                      </td>
                      <td className={`${sheetTdClass} text-center`}>
                        <button
                          type="button"
                          onClick={() => handleToggleEmployeeActive(employee)}
                          className={`cursor-pointer rounded-full border px-2 py-1 text-[9px] font-bold transition-colors ${
                            employee.active
                              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                              : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                          }`}
                        >
                          {employee.active ? 'Actif' : 'Inactif'}
                        </button>
                      </td>
                      <td className={sheetTdClass}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditEmployee(employee)}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center text-slate-400 transition-colors hover:bg-[#F2EEFF] hover:text-[#5B21B6]"
                            title="Modifier"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(employee)}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            title="Supprimer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={sheetFootRowClass}>
                  <td className="w-9 border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-1 py-2.5" />
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 font-extrabold text-[#3B0764]">
                    Total salaires du mois
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-extrabold tabular-nums text-slate-900">
                    {formatFcfa(summary.payrollTotal)}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-center text-[10px] font-bold text-amber-700">
                    {formatFcfa(summary.payrollUnpaid)} à payer
                  </td>
                  <td
                    colSpan={3}
                    className="border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5"
                  />
                </tr>
              </tfoot>
            </table>
          </AccountingTableShell>
        )}
      </AccountingPanel>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          {/* Formulaire charge */}
          {expenseFormOpen && (
            <AccountingFormCard
              tone="amber"
              step={editingExpenseId ? 'Modification · Charge' : 'Saisie · Charge'}
              icon={Receipt}
              title={editingExpenseId ? 'Modifier la charge' : 'Nouvelle charge'}
              subtitle="Loyer, consommables ou autre dépense du mois : saisissez le montant et le statut de paiement."
              footer={
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitExpense}
                      disabled={savingExpense}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-4 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingExpense
                        ? 'Enregistrement…'
                        : editingExpenseId
                        ? 'Mettre à jour'
                        : 'Ajouter la charge'}
                    </button>
                    <button type="button" onClick={resetExpenseForm} className={secondaryButtonClass}>
                      Annuler
                    </button>
                  </div>
                  <span className="text-right text-[10px] font-semibold text-slate-500">
                    Montant saisi
                    <span className="block text-[13px] font-extrabold tabular-nums text-slate-900">
                      {formatFcfa(parseMoney(expenseForm.amount))}
                    </span>
                  </span>
                </>
              }
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <AccountingField
                  label="Libellé"
                  cell="B4"
                  required
                  className="sm:col-span-2 lg:col-span-2"
                >
                  <input
                    type="text"
                    value={expenseForm.label}
                    onChange={(event) =>
                      setExpenseForm((form) => ({ ...form, label: event.target.value }))
                    }
                    placeholder="Ex. Loyer du local — décembre"
                    className={accountingInputClass}
                  />
                </AccountingField>
                <AccountingField label="Catégorie" cell="D4" className="lg:col-span-2">
                  <select
                    value={expenseForm.category}
                    onChange={(event) =>
                      setExpenseForm((form) => ({
                        ...form,
                        category: event.target.value as AccountingExpenseCategory,
                      }))
                    }
                    className={`${accountingSelectClass} w-full`}
                  >
                    <option value="LOYER">Loyer</option>
                    <option value="CONSOMMABLES">Consommables</option>
                    <option value="AUTRE">Autres charges</option>
                  </select>
                </AccountingField>
                <AccountingField label="Montant (FCFA)" cell="E4" required>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={expenseForm.amount}
                    onChange={(event) =>
                      setExpenseForm((form) => ({ ...form, amount: event.target.value }))
                    }
                    placeholder="0"
                    className={accountingInputClass}
                  />
                </AccountingField>
                <AccountingField label="Statut" cell="F4">
                  <select
                    value={expenseForm.status}
                    onChange={(event) =>
                      setExpenseForm((form) => ({
                        ...form,
                        status: event.target.value as 'A_PAYER' | 'PAYE',
                      }))
                    }
                    className={`${accountingSelectClass} w-full`}
                  >
                    <option value="A_PAYER">À payer</option>
                    <option value="PAYE">Payé</option>
                  </select>
                </AccountingField>
              </div>
              {expenseError && (
                <div className="mt-3 rounded-[12px] border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                  {expenseError}
                </div>
              )}
            </AccountingFormCard>
          )}

          {/* Loyer, consommables & autres charges */}
          <AccountingPanel
            title={`Loyer, consommables & autres charges — ${monthLabel(month)}`}
            subtitle="Saisissez les charges du mois et suivez leur paiement. Les lignes payées restent visibles dans l'historique."
            actions={
              <>
                {expenseSaved && <AccountingSavedBadge />}
                <button
                  type="button"
                  onClick={() => {
                    resetExpenseForm();
                    setExpenseFormOpen(true);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-3.5 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter une charge
                </button>
              </>
            }
          >
            {summary.expenses.length === 0 ? (
              <AccountingEmptyState
                title="Aucune charge saisie pour ce mois"
                description="Ajoutez le loyer, les consommables ou toute autre dépense. Vous pourrez la marquer payée en un clic."
              />
            ) : (
              <AccountingTableShell>
                <table className={`${accountingGridTable} min-w-[680px]`}>
                  <thead>
                    <SheetColLetters columns={['A', 'B', 'C', 'D', 'E']} />
                    <tr className={sheetHeadRowClass}>
                      <th className={`${sheetThClass} w-9 !px-1`} aria-hidden="true" />
                      <th className={`${sheetThClass} text-left`}>Charge</th>
                      <th className={`${sheetThClass} text-left`}>Catégorie</th>
                      <th className={`${sheetThClass} text-right`}>Montant</th>
                      <th className={`${sheetThClass} text-center`}>Statut</th>
                      <th className={`${sheetThClass} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.expenses.map((expense, index) => (
                      <tr
                        key={expense.id}
                        className="transition-colors even:bg-[#FCFBFF] hover:bg-[#F7F4FF]"
                      >
                        <td className={sheetRowNumClass}>{index + 1}</td>
                        <td className={sheetTdClass}>
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#DDD6FE] bg-[#F2EEFF] text-[#5B21B6]">
                              <Receipt className="h-3 w-3" />
                            </div>
                            <span className="font-semibold text-slate-800">{expense.label}</span>
                          </div>
                        </td>
                        <td className={sheetTdClass}>
                          <AccountingTag
                            tone={
                              expense.category === 'LOYER'
                                ? 'violet'
                                : expense.category === 'CONSOMMABLES'
                                ? 'blue'
                                : 'slate'
                            }
                          >
                            {EXPENSE_CATEGORY_LABELS[expense.category]}
                          </AccountingTag>
                        </td>
                        <td className={`${sheetTdClass} text-right font-bold tabular-nums text-slate-900`}>
                          {formatFcfa(expense.amount)}
                        </td>
                        <td className={`${sheetTdClass} text-center`}>
                          <AccountingStatusPill
                            status={expense.status}
                            onClick={() => actions.toggleExpenseStatus(expense)}
                            title="Cliquer pour changer le statut de paiement"
                          />
                        </td>
                        <td className={sheetTdClass}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditExpense(expense)}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center text-slate-400 transition-colors hover:bg-[#F2EEFF] hover:text-[#5B21B6]"
                              title="Modifier"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(expense)}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700"
                              title="Supprimer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className={sheetFootRowClass}>
                      <td className="w-9 border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-1 py-2.5" />
                      <td
                        colSpan={2}
                        className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 font-extrabold text-[#3B0764]"
                      >
                        Total charges du mois
                      </td>
                      <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-extrabold tabular-nums text-slate-900">
                        {formatFcfa(summary.expensesTotal)}
                      </td>
                      <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-center text-[10px] font-bold text-amber-700">
                        {formatFcfa(summary.expensesUnpaid)} à payer
                      </td>
                      <td className="border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5" />
                    </tr>
                  </tfoot>
                </table>
              </AccountingTableShell>
            )}
          </AccountingPanel>
        </div>

        {/* Synthèse annuelle des charges */}
        <AccountingPanel
          className="xl:col-span-4"
          title={`Charges annuelles ${yearSummary.year}`}
          subtitle="Cumul des charges d'exploitation, hors part médecin et ristournes prescripteurs."
        >
          <div className="space-y-2.5">
            {annualRows.map((item) => (
              <div
                key={item.label}
                className="rounded-[14px] border border-[#ECE9FB] bg-white/85 px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <AccountingTag tone={item.tone}>{item.label}</AccountingTag>
                  <span className="text-[12px] font-bold tabular-nums text-slate-800">
                    {formatFcfa(item.value)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F1EEFB]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${item.bar}`}
                    style={{ width: `${Math.min(100, (item.value / annualBase) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 border-t border-[#E9E4FF] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">
                Total charges d’exploitation
              </span>
              <span className="text-[14px] font-extrabold tabular-nums text-slate-900">
                {formatFcfa(yearSummary.expensesTotal + yearSummary.payrollTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">Reste à payer</span>
              <span className="text-[13px] font-bold tabular-nums text-amber-700">
                {formatFcfa(yearSummary.expensesUnpaid + yearSummary.payrollUnpaid)}
              </span>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
            La part médecin et les ristournes prescripteurs sont calculées dans
            la fiche mensuelle et la synthèse générale.
          </p>
        </AccountingPanel>
      </div>
    </div>
  );
};
