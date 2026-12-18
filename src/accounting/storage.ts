import { db } from '../database/schema';
import type {
  AccountingData,
  AccountingEmployee,
  AccountingExpense,
  AccountingMonth,
  AccountingPayroll,
  AccountingPrescriber,
  AccountingSettings,
} from '../types';

export const ACCOUNTING_SETTINGS_ID = 'main';

export const DEFAULT_ACCOUNTING_SETTINGS: AccountingSettings = {
  id: ACCOUNTING_SETTINGS_ID,
  doctorPercentage: 0,
  prescriberPercentage: 0,
  updatedAt: '',
};

export async function loadAccountingData(): Promise<AccountingData> {
  const [settingsRows, months, expenses, employees, payroll, prescribers] =
    await Promise.all([
      db.accountingSettings.toArray(),
      db.accountingMonths.toArray(),
      db.accountingExpenses.toArray(),
      db.accountingEmployees.toArray(),
      db.accountingPayroll.toArray(),
      db.accountingPrescribers.toArray(),
    ]);

  return {
    settings: {
      ...DEFAULT_ACCOUNTING_SETTINGS,
      ...(settingsRows[0] ?? {}),
      id: ACCOUNTING_SETTINGS_ID,
    },
    months,
    expenses,
    employees,
    payroll,
    prescribers,
  };
}

export async function saveAccountingSettings(settings: AccountingSettings): Promise<AccountingSettings> {
  const record: AccountingSettings = {
    ...settings,
    id: ACCOUNTING_SETTINGS_ID,
    updatedAt: new Date().toISOString(),
  };
  await db.accountingSettings.put(record);
  return record;
}

export async function saveAccountingMonth(record: AccountingMonth): Promise<AccountingMonth> {
  const saved: AccountingMonth = {
    ...record,
    id: record.month,
    updatedAt: new Date().toISOString(),
  };
  await db.accountingMonths.put(saved);
  return saved;
}

export async function putAccountingExpense(expense: AccountingExpense): Promise<AccountingExpense> {
  await db.accountingExpenses.put(expense);
  return expense;
}

export async function removeAccountingExpense(id: string): Promise<void> {
  await db.accountingExpenses.delete(id);
}

export async function putAccountingEmployee(employee: AccountingEmployee): Promise<AccountingEmployee> {
  await db.accountingEmployees.put(employee);
  return employee;
}

export async function removeAccountingEmployee(id: string): Promise<void> {
  await db.transaction('rw', db.accountingEmployees, db.accountingPayroll, async () => {
    await db.accountingEmployees.delete(id);
    await db.accountingPayroll
      .filter((record) => record.employeeId === id)
      .delete();
  });
}

export async function putAccountingPayroll(record: AccountingPayroll): Promise<AccountingPayroll> {
  const saved: AccountingPayroll = {
    ...record,
    id: `${record.month}::${record.employeeId}`,
    updatedAt: new Date().toISOString(),
  };
  await db.accountingPayroll.put(saved);
  return saved;
}

export async function putAccountingPrescriber(
  prescriber: AccountingPrescriber
): Promise<AccountingPrescriber> {
  const saved: AccountingPrescriber = {
    ...prescriber,
    updatedAt: new Date().toISOString(),
  };
  await db.accountingPrescribers.put(saved);
  return saved;
}

export async function removeAccountingPrescriber(id: string): Promise<void> {
  await db.accountingPrescribers.delete(id);
}
