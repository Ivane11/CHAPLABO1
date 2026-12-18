import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { EXAM_CATALOG } from '../src/data/initialData';

const ROOT = new URL('../src', import.meta.url).pathname;
const files: string[] = [];
function walk(dir: string) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
  }
}
walk(ROOT);

const known = new Set(
  EXAM_CATALOG.flatMap((e) => e.sections.flatMap((s) => s.parameters.map((p) => p.id)))
);

// Identifiants « métier » utilisés dans le code (hors ids génériques)
const pattern = /\b(?:NFS_[A-Z0-9_]+|CRP_[A-Z0-9_]+|GE_[A-Z0-9_]+|BU_[A-Z0-9_]+|ELEC_[A-Z0-9_]+|WIDAL_[A-Z0-9_]+|FELIX_[A-Z0-9_]+|HORM_[A-Z0-9_]+|SERO_[A-Z0-9_]+|BIO_[A-Z0-9_]+)\b/g;

const used = new Map<string, Set<string>>();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(pattern)) {
    const id = m[0];
    if (!used.has(id)) used.set(id, new Set());
    used.get(id)!.add(f.replace(ROOT + '/', ''));
  }
}

const missing = [...used.keys()].filter((id) => !known.has(id)).sort();
const unused = [...known].filter((id) => !used.has(id)).sort();

console.log(`Paramètres du catalogue : ${known.size}`);
console.log(`Identifiants utilisés dans le code : ${used.size}`);
console.log(`\n--- Identifiants utilisés dans le code mais ABSENTS du catalogue (${missing.length}) ---`);
for (const id of missing) console.log(`${id}  ← ${[...used.get(id)!].join(', ')}`);
console.log(`\n--- Paramètres du catalogue jamais référencés dans le code (${unused.length}) ---`);
console.log(unused.join(', '));
