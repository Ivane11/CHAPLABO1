import { describe, expect, it } from 'vitest';
import {
  getConsolidatedExamCommentKey,
  getExamCommentKey,
  getExamComments,
  getExamCommentText,
  hasExamComments,
  mergeExamComments,
} from '../src/utils/examComments';

describe('commentaires rattachés aux examens', () => {
  it('construit les clés par examen sans regroupement', () => {
    expect(getExamCommentKey('EXM-NFS', 'general')).toBe('COMMENT_EXM-NFS');
    expect(getExamCommentKey('EXM-NFS', 'technique')).toBe('COMMENT_TECH_EXM-NFS');
    expect(getExamCommentKey('EXM-SERO-AGHBS', 'interpretation')).toBe(
      'COMMENT_INTERP_EXM-SERO-AGHBS'
    );
    expect(getExamCommentKey('EXM-GOUTTE-EPAISSE', 'microscopic')).toBe(
      'COMMENT_MICRO_EXM-GOUTTE-EPAISSE'
    );
    expect(getConsolidatedExamCommentKey('EXM-NFS')).toBe('COMMENT_UNIQUE_EXM-NFS');
  });

  it('extrait uniquement les commentaires non vides de l’examen demandé', () => {
    const comments = getExamComments(
      {
        'COMMENT_EXM-NFS': 'Commentaire général',
        'COMMENT_TECH_EXM-NFS': 'Automate XN',
        'COMMENT_INTERP_EXM-NFS': '   ',
        'COMMENT_TECH_EXM-BIO-GLYCEMIE': 'Automate Selectra',
      },
      'EXM-NFS'
    );

    expect(comments).toEqual({
      general: 'Commentaire général',
      technique: 'Automate XN',
    });
    expect(hasExamComments({ 'COMMENT_EXM-NFS': 'x' }, 'EXM-NFS')).toBe(true);
    expect(hasExamComments({ 'COMMENT_EXM-BIO-GLYCEMIE': 'x' }, 'EXM-NFS')).toBe(false);
  });

  it('fusionne les anciens commentaires en un seul texte, sans perte', () => {
    const text = getExamCommentText(
      {
        'COMMENT_EXM-NFS': 'Commentaire historique',
        'COMMENT_TECH_EXM-NFS': 'Automate XN',
        'COMMENT_INTERP_EXM-NFS': 'Anémie microcytaire',
        'COMMENT_CONCLUSION_EXM-NFS': 'Bilan martial à compléter',
      },
      'EXM-NFS'
    );

    expect(text).toContain('Commentaire historique');
    expect(text).toContain('Commentaire technique : Automate XN');
    expect(text).toContain('Interprétation biologique : Anémie microcytaire');
    expect(text).toContain('Conclusion : Bilan martial à compléter');
    // Le commentaire général reste en tête du texte consolidé.
    expect(text.startsWith('Commentaire historique')).toBe(true);
  });

  it('donne la priorité au commentaire unique, même vide', () => {
    expect(
      getExamCommentText(
        {
          'COMMENT_UNIQUE_EXM-NFS': 'Commentaire consolidé',
          'COMMENT_TECH_EXM-NFS': 'Ancien commentaire technique',
        },
        'EXM-NFS'
      )
    ).toBe('Commentaire consolidé');

    // Un champ volontairement effacé ne doit pas faire réapparaître
    // les commentaires historiques.
    expect(
      getExamCommentText(
        {
          'COMMENT_UNIQUE_EXM-NFS': '',
          'COMMENT_TECH_EXM-NFS': 'Ancien commentaire technique',
        },
        'EXM-NFS'
      )
    ).toBe('');
  });

  it('préserve les espaces saisis dans le commentaire unique', () => {
    const draft = 'Anémie microcytaire ';
    expect(
      getExamCommentText({ 'COMMENT_UNIQUE_EXM-NFS': draft }, 'EXM-NFS')
    ).toBe(draft);
    expect(
      getExamCommentText(
        { 'COMMENT_UNIQUE_EXM-NFS': 'Globules rouges ' },
        'EXM-NFS'
      )
    ).toBe('Globules rouges ');
  });

  it('ne fusionne pas deux fois le même commentaire', () => {
    const text = mergeExamComments({
      general: 'Conclusion du technicien',
      interpretation: 'Interprétation biologique',
    });
    expect(text.match(/Conclusion du technicien/g)).toHaveLength(1);
  });
});
