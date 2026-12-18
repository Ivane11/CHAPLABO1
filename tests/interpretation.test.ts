import { describe, expect, it } from 'vitest';
import { evaluateParameterValue, getEffectiveReference } from '../src/utils/interpretation';
import type { ExamParameter, Patient } from '../src/types';

const patient = (patch: Partial<Patient> = {}): Patient => ({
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
  ...patch,
});

const param = (patch: Partial<ExamParameter> = {}): ExamParameter => ({
  id: 'NFS_HGB',
  name: 'Hémoglobine',
  unit: 'g/dL',
  type: 'number',
  ageReferences: [
    { minAge: 18, min: 12, max: 16, sex: 'F' },
    { minAge: 18, min: 13, max: 17.5, sex: 'M' },
    { minAge: 18, condition: 'PREGNANCY', trimester: 1, min: 11, max: 14 },
  ],
  ...patch,
});

describe('sélection de référence selon le contexte', () => {
  it('applique la référence adulte à une femme non enceinte', () => {
    const ref = getEffectiveReference(param(), patient());
    expect(ref).toMatchObject({ min: 12, max: 16 });
  });

  it('applique la référence du trimestre pendant la grossesse', () => {
    const ref = getEffectiveReference(param(), patient({ grossesse: true, trimestre: 1 }));
    expect(ref).toMatchObject({ min: 11, max: 14 });
  });

  it('ne retombe pas sur la référence adulte si le trimestre manque', () => {
    const ref = getEffectiveReference(param(), patient({ grossesse: true }));
    expect(ref).toBeUndefined();
  });

  it('ne retombe pas sur la référence adulte en post-partum', () => {
    const ref = getEffectiveReference(param(), patient({ postPartum: true }));
    expect(ref).toBeUndefined();
  });

  it('ne classe pas normale une valeur sans référence', () => {
    const evaluation = evaluateParameterValue(
      14,
      param({ ageReferences: [] }),
      patient()
    );
    expect(evaluation.status).toBe('UNDEFINED');
  });
});

describe('interprétation des résultats qualitatifs', () => {
  const qualitative = (patch: Partial<ExamParameter>): ExamParameter =>
    param({ type: 'select', ageReferences: undefined, ...patch });

  it('accepte chaque groupe ABO autorisé par la référence', () => {
    const abo = qualitative({
      id: 'GS_ABO',
      name: 'Groupe ABO',
      reference: { expected: 'A, B, AB ou O' },
    });
    for (const value of ['A', 'B', 'AB', 'O']) {
      expect(evaluateParameterValue(value, abo, patient()).status).toBe('NORMAL');
    }
  });

  it('accepte les deux Rhésus D autorisés et signale le variant faible', () => {
    const rh = qualitative({
      id: 'GS_RH',
      name: 'Rhésus D',
      reference: { expected: 'Positif ou Négatif' },
    });
    expect(evaluateParameterValue('Positif', rh, patient()).status).toBe('NORMAL');
    expect(evaluateParameterValue('Négatif', rh, patient()).status).toBe('NORMAL');
    expect(evaluateParameterValue('Faible (Du)', rh, patient()).status).toBe('HIGH');
  });

  it('interprète le profil d’électrophorèse selon le profil conclu', () => {
    const profil = qualitative({
      id: 'ELEC_PROFIL',
      name: 'Profil Hémoglobinique Conclu',
      reference: { expected: 'AA (Normal)' },
    });
    expect(
      evaluateParameterValue('AA', profil, patient(), 'EXM-ELECTRO-HB').status
    ).toBe('NORMAL');
    expect(
      evaluateParameterValue('AS', profil, patient(), 'EXM-ELECTRO-HB').status
    ).toBe('HIGH');
    expect(
      evaluateParameterValue('SS', profil, patient(), 'EXM-ELECTRO-HB').status
    ).toBe('CRITICAL');
  });

  it('ne classe jamais normale une valeur qualitative hors référence', () => {
    const serology = qualitative({
      id: 'SERO_TEST',
      name: 'Sérologie',
      reference: { expected: 'Négatif' },
    });
    expect(evaluateParameterValue('Indéterminé', serology, patient()).status).toBe(
      'CRITICAL'
    );
  });
});
