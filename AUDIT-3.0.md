# CHAPLAB MEDICAL LIS — RAPPORT D'AUDIT 3.0

**Projet :** évolution CHAPLAB 2.5.0 → 3.0
**Phase :** 1 — Audit complet · 2 — Consolidation des données et formulaires (en cours)
**Date :** 3 novembre 2026 (audit) · 5 novembre 2026 (état Phase 2) · 6 novembre 2026 (lisibilité PDF) · 12 novembre 2026 (NFS sur une page, formulaires allégés) · 15 novembre 2026 (fiches A5, deux par A4) · 11 décembre 2026 (cohérence formulaires ↔ fiches, thèmes, en-tête/pied configurables)
**Périmètre audité :** copie de travail `CHAPLABO1-v3` (issue de `CHAPLABO1`)
**Méthode :** analyse statique du code, audit automatisé du catalogue, build de production, tests unitaires et tests manuels dans le navigateur
**Statut :** audit Phase 1 livré · Phase 2 consolidée et testée · Phase 4 (compte rendu A4/A5, fiches A5 2-up, pagination, lisibilité) livrée · Phase 3 (validation du référentiel par le biologiste) à poursuivre

---

## 1. Résumé exécutif

L'application est **fonctionnelle, compilable et déjà riche** : le parcours patient → dossier → saisie → validation → impression existe, le catalogue compte **17 examens et 54 paramètres**, et la persistance locale IndexedDB fonctionne.

Cependant, l'audit confirme que l'écart avec le cahier des charges 3.0 est **structurel**, pas cosmétique :

| Domaine | État 2.5.0 | Écart 3.0 |
|---|---|---|
| Formulaires de saisie | Un tableau générique (`ResultGrid`) pour tous les examens | Formulaires par discipline, NFS expert, ergonomie clavier, import automate |
| Références biologiques | Plages codées dans les définitions d'examens | Référentiel central, versionné, documenté, avec grossesse et seuils décisionnels |
| Comptes rendus | Rendu A4 heuristique, sans pagination réelle | Moteur documentaire multipage, A4 + double A5, commentaires par examen |
| Données | 6 tables, résultats à plat | 15 tables cibles, relations explicites, audit trail, migrations |
| Sécurité | `admin` / `admin` | Authentification réelle, rôles, chiffrement, journal d'audit |
| Tests | Aucun | Tests unitaires, intégration, migrations, pagination, visuels PDF |

### Constats critiques (à traiter en priorité)

1. **Le référentiel biologique n'est pas structuré** : aucune notion de source, version, méthode, grossesse ou statut de validation. Le moteur ne peut donc pas sélectionner les références d'une femme enceinte.
2. **La NFS est incohérente** : le moteur d'interprétation attend `NFS_NEUT_PCT`, `NFS_NEUT_ABS`, `NFS_LYM_ABS`, `NFS_EOS_PCT`, `NFS_EOS_ABS`, qui **n'existent pas dans le catalogue**. La NFS ne contient que 3 fractions relatives (LYM/MID/GRA) et aucune valeur absolue.
3. **Les packs référencent 5 examens inexistants** (`EXM-GS-RH`, `EXM-SERO-INFECTIEUX`, `EXM-BIO-RENAL`, `EXM-BIO-LIPIDIQUE`, `EXM-IONOGRAMME`). Prescrire un pack peut donc produire un dossier incomplet.
4. **Le double A5 n'existe pas** : l'état `printLayoutMode` n'est jamais transmis au moteur d'impression, et `ReportPDF` ne produit que du A4.
   > **État 3.0 :** le mode « Fiches A5 » impose deux fiches portrait par A4 paysage ; le mode continu A4/A5 reste disponible.
5. **Aucune pagination réelle** : les examens sont regroupés par heuristique, la NFS ne peut pas se couper (`wrap={...NFS ? false}`), il n'y a ni numéro de page ni total.
6. **Aucune traçabilité** : pas de table de validation, pas de journal d'audit, pas de version de résultat ni de référence utilisée.

---

## 2. Méthode et périmètre

### 2.1 Copie de travail
Conformément à la règle « ne pas travailler directement sur l'application de référence », l'audit a été mené sur :

```
/Users/ivane/Downloads/CHAPLAB/CHAPLABO1-v3
```

Copie intégrale de `CHAPLABO1` (code, `.git`, `node_modules`, données), réalisée en clone APFS. L'original n'a pas été modifié.

### 2.2 Vérifications exécutées

| Vérification | Résultat |
|---|---|
| `npm run lint` (`tsc --noEmit`) | ✅ 0 erreur applicative (hors scripts d'audit corrigés) |
| `npm run build` | ✅ build réussi en 3,56 s |
| Taille du bundle | ⚠️ 1 951,51 kB (657,88 kB gzip), chunk unique |
| Démarrage Vite | ✅ port 3100 |
| Connexion `admin` / `admin` | ✅ accès au tableau de bord |
| Ouverture assistant « Nouveau dossier » | ✅ 3 étapes affichées |
| Ouverture modale « Nouveau patient » | ✅ affichée, 14 champs |
| Erreurs console au chargement / navigation | ✅ aucune |
| Audit automatisé du catalogue | ✅ 17 examens, 54 paramètres, 20 sections |
| Tests unitaires | ❌ aucun runner, aucun test |
| Icônes PWA | ❌ fichiers référencés absents de `public/` |

### 2.3 Scripts d'audit ajoutés (dans la copie)

| Fichier | Rôle |
|---|---|
| `scripts/audit.ts` | Inventaire du catalogue, anomalies de références, cohérence des packs |
| `scripts/audit-paramids.ts` | Comparaison des identifiants utilisés dans le code vs présents au catalogue |
| `audit-catalog.json` | Rapport machine généré |

Exécution :

```bash
npx tsx scripts/audit.ts
npx tsx scripts/audit-paramids.ts
```

---

## 3. Inventaire de l'existant

### 3.1 Catalogue biologique

- **17 examens** (15 définis dans `initialData.ts` + 2 importés depuis Access, fusionnés via `...IMPORTED_EXAMS`).
- **54 paramètres**, **20 sections**.
- **6 disciplines** : Hématologie (3), Biochimie (3), Sérologie (7), Parasitologie (1), Microbiologie (1), Hormonologie (2).

| Examen | Code | Paramètres | Réf. par âge | Réf. par sexe | Réf. grossesse |
|---|---|---:|---:|---:|---:|
| NFS | NFS | 12 | 11 | 0 | 0 |
| Goutte épaisse | GE | 5 | 0 | 0 | 0 |
| Électrophorèse Hb | ELEC-HB | 7 | 5 | 0 | 0 |
| Bandelette urinaire | BU | 6 | 0 | 0 | 0 |
| CRP | CRP | 1 | 0 | 0 | 0 |
| Glycémie | GLYC | 1 | 1 | 0 | 0 |
| Urée | UREE | 1 | 1 | 0 | 0 |
| Créatinine | CREAT | 1 | 1 | 0 | 0 |
| Toxoplasmose | TOXO | 2 | 0 | 0 | 0 |
| Rubéole | RUB | 2 | 0 | 0 | 0 |
| Ag HBs | AGHBS | 1 | 0 | 0 | 0 |
| Anti-HBc | AGHBC | 1 | 0 | 0 | 0 |
| Anti-HCV | HCV | 1 | 0 | 0 | 0 |
| Widal & Felix | WIDAL | 9 | 0 | 0 | 0 |
| Groupage ABO-Rh | GSRH | 2 | 0 | 0 | 0 |
| TSH | TSH | 1 | 1 | 0 | 0 |
| Vitamine D | VITD | 1 | 1 | 0 | 0 |

> **Aucune référence de grossesse n'existe**, ni dans les données, ni dans le modèle `Patient`.

### 3.2 Modèle de données actuel (Dexie `ChaplabDB`, version 1)

| Table | Clé | Index |
|---|---|---|
| `patients` | `id` | `nom`, `prenom`, `matricule` |
| `dossiers` | `id` | `patientId`, `statut`, `date` |
| `catalog` | `id` | `category`, `name` |
| `equipments` | `id` | `name` |
| `prescribers` | `id` | `name` |
| `settings` | `id` | — |

Le résultat biologique n'est pas une entité : il est stocké dans `DossierReport.resultats`, un `Record<string, string | number>` qui mélange :

- les valeurs des paramètres (`NFS_HGB`, `GLYC_TAUX`, …) ;
- les commentaires par examen (`COMMENT_<examId>`) ;
- les libellés d'interprétation.

### 3.3 Chaîne d'impression

Trois moteurs coexistent, dont un mort :

| Fichier | Technologie | Utilisé ? | Format |
|---|---|---|---|
| `ReportPDF.tsx` | `@react-pdf/renderer` | ✅ oui | A4 et A5 continus |
| `ReportSheetsPDF.tsx` | `@react-pdf/renderer` | ✅ oui | Fiches A5 portrait, deux par A4 paysage |
| `ReportPrintContent.tsx` | HTML/CSS | ❌ jamais importé | prop `format` ignorée |

`App.tsx` conserve un état `printLayoutMode` (`OFFICIAL_A4` / `ISO_DOUBLE_A5`), désormais transmis à `ReportPrintModal` sous forme de mode initial. Le sélecteur de l'aperçu propose A4, A5 et Fiches A5 ; le bouton « Double A5 » de la cartographie ouvre donc le mode fiches.

### 3.4 Sauvegarde

- Version de sauvegarde : **2.5.0**.
- Format : JSON unique (`patients`, `dossiers`, `settings`, `catalog`, `equipments`, `prescribers`).
- Import : validation structurelle minimale puis transaction atomique multi-tables.
- Les images (logo, signature) sont incluses via `settings.logoUrl` / `signatureUrl` (base64).
- Aucun chiffrement, aucune signature d'intégrité, aucun historique de sauvegardes.

### 3.5 Sécurité et rôles

- Authentification simulée côté client : `admin` / `admin`.
- Aucun contrôle d'accès par vue ou par action.
- Aucun journal d'audit.
- Aucune donnée chiffrée dans IndexedDB.

---

## 4. Constats détaillés

Chaque constat est identifié, localisé et qualifié.

### 4.1 Sévérité **Critique**

#### C-01 — Référentiel de références non structuré et non versionné
**Preuves :** `src/types/index.ts` (`ReferenceRange`, `AgeReference`), `src/data/initialData.ts`, `src/utils/interpretation.ts`.
- Les plages sont embarquées dans chaque `ExamParameter`.
- Champs absents : source, date de publication, version, méthode analytique, type d'échantillon, condition physiologique, trimestre, statut (brouillon/validée/approuvée/retirée), date de validation locale.
- Le moteur ne gère ni grossesse, ni post-partum, ni méthode/automate.
- **Conséquence :** impossible de satisfaire les exigences 3.2 à 3.7 du cahier des charges, notamment la NFS de la femme enceinte.

#### C-02 — Incohérence des identifiants NFS
**Preuves :** `scripts/audit-paramids.ts` ; `src/utils/interpretation.ts` lignes 177-186 ; catalogue NFS.

Identifiants utilisés par le code mais **absents** du catalogue :

```
NFS_NEUT_PCT, NFS_NEUT_ABS, NFS_LYM_ABS, NFS_EOS_PCT, NFS_EOS_ABS
```

Le catalogue NFS ne propose que :

```
NFS_WBC, NFS_RBC, NFS_HGB, NFS_HCT, NFS_MCV, NFS_MCH, NFS_MCHC,
NFS_PLT, NFS_MPV, NFS_LYM_PCT, NFS_MID_PCT, NFS_GRA_PCT
```

- Aucune valeur absolue n'est enregistrée comme paramètre.
- Les neutrophiles, monocytes, éosinophiles et basophiles ne sont pas individualisés (formule 3-part MID/GRA).
- `interpretHematologyNFS` fonctionne partiellement, car `LYM_PCT` existe, mais `NEUT` et `EOS` sont toujours `null`.
- **Conséquence :** la NFS ne peut pas répondre aux exigences 2.4 (série blanche complète, absolus, cohérence des pourcentages).

#### C-03 — Packs incohérents avec le catalogue
**Preuves :** `src/components/packs/PacksView.tsx`, `src/components/wizard/NewDossierWizard.tsx` (`handleApplyPack`).

Identifiants référencés mais absents du catalogue (5) :

```
EXM-GS-RH            (le catalogue utilise EXM-HEMATO-GS-RH)
EXM-SERO-INFECTIEUX  (aucun examen correspondant)
EXM-BIO-RENAL        (aucun bilan rénal groupé)
EXM-BIO-LIPIDIQUE    (aucun bilan lipidique)
EXM-IONOGRAMME       (aucun ionogramme)
```

**Conséquence :** un pack BPN ou métabolique sélectionne des examens fantômes ; `ResultGrid` et l'impression les ignorent silencieusement. Le dossier est incomplet sans avertissement. De plus, `handleFinalSubmit` teste `EXM-BIO-LIPIDIQUE` pour nommer le dossier : branche morte.

#### C-04 — Double A5 non implémenté
**Preuves :** `src/App.tsx` (état `printLayoutMode`), `src/components/print/ReportPrintModal.tsx` (aucune prop `format`), `src/components/print/ReportPDF.tsx` (`<Page size="A4">`).

- Le format choisi dans la cartographie est ignoré.
- `ReportPrintContent` (HTML) n'est importé nulle part.
- **Conséquence :** exigence 4.8 non satisfaite.

> **Résolu en 3.0 :** `ReportPrintModal` accepte `initialMode` et propose A4, A5 continu et Fiches A5. `ReportSheetsPDF` génère deux fiches A5 portrait par A4 paysage, avec trait de découpe, un examen par fiche et colonnes de normes Adultes / Enfants / NNé. Le mode continu A4/A5 est conservé.

#### C-05 — Pagination absente / heuristique
**Preuves :** `ReportPDF.tsx` lignes ~830-860 (`examGroups`), ligne 669 (`wrap={!exam.id.includes('NFS')}`), `ReportPrintContent.tsx` (`pageBreakInside: 'avoid'` sur tout le bloc examen).

- Regroupement manuel par « gros examens » (NFS, ELECTRO, WIDAL) vs autres.
- La NFS ne peut pas se poursuivre sur une page suivante.
- Aucun numéro de page ni nombre total.
- Aucun titre de tableau répété sur les pages de continuation.
- Un commentaire long peut être séparé de son examen.
- **Conséquence :** exigences 4.6 non satisfaites ; risque de contenu coupé pour 10 examens.

#### C-06 — Modèle de données non relationnel
**Preuves :** `src/utils/db.ts`, `src/types/index.ts`.

Absence des tables cibles : `dossierExams`, `examParameters`, `results`, `referenceRanges`, `referenceVersions`, `validations`, `auditLogs`, `methods`, `backups`.

- Résultats et commentaires dans un seul `Record`.
- Aucune version de résultat, aucune référence utilisée stockée avec le résultat.
- **Conséquence :** impossible de conserver la référence/version utilisée lors de la validation (exigence 3.7) ni de tracer une correction (5.4).

#### C-07 — Sécurité insuffisante
**Preuves :** `src/components/auth/LoginView.tsx`.

- Identifiants codés en dur (`admin` / `admin`).
- Aucun rôle, aucune session, aucun chiffrement, aucun audit.
- **Conséquence :** non conforme à l'exigence 7.5 pour un usage clinique réel.

---

### 4.2 Sévérité **Majeure**

#### M-01 — Formulaire de saisie unique et générique
**Preuves :** `src/components/saisie/ResultGrid.tsx`, `NewDossierWizard.tsx` étape 3.
- Un seul tableau pour toutes les disciplines.
- Pas de formulaire dédié NFS, électrophorèse, sérologie, parasitologie, microbiologie, hormonologie.
- Pas de saisie des valeurs absolues ni de contrôle de cohérence des pourcentages.
- Pas de commentaires typés (technique / microscopique / interprétation / conclusion / méthode / limite).
- Pas de navigation Tab/Entrée maîtrisée, pas de collage de séries, pas de duplication, pas de reprise de saisie.
- Zone A incomplète : pas d'heure de prélèvement, pas de technicien responsable, pas de statut par examen.
- Zone B incomplète : pas de grossesse ni d'état physiologique.

#### M-02 — Absence des données de grossesse et de physiologie
**Preuves :** `src/types/index.ts` (`Patient`), `DossierReport`.
- Aucun champ `grossesse`, `trimestre`, `postPartum`, `etatPhysiologique`.
- L'âge est stocké, pas recalculé depuis `dateNaissance`.
- **Conséquence :** le moteur ne peut pas appliquer les références obstétricales (exigence 3.3).

#### M-03 — Seuils critiques génériques et seuils décisionnels confondus
**Preuves :** `src/utils/interpretation.ts` lignes 135-151.
- Critique si `num < min * 0.65` ou `num > max * 1.5`, de façon universelle.
- Seuils NFS codés en dur dans `interpretHematologyNFS` (Hb < 7, PLT < 50, etc.).
- Aucune distinction intervalle de référence / seuil diagnostique / seuil d'alerte (exigence 3.6).

#### M-04 — Workflow de validation incomplet
**Preuves :** `src/components/wizard/NewDossierWizard.tsx` (`statut: 'EN_COURS'`), `ValidationModal.tsx`, `App.tsx`.
- Un nouveau dossier démarre toujours `EN_COURS` ; `BROUILLON` n'est jamais créé.
- `A_VALIDER` n'est jamais positionné automatiquement : le technicien doit ouvrir la modale de validation et choisir lui-même le statut.
- `IMPRIME` n'est jamais positionné : le statut « Remis » du tableau de bord reste toujours à 0.
- Aucune table de validation ; l'historique se limite à `biologisteValidateur` + `dateValidation` dans le dossier.
- Correction après validation non tracée.

#### M-05 — PWA incomplète
**Preuves :** `public/` ne contient que `Doctors-amico.svg` ; `dist/manifest.webmanifest`.
- Icônes déclarées mais absentes : `pwa-192x192.png`, `pwa-512x512.png`, `favicon.ico`, `apple-touch-icon.png`, `masked-icon.svg`.
- `lang: "en"` alors que l'application est en français.
- Pas d'indicateur de connexion.
- Pas de gestion explicite du quota de stockage.
- **Conséquence :** installation PWA dégradée, voire refusée par certains navigateurs.

#### M-06 — Traçabilité et audit absents
- Aucun journal des créations, modifications, validations, impressions, exports, restaurations.
- Aucune conservation de l'ancienne valeur lors d'une correction.

#### M-07 — Sauvegarde automatique risquée et sans retour utilisateur
**Preuves :** `src/App.tsx` lignes 92-107, `src/utils/storage.ts`.
- À chaque modification d'état, la table entière est `clear()` puis `bulkAdd()`.
- Aucune temporisation (debounce), aucun indicateur « enregistré ».
- Risque de course entre deux effets (patients/dossiers) et de perte si l'onglet se ferme pendant l'écriture.
- Aucune vérification de quota.

#### M-08 — Commentaires non structurés
- Stockés dans `resultats['COMMENT_<examId>']`, au même niveau que les mesures.
- Non typés.
- Sur le compte rendu HTML, le libellé affiche la **catégorie** (`Commentaire Hématologie`) et non le nom de l'examen.
- Sur le PDF, le commentaire est bien rattaché à l'examen.

#### M-09 — Interprétations codées en dur
**Preuves :** `interpretElectroHb`, `interpretWidal`, `interpretHematologyNFS`.
- Conseils cliniques et conseils génétiques intégrés au code, sans source, version ni validation.
- Risque de divergence avec les procédures du laboratoire.
- **Conséquence :** les interprétations devraient être des données versionnées, pas du texte figé.

#### M-10 — Aucun test, aucune CI
- Pas de Vitest/Jest/Playwright.
- `npm run lint` = `tsc --noEmit` uniquement.
- Aucun test de migration, de calcul, de référence ni de pagination.

---

### 4.3 Sévérité **Mineure**

| ID | Constat | Preuve |
|---|---|---|
| m-01 | `ReportPrintContent` est du code mort | jamais importé |
| m-02 | `printFormatDefault` jamais lu | `types/index.ts` |
| m-03 | Le pied de page PDF ne contient pas le nom du biologiste ni de numéro de page | `ReportPDF.tsx` `renderFooter` |
| m-04 | Mentions « ISO 15189 » affichées sans certification vérifiée | `LandingPageView`, `Header`, `BrandLogo`, `AnatomyView`, `ValidationModal` |
| m-05 | « Validé électroniquement ✓ » affiché sans mécanisme réel | `ReportPrintContent.tsx:385` |
| m-06 | Le bandeau PDF n'affiche pas la mention ISO (retirée), mais le HTML l'affiche encore | divergence des deux moteurs |
| m-07 | Avertissement Vite : `__dirname` dans `vite.config.ts` | build |
| m-08 | Bundle unique de 1,95 Mo, pas de code splitting | build |
| m-09 | `bun.lock` et `package-lock.json` coexistent | racine |
| m-10 | Modales avec retour anticipé avant les Hooks (`if (!isOpen) return null`) | `ValidationModal`, `NewPatientModal`, `NewDossierWizard`, `DossierDetailModal` |
| m-11 | Pas d'ErrorBoundary React | `App.tsx` |
| m-12 | Métadonnée `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` sans usage Gemini | `metadata.json` |
| m-13 | Aucune indication de connexion réseau | PWA |
| m-14 | `ReportPrintModal` capture le SVG via un `setTimeout` récursif non annulé | `ReportPrintModal.tsx` |
| m-15 | Aucun contrôle de cohérence des pourcentages de la formule leucocytaire | `NewDossierWizard.tsx` |

> **Note sur m-10 :** ces retours anticipés précèdent des `useState`. Ils n'ont pas provoqué d'erreur lors des tests manuels sous React 19.0.1, mais ils violent les règles des Hooks et doivent être corrigés par précaution (déplacer le retour après les Hooks ou conditionner le montage côté parent).

---

## 5. Matrice de conformité au cahier des charges

| Exigence | État | Commentaire |
|---|---|---|
| 2.1 Formulaires par type d'examen | ❌ | Tableau générique |
| 2.2 Zones A/B/C | ⚠️ partiel | Zone C existe, A/B incomplètes |
| 2.3 Formulaires par discipline | ❌ | Aucun formulaire dédié |
| 2.4 NFS expert | ❌ | Paramètres et calculs incomplets |
| 2.5 Ergonomie / productivité | ❌ | Pas de raccourcis, collage, reprise, aperçu intégré |
| 3.1 Référentiel centralisé | ❌ | Données embarquées |
| 3.2 Critères de sélection | ⚠️ partiel | Âge + sexe seulement |
| 3.3 Références grossesse | ❌ | Aucune |
| 3.4 Sources et qualité | ❌ | Aucune source/version |
| 3.5 Priorité de sélection | ⚠️ partiel | Âge > sexe > général |
| 3.6 Seuils vs références | ❌ | Seuils critiques génériques |
| 3.7 Administration des références | ❌ | Aucune interface |
| 4.1 Moteur documentaire | ⚠️ partiel | PDF A4 existant |
| 4.2 En-tête officiel | ⚠️ partiel | Logo conditionnel, pas de zone documentaire |
| 4.3 Identité patient | ✅ | Présente |
| 4.4 Tableau des résultats | ✅ | Présent et lisible |
| 4.5 Commentaires par examen | ⚠️ partiel | Rattachés, non typés, libellé incorrect |
| 4.6 Pagination multipage | ❌ | Heuristique, pas de numéros |
| 4.7 Pied de page | ⚠️ partiel | Ni page, ni nom du biologiste dans le PDF |
| 4.8 A4 + double A5 | ❌ | A5 absent |
| 4.9 Architecture documentaire | ❌ | Deux moteurs, composants monolithiques |

> **État 3.0 :** les exigences 4.1 à 4.9 sont désormais couvertes par `ReportPDF` (A4/A5 continus) et `ReportSheetsPDF` (fiches A5 2-up), avec en-tête minimal, identité patient, tableaux, commentaires par examen, pagination et pied de page. Les exigences 3.x restent dépendantes de la validation du référentiel par le biologiste (plages `DRAFT`).
| 5.2 Modèle cible | ❌ | 6 tables au lieu de 15 |
| 5.3 Relations | ⚠️ partiel | `patientId` / `examensInclus` seulement |
| 5.4 Audit trail | ❌ | Aucun |
| 5.5 Migrations Dexie | ❌ | Version 1 unique |
| 6.1–6.4 Design system / dashboard / navigation | ⚠️ partiel | Interface existante riche mais sans design system unifié |
| 7.1–7.2 PWA | ⚠️ partiel | Service Worker OK, icônes manquantes |
| 7.3 Compatibilité | ⚠️ non testé | Aucun test multi-navigateurs |
| 7.4 Stockage / sauvegarde | ⚠️ partiel | JSON OK, intégrité/chiffrement absents |
| 7.5 Sécurité | ❌ | admin/admin |
| 8 Architecture cible | ❌ | Pas de `services/`, `engines/`, `database/` |
| 10 Tests de recette | ❌ | Aucun test automatisé |

---

## 6. Plan de migration recommandé

### 6.1 Principe
Migration **incrémentale et réversible**, pas de « big bang ». On conserve les tables actuelles et on ajoute les nouvelles. Les données 2.5.0 restent lisibles pendant toute la transition.

### 6.2 Schéma Dexie cible (version 2)

```ts
// database/schema.ts
this.version(2).stores({
  // ── Existant conservé ──────────────────────────────
  patients:        'id, nom, prenom, dateNaissance, telephone',
  dossiers:        'id, patientId, statut, date',
  catalog:         'id, code, category, name',
  equipments:      'id, name',
  prescribers:     'id, name',
  settings:        'id',

  // ── Nouvelles tables ────────────────────────────────
  dossierExams:    'id, dossierId, examId, statut',
  examParameters:  'id, examId, code, type',
  results:         'id, dossierExamId, parameterId, status',
  referenceRanges: 'id, parameterId, status, method, sampleType',
  referenceVersions:'id, referenceSetId, version, approvedAt',
  validations:     'id, dossierId, dossierExamId, validatedAt, biologistId',
  auditLogs:       'id, entity, entityId, action, createdAt',
  methods:         'id, code, name, equipmentId',
  backups:         'id, createdAt, size, checksum',
});
```

### 6.3 Étapes de migration

1. **Sauvegarde obligatoire** de la base 2.5.0 avant toute écriture.
2. Créer la version 2 Dexie **sans supprimer** les tables existantes.
3. Backfill :
   - `dossierExams` à partir de `dossiers.examensInclus` ;
   - `examParameters` à partir de `catalog[].sections[].parameters` ;
   - `results` à partir de `dossiers.resultats` (valeurs mesurées uniquement) ;
   - commentaires extraits de `COMMENT_<examId>` vers une table dédiée ou un champ `results.comment`.
4. Écrire `referenceRanges` à partir des `ageReferences` existantes, avec `status: 'draft'`, `source: 'héritage 2.5.0'`, `version: 1`.
5. Conserver une **couche de compatibilité** de lecture : si `results` est vide, lire `dossiers.resultats`.
6. Migrer les packs vers les identifiants réels.
7. Vérifier l'intégrité post-migration (comptages, échantillon de résultats, sommes).
8. Produire un rapport de migration horodaté.

### 6.4 Compatibilité des sauvegardes
- L'import 2.5.0 doit rester fonctionnel : accepter `version <= 2.5.0`, valider, puis exécuter la migration en mémoire avant écriture.
- Ajouter un champ `schemaVersion` et un `checksum` (SHA-256) dans les nouvelles sauvegardes.

### 6.5 Harmonisation des identifiants
Décision proposée :

| Référence actuelle du pack | Identifiant cible |
|---|---|
| `EXM-GS-RH` | `EXM-HEMATO-GS-RH` (alias accepté) |
| `EXM-BIO-RENAL` | créer un examen groupé « Bilan rénal » (urée + créatinine + DFG) |
| `EXM-BIO-LIPIDIQUE` | créer « Bilan lipidique » (cholestérol total, HDL, LDL, triglycérides) |
| `EXM-IONOGRAMME` | créer « Ionogramme sanguin » (Na, K, Cl, bicarbonates) |
| `EXM-SERO-INFECTIEUX` | créer un groupage sérologique prénatal (toxo, rubéole, syphilis, Ag HBs, HCV, VIH) |

> Ces créations doivent être **validées par le biologiste** avant intégration : prix, paramètres, unités et références.

---

## 7. Découpage recommandé des phases suivantes

| Phase | Contenu | Dépendances | Livrable |
|---|---|---|---|
| **2** | Moteur de formulaires dynamiques + NFS expert + calculs + contrôles | Audit | Formulaires modernisés |
| **3** | Référentiel + moteur de sélection + administration | Modèle de données | Référentiel traçable |
| **4** | Moteur documentaire + pagination + A4/A5 | Référentiel (références affichées) | Comptes rendus pro |
| **5** | Schéma cible + migrations + audit trail + sauvegardes | Phases 2–4 | Base consolidée |
| **6** | Design system + dashboard + navigation | Phase 2 | UI 3.0 |
| **7** | PWA + sécurité + tests de régression | Toutes | Version stable |

### Ordre technique conseillé (dépendances réelles)
1. Corriger le modèle de données (Phase 5 partielle) **avant** le moteur de références.
2. Corriger les identifiants NFS et packs (Phase 5) **avant** les formulaires experts.
3. Construire le moteur de références **avant** l'impression (qui doit afficher la référence appliquée).
4. Le design system peut avancer en parallèle.

> Le découpage du cahier des charges (2 → 3 → 4 → 5) est conservé, mais les corrections de données doivent précéder les formulaires.

---

## 8. Plan de tests à mettre en place

### 8.1 Outillage proposé
- **Vitest** pour les unitaires (calculs, références, pagination).
- **fake-indexeddb** pour les tests Dexie et migrations.
- **Playwright** pour les parcours et les tests visuels PDF.
- **ESLint** + `tsc --noEmit` en CI.

### 8.2 Tests prioritaires
1. Calcul des valeurs absolues (WBC × % / 100) et cohérence des pourcentages.
2. Sélection de référence : âge, sexe, grossesse T1/T2/T3, post-partum.
3. Absence de référence → statut `UNDEFINED`, jamais `NORMAL`.
4. Seuils critiques par paramètre.
5. Migration 2.5.0 → 3.0 : aucun résultat perdu, comptages identiques.
6. Pagination : 1, 5, 10 examens ; commentaires longs ; NFS multi-pages.
7. A4 et double A5 : aucun chevauchement, numéros de page corrects.
8. Import/export JSON : aller-retour sans perte, checksum.
9. Restauration d'une sauvegarde 2.5.0.
10. Fonctionnement hors ligne après installation.

---

## 9. Risques et points de vigilance

| Risque | Impact | Mitigation |
|---|---|---|
| Migration de données | Perte de résultats | Sauvegarde obligatoire + transaction + test de restauration |
| Références inventées | Erreur clinique | Validation biologiste obligatoire, statut `draft` par défaut |
| Identifiants NFS divergents | Interprétation fausse | Corriger le catalogue avant le moteur |
| Pagination heuristique | Compte rendu incomplet | Moteur de mesure + tests visuels |
| Bundle 1,95 Mo | Lenteur au premier chargement | Code splitting, import dynamique du PDF |
| Absence de tests | Régressions silencieuses | CI + tests dès la Phase 2 |
| `admin/admin` | Accès non contrôlé | Authentification réelle en Phase 7 |

---

## 10. Conclusion

La base existante est **exploitable et non à jeter** : le parcours métier, le catalogue, l'IndexedDB et le rendu PDF constituent un socle solide. Les écarts 3.0 portent principalement sur :

1. **la structure des données** (références, résultats, validations, audit) ;
2. **la cohérence du catalogue** (NFS, packs, examens manquants) ;
3. **les formulaires spécialisés** ;
4. **le moteur documentaire multipage** ;
5. **la sécurité et les tests**.

Aucune fonctionnalité existante ne doit être supprimée. Les corrections de données (NFS, packs, schéma) doivent précéder les refontes d'interface pour éviter de construire sur des fondations incohérentes.

**Prochaine étape proposée :** Phase 3 — validation du référentiel par le biologiste (sources, plages de grossesse/post-partum, examens manquants), puis Phase 5 (sécurité des données, audit trail, corrections après validation).

---

## 11. État d'avancement Phase 2 (5 novembre 2026)

Cette section documente ce qui a réellement été livré et testé dans la copie `CHAPLABO1-v3`. Elle ne remplace pas l'audit Phase 1 : elle en suit le plan et signale les écarts restants.

### 11.1 Modèle de données relationnel (Dexie v2)

La migration est **additive**. Les six tables 2.5.0 (`patients`, `dossiers`, `catalog`, `equipments`, `prescribers`, `settings`) restent la source de vérité ; aucune donnée existante n'est supprimée ni réécrite.

Neuf tables 3.0 ont été ajoutées :

| Table | Rôle |
|---|---|
| `dossierExams` | Instance d'un examen dans un dossier (statut, automate, commentaires) |
| `examParameters` | Paramètres dénormalisés par examen, pour un référentiel indépendant du catalogue |
| `results` | Résultats structurés par dossier, examen et paramètre |
| `referenceRanges` | Plages de référence contextualisées (âge, sexe, grossesse, méthode, statut) |
| `referenceVersions` | Versions du référentiel, avec approbation biologiste |
| `validations` | Validation horodatée par dossier ou par examen |
| `auditLogs` | Journal des actions sensibles |
| `methods` | Méthodes et automates associés |
| `backups` | Métadonnées des sauvegardes |

Le miroir est reconstruit par `syncAll()` (`src/database/sync.ts`) au démarrage et après chaque import. Les sauvegardes 2.5.0, dépourvues de tables relationnelles, sont donc importables : les tables 3.0 sont vidées puis reconstruites depuis les tables historiques.

### 11.2 Référentiel et interprétation

- `src/engines/reference/selector.ts` sélectionne la référence selon l'âge, le sexe, la grossesse et le trimestre, le post-partum, la méthode et le type de prélèvement. Les plages `DRAFT` et `RETIRED` sont exclues.
- Une valeur sans référence applicable n'est **jamais** classée normale : statut `UNDEFINED`.
- `src/utils/interpretation.ts` gère désormais les références qualitatives sous forme de listes (« A, B, AB ou O », « Positif ou Négatif ») au lieu d'une comparaison textuelle stricte.
- Le profil d'électrophorèse (`ELEC_PROFIL`) est interprété par `interpretElectroHb` : `AA` → normal, `AS`/`AC` → à surveiller, `SS`/`SC` → critique.
- Un Rhésus `Faible (Du)` est signalé « à confirmer », pas comme une anomalie critique.
- Les références de grossesse et de post-partum sont **prêtes techniquement** mais aucune plage obstétricale n'a été inventée : elles restent à fournir et à valider par le biologiste.

### 11.3 Formulaires spécialisés

Le dispatcher `src/components/forms/ExamResultForm.tsx` remplace le tableau générique pour les disciplines suivantes :

| Formulaire | Examens couverts |
|---|---|
| `NfsForm.tsx` | NFS : séries rouge, blanche et plaquettaire, absolus calculés, cohérence, commentaires |
| `HematologyForm.tsx` | Hématologie hors NFS (groupe sanguin, électrophorèse) |
| `QuantitativeExamForm.tsx` | Biochimie et hormonologie |
| `SerologyForm.tsx` | Sérologies |
| `ParasitologyForm.tsx` | Parasitologie |
| `MicrobiologyForm.tsx` | Microbiologie et bandelette urinaire |

Primitives partagées : `ExamFormFrame.tsx`, `ResultEntryTable.tsx`, `ExamCommentField.tsx`, `types.ts`. Le même composant sert à la saisie et à la lecture seule dans `DossierDetailModal`.

Les commentaires sont **rattachés à leur examen** et jamais regroupés. Les nouveaux commentaires utilisent une clé unique `COMMENT_UNIQUE_<examId>`, affichée par un seul champ par examen. Les anciennes clés `COMMENT_`, `COMMENT_TECH_`, `COMMENT_INTERP_`, `COMMENT_CONCLUSION_`, `COMMENT_METHOD_`, `COMMENT_LIMIT_`, `COMMENT_MICRO_` restent stockées et sont fusionnées à l'affichage et dans le PDF par `getExamCommentText` ; aucun commentaire historique n'est perdu. Un champ unique volontairement vidé prime sur les anciens commentaires, pour que l'effacement soit effectif.

### 11.4 NFS et catalogue

- NFS enrichie : formule 5 parties, valeurs absolues (`NEUT_ABS`, `LYM_ABS`, `MONO_ABS`, `EOS_ABS`, `BASO_ABS`), `RDW`, `PDW`.
- `MID%` et `GRA%` conservés avec `legacy: true` pour ne pas casser les dossiers 2.5.0.
- Le formulaire simplifié et les comptes rendus ne montrent que les **11 lignes du modèle**. En 3-part, la ligne « Monocytes » reprend `MID%` et sa plage 1,7–9,3 ; en 5-part, la ligne « Granulocytes » reprend `NEUT%` et sa plage 42,2–75,2. Les clés natives restent seules écrites en base.
- Le catalogue conserve `RDW`, `PDW` et `VPM` pour les dossiers historiques ; ces paramètres ne font pas partie des 11 lignes du formulaire simplifié et ne sont plus imprimés.
- La formule leucocytaire dépend de l'automate : 3-part (LYM / MID / GRA) pour le Mindray BC-30S, 5-part par défaut sans automate. Les paramètres non applicables restent stockés mais ne sont ni saisis ni imprimés.
- Dans la saisie, chaque ligne NFS indique son origine (`Mesuré`, `Dérivé automate`, `Calculé CHAPLAB`). Cette mention n'est plus imprimée sur le compte rendu. Les alertes de cohérence sont des avertissements non bloquants.
- Les 11 lignes imprimées portent les plages du modèle papier du laboratoire. Les plages universelles — plaquettes 150–400, granulocytes 42,2–75,2 %, lymphocytes 20,5–51,1 %, monocytes 1,7–9,3 % — sont fusionnées sur les trois colonnes d'âge, comme sur le modèle.
- Les identifiants de packs ont été réalignés sur le catalogue réel (`EXM-HEMATO-GS-RH`, sérologies existantes, urée/créatinine). L'audit automatisé ne trouve plus aucun identifiant absent.
- Les examens absents du catalogue (bilan rénal groupé, bilan lipidique, ionogramme, sérologie prénatale groupée) n'ont pas été inventés : ils restent signalés « à valider ».

### 11.5 Sauvegardes, import et audit

- Export 3.0 : `version: "3.0.0"`, `schemaVersion: 2`, tables historiques + tables relationnelles.
- Import 2.5.0 testé : 1 patient, 1 dossier, 2 examens miroir, 9 résultats, 120 plages de référence, 65 paramètres ; commentaires conservés ; aucun orphelin.
- Import 3.0 testé : même résultat, miroir reconstruit.
- Fichier JSON invalide rejeté sans perte de données.
- Les tables relationnelles sont systématiquement vidées avant restauration pour éviter les orphelins d'un import antérieur.
- Actions sensibles journalisées dans `auditLogs` (création patient/dossier, validation, import/export, réinitialisation).

### 11.6 Interface et mentions réglementaires

- Assistant de création de dossier : heure de prélèvement, technicien, statut, brouillon local auto-sauvegardé, métadonnées transmises aux formulaires.
- Garde-fou ajouté quand la base ne contient aucun patient : le mode « Nouveau Patient » est sélectionné par défaut, le bouton « Patient Existant » est désactivé et un message explicite remplace le crash `Cannot read properties of undefined (reading 'nom')`.
- Les mentions ISO 15189, certification, signature électronique et accréditation non réellement acquises ont été retirées de tous les composants. Les libellés neutres (« Validation », « Biologie Médicale », « Traçabilité », « Validation horodatée ») sont utilisés à la place.

### 11.7 Vérifications exécutées

| Vérification | Résultat |
|---|---|
| `npm run lint` (`tsc --noEmit`) | 0 erreur |
| `npm test` | 10 fichiers, 66 tests réussis |
| `npm run build` | réussi, PWA générée (bundle ≈ 2 Mo) |
| Test navigateur NFS | absolus calculés, statuts, cohérence, persistance `calculated: true` |
| Test navigateur multi-examens | 10 examens, commentaires par examen, interprétation Widal |
| Test navigateur GS-RH + électrophorèse | profil AS, courbe, interprétation, groupe A positif, statuts corrigés |
| Test PDF A4/A5 | dossier de pagination : 3 pages A4 et 4 pages A5, flux continu, blocs insécables, commentaires rattachés et ordonnés par examen |
| Test PDF A5 | dimensions 419,53 × 595,28 pt, pagination `Page X / Y` sur chaque page, aucun contenu perdu |
| Test PDF NFS 3-part | les 11 lignes NFS du modèle tiennent sur la première page en A4 et en A5 ; la ligne Monocytes y reprend MID% ; en A4, le commentaire NFS reste sur la même page |
| Test PDF automatisé | les 11 lignes NFS du modèle sont présentes en profil 5-part, aucun paramètre hors modèle n'est imprimé, commentaires uniques, valeur sans référence jamais normale |
| Test fiches A5 (2 par A4) | A4 paysage 841,89 × 595,28 pt, deux fiches A5 portrait par feuille, en-tête minimal, codes patient/dossier, tableau `Paramètres / Résultats / Valeurs normales` et colonnes Adultes / Enfants / NNé |
| Test fiche NFS 5-part | les 11 lignes du modèle NFS, les commentaires et les normes d'âge tiennent sur une seule fiche A5 ; aucun paramètre hors modèle ne déborde sur une autre fiche |
| Test fiche NFS 3-part | les 11 lignes du modèle tiennent sur une seule fiche A5, Monocytes compris grâce au mapping MID% ; les paramètres hors modèle restent absents |
| Test colonnes d'âge | sélection âge/sexe, plage la plus spécifique (0 an+ vs 18 ans+), valeur attendue qualitative, absence de norme inventée, référence active vide pendant une grossesse non documentée |
| Test navigateur référentiel | 120 plages chargées, toutes `DRAFT`, validation refusée sans source et population documentées |
| Test import/export | 2.5.0 et 3.0 réussis, fichier invalide rejeté, 0 orphelin |

Tests unitaires : `tests/hematology.test.ts`, `interpretation.test.ts`, `migration.test.ts`, `reference-administration.test.ts`, `reference-selector.test.ts`, `exam-comments.test.ts`, `widal-nfs.test.ts`, `fiche-references.test.ts`, `nfs-print.test.ts`, `pdf-report.test.ts`.

### 11.8 Limites connues à ce stade

1. **Pagination PDF** : deux modes coexistent. Le mode continu A4/A5 conserve le flux insécable et produit, pour le dossier de référence, 3 pages A4 et 4 pages A5 ; la numération NFS 3-part comme 5-part tient sur une seule page grâce à sa grille compacte. Le mode **Fiches A5 (2 par A4)** impose en revanche deux fiches A5 portrait par feuille A4 paysage, avec trait de découpe : chaque examen reste sur une seule fiche, NFS 5-part incluse, et l'ancien mode continu reste disponible. L'imposition 2-up n'est donc plus laissée au pilote dans ce mode ; elle est générée par l'application.
2. **Référentiel non validé** : les plages existantes proviennent du catalogue 2.5.0 ; elles n'ont pas encore reçu de validation biologiste traçable. Les références de grossesse/post-partum sont absentes.
3. **Examens manquants** : bilan rénal groupé, bilan lipidique, ionogramme et sérologie prénatale groupée attendent une décision et des références validées.
4. **Authentification** : `admin/admin` reste un accès de démonstration, sans rôles ni mots de passe stockés de façon sûre (Phase 7).
5. **Hors ligne** : la PWA est générée, mais un test complet de coupure réseau et de rechargement n'a pas encore été exécuté.
6. **Taille du bundle** : ≈ 2 Mo, à optimiser (découpage, chargement différé des formulaires et du moteur PDF).
7. **Code mort** : `ReportPrintContent.tsx` n'est plus utilisé ; `ReportPDF.tsx` est le rendu réel. Le fichier peut être supprimé après confirmation.

### 11.9 Compte rendu et pagination (Phase 4)

Le moteur documentaire a été repris pour supprimer les sauts de page forcés par examen :

- tous les examens s'écoulent dans une seule page `wrap` ; react-pdf crée les pages suivantes et répète l'en-tête et le pied de page ;
- la NFS est rendue dans une grille continue à quatre colonnes, avec séparateurs verticaux, lignes fines et bandeaux de section : les sections sont de simples lignes, sans répétition de l'en-tête de colonnes. L'impression est limitée aux **11 lignes du modèle du laboratoire** (globules blancs, globules rouges, hémoglobine, hématocrite, VGM, TCMH, CCMH, plaquettes, granulocytes, lymphocytes, monocytes) ; les autres paramètres restent stockés mais ne sont ni saisis ni imprimés. La colonne « Origine » a été retirée : le tableau ne contient que le paramètre, le résultat, l'unité et l'intervalle. En profil 3-part (BC-30S), la ligne Monocytes reprend MID% ; en 5-part, la ligne Granulocytes reprend NEUT%. Les 11 lignes tiennent sur une seule page en A4 et en A5, et en A4 le commentaire NFS reste sur la même page ;
- aucun badge de statut n'est imprimé, pour aucun examen : la valeur hors intervalle reste colorée (rouge si élevée, orange si basse) et l'intervalle de référence est toujours affiché. Le formulaire de saisie conserve ses indications, mais le document remis au patient reste sobre ;
- le profil de formule de l'automate filtre l'affichage : un automate 3-part ne fait pas imprimer les paramètres 5-part, qui restent stockés en base ;
- chaque autre examen est rendu dans une seule grille, avec un maximum de 16 lignes par tableau en A4 et 12 en A5. Le découpage défensif ne s'active que pour un examen futur plus long, avec répétition de l'en-tête de colonnes ;
- l’en-tête d’un examen et son premier tableau sont solidaires : un titre d’examen ne peut plus rester seul en bas de page ;
- les tableaux, commentaires typés, paramètres texte longs, courbes et blocs d'interprétation sont insécables ; seuls les contenus exceptionnellement longs (plus de 2 000 caractères) peuvent se poursuivre sur la page suivante ;
- le pied de page rappelle le dossier, le patient, la date d'édition et la pagination `Page X / Y` sur chaque page ;
- le sélecteur A4/A5 de l'aperçu produit un PDF au format réel A5 (419,53 × 595,28 pt), sans mise à l'échelle frauduleuse ; dans le mode continu A5, l'impression de deux A5 par feuille A4 reste une option du pilote d'impression.

#### Fiches de résultats A5 (2 par A4)

Le troisième mode de l'aperçu, « Fiches A5 », répond au besoin de gestion manuelle des pages :

- une feuille A4 paysage (841,89 × 595,28 pt) contient deux fiches A5 portrait (419,53 × 595,28 pt) séparées par un trait de découpe pointillé et des repères de coupe ;
- chaque examen occupe une fiche autonome. Aucun examen n'est réparti sur deux fiches : la NFS 3-part comme la NFS 5-part tiennent sur une seule fiche, avec leurs commentaires. La NFS imprimée est réduite aux 11 lignes du modèle ; le mode densifie les lignes au-delà de 18 paramètres au lieu de créer une seconde page ;
- l'en-tête est minimal : nom du laboratoire et du centre, logo lorsqu'il est configuré, adresse, téléphone, e-mail, site, numéro d'agrément, code patient et numéro de dossier. Le titre, la ligne patient, l'examen, l'automate et le type d'échantillon suivent ;
- l'en-tête d'examen est un bandeau clair, souligné par la couleur de catégorie, sans aplat coloré ni badge ;
- le tableau reprend exactement `Paramètres | Résultats | Valeurs normales`, avec trois sous-colonnes `Adultes | Enfants | NNé`. La colonne correspondant à l'âge du patient est surlignée. Une référence générale utilisée faute de plage pédiatrique est marquée d'un astérisque et expliquée sous le tableau ; une absence de plage affiche « — », jamais une valeur inventée ;
- la sélection des plages privilégie la plus spécifique : face à `0 ans et plus` et `18 ans et plus`, l'adulte reçoit la seconde ; face à `18–65 ans` et `65 ans et plus`, le patient de 65 ans reçoit la seconde. Cette règle est appliquée à l'interprétation et aux colonnes d'âge ;
- aucun badge de statut n'est imprimé : la valeur hors intervalle est colorée, et les commentaires et interprétations sont présentés dans des encadrés neutres. Le Widal conserve sa mention sans conclusion diagnostique automatique ; l'électrophorèse conserve sa courbe et son interprétation ; les observations générales du dossier, si elles existent, reçoivent une fiche dédiée ;
- le pied de chaque fiche rappelle le dossier, le patient, la date d'édition, la mention de confidentialité, le nom du biologiste et `Fiche X / Y`.

Le composant `ReportSheetsPDF.tsx` est indépendant du compte rendu continu `ReportPDF.tsx`, qui reste inchangé pour les modes A4 et A5. Les colonnes d'âge sont calculées par `ficheReferences.ts` et la sélection de la plage la plus spécifique par `ageReferences.ts`.

La lisibilité de l'impression a été renforcée sans changer la structure documentaire :

- présentation « patient » : en-tête aéré, titre centré dans un cadre fin, bloc patient clair, en-tête d'examen souligné par la couleur de catégorie ;
- tableaux à quatre colonnes avec séparateurs verticaux, lignes fines, en-tête gris discret et fond alterné très léger ;
- corps de texte A4 9,5 pt / A5 8,5 pt ; paramètres 8,8 / 7,2 pt, valeurs 9,5 / 7,6 pt, références et unités 7,8 / 6,5 pt ;
- commentaires et interprétations dans des encadrés neutres, sans aplat jaune/rouge ;
- courbe d'électrophorèse agrandie à 240 pt de haut en A4 et 190 pt en A5, avec axes à 16 px, libellés de pics à 18 px, légende à 14–15 px et traits épaissis (1,5 à 2 px).

L'évaluation des valeurs du PDF réutilise désormais `evaluateParameterValue` et `getEffectiveReference` :

- une valeur sans référence applicable n'est jamais présentée comme normale ; aucun badge « Normal » n'est imprimé ;
- les listes qualitatives (groupes ABO, Rhésus) sont reconnues ;
- le profil d'électrophorèse AS est signalé « AS » et non normalisé en AA ;
- les fractions d'électrophorèse affichent la plage du profil réellement sélectionné.

Le test `tests/pdf-report.test.ts` vérifie les dimensions A4/A5, la présence des 11 lignes NFS du modèle en profils 5-part et 3-part (Monocytes alimentés par MID%), l'absence des paramètres hors modèle, la tenue des 11 lignes NFS 3-part sur la première page en A4 et A5, l'unicité et l'ordre des commentaires, l'absence d'emoji non supporté et le statut « Non interprété » d'une valeur sans référence. Il vérifie aussi le mode fiches : deux fiches A5 par A4 paysage, en-tête et codes patient/dossier, colonnes Adultes/Enfants/NNé, NFS 3-part et 5-part sur une seule fiche, et gestion d'un nombre impair de fiches. `tests/fiche-references.test.ts` couvre la sélection des normes par âge et sexe, la plage la plus spécifique, l'astérisque de référence générale et l'absence de norme pendant une grossesse non documentée. Les rendus A4, A5 et fiches sont générés séquentiellement, car `@react-pdf/renderer` partage un état de polices global ; l'extracteur accepte aussi les tableaux de flux `/Contents` pour éviter un faux négatif sur une page vide.

### 11.10 Cohérence des formulaires et personnalisation du bulletin (11 décembre 2026)

Ce lot corrige les écarts entre la saisie, l'onglet « Saisie & Résultats » du profil patient et les trois modes d'impression :

- **NFS identique partout.** L'onglet « Saisie & Résultats » itère désormais les mêmes 11 lignes que `NfsForm` et le modèle papier, réparties en « Numération » (8 lignes) et « Formule leucocytaire » (3 lignes). Le mapping MID% → Monocytes en 3-part et NEUT% → Granulocytes en 5-part est appliqué à l'affichage, à la saisie et à l'impression ; les valeurs restent stockées dans leur clé native et les paramètres hors modèle ne sont plus affichés. Les valeurs absolues continuent d'être recalculées, jamais saisies comme des mesures.
- **Palette de formulaires partagée.** `src/components/forms/examTheme.ts` centralise les thèmes doux : NFS rouge, goutte épaisse et parasitologies violettes, CRP moka sable, glycémie turquoise, biochimie verte, sérologie bleue, hormonologie rose, microbiologie cyan, hémostase indigo. L'assistant de dossier, la modale de dossier, le profil patient et `ExamResultForm` utilisent la même source ; les encadrements orange saturés ont disparu. La CRP a été déplacée de l'ambre vif vers un moka sable, dont le contraste reste lisible sans fatiguer sur les tableaux de saisie. L'onglet actif et l'en-tête du tableau reprennent l'accent de l'examen.
- **Commentaires solidaires de leur tableau en A5.** Les examens courts (glycémie, goutte épaisse, CRP, Widal) placent désormais le tableau, la mention et le commentaire dans le même bloc insécable : un commentaire ne peut plus se retrouver seul en haut de la page suivante, séparé de ses résultats. La mention Widal reste sous son tableau, comme les autres encadrés d'interprétation, mais dans ce même bloc ; elle ne peut plus être orpheline. L'électrophorèse reste exclue de cette règle, sa courbe et son interprétation pouvant occuper une page entière. Vérifié sur le dossier `DOS-261211-001` : A5 en 3 pages, chaque commentaire sous son examen ; A4 en 2 pages ; fiches A5 en 3 feuilles pour 5 examens.
- **Widal complet.** Les six réactions TO, TH, AO, AH, BO et BH sont des paramètres actifs : elles apparaissent dans le formulaire et sur le compte rendu, même non renseignées (`—`). La mention imprimée est commune aux trois formats et l'interprétation automatique reste désactivée. Les réactions historiques FELIX restent en `legacy` et ne s'affichent que si elles possèdent une valeur.
- **Goutte épaisse.** `GE_OBS` (« Observations Microscopiques & Cytologie ») est retiré du catalogue ; les valeurs historiques restent stockées et lisibles. La branche morte correspondante a été supprimée de `ReportPrintContent.tsx`. Le bug de la touche espace du commentaire est corrigé : `getExamCommentText` ne supprime plus les espaces de fin de saisie.
- **En-tête et pied de page configurables.** `LabSettings` reçoit `reportHeaderTitle`, `reportHeaderTagline`, `reportFooterNote` et `reportFooterLegal`. Ces champs sont éditables dans « Configuration & Labo » et repris à l'identique en A4, A5 et fiches A5 2-up. À la lecture, les valeurs par défaut complètent les anciennes sauvegardes sans écraser une personnalisation existante.
- **Filtrage d'impression unique.** `src/utils/reportContent.ts` centralise les paramètres imprimables, les mentions Widal et les textes d'en-tête/pied. `ReportPDF` et `ReportSheetsPDF` partagent désormais les mêmes règles : NFS limitée aux 11 lignes, paramètres `legacy` visibles uniquement s'ils ont une valeur, zones de texte rendues à part. Un test compare explicitement les données présentes en A4, A5 et fiches.
- **Synchronisation du catalogue.** `syncCatalog` déduplique les identifiants de références et calcule les clés existantes dans la même transaction que `bulkAdd`, ce qui supprime l'erreur `referenceRanges.bulkAdd(): ConstraintError: Key already exists`. Un test enchaîne deux synchronisations d'un catalogue volontairement dupliqué.
- **Aperçu PDF sans plugin natif.** L'aperçu de « Aperçu du Compte-Rendu » n'utilise plus l'iframe `PDFViewer` ni le visualiseur PDF du navigateur (qui affichait une zone noire sur l'URL blob). `PDFCanvasPreview` génère le document avec `pdf()` de `@react-pdf/renderer`, puis rend chaque page en PNG dans un canvas via `pdfjs-dist@6.5.438` (worker bundlé par Vite en `.mjs`, chargé à la demande par `React.lazy` pour ne pas alourdir le bundle initial). Les pages s'affichent avec numérotation « Page n / total », un bouton « Réessayer » en cas d'échec et un téléchargement de secours du PDF. Les polices standard de pdf.js sont copiées dans `public/pdfjs/standard_fonts/` et ajoutées au précache PWA (`globPatterns` étendu à `mjs`, `ttf`, `pfb`). La clé de rendu transmise par `ReportPrintModal` inclut format, dossier, résultats, observations, validateur, courbe d'électrophorèse et champs d'en-tête/pied : toute modification régénère l'aperçu ; les rendus en cours sont annulés et détruits proprement au changement de format ou à la fermeture.

Vérifications : `npm run lint` (0 erreur), `npm test` (10 fichiers, 66 tests), `npm run build` (PWA générée, worker `pdf.worker.min-*.mjs` et 16 polices standard précachés). Les tests ajoutés couvrent la parité A4/A5/fiches, les six réactions Widal imprimées vides, l'absence de `GE_OBS`, la conservation des espaces du commentaire et l'idempotence de `syncCatalog`. Un en-tête et un pied personnalisés ont été saisis dans « Configuration & Labo » puis contrôlés sur les rendus réels A4, A5 et fiches A5 : titre, mention d'en-tête, note de pied et mention légale apparaissent à l'identique dans les trois formats. Le thème CRP moka a été contrôlé dans l'onglet « Saisie & Résultats ». L'aperçu canvas a été contrôlé dans le navigateur sur le dossier `DOS-261211-001`, en serveur de développement puis sur le build de production : pages blanches et nettes en A4 (3 pages), A5 (3 pages) et fiches A5 (3 feuilles), bascule de format et retour A4, numérotation des pages, aucune erreur de page ni requête échouée (seules subsistent la 404 préexistante de `favicon.ico` et les icônes PWA absentes du dossier `public/`, hors de ce lot).

### 11.11 Tarification dynamique des packs (16 décembre 2026)

Le prix des packs cliniques (BPN Maternité, Bilan Métabolique, Bilan Pédiatrique) n'est jamais stocké : il est toujours recalculé à partir du tarif courant des examens contenus dans le catalogue.

- **Définition unique des packs.** `src/data/packs.ts` centralise `CLINICAL_PACKS` (identifiants des examens contenus, remise, libellés) et `computePackPricing(pack, catalog)`. `PacksView` et `NewDossierWizard` partagent désormais cette source : la composition d'un pack n'est plus dupliquée dans l'assistant, et le pack Pédiatrique sélectionné depuis l'annuaire charge bien ses 4 examens.
- **Recalcul automatique.** Le sous-total est la somme des `price` des examens présents dans le catalogue ; la remise est calculée en entiers (`Math.round`), ce qui corrige l'arrondi flottant qui affichait 31 499 FCFA au lieu de 31 500 FCFA pour le BPN (45 000 FCFA − 30 %). Aucun tarif de repli figé n'est utilisé : si un examen manque au catalogue, il est signalé « Non configuré » et n'entre pas dans le total. Modifier le tarif d'un examen dans « Configuration & Labo → Catalogue & Prix » met à jour immédiatement le prix de tous les packs qui le contiennent, sans resynchronisation.
- **Affichage transparent.** Chaque carte de pack liste les examens réellement contenus avec leur tarif courant, la remise appliquée, le prix barré (somme des examens), le prix du pack et le total des examens. L'assistant de dossier affiche le prix calculé des trois packs sur les boutons de sélection rapide. Un message dans l'onglet « Catalogue & Prix » rappelle que les tarifs des packs suivent automatiquement ceux des examens.
- **Vérifications.** `tests/pack-pricing.test.ts` (5 tests) couvre le calcul BPN (11 examens, 45 000 → 31 500), la mise à jour automatique après modification d'un tarif (NFS 3 500 → 4 500 : 46 000 → 32 200), la répercussion sur les seuls packs contenant l'examen modifié, l'absence de tarif de repli et le partage de la composition avec l'assistant. Dans le navigateur, le tarif NFS a été modifié successivement à 5 000 puis restauré à 3 500 FCFA : le pack BPN est passé de 45 000 / 31 500 à 46 500 / 32 550 puis est revenu à 45 000 / 31 500 FCFA ; l'assistant affiche 31 500, 3 375 et 10 150 FCFA pour les trois packs.

### 11.12 Module Comptabilité (17 décembre 2026)

Le laboratoire dispose d'un espace comptable autonome, local-first, accessible depuis l'entrée « Comptabilité » de la barre latérale, sans toucher aux dossiers médicaux.

- **Accès dédié.** `src/accounting/auth.ts` vérifie l'identifiant `Chapmed` (insensible à la casse) et le mot de passe exact `chapmed2026`. Aucune session n'est persistée : l'espace est toujours verrouillé à l'ouverture (voir 11.14), reste indépendant du compte `admin/admin` et se verrouille aussi à la demande par le bouton « Verrouiller ». Toute erreur affiche un message générique. Il s'agit d'une protection d'accès locale, pas d'une authentification serveur.
- **Stockage Dexie v3 additif.** `DB_VERSION` passe à 3 ; `STORES_V3` ajoute six tables sans modifier ni supprimer les tables existantes : `accountingSettings` (taux globaux médecin/prescripteurs), `accountingMonths` (clé `YYYY-MM` : autres recettes, ajustement, dérogations de taux, observations), `accountingExpenses` (catégories `LOYER`, `CONSOMMABLES`, `AUTRE`; statut `A_PAYER`/`PAYE`), `accountingEmployees`, `accountingPayroll` (clé `${mois}::${employé}`), `accountingPrescribers` (taux dédié par prescripteur). Les recettes ne sont jamais dupliquées en base : elles sont recalculées depuis les dossiers et le catalogue.
- **Sauvegardes et restauration.** `exportDatabaseBackup` inclut les six tables comptables ; `validateBackup` accepte des champs absents ou tableaux (sauvegardes antérieures compatibles) et refuse les types invalides ; `importDatabaseBackup` restaure les tables dans la même transaction atomique et vide la comptabilité si la sauvegarde est antérieure au module ; `factoryReset` efface les six tables. `SCHEMA_VERSION` passe à 3.
- **Calculs purs (`src/accounting/calculations.ts`).** Les dossiers `BROUILLON` sont exclus. Activité mensuelle : patients distincts et actes par examen, NFS (`EXM-NFS`), recette valorisée au tarif courant du catalogue ; un examen inconnu du catalogue est signalé « Non configuré » avec un tarif nul, jamais inventé. Chiffre d'affaires = recettes examens + autres recettes + ajustement. Ristourne prescripteur = CA examens du prescripteur × taux, avec priorité taux dédié du prescripteur > dérogation du mois > taux global. Part médecin = CA total × taux (même priorité). Salaires : chaque employé actif est repris chaque mois (montant versé conservé comme instantané lorsqu'il est payé) ; un employé inactif n'apparaît que pour les mois où une paie existe. Résultat net = CA − (part médecin + ristournes + salaires + loyer/consommables/autres). Les taux par défaut sont à 0 % tant que l'utilisateur ne les configure pas ; un mois sans dossier donne des zéros sans division par zéro.
- **Interface (`src/components/accounting/`).** Écran de connexion dédié au style CHAPLAB (dégradé indigo/violet, logo, cartes pastel), en-tête avec sélecteur mois/année (navigation mois précédent/suivant, années disponibles), verrouillage et rechargement. Cinq onglets :
  1. **Vue d'ensemble** — KPI du mois (CA, patients, examens dont NFS, charges, résultat net), synthèse annuelle, activité par examen, graphique CA/charges sur 12 mois cliquable, répartition du CA, top prescripteurs.
  2. **Activité & Recettes** — détail par examen (patients, actes, tarif, recette, part du CA), saisie des autres recettes, de l'ajustement et des observations, récapitulatif mensuel de l'année cliquable.
  3. **Prescripteurs** — taux globaux éditables (part médecin, ristourne prescripteur), tableau mois/année des prescripteurs avec taux dédié modifiable en ligne (retour au taux par défaut par bouton), CA généré et ristournes à débiter.
  4. **Employés & Charges** — création/modification/suppression des employés, activation/désactivation, statut de paie du mois en un clic (montant versé mémorisé), charges du mois par catégorie (loyer, consommables, autres), statut payé/à payer, édition et suppression, cumul annuel des charges.
  5. **Fiche mensuelle** — dérogations de taux propres au mois (ou retour au taux global), aperçu complet de la fiche, export CSV (séparateur `;`, BOM UTF-8, compatible Excel) et impression A4 via une iframe autonome (`src/accounting/sheetExport.ts`) sans dépendre des styles de l'application.
- **Vérifications.** `tests/accounting.test.ts` (16 tests) couvre l'authentification, l'activité mensuelle (patients distincts, NFS, brouillons exclus, tarif catalogue, examen inconnu), le mois vide, la hiérarchie des taux, la synthèse mensuelle et annuelle, les salaires payés/inactifs, la persistance Dexie, la suppression en cascade des paies, la validation/restauration de sauvegarde, le reset d'usine et les exports HTML/CSV (échappement compris). Validation complète : `npm run lint` (0 erreur), `npm test` (12 fichiers, 87 tests), `npm run build` (PWA, 23 entrées précachées ; la limite `workbox.maximumFileSizeToCacheInBytes` est portée à 6 Mio pour que le bundle principal reste précaché hors ligne). Dans le navigateur : connexion `Chapmed`/`chapmed2026`, refus d'un mauvais mot de passe, verrouillage puis reconnexion, taux globaux 10 %/5 % (ristourne 725 FCFA sur 14 500), taux dédié prescripteur 12 % (1 740 FCFA), employé à 150 000 FCFA/mois, loyer 50 000 FCFA, bascule payé/à payer, dérogation médecin du mois à 15 % (2 175 FCFA), autres recettes +5 000 et ajustement −1 000 (CA 18 500 FCFA, charges 204 515 FCFA, net −186 015 FCFA), mois vide sans erreur, téléchargement CSV contrôlé, persistance conservée après rechargement forcé de la page.
- **Écrans étroits (< 1024 px).** La barre latérale conserve sa liste verticale des modules, du haut vers le bas, telle quelle. Pour que le clic sur un module soit immédiatement visible, chaque changement de vue amène le contenu en haut de l'écran sous 1024 px (`scrollIntoView`, y compris au chargement d'une vue restaurée) ; sur grand écran, le défilement revient simplement en haut. Vérifié à 800 × 569 px : liste sur une seule colonne, clic sur un module → son contenu s'affiche dans la fenêtre.

### 11.13 Session persistante et déconnexion explicite (17 décembre 2026)

- **Session conservée.** `src/utils/appSession.ts` stocke la session administrateur/laboratoire dans `localStorage` (clé `chaplab.session` : `authenticated`, `lastView`, `updatedAt`). Au chargement, `App.tsx` restaure la session et la dernière vue ouverte (`dashboard`, `patients`, `accounting`, etc. ; une fiche patient rouvre le registre des patients ; `login` ou une vue inconnue retombent sur le tableau de bord). Une actualisation de page ou un redémarrage du navigateur ne déconnecte plus ; chaque navigation met à jour `lastView`.
- **Déconnexion explicite.** Bouton « Déconnexion » dans la barre latérale, dans la zone inférieure sous « Guide d'utilisation ». C'est la seule action qui efface la session (`chaplab.session`) et renvoie vers la vitrine. La comptabilité n'étant jamais mémorisée, elle est verrouillée après déconnexion. Recharger après déconnexion reste déconnecté.
- **Vitrine.** Depuis « Accueil Vitrine », la session reste active : le bouton « Connexion » rouvre le tableau de bord sans repasser par le formulaire ; après déconnexion, il ouvre bien le formulaire de connexion.
- **Vérifications.** `tests/app-session.test.ts` (6 tests) couvre l'enregistrement/restauration, la persistance, l'effacement sur déconnexion, les sessions absentes/corrompues, les vues restaurables et un stockage local indisponible. `npm test` : 13 fichiers, 93 tests. Dans le navigateur : connexion `admin/admin`, navigation vers Comptabilité puis actualisation → toujours sur la vue Comptabilité (le module redemande son accès, voir 11.14) ; navigation vers Registre Patients puis actualisation → toujours sur le registre ; « Accueil Vitrine » + actualisation → vitrine, « Connexion » → tableau de bord ; clic sur « Déconnexion » → vitrine, session effacée et comptabilité verrouillée ; actualisation → toujours déconnecté, « Connexion » → formulaire de connexion. Aucune erreur console.

### 11.14 Verrouillage systématique de la comptabilité (17 décembre 2026)

- **Aucune session comptable persistée.** Les fonctions `sessionStorage` du module (`openAccountingSession`, `isAccountingSessionActive`, `closeAccountingSession`) sont supprimées de `src/accounting/auth.ts`. `AccountingView` démarre toujours avec `authenticated = false` et `AccountingLogin` n'enregistre plus rien après vérification des identifiants.
- **Conséquences.** L'espace comptable demande `Chapmed` / `chapmed2026` à chaque ouverture, à chaque retour sur le module, à chaque actualisation de page et après déconnexion de la plateforme. Le bouton « Verrouiller » reste disponible pour verrouiller immédiatement sans quitter le module ; les onglets internes restent accessibles tant que l'on reste dans le module.
- **Texte du formulaire.** La mention sous le formulaire indique désormais : « La comptabilité se reverrouille dès que vous quittez le module ou actualisez la page ; les dossiers médicaux ne sont jamais modifiés. »
- **Vérifications.** `npm run lint` OK, `npm test` (13 fichiers, 93 tests) OK, `npm run build` OK ; dans le navigateur : déverrouillage `Chapmed`/`chapmed2026` → actualisation → écran « Connexion comptabilité » ; déverrouillage → navigation vers un autre module → retour sur Comptabilité → écran « Connexion comptabilité ». Aucune erreur console.

### 11.15 Restyle « classeur » de la comptabilité (18 décembre 2026)

- **Objectif.** Donner au module Comptabilité l'aspect d'un classeur de tableur (Excel / Canva) : onglets de feuilles, barre de formule, grille avec lettres de colonnes et numéros de ligne, formulaires de saisie colorés — sans changer les calculs, la persistance ni la palette pastel indigo/violet existante.
- **Feuilles et barre de formule (`AccountingView.tsx`).** En-tête « Classeur comptable · Session Chapmed » avec ruban Période / Classeur (Actualiser, Verrouiller). Barre de formule `fx` affichant la cellule active (`B4`, `C5`, `D3`, `E2`, `A1` selon l'onglet), la formule de l'onglet et un aperçu live du total pertinent. Cinq onglets `.sheet-tab` (coins supérieurs arrondis, règle globale `button { border-radius: 9999px !important }` neutralisée par `.sheet-tab` et `.sheet-card` dans `src/index.css`). Barre d'état bas (Prêt · Feuille x/5, mois, CA, Charges, Résultat net).
- **Grille de feuille (`accountingUi.tsx`).** `SheetColLetters` (lettres A–H, coin vide), `sheetHeadRowClass`, `sheetRowNumClass`, `sheetThClass`, `sheetTdClass`, `sheetFootRowClass` ; les tableaux gardent un `colSpan`/tête cohérent (colonne n° de ligne + colonnes de données). `AccountingPanel`, `AccountingFormCard` (tons violet, bleu, rose, ambre, émeraude, rose-rouge ; corps sur fond quadrillé `.sheet-paper`), `AccountingField` (badge de cellule), `AccountingMiniStat`, `AccountingSavedBadge`, `AccountingStatusPill`, `AccountingTag`.
- **Onglets.** `AccountingOverviewTab` : KPI `B2`–`F2`, synthèse annuelle `B5`–`F5`, tableau par examen A–E, évolution mensuelle et répartition du CA, cartes prescripteurs. `AccountingActivityTab` : formulaire « Recettes complémentaires » (tone émeraude) avec aperçu `fx = CA examens + autres recettes + ajustement`, détail des examens A–H et récapitulatif mensuel A–H cliquable. `AccountingPrescribersTab` : formulaire taux globaux, stats, tableau A–H avec saisie du taux par prescripteur. `AccountingChargesTab` : formulaires employé (violet) et charge (ambre), tableaux employés A–F et charges A–E, charges annuelles avec barres de proportion. `AccountingSheetTab` : dérogations mensuelles + aperçu de la fiche conservé. `AccountingLogin` : quadrillage discret et chip `fx` en rappel, identifiants et libellés inchangés.
- **Vérifications.** `npm run lint` OK, `npm test` (13 fichiers, 93 tests) OK, `npm run build` OK. Dans le navigateur (1000×700) : verrouillage à l'actualisation, connexion `CHAPMED`/`chapmed2026` (insensible à la casse), rejet d'un mauvais mot de passe, onglets et formulaires employé/charge, tableaux sans débordement horizontal à cette largeur, aucune erreur console ; données conservées (CA 18 500, charges 204 515, net −186 015 FCFA).

### 11.16 Suppression des données fictives (18 décembre 2026)

- **Inventaire.** Les données de démonstration suivantes ont été retirées du code et de la base locale : 5 prescripteurs fictifs (`INITIAL_PRESCRIBERS` : Dr. Amadou Fall, IDE Camara, Dr. Diallo Sylvie, Dr. Yao Kouamé, Dr. Kone Bakary) avec compteurs de dossiers inventés ; 4 automates fictifs (`INITIAL_EQUIPMENTS` : Mindray BC-30s, Sysmex XN-L 550, Selectra ProM, Interlab G26) avec statuts `ONLINE`/`STANDBY` et synchronisations « Il y a x minutes » ; jeu d'essai en base (patient « Apercu Navigateur », dossier « Bilan de test », « Dr. Prescripteur », « Dr. Test Biologiste », « Technicien Test », employée « Awa Koné », charge « Loyer du local », mois de décembre 2026) ; badge « +12% » et mention de chiffrement/serveurs de la vitrine ; valeurs de repli affichées « Consultation Externe », « Dispensaire », « Dr. Kouassi », « Aujourd'hui » quand la donnée est absente.
- **Code.** `src/data/initialData.ts` : `INITIAL_PRESCRIBERS = []` et `INITIAL_EQUIPMENTS = []` (aucun préremplissage). `src/utils/storage.ts` : purge automatique des 4 automates de démonstration hérités (identifiants `EQ-01`…`EQ-04` + noms exacts) sans toucher aux équipements réels ; `factoryReset` ne réinjecte plus rien. `NewDossierWizard.tsx` : plus de prescripteur/service par défaut inventé. Affichages : `'—'` / « En attente » au lieu de noms ou services fictifs (`PatientsView`, `PatientProfileView`, `DashboardView`, `AnatomyView`, `ReportPrintContent`, `AdminView`). `AdminView` : état vide honnête pour les automates et « Dernière synchro : — ». `LandingPageView` : badge « Local » et FAQ conforme au fonctionnement local-first.
- **Base locale nettoyée.** Tables vidées : `patients`, `dossiers`, `dossierExams`, `examParameters`, `results`, `validations`, `auditLogs`, `backups`, `prescribers`, `equipments`, `accountingSettings`, `accountingMonths`, `accountingExpenses`, `accountingEmployees`, `accountingPayroll`, `accountingPrescribers`. Conservés : le catalogue d'examens (17), les plages de référence (109) et les réglages du laboratoire. Vérifié dans le navigateur : comptabilité verrouillée puis vide (0 FCFA, « Aucun examen facturable », « Aucun prescripteur rattaché »), registre patients vide, aucun nom fictif, aucune erreur console.
- **Vérifications.** `tests/no-fictitious-data.test.ts` (4 tests : aucun préchargement fictif, purge des 4 automates de démonstration hérités, conservation d'un équipement réel, `factoryReset` vide). `npm run lint` OK, `npm test` (14 fichiers, 97 tests) OK, `npm run build` OK. Commit et push sur `origin/main` (`https://github.com/Ivane11/CHAPLABO1.git`).

---

## Annexes

### A. Fichiers d'audit
- `scripts/audit.ts`
- `scripts/audit-paramids.ts`
- `audit-catalog.json`

### B. Références de code citées
- `src/types/index.ts`
- `src/utils/db.ts`
- `src/utils/storage.ts`
- `src/utils/interpretation.ts`
- `src/data/initialData.ts`
- `src/components/saisie/ResultGrid.tsx`
- `src/components/print/ReportPDF.tsx`
- `src/components/print/ReportSheetsPDF.tsx`
- `src/components/print/ReportPrintContent.tsx`
- `src/components/print/ReportPrintModal.tsx`
- `src/components/print/PDFCanvasPreview.tsx`
- `public/pdfjs/standard_fonts/`
- `src/utils/ficheReferences.ts`
- `src/utils/ageReferences.ts`
- `src/components/wizard/NewDossierWizard.tsx`
- `src/data/packs.ts`
- `src/components/packs/PacksView.tsx`
- `src/types/accounting.ts`
- `src/accounting/calculations.ts`
- `src/accounting/storage.ts`
- `src/accounting/auth.ts`
- `src/accounting/sheetExport.ts`
- `src/components/accounting/` (`AccountingView.tsx`, `AccountingLogin.tsx`, onglets, `accountingUi.tsx`)
- `src/database/schema.ts` (v3, tables comptables)
- `src/utils/appSession.ts`
- `src/components/layout/Sidebar.tsx`
- `src/components/reports/ValidationModal.tsx`
- `tests/app-session.test.ts`
- `tests/no-fictitious-data.test.ts`
- `src/App.tsx`
- `vite.config.ts`, `public/`, `dist/manifest.webmanifest`

### C. Commandes de reproduction
```bash
cd /Users/ivane/Downloads/CHAPLAB/CHAPLABO1-v3
npm run lint
npm run build
npx tsx scripts/audit.ts
npx tsx scripts/audit-paramids.ts
npm run dev
```
