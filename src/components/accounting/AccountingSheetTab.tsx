import React, { useEffect, useState } from 'react';
import {
  Download,
  Info,
  Percent,
  Printer,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import type { AccountingMonth, LabSettings } from '../../types';
import type { MonthSummary } from '../../accounting/calculations';
import { formatFcfa, monthLabel } from '../../accounting/calculations';
import {
  exportAccountingCsv,
  printAccountingSheet,
} from '../../accounting/sheetExport';
import {
  AccountingField,
  AccountingFormCard,
  AccountingPanel,
  AccountingSavedBadge,
  accountingInputClass,
} from './accountingUi';
import type { AccountingWorkspaceActions } from './accountingTypes';

interface AccountingSheetTabProps {
  summary: MonthSummary;
  monthRecord?: AccountingMonth;
  settings: { doctorPercentage: number; prescriberPercentage: number };
  labSettings: LabSettings;
  month: string;
  actions: Pick<AccountingWorkspaceActions, 'saveMonth'>;
}

const clampRate = (value: string): number => {
  const parsed = Number(value.trim().replace(',', '.'));
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(100, Math.max(0, Math.round(parsed * 100) / 100));
};

const secondaryButtonClass =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-50';

const MoneyRow: React.FC<{
  label: string;
  value: number;
  negative?: boolean;
  strong?: boolean;
  highlight?: boolean;
  hint?: string;
}> = ({ label, value, negative, strong, highlight, hint }) => (
  <div
    className={`flex items-start justify-between gap-3 px-3 py-2 text-[11.5px] ${
      highlight
        ? 'bg-[#F2EEFF] text-[#3B0764]'
        : strong
        ? 'bg-slate-50 text-slate-900'
        : 'text-slate-600'
    }`}
  >
    <div>
      <span className={strong || highlight ? 'font-bold' : 'font-medium'}>{label}</span>
      {hint && <span className="mt-0.5 block text-[9.5px] font-medium opacity-60">{hint}</span>}
    </div>
    <span className={`shrink-0 tabular-nums ${strong || highlight ? 'font-extrabold' : 'font-semibold'}`}>
      {negative ? '− ' : ''}
      {formatFcfa(Math.abs(value))}
    </span>
  </div>
);

export const AccountingSheetTab: React.FC<AccountingSheetTabProps> = ({
  summary,
  monthRecord,
  settings,
  labSettings,
  month,
  actions,
}) => {
  const monthDoctorOverride = monthRecord?.doctorPercentage;
  const monthPrescriberOverride = monthRecord?.prescriberPercentage;
  const hasDoctorOverride =
    monthDoctorOverride !== null &&
    monthDoctorOverride !== undefined &&
    Number.isFinite(Number(monthDoctorOverride));
  const hasPrescriberOverride =
    monthPrescriberOverride !== null &&
    monthPrescriberOverride !== undefined &&
    Number.isFinite(Number(monthPrescriberOverride));

  const [doctorDraft, setDoctorDraft] = useState(
    String(hasDoctorOverride ? monthDoctorOverride : settings.doctorPercentage)
  );
  const [prescriberDraft, setPrescriberDraft] = useState(
    String(hasPrescriberOverride ? monthPrescriberOverride : settings.prescriberPercentage)
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDoctorDraft(String(summary.doctorPercentage));
    setPrescriberDraft(
      String(
        hasPrescriberOverride ? monthPrescriberOverride : settings.prescriberPercentage
      )
    );
    setSaved(false);
  }, [
    month,
    summary.doctorPercentage,
    hasPrescriberOverride,
    monthPrescriberOverride,
    settings.prescriberPercentage,
  ]);

  const saveOverride = async (patch: Partial<AccountingMonth>) => {
    setSaving(true);
    const ok = await actions.saveMonth(month, patch);
    setSaving(false);
    if (ok) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    }
  };

  const handleApplyDoctor = () => {
    const rate = clampRate(doctorDraft);
    setDoctorDraft(String(rate));
    void saveOverride({ doctorPercentage: rate });
  };

  const handleResetDoctor = () => {
    setDoctorDraft(String(settings.doctorPercentage));
    void saveOverride({ doctorPercentage: null });
  };

  const handleApplyPrescriber = () => {
    const rate = clampRate(prescriberDraft);
    setPrescriberDraft(String(rate));
    void saveOverride({ prescriberPercentage: rate });
  };

  const handleResetPrescriber = () => {
    setPrescriberDraft(String(settings.prescriberPercentage));
    void saveOverride({ prescriberPercentage: null });
  };

  return (
    <div className="space-y-5">
      {/* Réglages propres au mois : formulaires de dérogation */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AccountingFormCard
          tone="violet"
          step="Saisie · Dérogation mois"
          icon={Percent}
          title={`Part médecin — ${monthLabel(month)}`}
          subtitle="Ce taux ne s'applique qu'à ce mois. Sans dérogation, le taux global défini dans l'onglet Prescripteurs est utilisé."
          footer={
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyDoctor}
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-4 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" /> Appliquer au mois
                </button>
                {hasDoctorOverride && (
                  <button
                    type="button"
                    onClick={handleResetDoctor}
                    disabled={saving}
                    className={secondaryButtonClass}
                    title="Revenir au taux global"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Taux global
                  </button>
                )}
                {saved && <AccountingSavedBadge>Fiche mise à jour</AccountingSavedBadge>}
              </div>
              <span className="text-[10px] font-semibold text-slate-400">
                Taux global : {settings.doctorPercentage.toLocaleString('fr-FR')} %
              </span>
            </>
          }
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {hasDoctorOverride ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C4B5FD] bg-[#F2EEFF] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#5B21B6]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7C3AED]" />
                Dérogation active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                Taux global
              </span>
            )}
            <span className="text-[10px] font-medium text-slate-400">
              Appuyez sur Entrée pour appliquer
            </span>
          </div>
          <AccountingField
            label="Pourcentage du mois (%)"
            cell="B3"
            hint="Débité du chiffre d'affaires total du mois."
            className="max-w-[190px]"
          >
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={doctorDraft}
                onChange={(event) => setDoctorDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleApplyDoctor();
                  }
                }}
                className={`${accountingInputClass} pr-8 text-right font-bold`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                %
              </span>
            </div>
          </AccountingField>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#DDD6FE] bg-white/90 px-3.5 py-2.5">
            <span className="text-[10.5px] font-semibold text-slate-500">
              Part à débiter : {summary.doctorPercentage.toLocaleString('fr-FR')} % de{' '}
              {formatFcfa(summary.totalRevenue)}
            </span>
            <span className="text-[13px] font-extrabold tabular-nums text-[#4C1D95]">
              {formatFcfa(summary.doctorShare)}
            </span>
          </div>
        </AccountingFormCard>

        <AccountingFormCard
          tone="pink"
          step="Saisie · Dérogation mois"
          icon={Users}
          title={`Ristourne prescripteur — ${monthLabel(month)}`}
          subtitle="Ce taux par défaut ne s'applique qu'à ce mois. Un taux dédié saisi sur un prescripteur reste prioritaire."
          footer={
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyPrescriber}
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-4 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" /> Appliquer au mois
                </button>
                {hasPrescriberOverride && (
                  <button
                    type="button"
                    onClick={handleResetPrescriber}
                    disabled={saving}
                    className={secondaryButtonClass}
                    title="Revenir au taux global"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Taux global
                  </button>
                )}
              </div>
              <span className="text-[10px] font-semibold text-slate-400">
                Taux global : {settings.prescriberPercentage.toLocaleString('fr-FR')} %
              </span>
            </>
          }
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {hasPrescriberOverride ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-[#FDF2F8] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#BE185D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DB2777]" />
                Dérogation active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                Taux global
              </span>
            )}
            <span className="text-[10px] font-medium text-slate-400">
              Appuyez sur Entrée pour appliquer
            </span>
          </div>
          <AccountingField
            label="Pourcentage du mois (%)"
            cell="C3"
            hint="Appliqué au CA des examens des prescripteurs sans taux dédié."
            className="max-w-[190px]"
          >
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={prescriberDraft}
                onChange={(event) => setPrescriberDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleApplyPrescriber();
                  }
                }}
                className={`${accountingInputClass} pr-8 text-right font-bold`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                %
              </span>
            </div>
          </AccountingField>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#FBCFE8] bg-white/90 px-3.5 py-2.5">
            <span className="text-[10.5px] font-semibold text-slate-500">
              Ristournes à débiter ce mois
            </span>
            <span className="text-[13px] font-extrabold tabular-nums text-rose-700">
              {formatFcfa(summary.prescriberCommissions)}
            </span>
          </div>
        </AccountingFormCard>

        <div className="flex items-start gap-2 rounded-[16px] border border-[#DDD6FE] bg-[#F5F2FF] px-3.5 py-3 text-[10.5px] leading-relaxed text-[#4C1D95] lg:col-span-2">
          <Info className="mt-[1px] h-3.5 w-3.5 shrink-0" />
          <span>
            Un taux dédié saisi sur un prescripteur (onglet Prescripteurs) reste prioritaire sur le
            taux du mois. Les taux sont débités du chiffre d'affaires et cumulés dans la synthèse
            annuelle. Les recettes complémentaires et observations se saisissent dans l'onglet
            Activité &amp; Recettes.
          </span>
        </div>
      </div>

      {/* Aperçu de la fiche */}
      <AccountingPanel
        title={`Fiche mensuelle — ${monthLabel(month)}`}
        subtitle="Aperçu fidèle du document à imprimer (A4) ou à exporter en tableur."
        actions={
          <>
            <button
              type="button"
              onClick={() => exportAccountingCsv(summary)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-white px-3.5 py-2 text-[11px] font-bold text-[#5B21B6] transition-colors hover:bg-[#F7F5FF]"
            >
              <Download className="h-3.5 w-3.5" /> Exporter CSV
            </button>
            <button
              type="button"
              onClick={() => printAccountingSheet(summary, labSettings)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-3.5 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2]"
            >
              <Printer className="h-3.5 w-3.5" /> Imprimer la fiche
            </button>
          </>
        }
      >
        <div className="rounded-[22px] border border-[#E9E4FF] bg-[#F7F5FF] p-2.5 sm:p-3.5">
          <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_18px_40px_-30px_rgba(59,30,143,0.45)]">
            {/* En-tête du document */}
            <div className="flex flex-col justify-between gap-3 border-b-2 border-[#5832E5] px-5 py-5 sm:flex-row sm:items-start sm:px-7">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#5832E5] to-[#7C3AED] text-white">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[17px] font-extrabold leading-none tracking-tight text-slate-900">
                    {labSettings?.labName || 'CHAPLAB'}
                  </div>
                  {labSettings?.labCenter && (
                    <div className="mt-1 text-[11px] font-semibold text-[#5B21B6]">
                      {labSettings.labCenter}
                    </div>
                  )}
                  <div className="mt-1 text-[10px] leading-relaxed text-slate-500">
                    {[labSettings?.labAddress, labSettings?.labPhone, labSettings?.labEmail]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
              </div>
              <div className="text-[10px] leading-relaxed text-slate-500 sm:text-right">
                <div>
                  <span className="font-bold text-slate-700">Période :</span> {monthLabel(month)}
                </div>
                <div>
                  <span className="font-bold text-slate-700">Édité le :</span>{' '}
                  {new Date().toLocaleDateString('fr-FR', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-5 px-5 py-5 sm:px-7">
              <div className="text-center">
                <div className="inline-block rounded-xl border border-[#C4B5FD] bg-[#FAF8FF] px-5 py-2">
                  <div className="text-[13px] font-extrabold uppercase tracking-[0.08em] text-[#3B1E8F]">
                    Fiche comptable mensuelle
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-slate-600">
                    {monthLabel(month)}
                  </div>
                </div>
              </div>

              {/* 1. Synthèse */}
              <div>
                <h4 className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#3B1E8F]">
                  1. Synthèse financière
                </h4>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                  <MoneyRow
                    label={`Chiffre d'affaires des examens (${summary.examCount} acte${summary.examCount > 1 ? 's' : ''})`}
                    value={summary.examRevenue}
                  />
                  <MoneyRow label="Autres recettes" value={summary.otherRevenue} />
                  <MoneyRow
                    label="Ajustement de recettes"
                    value={summary.adjustment}
                    negative={summary.adjustment < 0}
                  />
                  <MoneyRow label="Chiffre d'affaires total" value={summary.totalRevenue} strong />
                  <MoneyRow
                    label={`Part médecin (${summary.doctorPercentage.toLocaleString('fr-FR')} % du CA)`}
                    value={summary.doctorShare}
                    negative
                  />
                  <MoneyRow
                    label="Ristournes prescripteurs"
                    value={summary.prescriberCommissions}
                    negative
                  />
                  <MoneyRow
                    label="Salaires & charges du personnel"
                    value={summary.payrollTotal}
                    negative
                  />
                  <MoneyRow
                    label="Loyer, consommables & autres charges"
                    value={summary.expensesTotal}
                    negative
                  />
                  <MoneyRow
                    label="Total des charges et prélèvements"
                    value={summary.totalCharges}
                    negative
                    strong
                  />
                  <MoneyRow
                    label="Résultat net du mois"
                    value={summary.netResult}
                    negative={summary.netResult < 0}
                    highlight
                  />
                  <MoneyRow
                    label="Dont reste à payer (salaires et charges)"
                    value={summary.totalUnpaid}
                  />
                </div>
              </div>

              {/* 2. Activité */}
              <div>
                <h4 className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#3B1E8F]">
                  2. Activité et recettes par examen
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[560px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="bg-[#F1EDFF] text-[9px] uppercase tracking-wider text-[#312E81]">
                        <th className="px-3 py-2 font-bold">Examen</th>
                        <th className="px-3 py-2 font-bold">Catégorie</th>
                        <th className="px-3 py-2 text-right font-bold">Patients</th>
                        <th className="px-3 py-2 text-right font-bold">Actes</th>
                        <th className="px-3 py-2 text-right font-bold">Tarif</th>
                        <th className="px-3 py-2 text-right font-bold">Recette</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.activity.byExam.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-4 text-center italic text-slate-400">
                            Aucun examen facturable sur ce mois (les brouillons sont exclus).
                          </td>
                        </tr>
                      ) : (
                        summary.activity.byExam.map((row) => (
                          <tr key={row.examId}>
                            <td className="px-3 py-1.5 font-semibold text-slate-800">{row.name}</td>
                            <td className="px-3 py-1.5 text-slate-500">{row.category}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">
                              {row.patientsCount}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">
                              {row.examCount}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-slate-500">
                              {row.missing ? 'Non configuré' : formatFcfa(row.unitPrice)}
                            </td>
                            <td className="px-3 py-1.5 text-right font-bold tabular-nums text-slate-900">
                              {formatFcfa(row.revenue)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                        <td colSpan={2} className="px-3 py-2">
                          Total examens ({summary.examCount} actes · {summary.nfsCount} NFS ·{' '}
                          {summary.patientsCount} patients)
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {summary.patientsCount}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{summary.examCount}</td>
                        <td className="px-3 py-2" />
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatFcfa(summary.examRevenue)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                {summary.draftsExcluded > 0 && (
                  <div className="mt-1.5 text-[10px] text-slate-400">
                    {summary.draftsExcluded} brouillon{summary.draftsExcluded > 1 ? 's' : ''} exclu
                    {summary.draftsExcluded > 1 ? 's' : ''} du calcul.
                  </div>
                )}
              </div>

              {/* 3. Prescripteurs */}
              <div>
                <h4 className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#3B1E8F]">
                  3. Ristournes prescripteurs
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[520px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="bg-[#F1EDFF] text-[9px] uppercase tracking-wider text-[#312E81]">
                        <th className="px-3 py-2 font-bold">Prescripteur</th>
                        <th className="px-3 py-2 text-right font-bold">Dossiers</th>
                        <th className="px-3 py-2 text-right font-bold">CA généré</th>
                        <th className="px-3 py-2 text-right font-bold">Taux</th>
                        <th className="px-3 py-2 text-right font-bold">Ristourne</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.prescribers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-4 text-center italic text-slate-400">
                            Aucun prescripteur rattaché aux dossiers du mois.
                          </td>
                        </tr>
                      ) : (
                        summary.prescribers.map((row) => (
                          <tr key={row.key}>
                            <td className="px-3 py-1.5 font-semibold text-slate-800">{row.name}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">
                              {row.dossiersCount}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">
                              {formatFcfa(row.revenue)}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">
                              {row.percentage.toLocaleString('fr-FR')} %
                              {row.hasCustomPercentage && (
                                <span className="ml-1 inline-block rounded-full bg-[#EDE9FE] px-1.5 py-px align-middle text-[8px] font-bold text-[#5B21B6]">
                                  perso.
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-1.5 text-right font-bold tabular-nums text-rose-700">
                              {formatFcfa(row.commission)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                        <td colSpan={2} className="px-3 py-2">
                          Total ristournes prescripteurs
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatFcfa(
                            summary.prescribers.reduce((sum, row) => sum + row.revenue, 0)
                          )}
                        </td>
                        <td className="px-3 py-2" />
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatFcfa(summary.prescriberCommissions)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* 4. Charges */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <h4 className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#3B1E8F]">
                    4a. Salaires
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[300px] border-collapse text-left text-[11px]">
                      <thead>
                        <tr className="bg-[#F1EDFF] text-[9px] uppercase tracking-wider text-[#312E81]">
                          <th className="px-3 py-2 font-bold">Salarié</th>
                          <th className="px-3 py-2 font-bold">Statut</th>
                          <th className="px-3 py-2 text-right font-bold">Montant</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {summary.payrollLines.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="px-3 py-4 text-center italic text-slate-400">
                              Aucun salaire enregistré pour ce mois.
                            </td>
                          </tr>
                        ) : (
                          summary.payrollLines.map((line) => (
                            <tr key={line.employeeId}>
                              <td className="px-3 py-1.5">
                                <div className="font-semibold text-slate-800">{line.name}</div>
                                <div className="text-[9.5px] text-slate-400">{line.role || '—'}</div>
                              </td>
                              <td className="px-3 py-1.5 text-[10px] font-semibold text-slate-600">
                                {line.status === 'PAYE'
                                  ? `Payé${line.paidAt ? ` le ${new Date(line.paidAt).toLocaleDateString('fr-FR')}` : ''}`
                                  : 'À payer'}
                              </td>
                              <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-slate-800">
                                {formatFcfa(line.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                          <td colSpan={2} className="px-3 py-2">
                            Total salaires
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatFcfa(summary.payrollTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#3B1E8F]">
                    4b. Loyer, consommables &amp; autres charges
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[320px] border-collapse text-left text-[11px]">
                      <thead>
                        <tr className="bg-[#F1EDFF] text-[9px] uppercase tracking-wider text-[#312E81]">
                          <th className="px-3 py-2 font-bold">Charge</th>
                          <th className="px-3 py-2 font-bold">Statut</th>
                          <th className="px-3 py-2 text-right font-bold">Montant</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {summary.expenses.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="px-3 py-4 text-center italic text-slate-400">
                              Aucune charge saisie pour ce mois.
                            </td>
                          </tr>
                        ) : (
                          summary.expenses.map((expense) => (
                            <tr key={expense.id}>
                              <td className="px-3 py-1.5">
                                <div className="font-semibold text-slate-800">{expense.label}</div>
                                <div className="text-[9.5px] text-slate-400">
                                  {expense.category === 'LOYER'
                                    ? 'Loyer'
                                    : expense.category === 'CONSOMMABLES'
                                    ? 'Consommables'
                                    : 'Autres charges'}
                                </div>
                              </td>
                              <td className="px-3 py-1.5 text-[10px] font-semibold text-slate-600">
                                {expense.status === 'PAYE'
                                  ? `Payé${expense.paidAt ? ` le ${new Date(expense.paidAt).toLocaleDateString('fr-FR')}` : ''}`
                                  : 'À payer'}
                              </td>
                              <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-slate-800">
                                {formatFcfa(expense.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                          <td colSpan={2} className="px-3 py-2">
                            Total charges
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatFcfa(summary.expensesTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>

              {/* 5. Observations */}
              <div>
                <h4 className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#3B1E8F]">
                  5. Observations
                </h4>
                <div className="min-h-[48px] whitespace-pre-wrap rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-[11px] text-slate-600">
                  {summary.notes || (
                    <span className="italic text-slate-400">
                      Aucune observation saisie pour ce mois (onglet Activité &amp; Recettes).
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-4">
                <div className="border-t border-slate-300 pt-1.5 text-center text-[10px] text-slate-500">
                  Le Biologiste Responsable
                </div>
                <div className="border-t border-slate-300 pt-1.5 text-center text-[10px] text-slate-500">
                  Le Comptable / La Direction
                </div>
              </div>
            </div>
          </div>
        </div>
      </AccountingPanel>
    </div>
  );
};
