/**
 * CHAPLAB 3.0 — Script d'audit du catalogue biologique.
 * Usage : npx tsx scripts/audit.ts
 *
 * Produit un rapport JSON sur :
 *  - les examens et leurs paramètres ;
 *  - la couverture des références (âge, sexe, grossesse) ;
 *  - les incohérences de structure ;
 *  - les identifiants référencés par les packs.
 */
import { writeFileSync } from 'node:fs';
import { EXAM_CATALOG } from '../src/data/initialData';
import { IMPORTED_EXAMS } from '../src/data/importedExams';
import type { ExamDefinition, ExamParameter } from '../src/types';

// EXAM_CATALOG inclut déjà ...IMPORTED_EXAMS : on déduplique par identifiant.
const ALL_EXAMS: ExamDefinition[] = [...EXAM_CATALOG].filter(
  (exam, i, arr) => arr.findIndex((e) => e.id === exam.id) === i
);

const pad = (v: string | number, w = 28) => String(v).padEnd(w, ' ');

function collectParams(exam: ExamDefinition): ExamParameter[] {
  return exam.sections.flatMap((s) => s.parameters);
}

const duplicateExamIds = ALL_EXAMS.map((e) => e.id).filter(
  (id, i, arr) => arr.indexOf(id) !== i
);

const duplicateCodes = ALL_EXAMS.map((e) => e.code).filter(
  (c, i, arr) => arr.indexOf(c) !== i
);

const paramIds: string[] = [];
const paramIssues: { exam: string; param: string; issues: string[] }[] = [];
const examSummaries: any[] = [];

for (const exam of ALL_EXAMS) {
  const params = collectParams(exam);
  for (const p of params) paramIds.push(p.id);

  for (const p of params) {
    const issues: string[] = [];
    if (p.type === 'number' && !p.unit) issues.push('unité manquante');
    if (!p.reference && !p.ageReferences?.length && !p.femaleRef && !p.maleRef && !p.childRef) {
      issues.push('aucune référence');
    }
    if (p.type === 'select' && (!p.options || p.options.length === 0)) {
      issues.push('select sans options');
    }
    if (p.ageReferences) {
      for (const ar of p.ageReferences) {
        if (ar.min === undefined && ar.max === undefined && !ar.expected && !ar.text) {
          issues.push(`ageReference sans borne (${p.id})`);
        }
        if (ar.min !== undefined && ar.max !== undefined && ar.min > ar.max) {
          issues.push(`bornes inversées (${p.id}: ${ar.min}>${ar.max})`);
        }
      }
    }
    if (issues.length) paramIssues.push({ exam: exam.id, param: p.id, issues });
  }

  const emptySections = exam.sections.filter((s) => s.parameters.length === 0).length;
  examSummaries.push({
    id: exam.id,
    code: exam.code,
    name: exam.name,
    category: exam.category,
    price: exam.price,
    active: exam.active,
    sections: exam.sections.length,
    emptySections,
    parameters: params.length,
    numeric: params.filter((p) => p.type === 'number').length,
    select: params.filter((p) => p.type === 'select').length,
    text: params.filter((p) => p.type === 'text').length,
    textarea: params.filter((p) => p.type === 'textarea').length,
    withAgeRefs: params.filter((p) => p.ageReferences?.length).length,
    withSexRefs: params.filter((p) => p.femaleRef || p.maleRef).length,
    pregnancyRefs: params.filter((p) =>
      JSON.stringify(p).toLowerCase().includes('grossesse')
    ).length,
  });
}

const duplicateParamIds = paramIds.filter((id, i, arr) => arr.indexOf(id) !== i);

// Identifiants référencés par les packs (lecture statique du composant)
import { readFileSync } from 'node:fs';
const packsSource = readFileSync(
  new URL('../src/components/packs/PacksView.tsx', import.meta.url),
  'utf8'
);
const packIds = [...packsSource.matchAll(/'(EXM-[A-Z0-9-]+)'/g)].map((m) => m[1]);
const uniquePackIds = [...new Set(packIds)];
const catalogIds = new Set(ALL_EXAMS.map((e) => e.id));
const missingPackIds = uniquePackIds.filter((id) => !catalogIds.has(id));

const report = {
  generatedAt: new Date().toISOString(),
  counts: {
    exams: ALL_EXAMS.length,
    initial: EXAM_CATALOG.length,
    imported: IMPORTED_EXAMS.length,
    parameters: paramIds.length,
    sections: ALL_EXAMS.reduce((n, e) => n + e.sections.length, 0),
    categories: [...new Set(ALL_EXAMS.map((e) => e.category))],
  },
  duplicateExamIds,
  duplicateCodes,
  duplicateParamIds: [...new Set(duplicateParamIds)],
  paramIssues,
  exams: examSummaries,
  packs: {
    referencedIds: uniquePackIds,
    missingIds: missingPackIds,
  },
  categoriesBreakdown: Object.fromEntries(
    [...new Set(ALL_EXAMS.map((e) => e.category))].map((cat) => [
      cat,
      ALL_EXAMS.filter((e) => e.category === cat).length,
    ])
  ),
};

writeFileSync(
  new URL('../audit-catalog.json', import.meta.url),
  JSON.stringify(report, null, 2)
);

console.log('=== CHAPLAB — AUDIT DU CATALOGUE ===');
console.log(`Examens            : ${report.counts.exams} (${report.counts.initial} initiaux + ${report.counts.imported} importés)`);
console.log(`Paramètres         : ${report.counts.parameters}`);
console.log(`Sections           : ${report.counts.sections}`);
console.log(`Catégories         : ${report.counts.categories.join(', ')}`);
console.log('');
console.log('--- Répartition par catégorie ---');
for (const [cat, n] of Object.entries(report.categoriesBreakdown)) {
  console.log(`${pad(cat, 24)} ${n}`);
}
console.log('');
console.log('--- Examens ---');
for (const e of examSummaries) {
  console.log(
    `${pad(e.id, 24)} ${pad(e.category, 16)} ${pad(e.parameters + ' param.', 10)} ` +
      `ageRefs:${pad(e.withAgeRefs, 3)} sexRefs:${pad(e.withSexRefs, 3)} grossesse:${e.pregnancyRefs}`
  );
}
console.log('');
console.log('--- Anomalies ---');
console.log(`IDs d'examen dupliqués   : ${duplicateExamIds.length ? duplicateExamIds.join(', ') : 'aucun'}`);
console.log(`Codes dupliqués          : ${duplicateCodes.length ? duplicateCodes.join(', ') : 'aucun'}`);
console.log(`IDs de paramètre dupliqués: ${report.duplicateParamIds.length ? report.duplicateParamIds.join(', ') : 'aucun'}`);
console.log(`Paramètres à problème    : ${paramIssues.length}`);
for (const p of paramIssues.slice(0, 40)) {
  console.log(`  - ${p.exam} / ${p.param} : ${p.issues.join(' | ')}`);
}
console.log('');
console.log('--- Packs ---');
console.log(`IDs référencés : ${uniquePackIds.length}`);
console.log(`IDs absents du catalogue (${missingPackIds.length}) : ${missingPackIds.join(', ') || 'aucun'}`);
console.log('');
console.log('Rapport JSON écrit dans audit-catalog.json');
