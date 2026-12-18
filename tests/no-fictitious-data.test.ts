import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/database/schema';
import {
  EXAM_CATALOG,
  INITIAL_DOSSIERS,
  INITIAL_EQUIPMENTS,
  INITIAL_PATIENTS,
  INITIAL_PRESCRIBERS,
} from '../src/data/initialData';
import { loadAccountingData } from '../src/accounting/storage';
import { StorageService } from '../src/utils/storage';
import type { Equipment } from '../src/types';

const legacyDemoEquipments: Equipment[] = [
  {
    id: 'EQ-01',
    nom: 'Mindray BC-30s',
    type: 'Automate d’Hématologie Numération 3-Part Diff',
    technique: 'Impédance volumétrique & photométrie sans cyanure',
    echantillon: 'Sang total EDTA (tube violet)',
    status: 'ONLINE',
    assignedExams: ['EXM-NFS'],
    lastSync: 'Il y a 3 minutes',
  },
  {
    id: 'EQ-02',
    nom: 'Sysmex XN-L 550',
    type: 'Automate d’Hématologie 5-Part Diff & Réticulocytes',
    technique: 'Cytométrie en flux par fluorescence',
    echantillon: 'Sang total EDTA',
    status: 'ONLINE',
    assignedExams: ['EXM-NFS'],
    lastSync: 'Il y a 12 minutes',
  },
  {
    id: 'EQ-03',
    nom: 'Selectra ProM Clinical Chemistry',
    type: 'Automate de Biochimie Clinique',
    technique: 'Spectrophotométrie enzymatique et cinétique UV',
    echantillon: 'Sérum / Plasma hépariné (tube sec/vert)',
    status: 'ONLINE',
    assignedExams: ['EXM-BIO-GLYCEMIE', 'EXM-BIO-RENAL'],
    lastSync: 'Il y a 5 minutes',
  },
  {
    id: 'EQ-04',
    nom: 'Interlab G26 / Sebia Densitometer',
    type: 'Chambre d’Électrophorèse Automatisée',
    technique: 'Électrophorèse sur acétate de cellulose tampon alcalin pH 8.6',
    echantillon: 'Hémolysat sur sang total EDTA',
    status: 'STANDBY',
    assignedExams: ['EXM-ELECTRO-HB'],
    lastSync: 'Aujourd’hui 08:30',
  },
];

describe('Absence de données fictives', () => {
  beforeEach(async () => {
    await db.equipments.clear();
    await db.prescribers.clear();
    await db.patients.clear();
    await db.dossiers.clear();
  });

  it('ne précharge aucun prescripteur, patient, dossier ni automate de démonstration', () => {
    expect(INITIAL_PRESCRIBERS).toEqual([]);
    expect(INITIAL_EQUIPMENTS).toEqual([]);
    expect(INITIAL_PATIENTS).toEqual([]);
    expect(INITIAL_DOSSIERS).toEqual([]);
    // Le catalogue d'examens reste la seule référence préchargée.
    expect(EXAM_CATALOG.length).toBeGreaterThan(0);
  });

  it('purge les automates de démonstration hérités de la base locale', async () => {
    await StorageService.saveEquipments(legacyDemoEquipments);
    expect(await db.equipments.count()).toBe(4);

    const loaded = await StorageService.getEquipments();
    expect(loaded).toEqual([]);
    expect(await db.equipments.count()).toBe(0);
  });

  it('conserve un équipement réel saisi par le laboratoire', async () => {
    const real: Equipment = {
      id: 'EQ-LABO-01',
      nom: 'Automate du laboratoire',
      type: 'Automate de biochimie',
      technique: 'Spectrophotométrie',
      echantillon: 'Sérum',
      status: 'ONLINE',
      assignedExams: [],
    };
    await StorageService.saveEquipments([real]);
    const loaded = await StorageService.getEquipments();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('EQ-LABO-01');
  });

  it('factoryReset laisse la comptabilité et les annuaires vides', async () => {
    await StorageService.saveEquipments(legacyDemoEquipments);
    await StorageService.factoryReset();
    expect(await db.equipments.count()).toBe(0);
    expect(await db.prescribers.count()).toBe(0);
    expect(await db.patients.count()).toBe(0);
    expect(await db.dossiers.count()).toBe(0);
    const accounting = await loadAccountingData();
    expect(accounting.months).toEqual([]);
    expect(accounting.expenses).toEqual([]);
    expect(accounting.employees).toEqual([]);
    expect(accounting.payroll).toEqual([]);
    expect(accounting.prescribers).toEqual([]);
  });
});
