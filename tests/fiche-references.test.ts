import { describe, expect, it } from 'vitest';
import { EXAM_CATALOG } from '../src/data/initialData';
import type { Patient } from '../src/types';
import {
  buildAgeReferenceNote,
  formatReferenceRange,
  getBandReferenceAge,
  getFicheReferenceCells,
  getPatientAgeBand,
  isGeneralReferenceFallback,
  isMergedGeneralReference,
} from '../src/utils/ficheReferences';

const nfs = EXAM_CATALOG.find((exam) => exam.id === 'EXM-NFS')!;
const widal = EXAM_CATALOG.find((exam) => exam.id === 'EXM-SERO-WIDAL')!;

const param = (id: string) =>
  nfs.sections
    .flatMap((section) => section.parameters)
    .find((candidate) => candidate.id === id)!;

const patient: Patient = {
  id: 'CHP-2026-00001',
  nom: 'Kouassi',
  prenom: 'Ama',
  sexe: 'F',
  age: 30,
  dateNaissance: '1996-04-12',
  telephone: '+225 0700000000',
  prescripteur: 'Dr. Amadou Fall',
  service: 'Consultation Externe',
  prelevement: 'Sang total EDTA',
  renseignementsCliniques: 'Fatigue',
  dateCreation: '2026-11-04',
};

const columns = (parameterId: string, current: Patient) => {
  const cells = getFicheReferenceCells(
    param(parameterId),
    current,
    'EXM-NFS',
    {}
  );
  return {
    adult: formatReferenceRange(cells.adult.reference),
    child: formatReferenceRange(cells.child.reference),
    newborn: formatReferenceRange(cells.newborn.reference),
    cells,
  };
};

describe('colonnes Adultes / Enfants / NNé des fiches A5', () => {
  it('sélectionne les normes NFS selon l’âge et le sexe du patient', () => {
    const adult = columns('NFS_WBC', patient);
    expect(adult.adult).toBe('4 – 10');
    expect(adult.child).toBe('4,5 – 13,5');
    expect(adult.newborn).toBe('10 – 25');

    const child = columns('NFS_HGB', { ...patient, age: 8 });
    expect(child.adult).toBe('12 – 18');
    expect(child.child).toBe('12 – 16');
    expect(child.newborn).toBe('14 – 20');

    const male = columns('NFS_HGB', { ...patient, sexe: 'M', age: 30 });
    expect(male.adult).toBe('12 – 18');

    const newborn = columns('NFS_HGB', { ...patient, age: 0 });
    expect(newborn.newborn).toBe('14 – 20');
  });

  it('conserve les bornes réelles et n’invente aucune plage', () => {
    const plt = columns('NFS_PLT', patient);
    expect(plt.adult).toBe('150 – 400');
    expect(plt.child).toBe('150 – 400');
    expect(plt.newborn).toBe('150 – 400');
    expect(isMergedGeneralReference(plt.cells)).toBe(true);

    const rdw = columns('NFS_RDW', patient);
    expect(rdw.adult).toBe('—');
    expect(rdw.child).toBe('—');
    expect(rdw.newborn).toBe('—');

    expect(formatReferenceRange({ min: 0, max: 0 })).toBe('0');
    expect(formatReferenceRange({ min: 150 })).toBe('≥ 150');
    expect(formatReferenceRange({ max: 5 })).toBe('≤ 5');
    expect(formatReferenceRange({ expected: 'Négatif' })).toBe('Négatif');
    expect(formatReferenceRange({ text: '< 6 mg/L' })).toBe('< 6 mg/L');
    expect(formatReferenceRange(undefined)).toBe('—');
  });

  it('applique les normes universelles du modèle aux lignes de formule', () => {
    const mono = columns('NFS_MONO_PCT', patient);
    expect(mono.adult).toBe('1,7 – 9,3');
    expect(mono.child).toBe('1,7 – 9,3');
    expect(mono.newborn).toBe('1,7 – 9,3');
    expect(isMergedGeneralReference(mono.cells)).toBe(true);

    const lym = columns('NFS_LYM_PCT', patient);
    expect(lym.adult).toBe('20,5 – 51,1');
    expect(lym.child).toBe('20,5 – 51,1');
    expect(lym.newborn).toBe('20,5 – 51,1');

    const gra = columns('NFS_GRA_PCT', patient);
    expect(gra.adult).toBe('42,2 – 75,2');
    expect(gra.child).toBe('42,2 – 75,2');
    expect(gra.newborn).toBe('42,2 – 75,2');
  });

  it('marque les références générales utilisées pour l’enfant ou le nouveau-né', () => {
    const mpv = columns('NFS_MPV', patient);
    expect(mpv.adult).toBe('7 – 11');
    expect(mpv.child).toBe('7 – 11');
    expect(mpv.newborn).toBe('7 – 11');
    expect(isGeneralReferenceFallback(mpv.cells.child, 'child')).toBe(true);
    expect(isGeneralReferenceFallback(mpv.cells.newborn, 'newborn')).toBe(
      true
    );
    expect(isGeneralReferenceFallback(mpv.cells.adult, 'adult')).toBe(false);
  });

  it('affiche une valeur attendue qualitative dans les trois colonnes', () => {
    const to = widal.sections[0].parameters.find(
      (candidate) => candidate.id === 'WIDAL_TO'
    )!;
    const cells = getFicheReferenceCells(to, patient, widal.id, {});
    expect(formatReferenceRange(cells.adult.reference)).toBe(
      'Négatif (< 1/80)'
    );
    expect(formatReferenceRange(cells.child.reference)).toBe(
      'Négatif (< 1/80)'
    );
    expect(formatReferenceRange(cells.newborn.reference)).toBe(
      'Négatif (< 1/80)'
    );
    expect(isGeneralReferenceFallback(cells.child, 'child')).toBe(false);
  });

  it('n’affiche pas de norme non applicable pendant la grossesse', () => {
    const pregnant: Patient = {
      ...patient,
      grossesse: true,
      trimestre: 2,
    };
    const cells = getFicheReferenceCells(
      param('NFS_WBC'),
      pregnant,
      'EXM-NFS',
      {}
    );
    // Aucune plage obstétricale n'est documentée : la colonne active reste
    // vide, même si le catalogue contient des plages générales.
    expect(formatReferenceRange(cells.adult.reference)).toBe('—');
    expect(formatReferenceRange(cells.child.reference)).toBe('4,5 – 13,5');
  });

  it('détermine la tranche d’âge et les âges représentatifs', () => {
    expect(getPatientAgeBand(0)).toBe('newborn');
    expect(getPatientAgeBand(1)).toBe('child');
    expect(getPatientAgeBand(17)).toBe('child');
    expect(getPatientAgeBand(18)).toBe('adult');

    expect(getBandReferenceAge('newborn', 30)).toBe(0);
    expect(getBandReferenceAge('child', 15)).toBe(15);
    expect(getBandReferenceAge('child', 30)).toBe(8);
    expect(getBandReferenceAge('adult', 30)).toBe(30);
    expect(getBandReferenceAge('adult', 8)).toBe(30);
  });

  it('explique la colonne surlignée et les astérisques', () => {
    expect(buildAgeReferenceNote(patient, false)).toContain(
      'Colonne surlignée : Adultes (30 ans).'
    );
    expect(buildAgeReferenceNote(patient, true)).toContain(
      '* Référence générale du catalogue'
    );
  });
});
