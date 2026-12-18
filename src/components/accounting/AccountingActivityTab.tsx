import React, { useEffect, useMemo, useState } from 'react';
import { Info, Save, Wallet } from 'lucide-react';
import type { AccountingMonth } from '../../types';
import type { MonthSummary, YearSummary } from '../../accounting/calculations';
import {
  formatFcfa,
  monthLabel,
  shortMonthLabel,
} from '../../accounting/calculations';
import {
  AccountingEmptyState,
  AccountingField,
  AccountingFormCard,
  AccountingMiniStat,
  AccountingPanel,
  AccountingSavedBadge,
  AccountingTableShell,
  SheetColLetters,
  accountingGridTable,
  accountingInputClass,
  accountingTextareaClass,
  formatNumber,
  sheetFootRowClass,
  sheetHeadRowClass,
  sheetRowNumClass,
  sheetTdClass,
  sheetThClass,
} from './accountingUi';
import type { AccountingWorkspaceActions } from './accountingTypes';

interface AccountingActivityTabProps {
  summary: MonthSummary;
  yearSummary: YearSummary;
  month: string;
  monthRecord?: AccountingMonth;
  onSelectMonth: (month: string) => void;
  actions: Pick<AccountingWorkspaceActions, 'saveMonth'>;
}

const parseAmount = (value: string): number => {
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
};

export const AccountingActivityTab: React.FC<AccountingActivityTabProps> = ({
  summary,
  yearSummary,
  month,
  monthRecord,
  onSelectMonth,
  actions,
}) => {
  const [otherRevenue, setOtherRevenue] = useState(String(monthRecord?.otherRevenue ?? 0));
  const [adjustment, setAdjustment] = useState(String(monthRecord?.revenueAdjustment ?? 0));
  const [notes, setNotes] = useState(monthRecord?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setOtherRevenue(String(monthRecord?.otherRevenue ?? 0));
    setAdjustment(String(monthRecord?.revenueAdjustment ?? 0));
    setNotes(monthRecord?.notes ?? '');
    setSaved(false);
  }, [month, monthRecord?.otherRevenue, monthRecord?.revenueAdjustment, monthRecord?.notes]);

  const shareBase = summary.totalRevenue > 0 ? summary.totalRevenue : 1;
  const yearMonths = useMemo(() => yearSummary.months, [yearSummary.months]);

  const previewOther = Math.max(0, parseAmount(otherRevenue));
  const previewAdjustment = parseAmount(adjustment);
  const previewTotal = summary.examRevenue + previewOther + previewAdjustment;

  const handleSave = async () => {
    setSaving(true);
    const ok = await actions.saveMonth(month, {
      otherRevenue: Math.max(0, parseAmount(otherRevenue)),
      revenueAdjustment: parseAmount(adjustment),
      notes,
    });
    setSaving(false);
    if (ok) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <AccountingMiniStat
          cell="B2"
          tone="violet"
          label="Dossiers facturables"
          value={formatNumber(summary.dossiersCount)}
          hint={`${summary.draftsExcluded} brouillon(s) exclu(s)`}
        />
        <AccountingMiniStat
          cell="C2"
          tone="blue"
          label="Patients distincts"
          value={formatNumber(summary.patientsCount)}
          hint="sur le mois"
        />
        <AccountingMiniStat
          cell="D2"
          tone="pink"
          label="Examens effectués"
          value={formatNumber(summary.examCount)}
          hint="toutes analyses confondues"
        />
        <AccountingMiniStat
          cell="E2"
          tone="amber"
          label="Numérations NFS"
          value={formatNumber(summary.nfsCount)}
          hint="NFS complètes"
        />
        <AccountingMiniStat
          cell="F2"
          tone="emerald"
          label="CA des examens"
          value={formatFcfa(summary.examRevenue)}
          hint="tarifs du catalogue"
        />
      </div>

      <AccountingPanel
        title={`Détail des examens — ${monthLabel(summary.month)}`}
        subtitle="Chaque acte est valorisé au tarif courant du catalogue. Une ligne « Examen inconnu » signale un identifiant absent du catalogue (tarif nul, jamais inventé)."
      >
        {summary.activity.byExam.length === 0 ? (
          <AccountingEmptyState
            title="Aucun examen facturable"
            description="Les dossiers au statut Brouillon sont exclus du chiffre d'affaires."
          />
        ) : (
          <AccountingTableShell>
            <table className={`${accountingGridTable} min-w-[820px]`}>
              <thead>
                <SheetColLetters columns={['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']} />
                <tr className={sheetHeadRowClass}>
                  <th className={`${sheetThClass} w-9 !px-1`} aria-hidden="true" />
                  <th className={`${sheetThClass} text-left`}>Examen</th>
                  <th className={`${sheetThClass} text-left`}>Code</th>
                  <th className={`${sheetThClass} text-left`}>Catégorie</th>
                  <th className={`${sheetThClass} text-right`}>Patients</th>
                  <th className={`${sheetThClass} text-right`}>Actes</th>
                  <th className={`${sheetThClass} text-right`}>Tarif unitaire</th>
                  <th className={`${sheetThClass} text-right`}>Recette</th>
                  <th className={`${sheetThClass} text-right`}>Part du CA</th>
                </tr>
              </thead>
              <tbody>
                {summary.activity.byExam.map((row, index) => {
                  const share = Math.round((row.revenue / shareBase) * 1000) / 10;
                  return (
                    <tr
                      key={row.examId}
                      className="transition-colors even:bg-[#FCFBFF] hover:bg-[#F7F4FF]"
                    >
                      <td className={sheetRowNumClass}>{index + 1}</td>
                      <td className={sheetTdClass}>
                        <div className="font-semibold leading-tight text-slate-800">{row.name}</div>
                        {row.fullName !== row.name && (
                          <div className="mt-0.5 max-w-[260px] truncate text-[10px] text-slate-400">
                            {row.fullName}
                          </div>
                        )}
                      </td>
                      <td className={`${sheetTdClass} font-mono text-[10px] text-slate-500`}>
                        {row.code}
                      </td>
                      <td className={`${sheetTdClass} text-[11px] text-slate-500`}>{row.category}</td>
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
                      <td className={sheetTdClass}>
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EDE9FE]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#5832E5] to-[#A78BFA]"
                              style={{ width: `${Math.min(100, Math.max(0, share))}%` }}
                            />
                          </div>
                          <span className="w-10 text-right text-[10px] font-bold tabular-nums text-slate-500">
                            {share.toLocaleString('fr-FR')} %
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={sheetFootRowClass}>
                  <td className="w-9 border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-1 py-2.5" />
                  <td
                    colSpan={3}
                    className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 font-extrabold text-[#3B0764]"
                  >
                    Total examens
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                    {summary.patientsCount}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                    {summary.examCount}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5" />
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-extrabold tabular-nums text-[#4C1D95]">
                    {formatFcfa(summary.examRevenue)}
                  </td>
                  <td className="border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </AccountingTableShell>
        )}
      </AccountingPanel>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Formulaire de saisie des recettes complémentaires */}
        <div className="xl:col-span-5">
          <AccountingFormCard
            tone="emerald"
            step="Saisie · Recettes"
            icon={Wallet}
            title={`Recettes complémentaires — ${monthLabel(summary.month)}`}
            subtitle="Ajoutez les recettes hors examens et les ajustements propres à ce mois. Ces montants entrent dans le calcul du résultat."
            footer={
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-4 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                  {saved && <AccountingSavedBadge />}
                </div>
                <span className="text-right text-[10px] font-semibold text-slate-500">
                  Total CA du mois
                  <span className="block text-[13px] font-extrabold tabular-nums text-slate-900">
                    {formatFcfa(summary.totalRevenue)}
                  </span>
                </span>
              </>
            }
          >
            <div className="space-y-3.5">
              <AccountingField
                label="Autres recettes (FCFA)"
                cell="B4"
                hint="Ventes diverses, prestations hors catalogue, etc."
              >
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={otherRevenue}
                  onChange={(event) => setOtherRevenue(event.target.value)}
                  className={accountingInputClass}
                />
              </AccountingField>
              <AccountingField
                label="Ajustement de recettes (FCFA)"
                cell="B5"
                hint="Montant positif ou négatif (remise, correction, impayé)."
              >
                <input
                  type="number"
                  step={1}
                  value={adjustment}
                  onChange={(event) => setAdjustment(event.target.value)}
                  className={accountingInputClass}
                />
              </AccountingField>
              <AccountingField
                label="Observations du mois"
                cell="B6"
              >
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Ex. congés du personnel, achat de réactifs, remarque de trésorerie…"
                  className={accountingTextareaClass}
                />
              </AccountingField>

              {/* Aperçu du calcul en direct */}
              <div className="overflow-hidden rounded-[16px] border border-[#A7F3D0] bg-white/95 shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b border-[#D1FAE5] bg-[#ECFDF5] px-3.5 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#065F46]">
                    <span className="font-serif text-[12px] italic">fx</span> Aperçu du calcul
                  </span>
                  <span className="rounded border border-[#A7F3D0] bg-white px-1.5 py-px font-mono text-[8px] font-bold text-[#3F8F76]">
                    B7
                  </span>
                </div>
                <div className="divide-y divide-[#EEF9F4] text-[11px]">
                  <div className="flex items-center justify-between px-3.5 py-1.5">
                    <span className="text-slate-500">CA des examens</span>
                    <span className="font-bold tabular-nums text-slate-700">
                      {formatFcfa(summary.examRevenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-1.5">
                    <span className="text-slate-500">+ Autres recettes (saisie)</span>
                    <span className="font-bold tabular-nums text-slate-700">
                      {formatFcfa(previewOther)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-1.5">
                    <span className="text-slate-500">
                      {previewAdjustment < 0 ? '−' : '+'} Ajustement (saisie)
                    </span>
                    <span className="font-bold tabular-nums text-slate-700">
                      {formatFcfa(Math.abs(previewAdjustment))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-[#F4FFFA] px-3.5 py-2">
                    <span className="font-extrabold text-[#065F46]">= CA total du mois</span>
                    <span className="font-extrabold tabular-nums text-[#064E3B]">
                      {formatFcfa(previewTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </AccountingFormCard>
        </div>

        <AccountingPanel
          className="xl:col-span-7"
          title={`Récapitulatif mensuel ${yearSummary.year}`}
          subtitle="Cliquez sur un mois pour l'ouvrir. Le résultat net déduit la part médecin, les ristournes, les salaires et les charges."
        >
          <AccountingTableShell>
            <table className={`${accountingGridTable} min-w-[800px]`}>
              <thead>
                <SheetColLetters columns={['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']} />
                <tr className={sheetHeadRowClass}>
                  <th className={`${sheetThClass} w-9 !px-1`} aria-hidden="true" />
                  <th className={`${sheetThClass} text-left`}>Mois</th>
                  <th className={`${sheetThClass} text-right`}>Dossiers</th>
                  <th className={`${sheetThClass} text-right`}>Patients</th>
                  <th className={`${sheetThClass} text-right`}>Actes</th>
                  <th className={`${sheetThClass} text-right`}>NFS</th>
                  <th className={`${sheetThClass} text-right`}>CA total</th>
                  <th className={`${sheetThClass} text-right`}>Charges</th>
                  <th className={`${sheetThClass} text-right`}>Résultat</th>
                </tr>
              </thead>
              <tbody>
                {yearMonths.map((item, index) => {
                  const selected = item.month === summary.month;
                  return (
                    <tr
                      key={item.month}
                      onClick={() => onSelectMonth(item.month)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#F1EDFF]'
                          : 'even:bg-[#FCFBFF] hover:bg-[#F7F4FF]'
                      }`}
                    >
                      <td className={`${sheetRowNumClass} ${selected ? 'bg-[#E9E3FF] text-[#5B21B6]' : ''}`}>
                        {index + 1}
                      </td>
                      <td
                        className={`${sheetTdClass} font-bold ${
                          selected ? 'text-[#5B21B6]' : 'text-slate-700'
                        }`}
                      >
                        {shortMonthLabel(item.month)}
                      </td>
                      <td className={`${sheetTdClass} text-right tabular-nums text-slate-600`}>
                        {item.dossiersCount}
                      </td>
                      <td className={`${sheetTdClass} text-right tabular-nums text-slate-600`}>
                        {item.patientsCount}
                      </td>
                      <td className={`${sheetTdClass} text-right tabular-nums text-slate-600`}>
                        {item.examCount}
                      </td>
                      <td className={`${sheetTdClass} text-right tabular-nums text-slate-600`}>
                        {item.nfsCount}
                      </td>
                      <td className={`${sheetTdClass} text-right font-bold tabular-nums text-slate-800`}>
                        {formatFcfa(item.totalRevenue)}
                      </td>
                      <td className={`${sheetTdClass} text-right tabular-nums text-slate-500`}>
                        {formatFcfa(item.totalCharges)}
                      </td>
                      <td
                        className={`${sheetTdClass} text-right font-bold tabular-nums ${
                          item.netResult >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatFcfa(item.netResult)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={sheetFootRowClass}>
                  <td className="w-9 border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-1 py-2.5" />
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 font-extrabold text-[#3B0764]">
                    Année
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                    {yearSummary.dossiersCount}
                  </td>
                  <td
                    className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]"
                    title="Patients distincts sur l'année"
                  >
                    {yearSummary.patientsCount}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                    {yearSummary.examCount}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-[#3B0764]">
                    {yearSummary.nfsCount}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-extrabold tabular-nums text-[#4C1D95]">
                    {formatFcfa(yearSummary.totalRevenue)}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-bold tabular-nums text-slate-700">
                    {formatFcfa(yearSummary.totalCharges)}
                  </td>
                  <td
                    className={`border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 text-right font-extrabold tabular-nums ${
                      yearSummary.netResult >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatFcfa(yearSummary.netResult)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </AccountingTableShell>
          <div className="mt-3 flex items-start gap-2 text-[10px] leading-relaxed text-slate-400">
            <Info className="mt-[1px] h-3.5 w-3.5 shrink-0" />
            <span>
              {yearSummary.draftsExcluded} brouillon(s) exclu(s) sur l'année. Les recettes sont
              recalculées à chaque modification du catalogue ou des dossiers.
            </span>
          </div>
        </AccountingPanel>
      </div>
    </div>
  );
};
