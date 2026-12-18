import { describe, expect, it } from 'vitest';
import { EXAM_CATALOG } from '../src/data/initialData';
import {
  getAutomatesForExam,
  getNfsDifferentialMode,
  NFS_AUTOMATES,
} from '../src/data/automates';
import {
  applyNfsDerivedValues,
  checkNfsConsistency,
  validateLeukocytePercentages,
} from '../src/engines/calculation/hematology';
import {
  evaluateParameterValue,
  interpretWidal,
} from '../src/utils/interpretation';
import { isPrintableReportParameter } from '../src/utils/reportContent';
import type { ExamParameter, Patient } from '../src/types';

const patient: Patient = {
  id: 'P1',
  nom: 'Test',
  prenom: 'Patient',
  sexe: 'F',
  age: 30,
  dateNaissance: '1996-01-01',
  telephone: '',
  prescripteur: '',
  service: '',
  prelevement: '',
  renseignementsCliniques: '',
  dateCreation: '2026-01-01',
};

const widal = EXAM_CATALOG.find((exam) => exam.id === 'EXM-SERO-WIDAL')!;
const widalParams = widal.sections.flatMap((section) => section.parameters);
const toParam = widalParams.find((param) => param.id === 'WIDAL_TO')!;

describe('NFS — formule 3-part et liste des automates', () => {
  it('associe le Mindray BC-30S à la formule 3-part', () => {
    expect(getNfsDifferentialMode('Mindray BC-30S')).toBe('3-part');
    expect(getNfsDifferentialMode('Sysmex XN-L 550')).toBe('5-part');
    expect(getNfsDifferentialMode('Sysmex XN-1000')).toBe('5-part');
    expect(getNfsDifferentialMode('Mindray BC-6800')).toBe('5-part');
    // Sans automate, aucune formule n'est masquée : 5-part par défaut.
    expect(getNfsDifferentialMode(undefined)).toBe('5-part');
  });

  it('propose le BC-30S dans la liste NFS centralisée', () => {
    const automates = getAutomatesForExam({ id: 'EXM-NFS', category: 'Hématologie' });
    expect(automates).toContain('Mindray BC-30S');
    expect(automates).toEqual([...NFS_AUTOMATES]);
  });

  it('calcule MID# et GRA# à partir de la formule 3-part', () => {
    const next = applyNfsDerivedValues({
      NFS_WBC: 8,
      NFS_LYM_PCT: 30,
      NFS_MID_PCT: 10,
      NFS_GRA_PCT: 60,
    });
    expect(next.NFS_LYM_ABS).toBe(2.4);
    expect(next.NFS_MID_ABS).toBe(0.8);
    expect(next.NFS_GRA_ABS).toBe(4.8);
  });

  it('contrôle la somme des pourcentages en mode 3-part sans tenir compte de la 5-part', () => {
    const threePart = validateLeukocytePercentages(
      {
        NFS_LYM_PCT: 30,
        NFS_MID_PCT: 10,
        NFS_GRA_PCT: 60,
        // Ces valeurs 5-part résiduelles ne doivent pas fausser le contrôle.
        NFS_NEUT_PCT: 55,
        NFS_MONO_PCT: 5,
        NFS_EOS_PCT: 2,
        NFS_BASO_PCT: 1,
      },
      '3-part'
    );
    expect(threePart.isComplete).toBe(true);
    expect(threePart.isCoherent).toBe(true);
    expect(threePart.sum).toBe(100);
  });

  it('signale une somme 3-part incohérente sans bloquer la saisie', () => {
    const result = checkNfsConsistency(
      {
        NFS_WBC: 8,
        NFS_LYM_PCT: 30,
        NFS_MID_PCT: 10,
        NFS_GRA_PCT: 40,
      },
      '3-part'
    );
    expect(result.issues.map((issue) => issue.code)).toContain('LEUKO_SUM');
    // Une alerte de cohérence n'est jamais une erreur bloquante.
    expect(result.issues.find((issue) => issue.code === 'LEUKO_SUM')?.severity).toBe(
      'warning'
    );
  });
});

describe('Widal — formulaire complet sans interprétation automatique', () => {
  it('affiche les six réactions Widal, même non renseignées', () => {
    const activeParams = widalParams.filter((param) => !param.legacy);
    expect(activeParams.map((param) => param.id)).toEqual([
      'WIDAL_TO',
      'WIDAL_TH',
      'WIDAL_AO',
      'WIDAL_AH',
      'WIDAL_BO',
      'WIDAL_BH',
    ]);
    expect(widalParams.find((param) => param.id === 'WIDAL_AO')?.legacy).toBeFalsy();
    expect(widalParams.find((param) => param.id === 'FELIX_OX19')?.legacy).toBe(true);
    expect(widal.sections[0].title).toContain('TO, TH, AO, AH, BO et BH');
  });

  it('imprime les paramètres Widal vides avec un tiret, jamais comme normaux', () => {
    for (const param of widalParams.filter((item) =>
      item.id.startsWith('WIDAL_')
    )) {
      expect(isPrintableReportParameter(param, {}, false)).toBe(true);
    }
    expect(
      isPrintableReportParameter(
        widalParams.find((param) => param.id === 'FELIX_OX19')!,
        {},
        false
      )
    ).toBe(false);
  });

  it('ne produit aucune conclusion diagnostique, même avec un titre élevé', () => {
    expect(
      interpretWidal({
        WIDAL_TO: '1/1280',
        WIDAL_TH: '1/640',
      })
    ).toBeNull();
  });

  it('affiche un titre Widal comme non interprété, jamais comme normal ou critique', () => {
    const evaluation = evaluateParameterValue('1/1280', toParam, patient);
    expect(evaluation.status).toBe('UNDEFINED');
    expect(evaluation.label).toBe('Non interprété');
    expect(evaluation.status).not.toBe('NORMAL');
    expect(evaluation.status).not.toBe('CRITICAL');
  });
});

describe('goutte épaisse — observations microscopiques retirées', () => {
  it('ne propose plus GE_OBS dans le formulaire', () => {
    const ge = EXAM_CATALOG.find((exam) => exam.id === 'EXM-GOUTTE-EPAISSE')!;
    const ids = ge.sections.flatMap((section) =>
      section.parameters.map((param) => param.id)
    );
    expect(ids).not.toContain('GE_OBS');
    // Les paramètres utiles du modèle restent présents.
    expect(ids).toContain('GE_RESULTAT');
    expect(ids).toContain('GE_DENSITE');
  });
});

// Garde-fou de typage : un paramètre Widal reste un ExamParameter complet.
const _typeGuard: ExamParameter = toParam;
void _typeGuard;
