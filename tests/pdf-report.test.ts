import React from 'react';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { renderToBuffer } from '@react-pdf/renderer';
import { ReportPDF } from '../src/components/print/ReportPDF';
import { ReportSheetsPDF } from '../src/components/print/ReportSheetsPDF';
import { EXAM_CATALOG } from '../src/data/initialData';
import { NFS_PRINT_PARAM_IDS } from '../src/data/automates';
import { getNfsPrintLabel } from '../src/utils/nfsPrint';
import type { DossierReport, LabSettings, Patient } from '../src/types';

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

const settings: LabSettings = {
  labName: 'CHAPLAB',
  labCenter: 'Centre de Biologie Médicale',
  labAddress: 'Abidjan',
  labPhone: '+225 27 00 00 00',
  labEmail: 'contact@chaplab.test',
  labAgrement: 'AGR-TEST',
  labWebsite: 'https://chaplab.test',
  labBiologist: 'Dr. Test',
};

const nfs = EXAM_CATALOG.find((exam) => exam.id === 'EXM-NFS')!;
const electro = EXAM_CATALOG.find((exam) => exam.id === 'EXM-ELECTRO-HB')!;
const groupe = EXAM_CATALOG.find((exam) => exam.id === 'EXM-HEMATO-GS-RH')!;
const widal = EXAM_CATALOG.find((exam) => exam.id === 'EXM-SERO-WIDAL')!;

const nfsParamById = new Map(
  nfs.sections
    .flatMap((section) => section.parameters)
    .map((parameter) => [parameter.id, parameter])
);
/** Les onze lignes NFS effectivement imprimées, dans l'ordre du modèle. */
const printedNfsParams = NFS_PRINT_PARAM_IDS.map(
  (id) => nfsParamById.get(id)!
);
/** En 3-part, Monocytes reprend MID% : les onze lignes restent imprimées. */
const printedNfs3PartParams = printedNfsParams;
const hiddenNfsNames = [
  'Neutrophiles (NEUT%)',
  'Neutrophiles absolus (NEUT#)',
  'Éosinophiles (EOS%)',
  'Basophiles (BASO%)',
  'Cellules MID (MID%)',
  'IDR / RDW-CV',
  'IDP / PDW',
  'VPM (MPV)',
];

const nfsResults: Record<string, number> = {};
for (const section of nfs.sections) {
  for (const param of section.parameters) {
    nfsResults[param.id] = 1;
  }
}
nfsResults.NFS_HGB = 10.8;
nfsResults.NFS_WBC = 6.4;
nfsResults.NFS_PLT = 245;
// En 5-part, la ligne Granulocytes du modèle doit reprendre NEUT%.
nfsResults.NFS_NEUT_PCT = 58.2;

const dossier: DossierReport = {
  id: 'DOS-261105-002',
  patientId: patient.id,
  date: '2026-11-05',
  heurePrelevement: '10:34',
  technicien: 'Technicien Test',
  nomExamen: 'Bilan hématologique complet',
  type: 'MULTIPLE',
  sampleType: 'Sang total EDTA',
  automateType: 'Sysmex XN-L 550',
  prescripteur: 'Dr. Amadou Fall',
  service: 'Consultation Externe',
  statut: 'VALIDE',
  biologisteValidateur: 'Dr. Ivane B. Kouassi',
  dateValidation: '2026-11-05T10:40:00.000Z',
  examensInclus: [nfs.id, electro.id, groupe.id, widal.id],
  resultats: {
    ...nfsResults,
    'COMMENT_TECH_EXM-NFS': 'Prélèvement EDTA contrôlé, absence de caillot.',
    'COMMENT_INTERP_EXM-NFS': 'Anémie microcytaire hypochrome.',
    'COMMENT_CONCLUSION_EXM-NFS': 'Bilan martial à compléter.',
    ELEC_PROFIL: 'AS',
    ELEC_A1: 55,
    ELEC_A2: 2.5,
    ELEC_S: 40,
    ELEC_C: 0,
    ELEC_F: 1,
    ELEC_CONCLUSION: 'Profil AS compatible avec un trait drépanocytaire.',
    'COMMENT_TECH_EXM-ELECTRO-HB': 'Électrophorèse sur acétate de cellulose.',
    'COMMENT_INTERP_EXM-ELECTRO-HB': 'Profil AS : HbA1 55 %, HbS 40 %.',
    'COMMENT_CONCLUSION_EXM-ELECTRO-HB': 'Conseil génétique proposé.',
    GS_ABO: 'A',
    GS_RH: 'Positif',
    'COMMENT_TECH_EXM-HEMATO-GS-RH': 'Prélèvement EDTA vérifié.',
    'COMMENT_INTERP_EXM-HEMATO-GS-RH': 'Groupe A Rhésus D positif.',
    'COMMENT_CONCLUSION_EXM-HEMATO-GS-RH': 'Groupe sanguin ABO/RhD : A positif.',
    WIDAL_TO: '1/160',
    WIDAL_TH: 'Négatif',
    'COMMENT_TECH_EXM-SERO-WIDAL': 'Technique de microagglutination.',
  },
};

/** Extrait le texte des pages d'un PDF produit par @react-pdf/renderer. */
function extractPages(pdf: Buffer): { text: string; width: number; height: number }[] {
  const source = pdf.toString('latin1');
  const objects = new Map<number, string>();
  const objectRegex = /(\d+) 0 obj([\s\S]*?)endobj/g;
  let match: RegExpExecArray | null;
  while ((match = objectRegex.exec(source)) !== null) {
    objects.set(Number(match[1]), match[2]);
  }

  const pages: { num: number; text: string; width: number; height: number }[] = [];
  for (const [num, body] of objects) {
    if (!/\/Type\s*\/Page\b/.test(body)) continue;

    // /Contents peut être une référence unique ou un tableau de flux.
    const single = /\/Contents\s+(\d+)\s+0\s+R/.exec(body);
    const multiple = /\/Contents\s*\[([\s\S]*?)\]/.exec(body);
    const contentRefs = multiple
      ? [...multiple[1].matchAll(/(\d+)\s+0\s+R/g)].map((ref) => Number(ref[1]))
      : single
        ? [Number(single[1])]
        : [];
    if (contentRefs.length === 0) continue;

    const box = /\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(body);
    const decodedStreams: Buffer[] = [];
    for (const ref of contentRefs) {
      const content = objects.get(ref) ?? '';
      const stream = /stream\r?\n([\s\S]*?)endstream/.exec(content);
      if (!stream) continue;
      const raw = Buffer.from(stream[1].replace(/\r?\n$/, ''), 'latin1');
      try {
        decodedStreams.push(inflateSync(raw));
      } catch {
        decodedStreams.push(raw);
      }
    }
    if (decodedStreams.length === 0) continue;
    const decoded = Buffer.concat(decodedStreams);

    const text = [...decoded.toString('latin1').matchAll(/<([0-9a-fA-F]+)>/g)]
      .map((hex) => Buffer.from(hex[1], 'hex').toString('latin1'))
      .join('')
      .replace(/\x97/g, '—')
      .replace(/\x96/g, '–')
      .replace(/\x92/g, "'")
      .replace(/\x9c/g, 'œ')
      .replace(/\x9ctale/g, 'œtale');

    pages.push({
      num,
      text,
      width: Number(box?.[1] ?? 0),
      height: Number(box?.[2] ?? 0),
    });
  }

  pages.sort((a, b) => a.num - b.num);
  return pages;
}

const render = (format: 'A4' | 'A5') =>
  renderToBuffer(
    React.createElement(ReportPDF as React.ComponentType<any>, {
      patient,
      dossier,
      settings,
      exams: [nfs, electro, groupe, widal],
      format,
    })
  );

const renderSheets = (
  exams: typeof nfs[],
  customDossier: DossierReport = dossier
) =>
  renderToBuffer(
    React.createElement(ReportSheetsPDF as React.ComponentType<any>, {
      patient,
      dossier: customDossier,
      settings,
      exams,
    })
  );

describe('fiches de résultats A5 imposées deux par A4', () => {
  it(
    'produit deux fiches A5 par feuille A4 paysage, avec en-tête minimal',
    async () => {
      const pages = extractPages(
        await renderSheets([nfs, electro, groupe, widal])
      );

      expect(pages).toHaveLength(2);
      expect(pages[0].width).toBeCloseTo(841.89, 2);
      expect(pages[0].height).toBeCloseTo(595.28, 2);

      // Deux fiches distinctes sur la première feuille.
      expect(
        pages[0].text.match(/COMPTE RENDU D'ANALYSES DE BIOLOGIE MÉDICALE/g)
      ).toHaveLength(2);
      expect(pages[0].text).toContain('Fiche 1 / 4');
      expect(pages[0].text).toContain('Fiche 2 / 4');

      // En-tête minimal demandé : centre, coordonnées, code patient/dossier.
      expect(pages[0].text).toContain('CHAPLAB');
      expect(pages[0].text).toContain('Centre de Biologie Médicale');
      expect(pages[0].text).toContain('CODE PATIENT');
      expect(pages[0].text).toContain('CHP-2026-00001');
      expect(pages[0].text).toContain('DOSSIER');
      expect(pages[0].text).toContain('DOS-261105-002');

      // Tableau demandé et colonnes d'âge.
      expect(pages[0].text).toContain('PARAMÈTRES');
      expect(pages[0].text).toContain('RÉSULTATS');
      expect(pages[0].text).toContain('VALEURS NORMALES');
      expect(pages[0].text).toContain('Adultes');
      expect(pages[0].text).toContain('Enfants');
      expect(pages[0].text).toContain('NNé');
      expect(pages[0].text).toContain(
        'Colonne surlignée : Adultes (30 ans).'
      );

      // Un examen par fiche, deux fiches par feuille.
      expect(pages[0].text).toContain(
        'NUMÉRATION FORMULE SANGUINE COMPLÈTE (NFS / HÉMOGRAMME)'
      );
      expect(pages[0].text).toContain(
        "ÉLECTROPHORÈSE DE L'HÉMOGLOBINE"
      );
      expect(pages[0].text).not.toContain('SÉROLOGIE DE WIDAL');
      expect(pages[1].text).toContain('GROUPE SANGUIN ABO & RHÉSUS D');
      expect(pages[1].text).toContain(
        'SÉROLOGIE DE WIDAL (TO / TH / AO / AH / BO / BH)'
      );
      expect(pages[1].text).toContain('Fiche 3 / 4');
      expect(pages[1].text).toContain('Fiche 4 / 4');
      expect(pages[1].text).not.toContain('Globules blancs');
    },
    20000
  );

  it(
    'ne répartit jamais la NFS 5-part sur deux fiches',
    async () => {
      const dossierNfs: DossierReport = {
        ...dossier,
        examensInclus: [nfs.id],
        examAutomates: undefined,
      };

      const pages = extractPages(await renderSheets([nfs], dossierNfs));
      expect(pages).toHaveLength(1);
      expect(pages[0].text).toContain('Fiche 1 / 1');

      // Seules les onze lignes du modèle NFS sont imprimées, sur une fiche.
      for (const parameter of printedNfsParams) {
        expect(pages[0].text).toContain(getNfsPrintLabel(parameter));
      }
      for (const name of hiddenNfsNames) {
        expect(pages[0].text).not.toContain(name);
      }
      expect(pages[0].text).not.toContain('Monocytes absolus (MONO#)');

      expect(pages[0].text).toContain('VALEURS NORMALES');
      expect(pages[0].text).toContain('Adultes');
      expect(pages[0].text).toContain('Enfants');
      expect(pages[0].text).toContain('NNé');
      // Normes du modèle papier : NNé 10–25 pour les globules blancs,
      // 14–20 pour l'hémoglobine, et plage universelle des monocytes.
      expect(pages[0].text).toContain('10 – 25');
      expect(pages[0].text).toContain('14 – 20');
      expect(pages[0].text).toContain('1,7 – 9,3');
      expect(pages[0].text).not.toContain('Calculé CHAPLAB');
      expect(pages[0].text).not.toContain('Dérivé automate');
      expect(pages[0].text).toContain(
        'Colonne surlignée : Adultes (30 ans).'
      );
    },
    20000
  );

  it(
    'ne répartit jamais la NFS 3-part sur deux fiches',
    async () => {
      const dossierNfs: DossierReport = {
        ...dossier,
        examensInclus: [nfs.id],
        examAutomates: { 'EXM-NFS': 'Mindray BC-30S' },
        // MID% alimente la ligne Monocytes du modèle. La clé 5-part reste
        // vide pour prouver que l'impression lit bien la source native.
        resultats: {
          ...dossier.resultats,
          NFS_MID_PCT: 8.4,
          NFS_MONO_PCT: '',
        },
      };

      const pages = extractPages(await renderSheets([nfs], dossierNfs));
      expect(pages).toHaveLength(1);
      expect(pages[0].text).toContain('Fiche 1 / 1');
      for (const parameter of printedNfs3PartParams) {
        expect(pages[0].text).toContain(getNfsPrintLabel(parameter));
      }
      expect(pages[0].text).toContain('Monocytes');
      expect(pages[0].text).toContain('8.4');
      for (const name of hiddenNfsNames) {
        expect(pages[0].text).not.toContain(name);
      }
    },
    20000
  );

  it(
    'gère un nombre impair de fiches sans page supplémentaire vide',
    async () => {
      const pages = extractPages(
        await renderSheets([nfs, electro, groupe])
      );
      expect(pages).toHaveLength(2);
      expect(pages[1].text).toContain('Fiche 3 / 3');
      expect(pages[1].text).not.toContain('Fiche 4');
    },
    20000
  );
});

describe('pagination et contenu du compte rendu PDF', () => {
  it(
    'produit un A4 et un A5 aux bonnes dimensions',
    async () => {
      // Rendu séquentiel : @react-pdf partage un état de polices global et
      // deux rendus simultanés peuvent produire un flux de page incomplet.
      const a4 = await render('A4');
      const a5 = await render('A5');
      const pagesA4 = extractPages(a4);
      const pagesA5 = extractPages(a5);

      expect(pagesA4.length).toBeGreaterThanOrEqual(2);
      expect(pagesA5.length).toBeGreaterThanOrEqual(pagesA4.length);
      expect(pagesA4[0].width).toBeCloseTo(595.28, 2);
      expect(pagesA4[0].height).toBeCloseTo(841.89, 2);
      expect(pagesA5[0].width).toBeCloseTo(419.53, 2);
      expect(pagesA5[0].height).toBeCloseTo(595.28, 2);

      // Le premier tableau doit commencer sur la première page : un bloc
      // insécable trop haut ne doit pas repousser tout le contenu et laisser
      // une page presque vide, surtout en A5.
      expect(pagesA4[0].text).toContain('Globules blancs');
      expect(pagesA5[0].text).toContain('Globules blancs');

      // Numérotation continue et exacte sur chaque page.
      pagesA4.forEach((page, index) => {
        expect(page.text).toContain(`Page ${index + 1} / ${pagesA4.length}`);
      });
      pagesA5.forEach((page, index) => {
        expect(page.text).toContain(`Page ${index + 1} / ${pagesA5.length}`);
      });
    },
    20000
  );

  it(
    'fait tenir toute la numération 3-part sur une seule page',
    async () => {
      const dossierNfs: DossierReport = {
        ...dossier,
        examensInclus: [nfs.id],
        examAutomates: { 'EXM-NFS': 'Mindray BC-30S' },
        resultats: {
          ...dossier.resultats,
          NFS_MID_PCT: 8.4,
          NFS_MONO_PCT: '',
        },
      };

      // Profil BC-30S : les onze lignes du modèle sont imprimées, la ligne
      // Monocytes reprenant MID% de l'automate.
      const visible = printedNfs3PartParams;

      for (const format of ['A4', 'A5'] as const) {
        const pages = extractPages(
          await renderToBuffer(
            React.createElement(ReportPDF as React.ComponentType<any>, {
              patient,
              dossier: dossierNfs,
              settings,
              exams: [nfs],
              format,
            })
          )
        );

        // La numération est sur la première page…
        for (const param of visible) {
          expect(pages[0].text).toContain(getNfsPrintLabel(param));
        }
        expect(pages[0].text).toContain('Monocytes');
        expect(pages[0].text).toContain('8.4');
        for (const name of hiddenNfsNames) {
          expect(pages[0].text).not.toContain(name);
        }
        // …et aucune ligne ne déborde sur les pages suivantes.
        const suite = pages
          .slice(1)
          .map((page) => page.text)
          .join('\n');
        for (const param of visible) {
          expect(suite).not.toContain(getNfsPrintLabel(param));
        }
      }
    },
    20000
  );

  it(
    'conserve toutes les lignes et tous les commentaires, sans artefact',
    async () => {
      const pdf = await render('A4');
      const pages = extractPages(pdf);
      const text = pages
        .map((page) => page.text)
        .join('\n');

      // Seules les lignes retenues de la NFS sont présentes.
      for (const parameter of printedNfsParams) {
        expect(text).toContain(getNfsPrintLabel(parameter));
      }
      for (const name of hiddenNfsNames) {
        expect(text).not.toContain(name);
      }

      // Un seul bloc de commentaire par examen : les anciens commentaires
      // typés sont fusionnés dans le texte, sans duplication ni perte.
      for (const comment of [
        'Prélèvement EDTA contrôlé, absence de caillot.',
        'Anémie microcytaire hypochrome.',
        'Bilan martial à compléter.',
        'Électrophorèse sur acétate de cellulose.',
        'Profil AS : HbA1 55 %, HbS 40 %.',
        'Conseil génétique proposé.',
        'Prélèvement EDTA vérifié.',
        'Groupe A Rhésus D positif.',
        'Groupe sanguin ABO/RhD : A positif.',
        'Technique de microagglutination.',
      ]) {
        expect(text.split(comment).length - 1).toBe(1);
      }

      // NFS : un seul bloc, avec le libellé morphologique conservé.
      expect(
        text.match(/COMMENTAIRE MORPHOLOGIQUE ET BIOLOGIQUE/g)
      ).toHaveLength(1);
      // Les quatre examens portent un bloc de commentaire, sans répéter le
      // nom de l'examen déjà affiché au-dessus du tableau.
      expect(text.match(/COMMENTAIRE/g)).toHaveLength(4);

      // Les anciens intitulés séparés ne sont plus imprimés.
      expect(text).not.toContain('COMMENTAIRE TECHNIQUE — ÉLECTROPHORÈSE');
      expect(text).not.toContain('COMMENTAIRE TECHNIQUE — GROUPE SANGUIN');
      expect(text).not.toContain('INTERPRÉTATION BIOLOGIQUE —');
      expect(text).not.toContain('CONCLUSION — GROUPE');

      // La fusion conserve les libellés des anciens commentaires.
      expect(text).toContain('Commentaire technique :');
      expect(text).toContain('Interprétation biologique :');
      expect(text).toContain('Conclusion :');

      // Les commentaires électrophorèse précèdent ceux du groupe sanguin.
      expect(text.indexOf('Électrophorèse sur acétate de cellulose.')).toBeLessThan(
        text.indexOf('Prélèvement EDTA vérifié.')
      );

      // La NFS imprimée porte désormais les normes du modèle, y compris
      // la plage universelle des monocytes. En 5-part, la ligne
      // Granulocytes reprend la valeur NEUT%.
      expect(text).toContain('Monocytes');
      expect(text).toContain('1,7 – 9,3');
      expect(text).toContain('Granulocytes');
      expect(text).toContain('58.2');

      // L'origine des valeurs n'est plus imprimée : le tableau ne contient
      // que le paramètre, le résultat, l'unité et l'intervalle. La distinction
      // mesuré / dérivé / calculé reste disponible dans la saisie.
      expect(text).not.toContain('Origine');
      expect(text).not.toContain('Calculé CHAPLAB');
      expect(text).not.toContain('Dérivé automate');
      expect(text).not.toContain('Mesuré');

      // La fiche NFS n'affiche plus de badges de statut : la grille ne
      // contient que le paramètre, le résultat, l'unité et l'intervalle.
      // Les valeurs anormales restent colorées, sans libellé ajouté.
      expect(pages[0].text).toContain('6.4');
      expect(pages[0].text).toContain('10.8');
      expect(pages[0].text).not.toContain('Normal');
      expect(pages[0].text).not.toContain('Bas');
      expect(pages[0].text).not.toContain('Critique');

      // Aucun badge de statut n'est imprimé, quel que soit l'examen :
      // la couleur de la valeur et l'intervalle suffisent au patient.
      expect(text).not.toContain('Normal');
      expect(text).not.toContain('Bas');
      expect(text).not.toContain('Élevé');
      expect(text).not.toContain('Critique');

      // Widal : les six réactions sont présentes, y compris celles qui ne
      // sont pas renseignées, sans conclusion diagnostique automatique.
      expect(text).toContain(
        'SÉROLOGIE DE WIDAL (TO / TH / AO / AH / BO / BH)'
      );
      expect(text).toContain('1/160');
      for (const widalName of [
        'S. typhi O (TO)',
        'S. typhi H (TH)',
        'S. paratyphi A O (AO)',
        'S. paratyphi A H (AH)',
        'S. paratyphi B O (BO)',
        'S. paratyphi B H (BH)',
      ]) {
        expect(text).toContain(widalName);
      }
      expect(text).toContain('TO, TH, AO, AH, BO et BH');
      expect(text).not.toContain('fièvre typhoïde probable');
      expect(text).not.toContain('Interprétation Widal');
      expect(text).not.toContain('Proteus OX19');

      // Aucun emoji non supporté par les polices PDF.
      expect(text).not.toContain('=,');
      expect(text).not.toContain('=¡');
      expect(text).not.toContain('🔬');
      expect(text).not.toContain('💡');
    },
    20000
  );

  it(
    'présente les mêmes données en A4, A5 et fiches A5 2-up',
    async () => {
      // Rendu séquentiel : @react-pdf partage un état de polices global.
      const a4 = extractPages(await render('A4'))
        .map((page) => page.text)
        .join('\n');
      const a5 = extractPages(await render('A5'))
        .map((page) => page.text)
        .join('\n');
      const fiches = extractPages(
        await renderSheets([nfs, electro, groupe, widal])
      )
        .map((page) => page.text)
        .join('\n');

      const communes = [
        'Globules blancs',
        'Hémoglobine',
        'Granulocytes',
        '1/160',
        'S. paratyphi A O (AO)',
        'S. paratyphi B H (BH)',
        'Prélèvement EDTA contrôlé, absence de caillot.',
        'Anémie microcytaire hypochrome.',
        'Technique de microagglutination.',
        'Électrophorèse sur acétate de cellulose.',
        'Groupe A Rhésus D positif.',
      ];

      for (const donnée of communes) {
        expect(a4).toContain(donnée);
        expect(a5).toContain(donnée);
        expect(fiches).toContain(donnée);
      }
    },
    30000
  );
});
