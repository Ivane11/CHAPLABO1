# CHAPLAB 3.0 — RAPPORT DE MIGRATION ET CONSOLIDATION DES DONNÉES

**Phase :** consolidation des données (préalable à la Phase 2)
**Date :** 4 novembre 2026 (consolidation) · 6 novembre 2026 (lisibilité PDF) · 12 novembre 2026 (commentaire unique, NFS sur une page) · 15 novembre 2026 (fiches A5, deux par A4)
**Périmètre :** copie de travail `CHAPLABO1-v3`
**Statut :** migration additive opérationnelle, tests unitaires, navigateur et comptes rendus PDF validés

---

## 1. Décision d'architecture

La migration suit une stratégie **additive** :

- les six tables historiques de la version 2.5.0 restent la source de vérité pendant la transition ;
- neuf tables relationnelles 3.0 sont ajoutées ;
- le miroir relationnel est reconstruit après chaque écriture (patients, dossiers, catalogue) ;
- aucune table, aucun champ et aucune fonctionnalité existante n'est supprimé.

Cette approche permet de faire évoluer l'interface module par module sans casser les dossiers existants.

### Tables historiques conservées

| Table | Rôle |
|---|---|
| `patients` | Identité des patients |
| `dossiers` | Dossiers et résultats à plat |
| `catalog` | Catalogue des examens |
| `equipments` | Automates |
| `prescribers` | Prescripteurs |
| `settings` | Configuration du laboratoire |

### Tables 3.0 ajoutées

| Table | Rôle | Clé |
|---|---|---|
| `dossierExams` | Examens d'un dossier, statut, automate, commentaires | `dossierId::examId` |
| `examParameters` | Paramètres du catalogue, legacy/calculé | `examId::parameterId` |
| `results` | Résultats unitaires, statut, référence, version | `dossierId::examId::parameterId` |
| `referenceRanges` | Intervalles documentés et versionnés | `examId::parameterId::ref::n` |
| `referenceVersions` | Versions du référentiel | `REFV-n` |
| `validations` | Validations biologiques | `dossierId::dateValidation` |
| `auditLogs` | Journal d'audit | `AUD-...` |
| `methods` | Méthodes et automates | `MTH-equipmentId` |
| `backups` | Métadonnées de sauvegarde | `id` |

---

## 2. Migration Dexie v1 → v2

### 2.1 Déclenchement

La migration est déclarée dans `src/database/schema.ts` :

```ts
this.version(1).stores(STORES_V1);
this.version(2)
  .stores(STORES_V2)
  .upgrade(async (tx) => {
    await migrateV1ToV2(tx);
  });
```

Le callback est **statiquement importé** : un import dynamique à l'intérieur du callback laissait Dexie résoudre `open()` avant la fin de la migration dans les tests. Ce point est verrouillé par un test automatisé.

### 2.2 Contenu de la migration

`src/database/migrate.ts` :

1. lit les tables historiques dans la transaction d'upgrade ;
2. construit les enregistrements 3.0 via `src/database/builders.ts` ;
3. écrit les nouvelles tables avec des identifiants déterministes (`bulkPut`, rejouable) ;
4. crée la version initiale du référentiel (`REFV-1`, statut `DRAFT`) ;
5. journalise `MIGRATION_COMPLETED` dans `auditLogs` ;
6. conserve le rapport dans `localStorage` sous `chaplab:migration:v2`.

### 2.3 Backfill

| Table 3.0 | Source 2.5.0 | Règles |
|---|---|---|
| `examParameters` | `catalog[].sections[].parameters` | `legacy` et `calculated` conservés |
| `referenceRanges` | `ageReferences`, `femaleRef`, `maleRef`, `childRef`, `reference` | statut `DRAFT`, source « Héritage CHAPLAB 2.5.0 », population « À valider par le biologiste » |
| `dossierExams` | `dossiers.examensInclus` + `resultats['COMMENT_<examId>']` | commentaire historique conservé |
| `results` | `dossiers.resultats` | seules les valeurs présentes sont migrées ; les valeurs absolues NFS sont recalculées et marquées `calculated: true` |
| `validations` | dossiers `VALIDE`/`IMPRIME` avec biologiste et date | une validation par dossier |
| `methods` | `equipments` | méthode dérivée de l'automate |

### 2.4 Absence de perte

- Les tables historiques ne sont ni vidées ni supprimées.
- Les identifiants de dossier, patient, examen et paramètre sont conservés.
- Les commentaires `COMMENT_<examId>` restent dans `dossiers.resultats` et sont copiés dans `dossierExams.comment`.
- Le nouveau commentaire unique `COMMENT_UNIQUE_<examId>` est prioritaire à l'affichage ; les anciens commentaires typés restent en base et sont fusionnés par `getExamCommentText`.
- Les identifiants d'examen absents du catalogue sont signalés dans `warnings` du rapport de migration, sans bloquer la migration.

### 2.5 Rapport de migration

Le rapport contient :

```ts
{
  fromVersion: 1,
  toVersion: 2,
  startedAt, finishedAt,
  counts: { patients, dossiers, catalog, examParameters, referenceRanges,
            dossierExams, results, validations, methods, ... },
  warnings: string[],
  success: boolean
}
```

Il est consultable via `StorageService.getMigrationReport()`.

---

## 3. Synchronisation du miroir relationnel

`src/database/sync.ts` expose :

| Fonction | Rôle |
|---|---|
| `syncCatalog` | Ajoute les paramètres et les nouvelles références sans écraser les références existantes |
| `syncDossiers` | Reconstruit `dossierExams`, `results`, `validations` et préserve les commentaires typés 3.0 |
| `syncAll` | Synchronisation complète au démarrage |
| `logAudit` | Écriture non bloquante du journal d'audit |

Points importants :

- `syncCatalog` ne réécrit jamais une référence existante : une référence approuvée ou modifiée localement n'est pas écrasée par le catalogue embarqué.
- `syncDossiers` préserve `dossierExams.comments` (commentaires structurés) avant de reconstruire le miroir.
- Les statuts de résultats sont recalculés à partir de l'âge, du sexe et du contexte physiologique du patient.

---

## 4. Référentiel et contexte physiologique

### 4.1 Modèle

`ReferenceRangeRecord` contient désormais :

- `min`, `max`, `expected`, `text`, `unit` ;
- `minAge`, `maxAge`, `sex` ;
- `condition` (`NONE`, `PREGNANCY`, `POSTPARTUM`, `OTHER`) ;
- `trimester` (1 à 3) ;
- `method`, `sampleType`, `population` ;
- `source`, `sourceVersion`, `publishedAt`, `locallyValidatedAt` ;
- `status` (`DRAFT`, `VERIFIED`, `APPROVED`, `RETIRED`) ;
- `version`.

### 4.2 Sélection

Deux moteurs coexistent pendant la transition :

1. `src/utils/interpretation.ts` — utilisé par les formulaires actuels ;
2. `src/engines/reference/selector.ts` — moteur cible, testé, utilisé par les nouveaux modules.

Règles implémentées :

- une femme enceinte ne reçoit **jamais** une référence de population générale, sauf `allowDuringPregnancy: true` explicitement documenté ;
- sans trimestre renseigné, aucune référence obstétricale n'est sélectionnée ;
- en post-partum, seules les références `POSTPARTUM` sont applicables ;
- une référence `DRAFT` ou `RETIRED` n'est jamais utilisée pour l'interprétation clinique ;
- sans référence adaptée : statut `UNDEFINED`, jamais `NORMAL`.

### 4.3 État des données

- Les références héritées sont importées en `DRAFT` : **aucune n'est cliniquement approuvée**.
- Aucune référence de grossesse n'a été inventée : le mécanisme est prêt, les plages seront ajoutées après validation du biologiste.
- Les paramètres NFS sans source scientifique (NEUT%, EOS%, BASO%, RDW, PDW, valeurs absolues) restent sans plage ; une cellule de référence vide est affichée, sans texte inventé. Ils restent stockés, mais le formulaire simplifié ne saisit que les 11 lignes du modèle et les comptes rendus ne les impriment plus.

---

## 5. Catalogue et packs

### 5.1 NFS enrichie

La NFS contient maintenant :

- série rouge : RBC, HGB, HCT, MCV, MCH, MCHC, RDW ;
- série blanche : WBC, NEUT%, NEUT#, LYM%, LYM#, MONO%, MONO#, EOS%, EOS#, BASO%, BASO# ;
- série plaquettaire : PLT, MPV, PDW ;
- ancienne formule 3-part `MID%` et `GRA%` conservée avec `legacy: true` pour les anciens dossiers.

Les valeurs absolues sont calculées :

```text
valeur absolue (G/L) = pourcentage (%) × leucocytes (G/L) / 100
```

Elles sont marquées `calculated: true` et ne sont jamais présentées comme des mesures d'automate.

### 5.2 Packs

Les cinq identifiants fantômes ont été corrigés :

| Avant | Après |
|---|---|
| `EXM-GS-RH` | `EXM-HEMATO-GS-RH` |
| `EXM-SERO-INFECTIEUX` | sérologies réelles du pack BPN (toxo, rubéole, Ag HBs, anti-HBc, HCV) |
| `EXM-BIO-RENAL` | `EXM-BIO-UREE` + `EXM-BIO-CREATININE` |
| `EXM-BIO-LIPIDIQUE` | retiré du pack tant que l'examen n'existe pas |
| `EXM-IONOGRAMME` | retiré du pack tant que l'examen n'existe pas |

L'audit automatisé confirme : **0 identifiant de pack absent du catalogue**.

Les examens « bilan lipidique », « ionogramme » et « bilan rénal groupé » ne sont pas inventés : ils restent à valider par le biologiste (paramètres, unités, références, prix).

---

## 6. Sauvegardes et restauration

### 6.1 Format 3.0

La sauvegarde contient :

- `version: "3.0.0"`, `schemaVersion: 2` ;
- les six tables historiques ;
- les sept tables relationnelles principales ;
- les images (logo, signature) via `settings`.

### 6.2 Compatibilité 2.5.0

- Une sauvegarde 2.5.0 reste importable.
- Après import, le miroir relationnel 3.0 est régénéré automatiquement (`syncAll`).
- Les champs relationnels absents sont simplement ignorés.
- La validation structurelle vérifie désormais que les champs 3.0 éventuels sont bien des tableaux.

### 6.3 Limites actuelles

- Pas encore de checksum SHA-256 ni de chiffrement de sauvegarde.
- Pas encore d'historique `backups` alimenté par l'interface.
- Ces points relèvent de la Phase 5/7.

---

## 7. Journal d'audit

Actions déjà journalisées :

| Action | Déclencheur |
|---|---|
| `PATIENT_CREATED` | Création d'un patient |
| `PATIENT_DELETED` | Suppression d'un patient |
| `DOSSIER_CREATED` | Création d'un dossier |
| `DOSSIER_UPDATED` | Modification d'un dossier |
| `DOSSIER_VALIDATED` | Validation biologiste |
| `BACKUP_EXPORTED` | Export JSON |
| `BACKUP_IMPORTED` | Import JSON |
| `DATABASE_RESET` | Réinitialisation |
| `MIGRATION_COMPLETED` | Migration v1 → v2 |

Limite : la modification d'un résultat validé n'est pas encore bloquée ni tracée avec ancienne/nouvelle valeur. Ce point est à traiter avant la mise en production clinique.

---

## 8. Vérifications exécutées

### 8.1 Tests automatisés

```bash
npm test
```

Résultat : **9 fichiers, 56 tests, 56 réussis**.

Couverture :

- calcul des valeurs absolues ;
- cohérence des pourcentages leucocytaires ;
- cohérence des indices érythrocytaires ;
- sélection de référence par âge, sexe, grossesse, trimestre, méthode ;
- refus des références `DRAFT`/`RETIRED` ;
- absence de référence → `UNDEFINED` ;
- interprétation des listes qualitatives et du profil d'électrophorèse ;
- rattachement des commentaires typés à leur examen ;
- priorité du commentaire unique et fusion sans perte des anciens commentaires ;
- migration Dexie v1 → v2 avec préservation des données ;
- création, révision, approbation et retrait des plages du référentiel, avec journal d'audit ;
- pagination PDF A4/A5, présence de toutes les lignes, ordre des commentaires et valeurs sans référence ;
- tenue des 11 lignes NFS 3-part sur une seule page en A4 et A5, avec Monocytes alimentés par MID% ;
- lisibilité du PDF : corps de texte, tableaux, commentaires et courbe ;
- fiches A5 imposées deux par A4 paysage : dimensions, en-tête minimal, codes patient/dossier, tableau `Paramètres / Résultats / Valeurs normales`, colonnes Adultes / Enfants / NNé, nombre impair de fiches ;
- tenue des 11 lignes NFS du modèle, en 3-part comme en 5-part, sur une seule fiche A5, commentaires compris ;
- normes par âge et sexe : plage la plus spécifique, astérisque de référence générale, absence de norme inventée, colonne active vide pendant une grossesse non documentée.

### 8.2 Test navigateur réel

Scénario exécuté sur `http://127.0.0.1:3100` :

1. base vide, création d'un patient ;
2. création d'un dossier NFS ;
3. saisie : RBC 4,2 / HGB 11,2 / HCT 34 / MCV 81 / MCH 26,7 / MCHC 32,9 / WBC 8 / NEUT 60 % / LYM 30 % / MONO 6 % / EOS 3 % / BASO 1 % / PLT 250 ;
4. vérification des valeurs absolues calculées : NEUT# 4,8 ; LYM# 2,4 ; MONO# 0,48 ; EOS# 0,24 ; BASO# 0,08 ;
5. vérification des statuts : HGB bas, HCT bas, TCMH bas, WBC normal, plaquettes normales ;
6. vérification de la cohérence : « Somme des pourcentages : 100,0 % (cohérente) » ;
7. enregistrement du dossier ;
8. vérification en base : patient, dossier, résultats et valeurs calculées persistés, `calculated: true`.

### 8.3 Migration réelle

Une base Dexie v1 contenant un patient, un dossier NFS et un commentaire a été créée puis ouverte par l'application 3.0 :

- version IndexedDB passée de 1 à 2 (20 en interne Dexie) ;
- `dossierExams` créé avec le commentaire historique ;
- `results` créés avec statuts recalculés ;
- `referenceRanges` et `examParameters` alimentés ;
- audit `MIGRATION_COMPLETED` présent ;
- aucune table historique supprimée.

### 8.4 Lisibilité de l'impression

Les tailles du compte rendu ont été ajustées pour l'impression réelle, sans sacrifier la lisibilité :

- corps A4 10 pt / A5 8,5 pt ; paramètres et valeurs 10,5 / 9 pt ; références et unités 9 / 8 pt pour les examens courants ;
- NFS : tableau continu et compact, paramètres 8,5 / 7 pt, valeurs 9,5 / 7,5 pt, origine 6,5 / 5,8 pt, unités et références 7,5 / 6 pt ; les interprétations restent sous la valeur ;
- commentaires 9,5 / 8 pt et libellé de commentaire 8 / 7 pt ;
- en-tête laboratoire compacté sur trois lignes, bloc patient resserré, marges de titre réduites ;
- courbe d'électrophorèse rendue sur 240 pt de haut en A4 et 190 pt en A5, avec axes à 16 px, pics à 18 px, légende à 14–15 px et traits épaissis.

Le dossier de pagination de référence (NFS, électrophorèse, groupe sanguin et Widal) produit, **dans le mode continu A4/A5**, 3 pages A4 et 4 pages A5, avec un pied `Page X / Y` sur chaque page. La NFS imprimée est limitée aux 11 lignes du modèle et reprend ses plages, dont la plage universelle des monocytes (1,7–9,3 %). En profil 3-part (BC-30S), la ligne Monocytes reprend MID% ; en 5-part, la ligne Granulocytes reprend NEUT%. Les 11 lignes tiennent sur la première page en A4 et en A5, et en A4 le commentaire NFS reste sur la même page. Aucun tableau ni commentaire n'est coupé. L'en-tête d'un examen reste solidaire de son premier tableau pour éviter les titres orphelins en bas de page.

### 8.5 Fiches de résultats A5, deux par A4

Le mode **Fiches A5** de l'aperçu répond au besoin d'une fiche autonome par examen :

- une feuille A4 paysage (841,89 × 595,28 pt) porte deux fiches A5 portrait (419,53 × 595,28 pt), séparées par un trait de découpe pointillé et des repères de coupe ;
- **aucun examen ne dépasse une fiche** : la NFS 3-part comme la NFS 5-part tiennent sur une seule fiche, avec leurs commentaires. L'impression NFS est limitée aux 11 lignes du modèle ; en 3-part, Monocytes reprend MID% et en 5-part, Granulocytes reprend NEUT%. Au-delà de 18 paramètres, la fiche densifie ses lignes au lieu de créer une seconde page ;
- l'en-tête est minimal : nom du laboratoire et du centre, logo s'il est configuré, adresse, téléphone, e-mail, site, numéro d'agrément, code patient et numéro de dossier ;
- le tableau est exactement `Paramètres | Résultats | Valeurs normales`, avec trois sous-colonnes `Adultes | Enfants | NNé`. La colonne correspondant à l'âge du patient est surlignée ; une référence générale utilisée faute de plage pédiatrique est marquée `*` et expliquée sous le tableau ; une absence de plage affiche `—`, jamais une valeur inventée ;
- l'interprétation reste sous la valeur (`Normal`, `Bas`, `Élevé`, `Critique`, `Non interprété`). Une valeur sans référence n'est jamais classée normale. Le Widal conserve sa mention sans conclusion diagnostique ; l'électrophorèse conserve sa courbe et son interprétation ; les observations générales du dossier, si elles existent, reçoivent une fiche dédiée ;
- le pied de fiche rappelle le dossier, le patient, la date d'édition, la mention de confidentialité, le biologiste et `Fiche X / Y`.

Le composant `ReportSheetsPDF.tsx` est indépendant de `ReportPDF.tsx`, qui reste le moteur des modes continus A4 et A5. Les colonnes d'âge sont calculées par `ficheReferences.ts` ; la sélection de la plage la plus spécifique (par exemple `18 ans+` plutôt que `0 an+`) est centralisée dans `ageReferences.ts` et appliquée à l'interprétation comme à l'affichage.

---

## 9. Limites et points à traiter

| Point | Statut | Phase cible |
|---|---|---|
| Références NFS sans source | non inventées, cellule de référence laissée vide | Phase 3 |
| Références de grossesse | mécanisme prêt, données absentes | Phase 3 |
| Examens bilan lipidique / ionogramme / rénal groupé | non créés, à valider biologiste | Phase 3 |
| Validation réelle des références | statut `DRAFT` par défaut | Phase 3 |
| Correction d'un résultat validé | non bloquée, non tracée | Phase 5 |
| Checksum / chiffrement des sauvegardes | absent | Phase 5/7 |
| Authentification réelle | `admin/admin` | Phase 7 |
| Pagination PDF | flux continu, blocs insécables, A4 et A5 générés | Phase 4 — fait |
| Imposition 2 pages A5 sur une feuille A4 | traitée par le mode Fiches A5 (2-up généré par l'application) ; le mode continu A5 reste imprimable via le pilote | Phase 4 — fait |
| Bundle ≈ 2,05 Mo | non découpé | Phase 6 |

---

## 10. Fichiers concernés

| Fichier | Rôle |
|---|---|
| `src/types/index.ts` | Modèle 3.0, contexte physiologique |
| `src/database/schema.ts` | Schéma Dexie v2 |
| `src/database/migrate.ts` | Migration v1 → v2 |
| `src/database/builders.ts` | Construction des enregistrements 3.0 |
| `src/database/sync.ts` | Miroir relationnel + audit |
| `src/utils/db.ts` | Re-export de compatibilité |
| `src/utils/storage.ts` | Sauvegarde/import/reset 3.0 |
| `src/utils/interpretation.ts` | Sélection de référence contextuelle |
| `src/engines/reference/selector.ts` | Moteur de références cible |
| `src/engines/calculation/hematology.ts` | Calculs et contrôles NFS |
| `src/data/initialData.ts` | Catalogue NFS enrichi |
| `src/components/packs/PacksView.tsx` | Packs corrigés |
| `src/components/wizard/NewDossierWizard.tsx` | Packs, contexte, brouillon |
| `src/components/forms/NfsForm.tsx` | Formulaire NFS expert |
| `src/components/forms/ExamResultForm.tsx` | Sélection dynamique du formulaire |
| `src/components/print/ReportPDF.tsx` | Compte rendu continu A4/A5, pagination et évaluation partagée |
| `src/components/print/ReportSheetsPDF.tsx` | Fiches A5 portrait, deux par A4 paysage, un examen par fiche |
| `src/components/print/ReportPrintModal.tsx` | Aperçu PDF et sélecteur A4 / A5 / Fiches A5 |
| `src/utils/ficheReferences.ts` | Colonnes Adultes / Enfants / NNé, astérisque et notes d'âge |
| `src/utils/ageReferences.ts` | Choix de la plage d'âge la plus spécifique |
| `src/utils/nfsPrint.ts` | Libellés et sélection des lignes NFS imprimées |
| `src/data/automates.ts` | Automates et paramètres réservés à la formule 5-part |
| `scripts/render-pdf-preview.tsx` | Génération des aperçus A4, A5, fiches et NFS 5-part |
| `scripts/render-pagination-test.tsx` | Génération de PDF de test A4 et A5 |
| `tests/*.test.ts` | Tests automatisés |
