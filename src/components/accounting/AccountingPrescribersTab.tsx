import React, { useEffect, useState } from 'react';
import { Info, Percent, RotateCcw, Save, Users } from 'lucide-react';
import type { AccountingSettings } from '../../types';
import type { PrescriberYearRow } from '../../accounting/calculations';
import { formatFcfa, monthLabel } from '../../accounting/calculations';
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
  sheetFootRowClass,
  sheetHeadRowClass,
  sheetRowNumClass,
  sheetTdClass,
  sheetThClass,
} from './accountingUi';
import type { AccountingWorkspaceActions } from './accountingTypes';

interface AccountingPrescribersTabProps {
  rows: PrescriberYearRow[];
  settings: AccountingSettings;
  month: string;
  year: string;
  actions: Pick<AccountingWorkspaceActions, 'updateSettings' | 'setPrescriberPercentage'>;
}

const clampPercentage = (value: string): number | null => {
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(100, Math.max(0, Math.round(parsed * 100) / 100));
};

const SubLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="block text-[8.5px] font-semibold normal-case tracking-normal text-[#8B7FD6]">
    {children}
  </span>
);

const PrescriberRateInput: React.FC<{
  row: PrescriberYearRow;
  defaultPercentage: number;
  onCommit: (percentage: number | null) => Promise<boolean>;
}> = ({ row, defaultPercentage, onCommit }) => {
  const [draft, setDraft] = useState(String(row.percentage));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(String(row.percentage));
  }, [row.percentage, row.key]);

  const commit = async (value: string) => {
    const parsed = clampPercentage(value);
    if (value.trim() !== '' && parsed === null) {
      setDraft(String(row.percentage));
      return;
    }
    if (parsed === row.percentage && (row.hasCustomPercentage || parsed === defaultPercentage)) {
      setDraft(String(row.percentage));
      return;
    }
    setSaving(true);
    await onCommit(parsed);
    setSaving(false);
  };

  return (
    <div className="flex items-center justify-end gap-1">
      <div className="relative">
        <input
          type="number"
          min={0}
          max={100}
          step={0.5}
          value={draft}
          disabled={saving}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => commit(draft)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              (event.target as HTMLInputElement).blur();
            }
          }}
          className={`h-8 w-[60px] rounded-[9px] border-2 px-1.5 pr-5 text-right text-[11px] font-bold tabular-nums outline-none transition-colors ${
            row.hasCustomPercentage
              ? 'border-[#C4B5FD] bg-[#FAF8FF] text-[#5B21B6] shadow-[0_0_0_3px_rgba(124,58,237,0.08)] focus:border-[#7C3AED]'
              : 'border-[#E4DEFF] bg-white text-slate-600 focus:border-[#5832E5]'
          }`}
          title="Taux de ristourne appliqué au CA généré"
        />
        <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-400">
          %
        </span>
      </div>
      {row.hasCustomPercentage ? (
        <button
          type="button"
          onClick={() => commit('')}
          title={`Revenir au taux par défaut (${defaultPercentage.toLocaleString('fr-FR')} %)`}
          className="flex h-7 w-7 cursor-pointer items-center justify-center text-slate-400 transition-colors hover:bg-[#F2EEFF] hover:text-[#5B21B6]"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      ) : (
        <span
          className="w-7 text-center text-[8px] font-bold uppercase tracking-wide text-slate-300"
          title="Taux par défaut"
        >
          déf.
        </span>
      )}
    </div>
  );
};

export const AccountingPrescribersTab: React.FC<AccountingPrescribersTabProps> = ({
  rows,
  settings,
  month,
  year,
  actions,
}) => {
  const [doctorRate, setDoctorRate] = useState(String(settings.doctorPercentage));
  const [prescriberRate, setPrescriberRate] = useState(String(settings.prescriberPercentage));
  const [savingRates, setSavingRates] = useState(false);
  const [ratesSaved, setRatesSaved] = useState(false);

  useEffect(() => {
    setDoctorRate(String(settings.doctorPercentage));
    setPrescriberRate(String(settings.prescriberPercentage));
  }, [settings.doctorPercentage, settings.prescriberPercentage]);

  const handleSaveRates = async () => {
    setSavingRates(true);
    const doctor = clampPercentage(doctorRate) ?? 0;
    const prescriber = clampPercentage(prescriberRate) ?? 0;
    const ok = await actions.updateSettings({
      doctorPercentage: doctor,
      prescriberPercentage: prescriber,
    });
    setSavingRates(false);
    if (ok) {
      setDoctorRate(String(doctor));
      setPrescriberRate(String(prescriber));
      setRatesSaved(true);
      window.setTimeout(() => setRatesSaved(false), 2200);
    }
  };

  const totals = rows.reduce(
    (acc, row) => ({
      monthDossiers: acc.monthDossiers + row.monthDossiersCount,
      monthPatients: acc.monthPatients + row.monthPatientsCount,
      monthRevenue: acc.monthRevenue + row.monthRevenue,
      monthCommission: acc.monthCommission + row.monthCommission,
      yearDossiers: acc.yearDossiers + row.yearDossiersCount,
      yearRevenue: acc.yearRevenue + row.yearRevenue,
      yearCommission: acc.yearCommission + row.yearCommission,
    }),
    {
      monthDossiers: 0,
      monthPatients: 0,
      monthRevenue: 0,
      monthCommission: 0,
      yearDossiers: 0,
      yearRevenue: 0,
      yearCommission: 0,
    }
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <AccountingFormCard
            tone="violet"
            step="Saisie · Taux"
            icon={Percent}
            title="Taux globaux de prélèvement"
            subtitle="Ces pourcentages s'appliquent au chiffre d'affaires. Ils restent modifiables à tout moment et peuvent être dérogés mois par mois."
            footer={
              <>
                <button
                  type="button"
                  onClick={handleSaveRates}
                  disabled={savingRates}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5832E5] px-4 py-2 text-[11px] font-bold text-white shadow-md shadow-indigo-600/20 transition-colors hover:bg-[#4623C2] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingRates ? 'Enregistrement…' : 'Enregistrer les taux'}
                </button>
                {ratesSaved && <AccountingSavedBadge>Taux mis à jour</AccountingSavedBadge>}
              </>
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <AccountingField
                label="Part médecin (%)"
                cell="B4"
                hint="Débité du CA mensuel."
              >
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={doctorRate}
                    onChange={(event) => setDoctorRate(event.target.value)}
                    className={`${accountingInputClass} pr-8 text-right font-bold`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                    %
                  </span>
                </div>
              </AccountingField>
              <AccountingField
                label="Ristourne prescripteur (%)"
                cell="C4"
                hint="Taux par défaut des prescripteurs."
              >
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={prescriberRate}
                    onChange={(event) => setPrescriberRate(event.target.value)}
                    className={`${accountingInputClass} pr-8 text-right font-bold`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                    %
                  </span>
                </div>
              </AccountingField>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-[14px] border border-[#DDD6FE] bg-[#F5F2FF] px-3.5 py-3 text-[10.5px] leading-relaxed text-[#4C1D95]">
              <Info className="mt-[1px] h-3.5 w-3.5 shrink-0" />
              <span>
                Priorité des taux : taux dédié du prescripteur &gt; taux du mois
                (Fiche mensuelle) &gt; taux global ci-dessus. Un taux à 0 % est
                valide et n'engendre aucune ristourne.
              </span>
            </div>
          </AccountingFormCard>
        </div>

        <AccountingPanel
          className="xl:col-span-7"
          title={`Ristournes à débiter — ${monthLabel(month)}`}
          subtitle={`Taux appliqués au CA généré par chaque prescripteur. Cumul annuel ${year} recalculé mois par mois.`}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <AccountingMiniStat
              cell="B3"
              tone="violet"
              label="Prescripteurs"
              value={String(rows.length)}
            />
            <AccountingMiniStat
              cell="C3"
              tone="blue"
              label="CA généré (mois)"
              value={formatFcfa(totals.monthRevenue)}
            />
            <AccountingMiniStat
              cell="D3"
              tone="rose"
              label="Ristournes (mois)"
              value={formatFcfa(totals.monthCommission)}
            />
            <AccountingMiniStat
              cell="E3"
              tone="amber"
              label="Ristournes (année)"
              value={formatFcfa(totals.yearCommission)}
            />
          </div>
          <div className="mt-4 flex flex-col gap-2 rounded-[16px] border border-[#E9E4FF] bg-[#FBFAFF] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-semibold text-slate-500">
              <span className="font-serif text-[12px] font-bold italic text-[#7C3AED]">fx</span>
              = CA_prescripteur × Taux
            </span>
            <p className="text-[10px] leading-relaxed text-slate-400">
              La ristourne est calculée sur le chiffre d'affaires des examens du
              prescripteur (hors autres recettes et ajustements du mois).
            </p>
          </div>
        </AccountingPanel>
      </div>

      <AccountingPanel
        title="Tableau des prescripteurs"
        subtitle="Modifiez directement le taux dans la colonne « Taux ». Laissez le taux par défaut ou cliquez sur la flèche pour y revenir."
      >
        {rows.length === 0 ? (
          <AccountingEmptyState
            title="Aucun prescripteur rattaché à un dossier facturable"
            description="Les prescripteurs apparaissent automatiquement dès qu'un dossier non brouillon leur est associé."
          />
        ) : (
          <AccountingTableShell>
            <table className={`${accountingGridTable} min-w-[800px]`}>
              <thead>
                <SheetColLetters columns={['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']} />
                <tr className={sheetHeadRowClass}>
                  <th className={`${sheetThClass} w-9 !px-1`} aria-hidden="true" />
                  <th className={`${sheetThClass} text-left`}>Prescripteur</th>
                  <th className={`${sheetThClass} text-right`}>
                    Dossiers
                    <SubLabel>mois</SubLabel>
                  </th>
                  <th className={`${sheetThClass} text-right`}>
                    Patients
                    <SubLabel>mois</SubLabel>
                  </th>
                  <th className={`${sheetThClass} text-right`}>
                    CA généré
                    <SubLabel>mois</SubLabel>
                  </th>
                  <th className={`${sheetThClass} text-right`}>Taux</th>
                  <th className={`${sheetThClass} text-right`}>
                    Ristourne
                    <SubLabel>mois</SubLabel>
                  </th>
                  <th className={`${sheetThClass} text-right`}>
                    CA annuel
                    <SubLabel>{year}</SubLabel>
                  </th>
                  <th className={`${sheetThClass} text-right`}>
                    Ristourne
                    <SubLabel>annuelle</SubLabel>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={row.key}
                    className="transition-colors even:bg-[#FCFBFF] hover:bg-[#F7F4FF]"
                  >
                    <td className={sheetRowNumClass}>{index + 1}</td>
                    <td className={sheetTdClass}>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F2EEFF] text-[#5B21B6]">
                          <Users className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="max-w-[120px] truncate text-[11.5px] font-bold text-slate-800">
                            {row.name}
                          </div>
                          <div className="max-w-[120px] truncate text-[9.5px] text-slate-400">
                            {row.titre}
                            {row.service && row.service !== '—' ? ` · ${row.service}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={`${sheetTdClass} whitespace-nowrap text-right tabular-nums text-slate-600`}>
                      {row.monthDossiersCount}
                    </td>
                    <td className={`${sheetTdClass} whitespace-nowrap text-right tabular-nums text-slate-600`}>
                      {row.monthPatientsCount}
                    </td>
                    <td className={`${sheetTdClass} whitespace-nowrap text-right font-semibold tabular-nums text-slate-800`}>
                      {formatFcfa(row.monthRevenue)}
                    </td>
                    <td className={sheetTdClass}>
                      <PrescriberRateInput
                        row={row}
                        defaultPercentage={settings.prescriberPercentage}
                        onCommit={(percentage) =>
                          actions.setPrescriberPercentage(row.name, percentage, {
                            titre: row.titre,
                            service: row.service,
                          })
                        }
                      />
                    </td>
                    <td className={`${sheetTdClass} whitespace-nowrap text-right font-bold tabular-nums text-rose-700`}>
                      {formatFcfa(row.monthCommission)}
                    </td>
                    <td className={`${sheetTdClass} whitespace-nowrap text-right tabular-nums text-slate-700`}>
                      {formatFcfa(row.yearRevenue)}
                    </td>
                    <td className={`${sheetTdClass} whitespace-nowrap text-right font-bold tabular-nums text-rose-700`}>
                      {formatFcfa(row.yearCommission)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className={sheetFootRowClass}>
                  <td className="w-9 border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-1 py-2.5" />
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 font-extrabold text-[#3B0764]">
                    Total ({rows.length} prescripteur{rows.length > 1 ? 's' : ''})
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 whitespace-nowrap text-right font-bold tabular-nums text-[#3B0764]">
                    {totals.monthDossiers}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 whitespace-nowrap text-right font-bold tabular-nums text-[#3B0764]">
                    {totals.monthPatients}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 whitespace-nowrap text-right font-extrabold tabular-nums text-slate-900">
                    {formatFcfa(totals.monthRevenue)}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5" />
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 whitespace-nowrap text-right font-extrabold tabular-nums text-rose-700">
                    {formatFcfa(totals.monthCommission)}
                  </td>
                  <td className="border-r border-r-[#E6E1FA] border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 whitespace-nowrap text-right font-bold tabular-nums text-slate-800">
                    {formatFcfa(totals.yearRevenue)}
                  </td>
                  <td className="border-t-2 border-t-[#C4B5FD] px-2.5 py-2.5 whitespace-nowrap text-right font-extrabold tabular-nums text-rose-700">
                    {formatFcfa(totals.yearCommission)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </AccountingTableShell>
        )}
      </AccountingPanel>
    </div>
  );
};
