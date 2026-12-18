import React from 'react';
import { Microscope } from 'lucide-react';
import { ExamFormFrame } from './ExamFormFrame';
import { ResultEntryTable } from './ResultEntryTable';
import { ExamCommentField } from './ExamCommentField';
import { ExamFormProps } from './types';

export const ParasitologyForm: React.FC<ExamFormProps> = ({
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
  const textParams = exam.sections
    .flatMap((section) => section.parameters)
    .filter((param) => param.type === 'textarea');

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

      {textParams.map((param) => {
        const value = resultsData[param.id] ?? '';
        return (
          <div key={param.id} className="mt-2">
            <label
              className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide"
              style={{ color: theme.labelColor }}
            >
              <Microscope className="h-3 w-3" />
              {param.name}
            </label>
            {readOnly ? (
              <div className="mt-1 min-h-[38px] whitespace-pre-wrap rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] leading-snug text-slate-800">
                {value ? String(value) : <span className="italic text-slate-400">Aucune observation</span>}
              </div>
            ) : (
              <textarea
                rows={2}
                value={String(value)}
                onChange={(event) => onResultChange?.(param.id, event.target.value)}
                placeholder="Description microscopique, cellularité, remarques…"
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
