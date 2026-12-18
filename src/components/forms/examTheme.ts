import {
  Activity,
  Bug,
  Droplet,
  FileCheck,
  FlaskConical,
  Microscope,
  Shield,
  TestTubes,
} from 'lucide-react';
import { ExamDefinition } from '../../types';
import { ExamFormTheme } from './types';

/**
 * Palette unique des formulaires de saisie.
 *
 * Chaque examen dispose d'une couleur douce et identifiable, reprise dans
 * l'en-tête du formulaire, les onglets et la fiche patient. La NFS reste
 * rouge, la goutte épaisse violette ; la CRP et la glycémie ont leurs propres
 * teintes pour ne pas être confondues avec les autres sérologies ou
 * biochimies. Aucun encadrement orange saturé n'est utilisé.
 */
const NFS_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #FFF1F2, #FFE4E6)',
  headerBg: 'linear-gradient(to right, #BE123C, #FB7185)',
  border: '#E11D48',
  labelColor: '#BE123C',
  icon: Droplet,
};

const PARASITOLOGY_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #F5F3FF, #EDE9FE)',
  headerBg: 'linear-gradient(to right, #6D28D9, #A78BFA)',
  border: '#7C3AED',
  labelColor: '#6D28D9',
  icon: Bug,
};

// CRP : moka sable plutôt qu'ambre vif. L'orange saturé fatigue sur les
// grands tableaux de saisie ; cette teinte reste chaude, distincte du rouge
// NFS et du violet de la goutte épaisse, sans encadrement agressif.
const CRP_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #FBF7F2, #F3EADF)',
  headerBg: 'linear-gradient(to right, #7C5236, #B08968)',
  border: '#A5744F',
  labelColor: '#7C5236',
  icon: Activity,
};

const GLYCEMIA_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #F0FDFA, #CCFBF1)',
  headerBg: 'linear-gradient(to right, #0F766E, #2DD4BF)',
  border: '#0D9488',
  labelColor: '#0F766E',
  icon: FlaskConical,
};

const BIOCHEMISTRY_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #ECFDF5, #D1FAE5)',
  headerBg: 'linear-gradient(to right, #047857, #34D399)',
  border: '#059669',
  labelColor: '#047857',
  icon: FlaskConical,
};

const SEROLOGY_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #EFF6FF, #DBEAFE)',
  headerBg: 'linear-gradient(to right, #1D4ED8, #60A5FA)',
  border: '#2563EB',
  labelColor: '#1D4ED8',
  icon: Shield,
};

const HORMONOLOGY_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #FDF2F8, #FCE7F3)',
  headerBg: 'linear-gradient(to right, #BE185D, #F472B6)',
  border: '#DB2777',
  labelColor: '#BE185D',
  icon: Activity,
};

const MICROBIOLOGY_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #ECFEFF, #CFFAFE)',
  headerBg: 'linear-gradient(to right, #0E7490, #22D3EE)',
  border: '#0891B2',
  labelColor: '#0E7490',
  icon: Microscope,
};

const HEMOSTASIS_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #EEF2FF, #E0E7FF)',
  headerBg: 'linear-gradient(to right, #4338CA, #818CF8)',
  border: '#4F46E5',
  labelColor: '#4338CA',
  icon: TestTubes,
};

const DEFAULT_THEME: ExamFormTheme = {
  bg: 'linear-gradient(to bottom right, #F8FAFC, #F1F5F9)',
  headerBg: 'linear-gradient(to right, #475569, #64748B)',
  border: '#475569',
  labelColor: '#334155',
  icon: FileCheck,
};

/**
 * Thème d'un examen. Les exceptions nominatives priment sur la discipline :
 * CRP et glycémie gardent ainsi leur couleur propre, et toutes les
 * parasitologies reprennent le violet de la goutte épaisse.
 */
export function getExamFormTheme(
  exam: Pick<ExamDefinition, 'id' | 'category'>
): ExamFormTheme {
  if (exam.id === 'EXM-NFS' || exam.id.includes('HEMATO')) return NFS_THEME;
  if (exam.id.includes('GOUTTE-EPAISSE') || exam.id.includes('PARASITO')) {
    return PARASITOLOGY_THEME;
  }
  if (exam.id.includes('CRP')) return CRP_THEME;
  if (exam.id.includes('GLYCEMIE')) return GLYCEMIA_THEME;

  switch (exam.category) {
    case 'Hématologie':
      return NFS_THEME;
    case 'Biochimie':
      return BIOCHEMISTRY_THEME;
    case 'Sérologie':
      return SEROLOGY_THEME;
    case 'Parasitologie':
      return PARASITOLOGY_THEME;
    case 'Hormonologie':
      return HORMONOLOGY_THEME;
    case 'Microbiologie':
      return MICROBIOLOGY_THEME;
    case 'Immuno-Hémostase':
      return HEMOSTASIS_THEME;
    default:
      return DEFAULT_THEME;
  }
}
