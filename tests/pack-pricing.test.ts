import { describe, expect, it } from 'vitest';
import { EXAM_CATALOG } from '../src/data/initialData';
import {
  CLINICAL_PACKS,
  computePackPricing,
  formatFcfa,
  getPackExamIds,
} from '../src/data/packs';

const getPack = (id: string) => CLINICAL_PACKS.find((pack) => pack.id === id)!;
const withPrice = (examId: string, price: number) =>
  EXAM_CATALOG.map((exam) => (exam.id === examId ? { ...exam, price } : exam));

describe('Tarification dynamique des packs', () => {
  it('calcule le prix du pack BPN à partir des 11 examens contenus', () => {
    const bpn = getPack('PACK_BPN');
    const pricing = computePackPricing(bpn, EXAM_CATALOG);

    expect(pricing.includedExams).toHaveLength(11);
    expect(pricing.missingExamIds).toEqual([]);
    // Somme réelle des tarifs du catalogue : 45 000 FCFA, remise 30 % → 31 500 FCFA
    expect(pricing.subtotal).toBe(45000);
    expect(pricing.discountAmount).toBe(13500);
    expect(pricing.price).toBe(31500);
    // Arrondi entier : pas de 31 499 dû aux erreurs flottantes
    expect(formatFcfa(pricing.price).replace(/\s/g, ' ')).toBe('31 500 FCFA');
    expect(pricing.includedExams.every((exam) => exam.price > 0 && !exam.missing)).toBe(true);
    expect(pricing.includedExams.map((exam) => exam.price).reduce((a, b) => a + b, 0)).toBe(
      pricing.subtotal
    );
  });

  it('met à jour automatiquement le prix du pack quand le tarif d’un examen change', () => {
    const bpn = getPack('PACK_BPN');
    const base = computePackPricing(bpn, EXAM_CATALOG);

    const modifiedCatalog = withPrice('EXM-NFS', 4500);
    const updated = computePackPricing(bpn, modifiedCatalog);

    // +1 000 FCFA sur la NFS → +1 000 sur le sous-total et +700 sur le pack (remise 30 %)
    expect(updated.subtotal).toBe(base.subtotal + 1000);
    expect(updated.discountAmount).toBe(base.discountAmount + 300);
    expect(updated.price).toBe(base.price + 700);
    expect(updated.price).toBe(32200);
    expect(updated.includedExams.find((exam) => exam.id === 'EXM-NFS')?.price).toBe(4500);
  });

  it('répercute la modification sur chaque pack qui contient l’examen, pas sur les autres', () => {
    const modifiedCatalog = withPrice('EXM-BIO-GLYCEMIE', 2500);
    const metabolicBefore = computePackPricing(getPack('BILAN_METABOLIQUE'), EXAM_CATALOG);
    const metabolicAfter = computePackPricing(getPack('BILAN_METABOLIQUE'), modifiedCatalog);
    const bpnBefore = computePackPricing(getPack('PACK_BPN'), EXAM_CATALOG);
    const bpnAfter = computePackPricing(getPack('PACK_BPN'), modifiedCatalog);
    const pediatricBefore = computePackPricing(getPack('BILAN_PEDIATRIQUE'), EXAM_CATALOG);
    const pediatricAfter = computePackPricing(getPack('BILAN_PEDIATRIQUE'), modifiedCatalog);

    // La glycémie appartient au BPN et au bilan métabolique, pas au bilan pédiatrique.
    expect(bpnAfter.subtotal).toBe(bpnBefore.subtotal + 1000);
    expect(metabolicAfter.subtotal).toBe(metabolicBefore.subtotal + 1000);
    expect(metabolicAfter.price).toBe(metabolicBefore.price + 750); // remise 25 %
    expect(pediatricAfter.price).toBe(pediatricBefore.price);
  });

  it('calcule tous les packs depuis le catalogue, sans tarif de repli figé', () => {
    for (const pack of CLINICAL_PACKS) {
      const pricing = computePackPricing(pack, EXAM_CATALOG);
      expect(pricing.includedExams).toHaveLength(pack.examIds.length);
      expect(pricing.missingExamIds).toEqual([]);
      expect(pricing.subtotal).toBeGreaterThan(0);
      expect(pricing.price).toBe(pricing.subtotal - pricing.discountAmount);
    }

    // Catalogue vide : le prix suit le catalogue (0), aucune constante cachée.
    const bpn = getPack('PACK_BPN');
    const empty = computePackPricing(bpn, []);
    expect(empty.subtotal).toBe(0);
    expect(empty.price).toBe(0);
    expect(empty.missingExamIds).toHaveLength(11);

    // Catalogue partiel : seuls les examens présents comptent.
    const partial = EXAM_CATALOG.filter((exam) => exam.id === 'EXM-NFS');
    const partialPricing = computePackPricing(bpn, partial);
    expect(partialPricing.subtotal).toBe(3500);
    expect(partialPricing.price).toBe(2450);
    expect(partialPricing.missingExamIds).toHaveLength(10);
  });

  it('partage la même composition entre l’affichage des packs et l’assistant de dossier', () => {
    expect(getPackExamIds('PACK_BPN')).toEqual(getPack('PACK_BPN').examIds);
    expect(getPackExamIds('PACK_BPN')).toHaveLength(11);
    expect(getPackExamIds('BILAN_METABOLIQUE')).toEqual([
      'EXM-BIO-GLYCEMIE',
      'EXM-BIO-UREE',
      'EXM-BIO-CREATININE',
    ]);
    expect(getPackExamIds('BILAN_PEDIATRIQUE')).toEqual([
      'EXM-NFS',
      'EXM-ELECTRO-HB',
      'EXM-GOUTTE-EPAISSE',
      'EXM-HEMATO-GS-RH',
    ]);
    expect(getPackExamIds('INCONNU')).toEqual([]);
  });
});
