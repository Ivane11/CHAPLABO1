import React from 'react';
import { ExamFormProps } from './types';
import { NfsForm } from './NfsForm';
import { QuantitativeExamForm } from './QuantitativeExamForm';
import { SerologyForm } from './SerologyForm';
import { ParasitologyForm } from './ParasitologyForm';
import { MicrobiologyForm } from './MicrobiologyForm';
import { HematologyForm } from './HematologyForm';
import { ResultGrid } from '../saisie/ResultGrid';

/**
 * Sélectionne le formulaire adapté à la discipline et à la structure de l'examen.
 * La NFS dispose de son formulaire expert ; chaque discipline a désormais
 * une saisie dédiée, avec des commentaires rattachés à l'examen.
 */
export const ExamResultForm: React.FC<ExamFormProps> = (props) => {
  if (props.exam.id === 'EXM-NFS') {
    return <NfsForm {...props} />;
  }

  switch (props.exam.category) {
    case 'Biochimie':
      return <QuantitativeExamForm {...props} variant="biochimie" />;
    case 'Hormonologie':
      return <QuantitativeExamForm {...props} variant="hormonologie" />;
    case 'Sérologie':
      return <SerologyForm {...props} />;
    case 'Parasitologie':
      return <ParasitologyForm {...props} />;
    case 'Microbiologie':
      return <MicrobiologyForm {...props} />;
    case 'Hématologie':
      return <HematologyForm {...props} />;
    default:
      return (
        <ResultGrid
          exam={props.exam}
          resultsData={props.resultsData}
          activePatient={props.activePatient}
          theme={props.theme}
          readOnly={props.readOnly}
          onResultChange={props.onResultChange}
          automate={props.automate}
          onAutomateChange={props.onAutomateChange}
        />
      );
  }
};
