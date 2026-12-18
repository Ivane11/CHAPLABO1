# CHAPLAB — Medical LIS

> **Système de gestion de laboratoire d'analyses médicales, nouvelle génération.**
> Dossiers patients, saisie et validation biologique (ISO 15189), cartographie anatomique des bilans, impression de comptes rendus haute fidélité — en **local-first** et **hors-ligne (PWA)**.

| | |
|---|---|
| **Nom de l'application** | CHAPLAB Medical LIS — SaaS Laboratoire Médical |
| **Version des sauvegardes** | `2.5.0` |
| **Langue** | Français (interface, rapports, interprétations) |
| **Type** | Application web monopage (SPA) + PWA installable |
| **Stockage** | 100 % local — IndexedDB (Dexie), aucun serveur requis |
| **Domaine métier** | Laboratoire de biologie médicale (Afrique de l'Ouest, FCFA) |

---

## Sommaire

1. [Présentation](#1-présentation)
2. [Fonctionnalités par module](#2-fonctionnalités-par-module)
3. [Logique métier et interprétation](#3-logique-métier-et-interprétation)
4. [Workflow d'un dossier](#4-workflow-dun-dossier)
5. [Architecture technique](#5-architecture-technique)
6. [Arborescence du projet](#6-arborescence-du-projet)
7. [Modèle de données](#7-modèle-de-données)
8. [Démarrage rapide](#8-démarrage-rapide)
9. [Connexion](#9-connexion)
10. [Données, sauvegarde et restauration](#10-données-sauvegarde-et-restauration)
11. [Impression des comptes rendus](#11-impression-des-comptes-rendus)
12. [PWA et mode hors-ligne](#12-pwa-et-mode-hors-ligne)
13. [Import de données Access](#13-import-de-données-access)
14. [Limites connues et points de vigilance](#14-limites-connues-et-points-de-vigilance)
15. [Pistes d'évolution](#15-pistes-dévolution)

---

## 1. Présentation

CHAPLAB est un **LIS (Laboratory Information System)** conçu pour un laboratoire de biologie médicale. L'application couvre le parcours complet d'un dossier biologique :

- enregistrement du patient et de ses renseignements cliniques ;
- prescription d'examens ou de packs de bilans (BPN, métabolique, pédiatrique) ;
- saisie des résultats par automate, avec calculs automatiques ;
- interprétation assistée (NFS, électrophorèse de l'hémoglobine, Widal & Felix) ;
- validation et signature biologiste ;
- impression / export de comptes rendus officiels A4, A5 continu ou fiches A5 (deux fiches A5 par feuille A4 paysage, imposées par l'application).

L'application fonctionne **entièrement dans le navigateur** : les données sont stockées dans IndexedDB sur le poste de l'utilisateur. Aucune donnée patient n'est envoyée à un serveur.

---

## 2. Fonctionnalités par module

### 🏠 Page d'accueil (landing)
- Présentation de la plateforme, arguments et appels à l'action.
- Accès à la connexion, à la création d'un dossier ou d'un patient.
- Compteurs dynamiques : patients enregistrés, dossiers, validations en attente.

### 📊 Tableau de bord
- Indicateurs temps réel : nombre de dossiers, patients, **délai moyen de rendu**, **taux de validation**.
- Répartition des activités par discipline (hématologie, biochimie, sérologie, parasitologie, hémostase).
- État des automates (en ligne, veille, maintenance) et dernière synchronisation.
- Chaîne de production visuelle : *Accueil → Prélèvement → Centrifugé → Automate → Saisie → Revue CIQ → Validation → Remis*.
- Recherche rapide patient / dossier, calendrier de période, export rapide d'un rapport.
- Graphiques d'assiduité et de fréquence des examens.

### 👥 Registre patients
- Liste, recherche et filtres des patients.
- Création d'un patient : identité, sexe, âge/date de naissance, téléphone, prescripteur, service, type de prélèvement, renseignements cliniques, groupe sanguin.
- Suppression sécurisée : confirmation explicite, suppression en cascade des dossiers associés.
- Accès au profil patient et à son historique biologique.

### 🗂️ Profil patient
- Synthèse administrative et clinique.
- Historique de tous les dossiers du patient, avec statut.
- Saisie des résultats directement dans le dossier (par examen et par paramètre).
- Calcul automatique des valeurs absolues de la formule leucocytaire à partir des pourcentages et des leucocytes.
- Interprétation automatique et aperçu/impression du compte rendu.

### 🧬 Packs de bilans
Trois packs prédéfinis, avec remise commerciale :

| Pack | Cible | Remise | Contenu principal |
|---|---|---|---|
| **BPN Maternité** | Gynécologie / obstétrique | 30 % | NFS, groupage ABO-Rh, électrophorèse Hb, goutte épaisse, glycémie, bandelette urinaire, sérologies |
| **Bilan métabolique** | Diabète / HTA | 25 % | Glycémie, fonction rénale, profil lipidique, ionogramme |
| **Bilan pédiatrique** | Pédiatrie / néonatalogie | 30 % | NFS, électrophorèse Hb, goutte épaisse, groupage sanguin |

La prescription d'un pack ouvre l'assistant de création de dossier avec les examens pré-sélectionnés.

### 🧪 Catalogue des examens
- Catalogue de **17 examens** répartis en hématologie, biochimie, sérologie, parasitologie, microbiologie et hormonologie.
- Fiche par examen : code, discipline, prix (FCFA), type d'échantillon, sections et paramètres.
- Activation / désactivation d'un examen et modification de son tarif.
- Paramètres typés : numérique, texte, liste déroulante, zone de commentaire.
- **Plages de référence par âge et par sexe**, y compris des références spécifiques (ex. électrophorèse selon le profil Hb).

**Examens du catalogue initial :**

| Code | Examen | Discipline |
|---|---|---|
| NFS | Numération Formule Sanguine complète | Hématologie |
| GSRH | Groupe sanguin ABO & Rhésus D | Hématologie |
| ELEC-HB | Électrophorèse de l'hémoglobine | Hématologie |
| GLYC | Glycémie à jeun | Biochimie |
| UREE | Urée sanguine | Biochimie |
| CREAT | Créatinine sanguine | Biochimie |
| CRP | Protéine C-réactive ultrasensible | Sérologie |
| TOXO | Toxoplasmose (IgG + IgM) | Sérologie |
| RUB | Rubéole (IgG + IgM) | Sérologie |
| AGHBS | Hépatite B — antigène HBs | Sérologie |
| AGHBC | Hépatite B — anticorps anti-HBc | Sérologie |
| HCV | Hépatite C — anti-HCV | Sérologie |
| WIDAL | Sérologie Widal & Felix | Sérologie |
| GE | Goutte épaisse & recherche de paludisme | Parasitologie |
| BU | Bandelette urinaire multitest | Microbiologie |
| TSH | Thyréostimuline | Hormonologie |
| VITD | Vitamine D (25-OH) | Hormonologie |

### 📋 Dossiers & analyses
- Vue centrale de tous les dossiers, filtrable par statut : brouillon, en cours, à valider, validé, imprimé.
- Recherche par patient, examen ou identifiant.
- Ouverture du détail d'un dossier, modification, aperçu et impression.
- Accès direct à la validation biologiste.

### 🫀 Cartographie 3D / anatomique
- Console biomédicale associant les résultats du dernier dossier du patient à des **systèmes anatomiques** (système vasculaire, hépatique, rénal, etc.).
- Extraction des indicateurs clés du dossier : hémoglobine, leucocytes, plaquettes, CRP.
- Zoom, déplacement, réinitialisation de la vue.
- Sélection du patient actif et lancement d'une impression officielle.
- Fiche de traçabilité des méthodes (ISO 15189).

### ✅ Validation biologiste
- Modale dédiée : récapitulatif du dossier, observations, identité du biologiste validateur.
- Horodatage automatique de la validation.
- Verrouillage du dossier une fois validé (statut `VALIDE`).
- Les dossiers à valider sont signalés par un badge dans la barre latérale.

### 🖨️ Impression & comptes rendus
- Aperçu fidèle avant impression.
- Trois modes : **A4 continu**, **A5 continu** et **Fiches A5**. Le mode Fiches A5 impose deux fiches A5 portrait par feuille A4 paysage, avec trait de découpe et un examen par fiche ; le mode A5 continu reste imprimable en double via l'option « 2 pages par feuille » du pilote.
- En-tête du laboratoire paramétrable : nom, centre, adresse, téléphone, e-mail, agrément, site web, biologiste, logo, signature.
- Rendu PDF via `@react-pdf/renderer` pour les trois modes d'impression.
- Courbe d'électrophorèse de l'hémoglobine dessinée dans le rapport.
- Code couleur par discipline et mise en évidence des valeurs hors normes.

### ⚙️ Administration
Quatre onglets :

1. **Laboratoire & en-tête** — coordonnées, agrément, biologiste, logo, signature, certification ISO 15189.
2. **Catalogue & prix** — activation des examens, modification des tarifs.
3. **Système & données** — sauvegarde JSON, restauration, purge des brouillons, réinitialisation d'usine.
4. **Équipements** — automates, techniques, échantillons, statut, examens affectés, dernière synchronisation.

---

## 3. Logique métier et interprétation

Le moteur d'interprétation se trouve dans `src/utils/interpretation.ts`.

### Plages de référence
- Priorité aux **références par âge et par sexe** (`ageReferences`).
- Repli sur les anciennes plages : enfant (`childRef`), femme (`femaleRef`), homme (`maleRef`), puis référence générale.
- Cas particulier de l'**électrophorèse Hb** : la plage dépend du profil génétique saisi (AA, AS, SS, AC, SC, CC, bêta-thal).

### Statuts d'une valeur
`LOW` · `NORMAL` · `HIGH` · `CRITICAL` · `UNDEFINED`

- Une valeur numérique hors plage est signalée « Bas » ou « Élevé ».
- Un écart important déclenche le statut **critique** (ex. valeur < 65 % du minimum, ou > 150 % du maximum).
- Une valeur non interprétable n'est **jamais** classée comme normale.
- Les sérologies texte sont interprétées : positif / négatif / non-réactif.

### Interprétations expertes
- **NFS / Hémogramme** : anémie (microcytaire, macrocytaire, normocytaire, hypochrome), polyglobulie, hyperleucocytose, leucopénie, neutropénie/agranulocytose, lymphocytose/lymphopénie, hyperéosinophilie, thrombopénie sévère ou modérée, thrombocytose. Niveaux d'alerte : `NOMINAL`, `WARNING`, `CRITICAL`.
- **Électrophorèse Hb** : 10 profils documentés (AA, AS, SS, AC, SC, CC, bêta-thal, S-bêta, HPFH, AE) avec conclusion clinique, conduite à tenir et **conseil génétique familial**.
- **Widal & Felix** : interprétation par titre (négatif, douteux 1/80, positif faible 1/160, positif 1/320, fort 1/640, très positif 1/1280, majeur ≥ 1/2560) avec recommandations cliniques.

> ⚠️ Ces interprétations sont une **aide à la décision**. Elles ne remplacent pas le jugement du biologiste, qui valide et signe le compte rendu.

---

## 4. Workflow d'un dossier

```
Création (assistant 3 étapes)
   │  1. Patient (existant ou nouveau)
   │  2. Examens / pack + type de prélèvement
   │  3. Récapitulatif + création
   ▼
BROUILLON ──► EN_COURS ──► A_VALIDER ──► VALIDE ──► IMPRIME
   │              │             │
   │              │             └── Validation biologiste (nom + horodatage)
   │              └── Saisie des résultats, calculs automatiques, interprétation
   └── Modifiable / supprimable
```

L'assistant de création (`NewDossierWizard`) permet aussi de **modifier un dossier existant** et de pré-sélectionner un pack.

---

## 5. Architecture technique

| Couche | Technologie |
|---|---|
| Framework UI | **React 19** + TypeScript |
| Build | **Vite 8** |
| Styles | **Tailwind CSS 4** (`@tailwindcss/vite`) |
| Animations | Framer Motion / Motion |
| Icônes | Lucide React |
| Base de données locale | **Dexie 4** (IndexedDB) |
| PDF | `@react-pdf/renderer` |
| PWA | `vite-plugin-pwa` (Workbox) |
| IA (prévue) | `@google/genai` (Gemini) |
| Scripts | `tsx` |

### Principes
- **Local-first** : toutes les données restent sur le poste.
- **Aucun backend** : pas d'API, pas de compte distant.
- **PWA** : installation sur poste/mobile, cache des ressources, mise à jour contrôlée.
- **Thème clair** avec panneaux glassmorphism, typographie Plus Jakarta Sans / JetBrains Mono.
- Interface responsive (barre latérale sur desktop, navigation adaptée sur mobile).

### Flux de données
`App.tsx` charge les tables au démarrage via `StorageService`, conserve l'état en mémoire (React), puis **persiste automatiquement** chaque modification dans IndexedDB. Les composants sont purement présentationnels et remontent les actions à `App.tsx`.

---

## 6. Arborescence du projet

```
CHAPLABO1/
├── index.html                  # Point d'entrée HTML, polices, métadonnées SEO
├── package.json
├── vite.config.ts              # React, Tailwind, PWA, alias @
├── tsconfig.json
├── metadata.json               # Métadonnées de l'application
├── .env.example                # Variables Gemini / APP_URL
├── public/
│   └── Doctors-amico.svg
├── scripts/
│   └── importAccess.ts         # Import d'examens depuis un export Access
├── src/
│   ├── main.tsx                # Bootstrap React
│   ├── App.tsx                 # État global, navigation, orchestration
│   ├── index.css               # Thème Tailwind, glassmorphism, scrollbars
│   ├── types/
│   │   └── index.ts            # Tous les types métier
│   ├── data/
│   │   ├── initialData.ts      # Catalogue, paramètres, prescripteurs, automates
│   │   └── importedExams.ts    # Examens importés (TSH, Vitamine D)
│   ├── utils/
│   │   ├── db.ts               # Schéma Dexie (ChaplabDB)
│   │   ├── storage.ts          # CRUD, sauvegarde/restauration, reset
│   │   ├── interpretation.ts   # Moteur d'interprétation biologique
│   │   └── idGenerator.ts      # Génération d'identifiants
│   └── components/
│       ├── home/               # LandingPageView
│       ├── auth/               # LoginView, LoginModal
│       ├── layout/             # Sidebar, Header
│       ├── dashboard/          # DashboardView, CustomCalendar
│       ├── patients/           # PatientsView, NewPatientModal, PatientProfileView
│       ├── wizard/             # NewDossierWizard (3 étapes)
│       ├── packs/              # PacksView
│       ├── exams/              # ExamsCatalogView
│       ├── reports/            # ReportsView, ValidationModal
│       ├── dossiers/           # DossierDetailModal
│       ├── saisie/             # ResultGrid, ElectrophoresisCurve
│       ├── anatomy/            # AnatomyView
│       ├── admin/              # AdminView, PwaUpdater
│       ├── print/              # ReportPrintModal, ReportPDF, ReportSheetsPDF
│       └── common/             # BrandLogo
└── dist/                       # Build de production
```

---

## 7. Modèle de données

### `Patient`
`id`, `nom`, `prenom`, `sexe` (`M`/`F`), `age`, `dateNaissance`, `telephone`, `prescripteur`, `service`, `prelevement`, `renseignementsCliniques`, `groupeSanguin?`, `dateCreation`.

### `ExamDefinition`
`id`, `code`, `category`, `name`, `shortName?`, `description?`, `sampleTypeDefault`, `price`, `active`, `sections[]`.

Chaque **section** contient des `ExamParameter` : `id`, `name`, `unit?`, `type` (`number` | `text` | `select` | `textarea`), `options?`, `reference?`, `femaleRef?`, `maleRef?`, `childRef?`, `ageReferences?`, `highlightColor?`.

### `DossierReport`
`id`, `patientId`, `date`, `nomExamen`, `type`, `sampleType`, `automateType`, `prescripteur`, `service`, `statut`, `biologisteValidateur?`, `dateValidation?`, `observations?`, `autoInterpretation?`, `examensInclus[]`, `resultats{}`, `examAutomates?`, `printFormatDefault?`.

### `LabSettings`
Identité du laboratoire : `labName`, `labCenter`, `labAddress`, `labPhone`, `labEmail`, `labAgrement`, `labWebsite`, `labBiologist`, `logoUrl?`, `signatureUrl?`.

### `Equipment`
`id`, `nom`, `type`, `technique`, `echantillon`, `status` (`ONLINE` | `STANDBY` | `MAINTENANCE`), `assignedExams[]`, `lastSync?`.

### `Prescriber`
`id`, `nom`, `titre`, `service`, `dossiersCount`.

### Tables IndexedDB (`ChaplabDB`)
`patients`, `dossiers`, `catalog`, `equipments`, `prescribers`, `settings`.

---

## 8. Démarrage rapide

### Prérequis
- **Node.js 20+** (ou Bun)
- npm (ou bun)

### Installation

```bash
cd /Users/ivane/Downloads/CHAPLAB/CHAPLABO1
npm install
```

### Développement

```bash
npm run dev
```

L'application est servie sur **http://localhost:3000/** (hôte `0.0.0.0`, donc accessible depuis le réseau local).

### Build de production

```bash
npm run build     # génère dist/
npm run preview   # prévisualise le build
```

### Vérification TypeScript

```bash
npm run lint      # tsc --noEmit
```

### Nettoyage

```bash
npm run clean     # supprime dist/ et server.js
```

### Variables d'environnement (optionnelles)

Copier `.env.example` vers `.env` :

```env
GEMINI_API_KEY="..."
APP_URL="..."
```

Ces variables ne sont utiles que pour les fonctions Gemini / le déploiement ; l'application locale n'en dépend pas.

---

## 9. Connexion

L'écran de connexion est une **simulation locale** (aucune authentification serveur) :

| Identifiant | Mot de passe |
|---|---|
| `admin` | `admin` |

Toute autre combinaison affiche « Identifiant ou mot de passe incorrect ».

> 🔒 Cette protection est purement cosmétique. Ne pas exposer l'application sur un réseau non maîtrisé sans ajouter une authentification réelle.

---

## 10. Données, sauvegarde et restauration

### Stockage
- Base **IndexedDB** nommée `ChaplabDB`, sur le poste et le navigateur utilisés.
- Les modifications sont enregistrées automatiquement (patients, dossiers, catalogue, paramètres).
- Aucune synchronisation entre appareils.

### Sauvegarde
Menu **Administration → Système & Données → Télécharger Sauvegarde (.json)**.

Le fichier contient :

```json
{
  "version": "2.5.0",
  "exportDate": "…",
  "patients": [],
  "dossiers": [],
  "settings": {},
  "catalog": [],
  "equipments": [],
  "prescribers": []
}
```

### Restauration
- Validation complète du JSON **avant** toute écriture (structure, champs obligatoires).
- Import **atomique multi-tables** : en cas d'échec, les données existantes sont préservées.
- Possibilité de purger uniquement les dossiers au statut `BROUILLON`.
- **Réinitialisation d'usine** : efface patients, dossiers, prescripteurs, puis restaure le catalogue et les automates par défaut.

> 💾 **Recommandation** : télécharger régulièrement une sauvegarde. Les données peuvent être perdues en cas de panne du disque, de nettoyage du navigateur ou de navigation privée.

---

## 11. Impression des comptes rendus

Trois mises en page sont disponibles depuis l'aperçu :

| Format | Usage |
|---|---|
| **A4 continu** | Compte rendu complet, en-tête du laboratoire, résultats, interprétation, signature |
| **A5 continu** | Format compact A5, imprimable en double sur une feuille A4 via le pilote d'impression |
| **Fiches A5** | Deux fiches A5 portrait par feuille A4 paysage, avec trait de découpe ; un examen par fiche |

Le mode Fiches A5 présente chaque examen sur une fiche autonome, y compris la NFS. L'impression NFS est limitée aux 11 lignes du modèle du laboratoire (globules blancs, globules rouges, hémoglobine, hématocrite, VGM, TCMH, CCMH, plaquettes, granulocytes, lymphocytes, monocytes) ; les autres paramètres restent stockés mais ne sont ni saisis ni imprimés. Les plages affichées sont celles du modèle, dont la plage universelle des monocytes (1,7–9,3 %), fusionnée sur les trois colonnes d'âge. En profil 3-part (BC-30S), la ligne Monocytes reprend MID% ; en 5-part, la ligne Granulocytes reprend NEUT%. Le tableau `Paramètres | Résultats | Valeurs normales` affiche les colonnes Adultes, Enfants et NNé, avec la colonne de l'âge du patient surlignée et une astérisque lorsqu'une référence générale est utilisée faute de plage pédiatrique.

Le rendu intègre :
- le logo et les coordonnées du laboratoire ;
- l'identité et les renseignements cliniques du patient ;
- les résultats organisés par examen et par section ;
- les unités, plages de référence et statuts colorés ;
- les commentaires et l'interprétation automatique ;
- la courbe d'électrophorèse Hb lorsqu'elle est concernée ;
- le nom du biologiste validateur, la date et l'heure de validation.

L'impression utilise le CSS `@media print` et/ou le rendu PDF `@react-pdf/renderer`.

---

## 12. PWA et mode hors-ligne

- Manifeste : nom **CHAPLAB**, thème clair, affichage `standalone`.
- Service Worker généré par Workbox.
- Pré-cache des assets (`js`, `css`, `html`, `ico`, `png`, `svg`, `woff2`).
- Cache des polices Google Fonts (`CacheFirst`, 1 an).
- Mise à jour contrôlée : `PwaUpdater` affiche une invite plein écran, avec rechargement forcé après activation.
- L'application reste utilisable hors-ligne une fois chargée.

Pour tester la PWA : `npm run build` puis `npm run preview`, et servir le build en HTTPS (ou `localhost`).

---

## 13. Import de données Access

Le script `scripts/importAccess.ts` permet d'importer des examens depuis un export Access (dossier `access_export`).

```bash
npm run import:access
```

Il :
1. lit les fichiers d'export ;
2. détecte les doublons par identifiant ;
3. ajoute les nouveaux examens dans `src/data/importedExams.ts` ;
4. génère un rapport (`import-report.txt`).

Exemple de rapport existant :

```
Examens lus : 2
Nouveaux examens : 2
- EXM-HORM-TSH : Thyréostimuline (TSH)
- EXM-HORM-VITD : Vitamine D (25-OH)
```

---

## 14. Limites connues et points de vigilance

| Sujet | Détail |
|---|---|
| **Authentification** | Simulation `admin` / `admin`, sans contrôle d'accès réel ni rôles. |
| **Stockage local** | Données liées au navigateur et au poste ; pas de synchronisation multi-utilisateurs. |
| **Cohérence des packs** | Certains identifiants d'examens référencés par les packs (`EXM-GS-RH`, `EXM-BIO-RENAL`, `EXM-BIO-LIPIDIQUE`, `EXM-IONOGRAMME`, `EXM-SERO-INFECTIEUX`) ne correspondent pas aux identifiants du catalogue actuel (`EXM-HEMATO-GS-RH`, etc.). Les packs peuvent donc sélectionner moins d'examens que prévu — à corriger avant usage en production. |
| **Interprétations** | Aide à la décision uniquement ; validation biologiste obligatoire. |
| **Sécurité** | Aucun chiffrement des données IndexedDB, aucun audit trail signé. |
| **Réglementation** | Pour un usage clinique réel, prévoir conformité RGPD / réglementation locale, traçabilité, sauvegardes chiffrées et gestion des accès. |
| **Gemini** | Dépendance déclarée mais non branchée dans les parcours actuels. |
| **Build** | `vite.config.ts` utilise `__dirname` (avertissement Vite sur le `configLoader` natif). |

---

## 15. Pistes d'évolution

- Authentification réelle avec rôles (technicien, biologiste, administrateur).
- Chiffrement local et export PDF signé électroniquement.
- Synchronisation serveur / multi-postes.
- Connexion bidirectionnelle des automates (ASTM / HL7).
- Gestion des contrôles de qualité internes (CIQ, Levey-Jennings).
- Envoi des comptes rendus par e-mail / WhatsApp.
- Tableau de bord qualité ISO 15189 et journal d'audit.
- Correction et unification des identifiants d'examens des packs.
- Internationalisation (français / anglais).

---

## Contact

**CHAPLAB — Centre de Biologie Médicale**
14 Boulevard de la République, Plateau Medical Park, Abidjan, Côte d'Ivoire
📞 +225 07 48 25 19 43 · ✉️ direction@chaplab.ci · 🌐 https://chaplab.ci
Agrément : AGR-MINSAN-2026-048

---

<p align="center"><em>CHAPLAB Medical LIS — conçu pour les laboratoires qui veulent aller vite, sans sacrifier la rigueur.</em></p>
