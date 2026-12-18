import React from 'react';
import { ExamFormFrame } from './ExamFormFrame';
import { ResultEntryTable } from './ResultEntryTable';
import { ExamCommentField } from './ExamCommentField';
import { ExamFormProps } from './types';

interface QuantitativeExamFormProps extends ExamFormProps {
  variant: 'biochimie' | 'hormonologie';
}

export const QuantitativeExamForm: React.FC<QuantitativeExamFormProps> = ({
  exam,
  resultsData,
  activePatient,
  theme,
  readOnly,
  onResultChange,
  automate,
  onAutomateChange,
  meta,
  variant: _variant,
}) => {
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
