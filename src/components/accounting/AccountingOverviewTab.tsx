import React from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  FlaskConical,
  Receipt,
  TrendingDown,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import type { MonthSummary, YearSummary } from '../../accounting/calculations';
import {
  formatFcfa,
  monthLabel,
  shortMonthLabel,
} from '../../accounting/calculations';
import {
  AccountingEmptyState,
  AccountingKpiCard,
  AccountingPanel,
  AccountingTableShell,
  SheetColLetters,
  accountingGridTable,
  formatNumber,
  sheetFootRowClass,
  sheetHeadRowClass,
  sheetRowNumClass,
  sheetTdClass,
  sheetThClass,
} from './accountingUi';
import type { AccountingTab } from './accountingTypes';

interface AccountingOverviewTabProps {
  summary: MonthSummary;
  yearSummary: YearSummary;
  year: string;
  onSelectMonth: (month: string) => void;
  onGoTab: (tab: AccountingTab) => void;
}

type StatTone = 'violet' | 'amber' | 'emerald' | 'rose' | 'blue';

const STAT_TONES: Record<
  StatTone,
  { card: string; label: string; value: string; hint: string; accent: string }
> = {
  violet: {
    card: 'border-[#DDD6FE] bg-gradient-to-br from-[#F0EBFF] via-[#F8F6FF] to-white',
    label: 'text-[#4C1D95]',
    value: 'text-[#2E1065]',
    hint: 'text-[#6D5BD0]',
    accent: 'from-[#5832E5] to-[#A78BFA]',
  },
  amber: {
    card: 'border-[#FDE68A] bg-gradient-to-br from-[#FFF4D6] via-[#FFFBEB] to-white',
    label: 'text-[#92400E]',
    value: 'text-[#78350F]',
    hint: 'text-[#A9782E]',
    accent: 'from-[#B45309] to-[#FBBF24]',
  },
  emerald: {
    card: 'border-[#A7F3D0] bg-gradient-to-br from-[#E1FBF0] via-[#F2FEF9] to-white',
    label: 'text-[#065F46]',
    value: 'text-[#064E3B]',
    hint: 'text-[#3F9B7D]',
    accent: 'from-[#047857] to-[#34D399]',
  },
  rose: {
    card: 'border-[#FECDD3] bg-gradient-to-br from-[#FFE9EC] via-[#FFF5F6] to-white',
    label: 'text-[#9F1239]',
    value: 'text-[#881337]',
    hint: 'text-[#C25B72]',
    accent: 'from-[#BE123C] to-[#FB7185]',
  },
  blue: {
    card: 'border-[#BFDBFE] bg-gradient-to-br from-[#E4F0FF] via-[#F3F9FF] to-white',
    label: 'text-[#1E40AF]',
    value: 'text-[#172554]',
    hint: 'text-[#4B7BC9]',
    accent: 'from-[#1D4ED8] to-[#7DD3FC]',
  },
};

const StatTile: React.FC<{
  label: string;
  value: string;
  hint?: string;
  tone?: StatTone;
  cell?: string;
}> = ({ label, value, hint, tone = 'violet', cell }) => {
  const styles = STAT_TONES[tone];
  return (
    <div
      className={`relative overflow-hidden rounded-[18px] border px-3.5 py-3.5 shadow-[0_12px_28px_-22px_rgba(59,30,143,0.5)] ${styles.card}`}
    >
      <div className={`absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r ${styles.accent}`} />
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[9.5px] font-extrabold uppercase tracking-wider ${styles.label}`}>
          {label}
        </span>
        {cell && (
          <span className="rounded border border-white/90 bg-white/80 px-1.5 py-px font-mono text-[8px] font-bold text-[#7C6FD6]">
            {cell}
          </span>
        )}
      </div>
      <div className={`mt-1.5 text-[17px] font-extrabold leading-tight tracking-tight tabular-nums ${styles.value}`}>
        {value}
      </div>
      {hint && <div className={`mt-0.5 text-[10px] font-semibold ${styles.hint}`}>{hint}</div>}
    </div>
  );
};

export const AccountingOverviewTab: React.FC<AccountingOverviewTabProps> = ({
  summary,
  yearSummary,
  year,
  onSelectMonth,
  onGoTab,
}) => {
  const maxValue = Math.max(
    1,
    ...yearSummary.months.map((month) => Math.max(month.totalRevenue, month.totalCharges))
  );
  const positiveNet = summary.netResult >= 0;

  const distribution = [
    {
      label: 'Part médecin',
      amount: summary.doctorShare,
      color: 'bg-[#8B5CF6]',
    },
    {
      label: 'Ristournes prescripteurs',
      amount: summary.prescriberCommissions,
      color: 'bg-[#F472B6]',
    },
    {
      label: 'Salaires',
      amount: summary.payrollTotal,
      color: 'bg-[#FBBF24]',
    },
    {
      label: 'Loyer & consommables',
      amount: summary.expensesTotal,
      color: 'bg-[#38BDF8]',
    },
  ];
  const distributed = distribution.reduce((sum, item) => sum + item.amount, 0);
  const netShare = Math.max(0, summary.totalRevenue - distributed);

  return (
    <div className="space-y-5">
      {/* KPI du mois */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-5">
        <AccountingKpiCard
          label="Chiffre d'affaires du mois"
          value={formatFcfa(summary.totalRevenue)}
          hint={`Examens : ${formatFcfa(summary.examRevenue)}`}
          icon={Wallet}
          tone="violet"
          cellRef="B2"
          onClick={() => onGoTab('activity')}
        />
        <AccountingKpiCard
          label="Patients du mois"
          value={formatNumber(summary.patientsCount)}
          hint={`${summary.dossiersCount} dossier${summary.dossiersCount > 1 ? 's' : ''} facturable${summary.dossiersCount > 1 ? 's' : ''}`}
          icon={Users}
          tone="blue"
          cellRef="C2"
        />
        <AccountingKpiCard
          label="Examens effectués"
          value={formatNumber(summary.examCount)}
          hint={`${formatNumber(summary.nfsCount)} NFS réalisée${summary.nfsCount > 1 ? 's' : ''}`}
          icon={FlaskConical}
          tone="pink"
          cellRef="D2"
          onClick={() => onGoTab('activity')}
        />
        <AccountingKpiCard
          label="Charges du mois"
          value={formatFcfa(summary.totalCharges)}
          hint={`Reste à payer : ${formatFcfa(summary.totalUnpaid)}`}
          icon={Receipt}
          tone="amber"
          cellRef="E2"
          onClick={() => onGoTab('charges')}
        />
        <AccountingKpiCard
          label="Résultat net"
          value={formatFcfa(summary.netResult)}
          hint="CA total − charges et prélèvements"
          icon={positiveNet ? TrendingUp : TrendingDown}
          tone={positiveNet ? 'emerald' : 'rose'}
          cellRef="F2"
        />
      </div>

      {/* Synthèse annuelle */}
      <AccountingPanel
        title={`Synthèse annuelle ${year}`}
        subtitle="Cumul des 12 mois, ristournes et prélèvements inclus. Cliquez sur un mois du graphique pour l'ouvrir."
        actions={
          <button
            type="button"
            onClick={() => onGoTab('sheet')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-3.5 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2]"
          >
            Tirer la fiche du mois
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatTile
            cell="B5"
            label="CA annuel"
            value={formatFcfa(yearSummary.totalRevenue)}
            hint={`${formatNumber(yearSummary.examCount)} actes · ${formatNumber(yearSummary.patientsCount)} patients`}
            tone="violet"
          />
          <StatTile
            cell="C5"
            label="Part médecin"
            value={formatFcfa(yearSummary.doctorShare)}
            hint="Taux mensuels appliqués"
            tone="blue"
          />
          <StatTile
            cell="D5"
            label="Ristournes prescripteurs"
            value={formatFcfa(yearSummary.prescriberCommissions)}
            hint="Taux personnalisés inclus"
            tone="rose"
          />
          <StatTile
            cell="E5"
            label="Charges d'exploitation"
            value={formatFcfa(yearSummary.payrollTotal + yearSummary.expensesTotal)}
            hint={`Salaires ${formatFcfa(yearSummary.payrollTotal)}`}
            tone="amber"
          />
          <StatTile
            cell="F5"
            label="Résultat net annuel"
            value={formatFcfa(yearSummary.netResult)}
            hint={`Reste à payer : ${formatFcfa(yearSummary.totalUnpaid)}`}
            tone={yearSummary.netResult >= 0 ? 'emerald' : 'rose'}
          />
        </div>
      </AccountingPanel>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Activité par examen */}
        <AccountingPanel
          className="xl:col-span-7"
          title={`Activité par examen — ${monthLabel(summary.month)}`}
          subtitle="Nombre de patients distincts et d'actes réalisés, valorisés au tarif courant du catalogue."
          actions={
            <button
              type="button"
              onClick={() => onGoTab('activity')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#DDD6FE] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#5B21B6] transition-colors hover:bg-[#F7F5FF]"
            >
              Détail complet
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {summary.activity.byExam.length === 0 ? (
            <AccountingEmptyState
              title="Aucun examen facturable sur ce mois"
              description="Les dossiers brouillons sont exclus. Créez ou validez un dossier pour alimenter automatiquement la comptabilité."
            />
          ) : (
            <AccountingTableShell>
              <table className={`${accountingGridTable} min-w-[560px]`}>
                <thead>
                  <SheetColLetters columns={['A', 'B', 'C', 'D', 'E']} />
                  <tr className={sheetHeadRowClass}>
                    <th className={`${sheetThClass} w-9 !px-1`} aria-hidden="true" />
                    <th className={`${sheetThClass} text-left`}>Examen</th>
                    <th className={`${sheetThClass} text-right`}>Patients</th>
                    <th className={`${sheetThClass} text-right`}>Actes</th>
                    <th className={`${sheetThClass} text-right`}>Tarif</th>
                    <th className={`${sheetThClass} text-right`}>Recette</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.activity.byExam.slice(0, 8).map((row, index) => (
                    <tr
                      key={row.examId}
                      className="transition-colors even:bg-[#FCFBFF] hover:bg-[#F7F4FF]"
                    >
                      <td className={sheetRowNumClass}>{index + 1}</td>
                      <td className={sheetTdClass}>
                        <div className="font-semibold leading-tight text-slate-800">{row.name}</div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{row.category}</div>
                      </td>
                      <td className={`${sheetTdClass} text-right font-semibold tabular-nums text-slate-700`}>
                        {row.patientsCount}
                      </td>
                      <td className={`${sheetTdClass} text-right font-semibold tabular-nums text-slate-700`}>
                        {row.examCount}
                      </td>
                      <td className={`${sheetTdClass} text-right tabular-nums text-slate-500`}>
                        {row.missing ? 'Non configuré' : formatFcfa(row.unitPrice)}
                      </td>
                      <td className={`${sheetTdClass} text-right font-bold tabular-nums text-slate-900`}>
                        {formatFcfa(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={sheetFootRowClass}>
                    <td className="w-9 border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-1 py-2.5" />
                    <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 font-extrabold text-[#3B0764]">
                      Total ({summary.activity.byExam.length} ligne{summary.activity.byExam.length > 1 ? 's' : ''})
                    </td>
                    <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                      {summary.patientsCount}
                    </td>
                    <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                      {summary.examCount}
                    </td>
                    <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5" />
                    <td className="border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-extrabold tabular-nums text-[#4C1D95]">
                      {formatFcfa(summary.examRevenue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </AccountingTableShell>
          )}
        </AccountingPanel>

        {/* Évolution annuelle + répartition */}
        <AccountingPanel
          className="xl:col-span-5"
          title={`Évolution mensuelle ${year}`}
          subtitle="Chiffre d'affaires et charges, mois par mois."
        >
          <div className="relative">
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[142px] flex-col justify-between">
              {[0, 1, 2, 3, 4].map((line) => (
                <span key={line} className="block border-t border-dashed border-[#E9E4FF]" />
              ))}
            </div>
            <div className="relative grid grid-cols-12 items-end gap-1">
              {yearSummary.months.map((month) => {
                const selected = month.month === summary.month;
                const revenueHeight = Math.max(
                  month.totalRevenue > 0 ? 3 : 0,
                  (Math.max(0, month.totalRevenue) / maxValue) * 100
                );
                const chargesHeight = Math.max(
                  month.totalCharges > 0 ? 3 : 0,
                  (Math.max(0, month.totalCharges) / maxValue) * 100
                );
                return (
                  <button
                    key={month.month}
                    type="button"
                    onClick={() => onSelectMonth(month.month)}
                    className={`flex h-[170px] cursor-pointer flex-col items-center justify-end rounded-lg px-0.5 transition-colors ${
                      selected ? 'bg-[#F1EDFF] ring-1 ring-inset ring-[#DDD6FE]' : 'hover:bg-slate-50'
                    }`}
                    title={`${month.monthLabel} — CA ${formatFcfa(month.totalRevenue)} · charges ${formatFcfa(month.totalCharges)}`}
                  >
                    <div className="flex h-[142px] w-full items-end justify-center gap-[2px]">
                      <div
                        className="w-[36%] max-w-[10px] rounded-t-[4px] bg-gradient-to-t from-[#4C1D95] via-[#7C3AED] to-[#C4B5FD] transition-all"
                        style={{ height: `${revenueHeight}%` }}
                      />
                      <div
                        className="w-[36%] max-w-[10px] rounded-t-[4px] bg-gradient-to-t from-[#BE185D] to-[#F9A8D4] transition-all"
                        style={{ height: `${chargesHeight}%` }}
                      />
                    </div>
                    <span
                      className={`mt-1.5 text-[9px] font-bold ${
                        selected ? 'text-[#5B21B6]' : 'text-slate-400'
                      }`}
                    >
                      {shortMonthLabel(month.month)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-center gap-4 text-[10px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-[#4C1D95] to-[#A78BFA]" />
              Chiffre d'affaires
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-[#BE185D] to-[#F9A8D4]" />
              Charges & prélèvements
            </span>
          </div>

          <div className="mt-5 rounded-[18px] border border-[#E9E4FF] bg-[#FBFAFF] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700">Répartition du CA du mois</span>
              <span className="text-[10px] font-semibold text-slate-400">{monthLabel(summary.month)}</span>
            </div>
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-white">
              {distribution.map((item) => {
                const width = summary.totalRevenue > 0 ? (item.amount / summary.totalRevenue) * 100 : 0;
                return (
                  <div
                    key={item.label}
                    className={`${item.color} h-full`}
                    style={{ width: `${Math.max(0, Math.min(100, width))}%` }}
                    title={`${item.label} : ${formatFcfa(item.amount)}`}
                  />
                );
              })}
              <div
                className="h-full bg-[#34D399]"
                style={{
                  width: `${
                    summary.totalRevenue > 0
                      ? Math.max(0, Math.min(100, (netShare / summary.totalRevenue) * 100))
                      : 0
                  }%`,
                }}
                title={`Résultat net : ${formatFcfa(summary.netResult)}`}
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
              {distribution.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="inline-flex items-center gap-1.5 truncate font-medium text-slate-500">
                    <span className={`h-2 w-2 rounded-full ${item.color}`} />
                    {item.label}
                  </span>
                  <span className="font-bold tabular-nums text-slate-700">{formatFcfa(item.amount)}</span>
                </div>
              ))}
              <div className="col-span-2 flex items-center justify-between gap-2 border-t border-[#E9E4FF] pt-1.5 text-[10px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                  Résultat net
                </span>
                <span className={`font-extrabold tabular-nums ${positiveNet ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {formatFcfa(summary.netResult)}
                </span>
              </div>
            </div>
          </div>
        </AccountingPanel>
      </div>

      {/* Top prescripteurs */}
      <AccountingPanel
        title="Prescripteurs du mois"
        subtitle="CA généré et ristourne à débiter, selon les taux en vigueur."
        actions={
          <button
            type="button"
            onClick={() => onGoTab('prescribers')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#DDD6FE] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#5B21B6] transition-colors hover:bg-[#F7F5FF]"
          >
            Gérer les taux
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        }
      >
        {summary.prescribers.length === 0 ? (
          <AccountingEmptyState
            title="Aucun prescripteur sur ce mois"
            description="Les prescripteurs sont repris automatiquement des dossiers facturables."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {summary.prescribers.slice(0, 4).map((row) => (
              <div
                key={row.key}
                className="relative overflow-hidden rounded-[20px] border border-[#E6E0FF] bg-gradient-to-br from-white via-white to-[#F7F4FF] p-4 shadow-[0_14px_30px_-26px_rgba(59,30,143,0.5)]"
              >
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#5832E5] via-[#8B5CF6] to-[#F472B6]" />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F2EEFF] text-[#5B21B6]">
                      <UserRound className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-bold text-slate-800">{row.name}</div>
                      <div className="truncate text-[10px] text-slate-400">{row.service}</div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#DDD6FE] bg-[#F2EEFF] px-2 py-0.5 text-[10px] font-bold text-[#5B21B6]">
                    {row.percentage.toLocaleString('fr-FR')} %
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-[#DDD6FE] bg-[#F7F5FF] px-2.5 py-2">
                    <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-[#6D5BD0]">
                      CA généré
                    </div>
                    <div className="mt-0.5 text-[13px] font-extrabold tabular-nums text-[#2E1065]">
                      {formatFcfa(row.revenue)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#FBCFE8] bg-[#FFF5FA] px-2.5 py-2">
                    <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-[#BE185D]">
                      Ristourne
                    </div>
                    <div className="mt-0.5 text-[13px] font-extrabold tabular-nums text-rose-700">
                      {formatFcfa(row.commission)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </AccountingPanel>
    </div>
  );
};
