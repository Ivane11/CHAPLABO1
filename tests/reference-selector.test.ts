import { describe, expect, it } from 'vitest';
import { selectReference, evaluateAgainstReference } from '../src/engines/reference/selector';
import type { ReferenceRangeRecord } from '../src/types';

const base = (patch: Partial<ReferenceRangeRecord>): ReferenceRangeRecord => ({
  id: `ref-${Math.random()}`,
  examId: 'EXM-NFS',
  parameterId: 'NFS_HGB',
  status: 'APPROVED',
  version: 1,
  ...patch,
});

describe('moteur de références', () => {
  it('sélectionne la référence adulte par sexe et âge', () => {
    const refs = [
      base({ id: 'f', sex: 'F', minAge: 18, min: 12, max: 16 }),
      base({ id: 'm', sex: 'M', minAge: 18, min: 13, max: 17.5 }),
    ];
    const { reference } = selectReference(refs, { age: 30, sex: 'F' });
    expect(reference?.id).toBe('f');
  });

  it('sélectionne la référence du trimestre de grossesse', () => {
    const refs = [
      base({ id: 'adulte', sex: 'F', minAge: 18, min: 12, max: 16 }),
      base({ id: 't1', sex: 'F', condition: 'PREGNANCY', trimester: 1, min: 11, max: 14 }),
      base({ id: 't2', sex: 'F', condition: 'PREGNANCY', trimester: 2, min: 10.5, max: 14 }),
    ];
    const { reference } = selectReference(refs, {
      age: 28,
      sex: 'F',
      pregnant: true,
      trimester: 2,
    });
    expect(reference?.id).toBe('t2');
  });

  it("n'applique jamais une référence adulte à une femme enceinte sans autorisation", () => {
    const refs = [
      base({ id: 'adulte', sex: 'F', minAge: 18, min: 12, max: 16 }),
    ];
    const { reference, reason } = selectReference(refs, {
      age: 28,
      sex: 'F',
      pregnant: true,
      trimester: 1,
    });
    expect(reference).toBeNull();
    expect(reason).toBe('MISSING');
  });

  it('accepte une référence générale explicitement autorisée pendant la grossesse', () => {
    const refs = [
      base({ id: 'autorisee', sex: 'F', minAge: 18, min: 12, max: 16, allowDuringPregnancy: true }),
    ];
    const { reference } = selectReference(refs, {
      age: 28,
      sex: 'F',
      pregnant: true,
      trimester: 1,
    });
    expect(reference?.id).toBe('autorisee');
  });

  it('ignore les références en brouillon ou retirées', () => {
    const refs = [
      base({ id: 'draft', status: 'DRAFT', min: 12, max: 16 }),
      base({ id: 'retired', status: 'RETIRED', min: 12, max: 16 }),
    ];
    const { reference } = selectReference(refs, { age: 30, sex: 'F' });
    expect(reference).toBeNull();
  });

  it('privilégie la référence correspondant à la méthode', () => {
    const refs = [
      base({ id: 'generale', minAge: 18, min: 12, max: 16 }),
      base({ id: 'methode', minAge: 18, min: 12, max: 16, method: 'Sysmex XN' }),
    ];
    const { reference } = selectReference(refs, {
      age: 30,
      sex: 'F',
      method: 'Sysmex XN',
    });
    expect(reference?.id).toBe('methode');
  });

  it('ne classe jamais une valeur sans référence comme normale', () => {
    expect(evaluateAgainstReference(14, null)).toBe('UNDEFINED');
    expect(evaluateAgainstReference(14, base({ min: undefined, max: undefined }))).toBe(
      'UNDEFINED'
    );
    expect(evaluateAgainstReference(11, base({ min: 12, max: 16 }))).toBe('LOW');
    expect(evaluateAgainstReference(17, base({ min: 12, max: 16 }))).toBe('HIGH');
    expect(evaluateAgainstReference(14, base({ min: 12, max: 16 }))).toBe('NORMAL');
  });
});
