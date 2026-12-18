import {
  DEFAULT_LAB_SETTINGS,
  EXAM_CATALOG,
  INITIAL_EQUIPMENTS,
} from '../data/initialData';
import {
  DossierReport,
  Equipment,
  ExamDefinition,
  LabSettings,
  Patient,
  Prescriber,
} from '../types';
import { db } from './db';
import {
  logAudit,
  readMigrationReport,
  syncAll,
  syncCatalog,
  syncDossiers,
} from '../database/sync';
import { refreshReferenceRuntime as refreshReferenceRuntimeFromDb } from '../database/references';

const SETTINGS_ID = 'main_settings';
const BACKUP_VERSION = '3.0.0';
const SCHEMA_VERSION = 3;

export const StorageService = {
  async getPatients(): Promise<Patient[]> {
    try {
      return await db.patients.toArray();
    } catch (e) {
      console.error('Error reading patients from storage', e);
      return [];
    }
  },

  async savePatients(patients: Patient[]) {
    try {
      await db.transaction('rw', db.patients, async () => {
        await db.patients.clear();
        if (patients.length > 0) {
          await db.patients.bulkAdd(patients);
        }
      });
      // Les statuts des résultats dépendent de l'âge et du sexe du patient :
      // on rafraîchit le miroir relationnel après modification des patients.
      const [dossiers, catalog] = await Promise.all([
        db.dossiers.toArray(),
        db.catalog.toArray(),
      ]);
      if (dossiers.length > 0 && catalog.length > 0) {
        await syncDossiers(db, dossiers, patients, catalog);
      }
    } catch (e) {
      console.error('Error saving patients', e);
      // Ne pas masquer l'erreur — remonter pour que l'UI puisse informer l'utilisateur
      throw new Error('Échec de la sauvegarde des patients. Données non modifiées.');
    }
  },

  async getDossiers(): Promise<DossierReport[]> {
    try {
      return await db.dossiers.toArray();
    } catch (e) {
      console.error('Error reading dossiers from storage', e);
      return [];
    }
  },

  async saveDossiers(dossiers: DossierReport[]) {
    try {
      await db.transaction('rw', db.dossiers, async () => {
        await db.dossiers.clear();
        if (dossiers.length > 0) {
          await db.dossiers.bulkAdd(dossiers);
        }
      });
      const [patients, catalog] = await Promise.all([
        db.patients.toArray(),
        db.catalog.toArray(),
      ]);
      if (catalog.length > 0) {
        await syncDossiers(db, dossiers, patients, catalog);
      }
    } catch (e) {
      console.error('Error saving dossiers', e);
      throw new Error('Échec de la sauvegarde des dossiers. Données non modifiées.');
    }
  },

  async getSettings(): Promise<LabSettings> {
    try {
      const data = await db.settings.get(SETTINGS_ID);
      // Les anciennes sauvegardes ne contiennent pas les champs d'en-tête et
      // de pied de page ajoutés en 3.0 : les valeurs par défaut complètent
      // sans jamais écraser une personnalisation existante.
      if (data) return { ...DEFAULT_LAB_SETTINGS, ...data };
    } catch (e) {
      console.error('Error reading settings', e);
    }
    await this.saveSettings(DEFAULT_LAB_SETTINGS);
    return DEFAULT_LAB_SETTINGS;
  },

  async saveSettings(settings: LabSettings) {
    try {
      await db.settings.put({ ...settings, id: SETTINGS_ID } as any);
    } catch (e) {
      console.error('Error saving settings', e);
      throw new Error('Échec de la sauvegarde des paramètres.');
    }
  },

  async getCatalog(): Promise<ExamDefinition[]> {
    try {
      const data = await db.catalog.toArray();
      if (data.length > 0) {
        const refreshedExamIds = new Set([
          'EXM-NFS',
          'EXM-ELECTRO-HB',
          'EXM-SERO-WIDAL',
        ]);
        const updated = data.map((ex) => {
          if (!refreshedExamIds.has(ex.id)) return ex;
          const definition = EXAM_CATALOG.find((e) => e.id === ex.id);
          if (!definition) return ex;
          return {
            ...ex,
            // La structure et l'ordre des paramètres sont pilotés par le code.
            // Le prix, l'activation et l'identifiant restent ceux de la base.
            name: definition.name,
            shortName: definition.shortName,
            description: definition.description,
            category: definition.category,
            sampleTypeDefault: definition.sampleTypeDefault,
            sections: definition.sections,
          };
        });
        return updated;
      }
    } catch (e) {
      console.error('Error reading catalog', e);
    }
    await this.saveCatalog(EXAM_CATALOG);
    return EXAM_CATALOG;
  },

  async saveCatalog(catalog: ExamDefinition[]) {
    try {
      await db.transaction('rw', db.catalog, async () => {
        await db.catalog.clear();
        if (catalog.length > 0) {
          await db.catalog.bulkAdd(catalog);
        }
      });
      await syncCatalog(db, catalog);
    } catch (e) {
      console.error('Error saving catalog', e);
      throw new Error('Échec de la sauvegarde du catalogue.');
    }
  },

  async getEquipments(): Promise<Equipment[]> {
    try {
      const data = await db.equipments.toArray();
      if (data.length > 0) {
        // Purge des automates de démonstration des versions précédentes
        // (liste non modifiable par l'interface) ; tout équipement réel saisi
        // ou importé avec un autre identifiant/nom est conservé.
        const legacyDemoIds = new Set(['EQ-01', 'EQ-02', 'EQ-03', 'EQ-04']);
        const legacyDemoNames = new Set([
          'Mindray BC-30s',
          'Sysmex XN-L 550',
          'Selectra ProM Clinical Chemistry',
          'Interlab G26 / Sebia Densitometer',
        ]);
        const onlyLegacyDemo = data.every(
          (eq) => legacyDemoIds.has(eq.id) && legacyDemoNames.has(eq.nom)
        );
        if (!onlyLegacyDemo) return data;
        await this.saveEquipments(INITIAL_EQUIPMENTS);
        return INITIAL_EQUIPMENTS;
      }
    } catch (e) {
      console.error('Error reading equipments', e);
    }
    await this.saveEquipments(INITIAL_EQUIPMENTS);
    return INITIAL_EQUIPMENTS;
  },

  async saveEquipments(equipments: Equipment[]) {
    try {
      await db.transaction('rw', db.equipments, async () => {
        await db.equipments.clear();
        if (equipments.length > 0) {
          await db.equipments.bulkAdd(equipments);
        }
      });
    } catch (e) {
      console.error('Error saving equipments', e);
      throw new Error('Échec de la sauvegarde des équipements.');
    }
  },

  async getPrescribers(): Promise<Prescriber[]> {
    try {
      return await db.prescribers.toArray();
    } catch (e) {
      console.error('Error reading prescribers', e);
      return [];
    }
  },

  async savePrescribers(prescribers: Prescriber[]) {
    try {
      await db.transaction('rw', db.prescribers, async () => {
        await db.prescribers.clear();
        if (prescribers.length > 0) {
          await db.prescribers.bulkAdd(prescribers);
        }
      });
    } catch (e) {
      console.error('Error saving prescribers', e);
      throw new Error('Échec de la sauvegarde des prescripteurs.');
    }
  },

  /**
   * Initialise le miroir relationnel 3.0 au démarrage.
   * Idempotent : les références existantes (même approuvées) ne sont pas écrasées.
   */
  async syncModel(): Promise<void> {
    try {
      const [patients, dossiers, catalog] = await Promise.all([
        this.getPatients(),
        this.getDossiers(),
        this.getCatalog(),
      ]);
      await syncAll(db, patients, dossiers, catalog);
      await refreshReferenceRuntimeFromDb(db);
    } catch (e) {
      console.error('Erreur de synchronisation du modèle 3.0', e);
    }
  },

  /** Recharge le référentiel validé après une action d'administration. */
  async refreshReferenceRuntime(): Promise<number> {
    try {
      return await refreshReferenceRuntimeFromDb(db);
    } catch (e) {
      console.error('Erreur de chargement du référentiel validé', e);
      return 0;
    }
  },

  async getMigrationReport() {
    return readMigrationReport();
  },

  async exportDatabaseBackup(): Promise<void> {
    const backup = {
      version: BACKUP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      exportDate: new Date().toISOString(),
      patients: await this.getPatients(),
      dossiers: await this.getDossiers(),
      settings: await this.getSettings(),
      catalog: await this.getCatalog(),
      equipments: await this.getEquipments(),
      prescribers: await this.getPrescribers(),
      // Modèle relationnel 3.0
      dossierExams: await db.dossierExams.toArray(),
      examParameters: await db.examParameters.toArray(),
      results: await db.results.toArray(),
      referenceRanges: await db.referenceRanges.toArray(),
      referenceVersions: await db.referenceVersions.toArray(),
      validations: await db.validations.toArray(),
      methods: await db.methods.toArray(),
      // Module Comptabilité (v3)
      accountingSettings: await db.accountingSettings.toArray(),
      accountingMonths: await db.accountingMonths.toArray(),
      accountingExpenses: await db.accountingExpenses.toArray(),
      accountingEmployees: await db.accountingEmployees.toArray(),
      accountingPayroll: await db.accountingPayroll.toArray(),
      accountingPrescribers: await db.accountingPrescribers.toArray(),
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CHAPLAB_Sauvegarde_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    await logAudit(db, 'BACKUP_EXPORTED', 'backup', `backup-${Date.now()}`, 'system', {
      version: BACKUP_VERSION,
      patients: backup.patients.length,
      dossiers: backup.dossiers.length,
    });
  },

  /**
   * Valide la structure d'une sauvegarde avant toute écriture.
   * Retourne une liste de messages d'erreur (vide = valide).
   */
  validateBackup(data: any): string[] {
    const errors: string[] = [];
    if (!data || typeof data !== 'object') {
      errors.push('Le fichier ne contient pas un objet JSON valide.');
      return errors;
    }
    if (data.patients !== undefined && !Array.isArray(data.patients)) {
      errors.push('Le champ "patients" doit être un tableau.');
    }
    if (data.dossiers !== undefined && !Array.isArray(data.dossiers)) {
      errors.push('Le champ "dossiers" doit être un tableau.');
    }
    if (data.catalog !== undefined && !Array.isArray(data.catalog)) {
      errors.push('Le champ "catalog" doit être un tableau.');
    }

    // Modèle relationnel 3.0 : tous les champs optionnels doivent être des tableaux.
    const relationalKeys = [
      'dossierExams',
      'examParameters',
      'results',
      'referenceRanges',
      'referenceVersions',
      'validations',
      'methods',
    ];
    for (const key of relationalKeys) {
      if (data[key] !== undefined && !Array.isArray(data[key])) {
        errors.push(`Le champ "${key}" doit être un tableau.`);
      }
    }
    // Module Comptabilité : champs optionnels (sauvegardes antérieures compatibles).
    const accountingKeys = [
      'accountingSettings',
      'accountingMonths',
      'accountingExpenses',
      'accountingEmployees',
      'accountingPayroll',
      'accountingPrescribers',
    ];
    for (const key of accountingKeys) {
      if (data[key] !== undefined && !Array.isArray(data[key])) {
        errors.push(`Le champ "${key}" doit être un tableau.`);
      }
    }
    if (data.schemaVersion !== undefined && typeof data.schemaVersion !== 'number') {
      errors.push('Le champ "schemaVersion" doit être un nombre.');
    }
    // Vérification des champs obligatoires des patients
    if (Array.isArray(data.patients)) {
      data.patients.forEach((p: any, i: number) => {
        if (!p.id || typeof p.id !== 'string') {
          errors.push(`Patient[${i}] : champ "id" manquant ou invalide.`);
        }
        if (!p.nom || typeof p.nom !== 'string') {
          errors.push(`Patient[${i}] (${p.id || '?'}) : champ "nom" manquant.`);
        }
      });
    }
    // Vérification des champs obligatoires des dossiers
    if (Array.isArray(data.dossiers)) {
      data.dossiers.forEach((d: any, i: number) => {
        if (!d.id || typeof d.id !== 'string') {
          errors.push(`Dossier[${i}] : champ "id" manquant ou invalide.`);
        }
        if (!d.patientId || typeof d.patientId !== 'string') {
          errors.push(`Dossier[${i}] (${d.id || '?'}) : champ "patientId" manquant.`);
        }
      });
    }
    return errors;
  },

  async importDatabaseBackup(
    jsonString: string
  ): Promise<{ success: boolean; errors: string[] }> {
    let data: any;
    try {
      data = JSON.parse(jsonString);
    } catch {
      return {
        success: false,
        errors: ["Le fichier sélectionné n'est pas un JSON valide."],
      };
    }

    // Valider la structure avant toute écriture — aucune donnée existante n'est touchée
    const validationErrors = this.validateBackup(data);
    if (validationErrors.length > 0) {
      return { success: false, errors: validationErrors };
    }

    try {
      // Import atomique multi-tables : si une opération échoue, tout est annulé
      await db.transaction(
        'rw',
        [
          db.patients,
          db.dossiers,
          db.catalog,
          db.equipments,
          db.prescribers,
          db.settings,
          db.dossierExams,
          db.examParameters,
          db.results,
          db.referenceRanges,
          db.referenceVersions,
          db.validations,
          db.methods,
          db.accountingSettings,
          db.accountingMonths,
          db.accountingExpenses,
          db.accountingEmployees,
          db.accountingPayroll,
          db.accountingPrescribers,
        ],
        async () => {
          if (Array.isArray(data.patients)) {
            await db.patients.clear();
            if (data.patients.length > 0) await db.patients.bulkAdd(data.patients);
          }
          if (Array.isArray(data.dossiers)) {
            await db.dossiers.clear();
            if (data.dossiers.length > 0) await db.dossiers.bulkAdd(data.dossiers);
          }
          if (data.settings && typeof data.settings === 'object') {
            await db.settings.put({ ...data.settings, id: SETTINGS_ID } as any);
          }
          if (Array.isArray(data.catalog) && data.catalog.length > 0) {
            await db.catalog.clear();
            await db.catalog.bulkAdd(data.catalog);
          }
          if (Array.isArray(data.equipments) && data.equipments.length > 0) {
            await db.equipments.clear();
            await db.equipments.bulkAdd(data.equipments);
          }
          if (Array.isArray(data.prescribers) && data.prescribers.length > 0) {
            await db.prescribers.clear();
            await db.prescribers.bulkAdd(data.prescribers);
          }

          // ── Restauration du modèle 3.0 ──
          // Les tables relationnelles sont toujours vidées avant restauration :
          // une sauvegarde 2.5.0 n'en contient pas, et le miroir est ensuite
          // reconstruit par syncAll(). Cela évite de conserver des enregistrements
          // orphelins provenant d'un import antérieur.
          const relational: Array<[string, any]> = [
            ['dossierExams', db.dossierExams],
            ['examParameters', db.examParameters],
            ['results', db.results],
            ['referenceRanges', db.referenceRanges],
            ['referenceVersions', db.referenceVersions],
            ['validations', db.validations],
            ['methods', db.methods],
          ];
          for (const [key, table] of relational) {
            await table.clear();
            if (Array.isArray(data[key]) && data[key].length > 0) {
              await table.bulkAdd(data[key]);
            }
          }

          // ── Restauration Comptabilité (v3) ──
          // Les sauvegardes antérieures au module n'ont pas ces clés : la
          // comptabilité est alors vide (cohérent avec les tables relationnelles).
          const accounting: Array<[string, any]> = [
            ['accountingSettings', db.accountingSettings],
            ['accountingMonths', db.accountingMonths],
            ['accountingExpenses', db.accountingExpenses],
            ['accountingEmployees', db.accountingEmployees],
            ['accountingPayroll', db.accountingPayroll],
            ['accountingPrescribers', db.accountingPrescribers],
          ];
          for (const [key, table] of accounting) {
            await table.clear();
            if (Array.isArray(data[key]) && data[key].length > 0) {
              await table.bulkAdd(data[key]);
            }
          }
        }
      );

      // Les sauvegardes 2.5.0 n'ont pas les tables 3.0 : on régénère le miroir.
      const [patients, dossiers, catalog] = await Promise.all([
        db.patients.toArray(),
        db.dossiers.toArray(),
        db.catalog.toArray(),
      ]);
      await syncAll(db, patients, dossiers, catalog);
      await refreshReferenceRuntimeFromDb(db);

      await logAudit(db, 'BACKUP_IMPORTED', 'backup', `import-${Date.now()}`, 'system', {
        sourceVersion: data.version ?? 'inconnue',
        schemaVersion: data.schemaVersion ?? 1,
        patients: patients.length,
        dossiers: dossiers.length,
      });

      return { success: true, errors: [] };
    } catch (e) {
      console.error('Failed to import backup JSON', e);
      return {
        success: false,
        errors: [
          "Erreur lors de l'écriture en base. Les données existantes sont préservées.",
        ],
      };
    }
  },

  async factoryReset(): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.patients,
        db.dossiers,
        db.catalog,
        db.equipments,
        db.prescribers,
        db.dossierExams,
        db.examParameters,
        db.results,
        db.referenceRanges,
        db.referenceVersions,
        db.validations,
        db.auditLogs,
        db.methods,
        db.backups,
        db.accountingSettings,
        db.accountingMonths,
        db.accountingExpenses,
        db.accountingEmployees,
        db.accountingPayroll,
        db.accountingPrescribers,
      ],
      async () => {
        await db.patients.clear();
        await db.dossiers.clear();
        await db.catalog.clear();
        if (EXAM_CATALOG.length > 0) await db.catalog.bulkAdd(EXAM_CATALOG);
        await db.equipments.clear();
        if (INITIAL_EQUIPMENTS.length > 0)
          await db.equipments.bulkAdd(INITIAL_EQUIPMENTS);
        await db.prescribers.clear();
        await db.dossierExams.clear();
        await db.examParameters.clear();
        await db.results.clear();
        await db.referenceRanges.clear();
        await db.referenceVersions.clear();
        await db.validations.clear();
        await db.auditLogs.clear();
        await db.methods.clear();
        await db.backups.clear();
        await db.accountingSettings.clear();
        await db.accountingMonths.clear();
        await db.accountingExpenses.clear();
        await db.accountingEmployees.clear();
        await db.accountingPayroll.clear();
        await db.accountingPrescribers.clear();
      }
    );
    await this.saveSettings(DEFAULT_LAB_SETTINGS);
    await syncCatalog(db, EXAM_CATALOG);
    await refreshReferenceRuntimeFromDb(db);
    await logAudit(db, 'DATABASE_RESET', 'database', 'ChaplabDB', 'system');
  },
};
