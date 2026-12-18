import type {
  AccountingEmployee,
  AccountingExpense,
  AccountingExpenseCategory,
  AccountingMonth,
  AccountingSettings,
} from '../../types';

export type AccountingTab =
  | 'overview'
  | 'activity'
  | 'prescribers'
  | 'charges'
  | 'sheet';

export interface AccountingWorkspaceActions {
  saveMonth: (month: string, patch: Partial<AccountingMonth>) => Promise<boolean>;
  updateSettings: (patch: Partial<AccountingSettings>) => Promise<boolean>;
  addExpense: (input: {
    label: string;
    category: AccountingExpenseCategory;
    amount: number;
    status: 'A_PAYER' | 'PAYE';
  }) => Promise<boolean>;
  updateExpense: (expense: AccountingExpense) => Promise<boolean>;
  deleteExpense: (id: string) => Promise<boolean>;
  toggleExpenseStatus: (expense: AccountingExpense) => Promise<boolean>;
  saveEmployee: (employee: AccountingEmployee) => Promise<boolean>;
  deleteEmployee: (id: string) => Promise<boolean>;
  setPayrollStatus: (
    employee: AccountingEmployee,
    status: 'A_PAYER' | 'PAYE'
  ) => Promise<boolean>;
  setPrescriberPercentage: (
    name: string,
    percentage: number | null,
    meta?: { titre?: string; service?: string }
  ) => Promise<boolean>;
}
