import React from 'react';
import { Activity } from 'lucide-react';
import { ExamFormFrame } from './ExamFormFrame';
import { ResultEntryTable } from './ResultEntryTable';
import { ExamCommentField } from './ExamCommentField';
import { ExamFormProps } from './types';
import { ElectrophoresisCurve } from '../saisie/ElectrophoresisCurve';
import { interpretElectroHb } from '../../utils/interpretation';

export const HematologyForm: React.FC<ExamFormProps> = ({
  exam,
  resultsData,
  activePatient,
  theme,
  readOnly,
  onResultChange,
  automate,
  onAutomateChange,
  meta,
}) => {
  const isElectrophoresis = exam.id.includes('ELECTRO');
  const textParams = exam.sections
    .flatMap((section) => section.parameters)
    .filter((param) => param.type === 'textarea');
  const profil = String(resultsData.ELEC_PROFIL || 'AUTRE');
  const electro =
    isElectrophoresis && profil !== 'AUTRE' && profil !== ''
      ? interpretElectroHb(profil, {
          age: activePatient.age || 30,
          sexe: activePatient.sexe,
        })
      : null;

  return (
    <ExamFormFrame
      exam={exam}
      activePatient={activePatient}
      theme={theme}
      meta={meta}
      readOnly={readOnly}
      automate={automate}
      onAutomateChange={onAutomateChange}
    >
      <ResultEntryTable
        exam={exam}
        resultsData={resultsData}
        activePatient={activePatient}
        theme={theme}
        readOnly={readOnly}
        onResultChange={onResultChange}
      />

      {isElectrophoresis && (
        <div className="mt-2 rounded border border-slate-200 bg-white p-2">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <Activity className="h-3.5 w-3.5" />
            Profil électrophorétique
          </div>
          <ElectrophoresisCurve profil={profil} />
          {electro && (
            <div
              className={`mt-2 rounded border-l-4 px-2 py-1.5 text-[11px] leading-snug ${
                electro.level === 'URGENT'
                  ? 'border-red-500 bg-red-50 text-red-900'
                  : electro.level === 'ANORMAL'
                  ? 'border-orange-500 bg-orange-50 text-orange-900'
                  : electro.level === 'ATTENTION'
                  ? 'border-amber-500 bg-amber-50 text-amber-900'
                  : 'border-emerald-500 bg-emerald-50 text-emerald-900'
              }`}
            >
              <div className="font-bold">{electro.nomClinique}</div>
              <div className="mt-1">{electro.details}</div>
              {electro.conseil && (
                <div className="mt-1 whitespace-pre-line text-[10px] opacity-90">
                  {electro.conseil}
                </div>
              )}
              {electro.conseilFamilial && (
                <div className="mt-1 rounded bg-red-50 p-1.5 text-[10px] text-red-900">
                  {electro.conseilFamilial}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {textParams.map((param) => {
        const value = resultsData[param.id] ?? '';
        return (
          <div key={param.id} className="mt-2">
            <label
              className="text-[10px] font-bold uppercase tracking-wide"
              style={{ color: theme.labelColor }}
            >
              {param.name}
            </label>
            {readOnly ? (
              <div className="mt-1 min-h-[38px] whitespace-pre-wrap rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] leading-snug text-slate-800">
                {value ? String(value) : <span className="italic text-slate-400">Aucune conclusion</span>}
              </div>
            ) : (
              <textarea
                rows={2}
                value={String(value)}
                onChange={(event) => onResultChange?.(param.id, event.target.value)}
                placeholder="Conclusion et recommandation…"
                className="mt-1 w-full resize-y rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] leading-snug text-slate-900 outline-none focus:border-[var(--exam-accent)] focus:ring-1 focus:ring-[var(--exam-accent)]"
                style={{ '--exam-accent': theme.border } as React.CSSProperties}
              />
            )}
          </div>
        );
      })}

      <ExamCommentField
        examId={exam.id}
        resultsData={resultsData}
        theme={theme}
        readOnly={readOnly}
        onResultChange={onResultChange}
      />
    </ExamFormFrame>
  );
};
