import React from 'react';
import { MessageSquare } from 'lucide-react';
import {
  getConsolidatedExamCommentKey,
  getExamCommentText,
} from '../../utils/examComments';
import { ExamFormTheme } from './types';

interface ExamCommentFieldProps {
  examId: string;
  resultsData: Record<string, any>;
  theme: ExamFormTheme;
  readOnly?: boolean;
  onResultChange?: (paramId: string, value: any) => void;
  label?: string;
  placeholder?: string;
  rows?: number;
}

/**
 * Champ de commentaire unique par examen.
 *
 * Les anciens commentaires typés sont fusionnés à l'affichage. La première
 * modification est enregistrée dans `COMMENT_UNIQUE_<examId>` ; les clés
 * historiques restent intactes en base.
 */
export const ExamCommentField: React.FC<ExamCommentFieldProps> = ({
  examId,
  resultsData,
  theme,
  readOnly = false,
  onResultChange,
  label = 'Commentaire',
  placeholder = 'Observation, interprétation ou conclusion…',
  rows = 2,
}) => {
  const key = getConsolidatedExamCommentKey(examId);
  const value = getExamCommentText(resultsData, examId);

  return (
    <div className="mt-2">
      <label
        className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide"
        style={{ color: theme.labelColor }}
      >
        <MessageSquare className="h-3 w-3" />
        {label}
      </label>
      {readOnly ? (
        <div className="mt-1 min-h-[38px] whitespace-pre-wrap rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] leading-snug text-slate-800">
          {value ? value : <span className="italic text-slate-400">Aucun commentaire</span>}
        </div>
      ) : (
        <textarea
          rows={rows}
          value={value}
          onChange={(event) => onResultChange?.(key, event.target.value)}
          placeholder={placeholder}
          className="mt-1 w-full resize-y rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] leading-snug text-slate-900 outline-none focus:border-[var(--exam-accent)] focus:ring-1 focus:ring-[var(--exam-accent)]"
          style={{ '--exam-accent': theme.border } as React.CSSProperties}
        />
      )}
    </div>
  );
};
