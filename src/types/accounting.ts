/**
 * Module Comptabilité CHAPLAB (local-first, stocké dans IndexedDB).
 *
 * Les recettes ne sont jamais stockées : elles sont recalculées à partir des
 * dossiers et du catalogue d'examens. Seuls les paramètres saisis par
 * l'utilisateur (taux, charges, employés, ristournes, notes) sont persistés.
 */

export type AccountingPaymentStatus = 'A_PAYER' | 'PAYE';

export type AccountingExpenseCategory = 'LOYER' | 'CONSOMMABLES' | 'AUTRE';

export interface AccountingSettings {
  /** Identifiant fixe 'main' (une seule fiche de paramètres globale). */
  id: string;
  /** Pourcentage du chiffre d'affaires mensuel à débiter pour le médecin. */
  doctorPercentage: number;
  /** Pourcentage de ristourne prescripteur par défaut (si aucun taux dédié). */
  prescriberPercentage: number;
  updatedAt: string;
}

export interface AccountingMonth {
  /** Clé 'YYYY-MM'. */
  id: string;
  /** Mois au format 'YYYY-MM'. */
  month: string;
  /** Recettes diverses saisies manuellement (hors examens). */
  otherRevenue: number;
  /** Ajustement manuel du chiffre d'affaires (positif ou négatif). */
  revenueAdjustment: number;
  /** Taux médecin propre au mois ; null/absent = taux global. */
  doctorPercentage?: number | null;
  /** Taux prescripteur propre au mois ; null/absent = taux global. */
  prescriberPercentage?: number | null;
  notes?: string;
  updatedAt: string;
}

export interface AccountingExpense {
  id: string;
  /** Mois de rattachement 'YYYY-MM'. */
  month: string;
  label: string;
  category: AccountingExpenseCategory;
  amount: number;
  status: AccountingPaymentStatus;
  paidAt?: string;
  notes?: string;
  createdAt: string;
}

export interface AccountingEmployee {
  id: string;
  name: string;
  role: string;
  monthlySalary: number;
  phone?: string;
  active: boolean;
  notes?: string;
  createdAt: string;
}

export interface AccountingPayroll {
  /** Clé `${month}::${employeeId}`. */
  id: string;
  month: string;
  employeeId: string;
  status: AccountingPaymentStatus;
  /** Montant effectivement versé (instantané au moment du paiement). */
  amount?: number;
  paidAt?: string;
  updatedAt: string;
}

export interface AccountingPrescriber {
  id: string;
  /** Nom tel qu'il apparaît dans les dossiers (ex. « Dr. Amadou Fall »). */
  name: string;
  titre?: string;
  service?: string;
  /** Taux personnalisé ; null/absent = taux du mois ou taux global. */
  percentage?: number | null;
  notes?: string;
  updatedAt: string;
}

export interface AccountingData {
  settings: AccountingSettings;
  months: AccountingMonth[];
  expenses: AccountingExpense[];
  employees: AccountingEmployee[];
  payroll: AccountingPayroll[];
  prescribers: AccountingPrescriber[];
}
