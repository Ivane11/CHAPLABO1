import React from 'react';
import { ExamDefinition, Patient } from '../../types';

/** Palette et icône fournies par le dispatcher pour rester cohérent avec la discipline. */
export interface ExamFormTheme {
  bg: string;
  headerBg: string;
  border: string;
  icon: React.ElementType;
  labelColor: string;
}

/** Métadonnées du dossier, affichées dans l'en-tête du formulaire. */
export interface ExamFormMeta {
  dossierId?: string;
  date?: string;
  time?: string;
  statut?: string;
  technicien?: string;
}

export interface ExamFormProps {
  exam: ExamDefinition;
  resultsData: Record<string, any>;
  activePatient: Patient;
  theme: ExamFormTheme;
  readOnly?: boolean;
  onResultChange?: (paramId: string, value: any) => void;
  automate?: string;
  onAutomateChange?: (automate: string) => void;
  meta?: ExamFormMeta;
  lastSavedAt?: string | null;
}
