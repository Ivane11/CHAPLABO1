import React from 'react';
import { Calculator, Info } from 'lucide-react';
import { ExamDefinition, ExamParameter, Patient } from '../../types';
import { evaluateParameterValue, getEffectiveReference } from '../../utils/interpretation';
import { ExamFormTheme } from './types';

interface ResultEntryTableProps {
  exam: ExamDefinition;
  resultsData: Record<string, any>;
  activePatient: Patient;
  theme: ExamFormTheme;
  readOnly?: boolean;
  onResultChange?: (paramId: string, value: any) => void;
  /** Affiche uniquement ces paramètres, dans l'ordre fourni. */
  parameterIds?: string[];
  showOrigin?: boolean;
}

const formatNumber = (value: number | undefined) => {
  if (value === undefined) return '—';
  return Number.isInteger(value) ? String(value) : String(value).replace('.', ',');
};

const formatReference = (ref: ReturnType<typeof getEffectiveReference>) => {
  if (!ref) return { text: '', available: false };
  if (ref.min !== undefined && ref.max !== undefined) {
    return { text: `${formatNumber(ref.min)} – ${formatNumber(ref.max)}`, available: true };
  }
  if (ref.expected) return { text: ref.expected, available: true };
  if (ref.text) return { text: ref.text, available: true };
  return { text: '', available: false };
};

const statusBadge = (status: string, label?: string) => {
  switch (status) {
    case 'NORMAL':
      return { label: 'Normal', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
    case 'LOW':
      return { label: '▼ Bas', className: 'border-amber-200 bg-amber-50 text-amber-700' };
    case 'HIGH':
      return { label: label || '▲ Élevé', className: 'border-red-200 bg-red-50 text-red-700' };
    case 'CRITICAL':
      return { label: label || '▲▲ Critique', className: 'border-red-300 bg-red-100 text-red-800' };
    default:
      return { label: 'Non interprété', className: 'border-slate-200 bg-slate-50 text-slate-500' };
  }
};

const collectParameters = (exam: ExamDefinition, parameterIds?: string[]): ExamParameter[] => {
  const all = exam.sections.flatMap((section) => section.parameters);
  if (!parameterIds) return all;
  const byId = new Map(all.map((param) => [param.id, param]));
  return parameterIds.map((id) => byId.get(id)).filter((param): param is ExamParameter => Boolean(param));
};

export const ResultEntryTable: React.FC<ResultEntryTableProps> = ({
  exam,
  resultsData,
  activePatient,
  theme,
  readOnly = false,
  onResultChange,
  parameterIds,
  showOrigin = false,
}) => {
  const parameters = collectParameters(exam, parameterIds).filter((param) => {
    if (param.type === 'textarea') return false;
    // Un champ retiré du formulaire reste consultable s'il possède une valeur
    // historique ; il n'est jamais proposé vide à la saisie.
    if (param.legacy) {
      return resultsData[param.id] !== undefined && resultsData[param.id] !== '';
    }
    return true;
  });

  const handleEnterNavigation = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    const target = event.target as HTMLElement;
    if (!['INPUT', 'SELECT'].includes(target.tagName)) return;
    event.preventDefault();
    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'input:not([disabled]):not([readonly]), select:not([disabled])'
      )
    );
    const index = focusable.indexOf(target);
    focusable[index + 1]?.focus();
  };

  if (parameters.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
        <Info className="h-3.5 w-3.5" />
        Aucun paramètre quantitatif ou qualitatif à saisir dans cet examen.
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded border border-slate-300 bg-white"
      onKeyDown={handleEnterNavigation}
    >
      <table className="w-full table-fixed border-collapse text-left text-[12px]">
        <colgroup>
          <col className="w-[30%]" />
          <col className="w-[14%]" />
          <col className="w-[8%]" />
          <col className="w-[22%]" />
          {showOrigin && <col className="w-[10%]" />}
          <col className="w-[16%]" />
        </colgroup>
        <thead>
          <tr
            className="h-7 border-b border-slate-300 text-[10px] uppercase"
            style={{ background: theme.headerBg, color: 'white' }}
          >
            <th className="border-r border-white/20 px-2 font-bold">Paramètre</th>
            <th className="border-r border-white/20 px-2 text-center font-bold">Résultat</th>
            <th className="border-r border-white/20 px-1 text-center font-bold">Unité</th>
            <th className="border-r border-white/20 px-2 text-center font-bold">Référence</th>
            {showOrigin && (
              <th className="border-r border-white/20 px-1 text-center font-bold">Origine</th>
            )}
            <th className="px-2 text-center font-bold">Indicateur</th>
          </tr>
        </thead>
        <tbody>
          {parameters.map((param, index) => {
            const raw = resultsData[param.id];
            const hasValue = raw !== undefined && raw !== '' && raw !== null;
            const ref = getEffectiveReference(param, activePatient, exam.id, resultsData);
            const refInfo = formatReference(ref);
            const evaluation = evaluateParameterValue(
              raw,
              param,
              activePatient,
              exam.id,
              resultsData
            );
            const badge = statusBadge(evaluation.status, evaluation.label);
            const isOutOfRange =
              hasValue &&
              evaluation.status !== 'NORMAL' &&
              evaluation.status !== 'UNDEFINED';

            return (
              <tr
                key={param.id}
                className={`h-8 border-b border-slate-200/80 ${
                  index % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'
                }`}
              >
                <td
                  className="truncate border-r border-slate-200 px-2 font-medium text-slate-800"
                  title={param.name}
                >
                  {param.name}
                </td>
                <td className="border-r border-slate-200 px-1 text-center">
                  {param.calculated ? (
                    <div
                      className="flex h-6 items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 font-mono text-[12px] font-semibold text-slate-700"
                      title="Valeur calculée par CHAPLAB — non mesurée par un automate"
                    >
                      {hasValue ? String(raw) : '—'}
                    </div>
                  ) : readOnly ? (
                    <div className="flex h-6 items-center justify-center font-mono text-[12px] font-semibold text-slate-900">
                      {hasValue ? String(raw) : '—'}
                    </div>
                  ) : param.type === 'select' ? (
                    <select
                      value={raw ?? ''}
                      onChange={(event) => onResultChange?.(param.id, event.target.value)}
                      className="h-6 w-full cursor-pointer rounded border border-slate-300 bg-white px-1 text-center font-mono text-[12px] outline-none focus:border-[var(--exam-accent)] focus:ring-1 focus:ring-[var(--exam-accent)]"
                      style={{ '--exam-accent': theme.border } as React.CSSProperties}
                      aria-label={param.name}
                    >
                      <option value=""></option>
                      {param.options?.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={param.type === 'number' ? 'number' : 'text'}
                      step="any"
                      inputMode={param.type === 'number' ? 'decimal' : undefined}
                      value={raw ?? ''}
                      onChange={(event) => onResultChange?.(param.id, event.target.value)}
                      className={`h-6 w-full rounded border px-1 text-center font-mono text-[12px] font-semibold outline-none focus:ring-1 ${
                        isOutOfRange
                          ? 'border-red-400 bg-red-50 text-red-800 focus:border-red-500 focus:ring-red-300'
                          : 'border-slate-300 bg-white text-slate-900 focus:border-[var(--exam-accent)] focus:ring-[var(--exam-accent)]'
                      }`}
                      style={{ '--exam-accent': theme.border } as React.CSSProperties}
                      aria-label={param.name}
                    />
                  )}
                </td>
                <td className="border-r border-slate-200 px-1 text-center font-mono text-[10px] text-slate-500">
                  {param.unit || '—'}
                </td>
                <td
                  className={`border-r border-slate-200 px-2 text-center font-mono text-[10px] ${
                    refInfo.available ? 'text-slate-600' : 'text-amber-700'
                  }`}
                >
                  {refInfo.text}
                </td>
                {showOrigin && (
                  <td className="border-r border-slate-200 px-1 text-center">
                    {param.calculated ? (
                      <span
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600"
                        title="Valeur calculée par CHAPLAB"
                      >
                        <Calculator className="h-2.5 w-2.5" />
                        CHAPLAB
                      </span>
                    ) : param.automateCalculated ? (
                      <span
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600"
                        title="Paramètre dérivé par l’automate, non mesuré directement"
                      >
                        <Calculator className="h-2.5 w-2.5" />
                        Automate
                      </span>
                    ) : (
                      <span className="text-[9px] font-semibold uppercase text-slate-400">
                        Mesuré
                      </span>
                    )}
                  </td>
                )}
                <td className="px-1 text-center">
                  {hasValue ? (
                    <span
                      className={`inline-flex items-center justify-center rounded border px-1.5 py-0.5 text-[9px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  ) : (
                    <span className="text-[9px] text-slate-300">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
