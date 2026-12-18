import React from 'react';
import { AlertTriangle, TestTube } from 'lucide-react';
import { ExamFormMeta, ExamFormTheme } from './types';
import { ExamDefinition, Patient } from '../../types';
import { getAutomatesForExam } from '../../data/automates';

interface ExamFormFrameProps {
  exam: ExamDefinition;
  activePatient: Patient;
  theme: ExamFormTheme;
  meta?: ExamFormMeta;
  readOnly?: boolean;
  automate?: string;
  onAutomateChange?: (automate: string) => void;
  children: React.ReactNode;
}

/**
 * En-tête partagé des formulaires de saisie.
 *
 * Volontairement compact : une ligne d'identification, une ligne de contexte
 * utile (patient, dossier, prélèvement, technicien) et le contenu. Les
 * encarts explicatifs et les rappels de contexte ont été supprimés pour
 * laisser la place aux résultats.
 */
export const ExamFormFrame: React.FC<ExamFormFrameProps> = ({
  exam,
  activePatient,
  theme,
  meta,
  readOnly = false,
  automate,
  onAutomateChange,
  children,
}) => {
  const Icon = theme.icon || TestTube;
  const automates = getAutomatesForExam(exam);
  const showAutomateSelect =
    !readOnly && Boolean(onAutomateChange) && automates.length > 1;

  return (
    <div
      className="flex flex-col overflow-hidden rounded-md bg-white shadow-sm"
      style={{ borderColor: theme.border, borderWidth: '1px', borderLeftWidth: '4px' }}
    >
      <div className="px-3 py-2" style={{ background: theme.headerBg, color: 'white' }}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Icon className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="truncate text-[12px] font-bold uppercase tracking-wide">
                {exam.name}
              </div>
              <div className="truncate font-mono text-[9px] opacity-75">
                {exam.code} · {exam.category} · {exam.sampleTypeDefault}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 font-mono text-[10px]">
            {showAutomateSelect ? (
              <select
                value={automate || ''}
                onChange={(event) => onAutomateChange?.(event.target.value)}
                className="h-6 cursor-pointer rounded border border-white/25 bg-white/15 px-1.5 text-white outline-none"
                aria-label="Automate utilisé"
              >
                <option value="" className="text-slate-900">
                  Automate (optionnel)
                </option>
                {automates.map((name) => (
                  <option key={name} value={name} className="text-slate-900">
                    {name}
                  </option>
                ))}
              </select>
            ) : automate ? (
              <span className="rounded bg-white/20 px-1.5 py-0.5">{automate}</span>
            ) : null}
            <span className="rounded bg-white/20 px-1.5 py-0.5">
              {meta?.statut || 'Brouillon'}
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[9px] opacity-90">
          <span className="font-semibold">
            {activePatient.nom} {activePatient.prenom}
          </span>
          <span>
            {activePatient.age} ans · {activePatient.sexe === 'F' ? 'Féminin' : 'Masculin'}
          </span>
          <span>
            Dossier <span className="font-mono">{meta?.dossierId || 'Brouillon'}</span>
          </span>
          <span>
            {meta?.date || '—'} {meta?.time || ''}
          </span>
          <span>{meta?.technicien || '—'}</span>
          {activePatient.grossesse && (
            <span>
              Grossesse
              {activePatient.trimestre ? ` · T${activePatient.trimestre}` : ' · trimestre non renseigné'}
            </span>
          )}
          {!activePatient.grossesse && activePatient.postPartum && <span>Post-partum</span>}
        </div>

        {activePatient.grossesse && !activePatient.trimestre && (
          <div className="mt-1 flex items-center gap-1 text-[9px] text-amber-100">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            Trimestre non renseigné : les références obstétricales ne peuvent pas être sélectionnées.
          </div>
        )}
      </div>

      <div className="p-2" style={{ background: theme.bg }}>
        {children}
      </div>
    </div>
  );
};
