import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_SESSION_KEY,
  clearAppSession,
  loadAppSession,
  restoreView,
  saveAppSession,
} from '../src/utils/appSession';

class MemoryStorage {
  private store = new Map<string, string>();

  get length() {
    return this.store.size;
  }

  clear() {
    this.store.clear();
  }

  getItem(key: string) {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  key(index: number) {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.store.delete(key);
  }

  setItem(key: string, value: string) {
    this.store.set(key, String(value));
  }
}

describe('Session applicative — persistance après actualisation', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enregistre la session et la dernière vue puis les restaure', () => {
    saveAppSession('accounting');
    const session = loadAppSession();
    expect(session).not.toBeNull();
    expect(session?.authenticated).toBe(true);
    expect(session?.lastView).toBe('accounting');
    expect(session?.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('ne déconnecte pas : une session relue reste authentifiée', () => {
    saveAppSession('patients');
    const restored = loadAppSession();
    expect(restored?.authenticated).toBe(true);
    expect(restoreView(restored!.lastView)).toBe('patients');
  });

  it('efface la session uniquement sur déconnexion explicite', () => {
    saveAppSession('dashboard');
    clearAppSession();
    expect(storage.getItem(APP_SESSION_KEY)).toBeNull();
    expect(loadAppSession()).toBeNull();
  });

  it('refuse une session absente, corrompue ou non authentifiée', () => {
    expect(loadAppSession()).toBeNull();

    storage.setItem(APP_SESSION_KEY, '{invalide');
    expect(loadAppSession()).toBeNull();

    storage.setItem(APP_SESSION_KEY, JSON.stringify({ authenticated: false, lastView: 'admin' }));
    expect(loadAppSession()).toBeNull();
  });

  it('restaure une vue valide et retombe sur le tableau de bord sinon', () => {
    expect(restoreView('reports')).toBe('reports');
    expect(restoreView('anatomy')).toBe('anatomy');
    expect(restoreView('packs')).toBe('packs');
    expect(restoreView('home')).toBe('home');
    // Une fiche patient n'est pas mémorisée : retour au registre.
    expect(restoreView('patient_profile')).toBe('patients');
    // Vue inconnue ou formulaire de connexion : jamais restaurés tels quels.
    expect(restoreView('login')).toBe('dashboard');
    expect(restoreView('vue-inexistante')).toBe('dashboard');
  });

  it('reste silencieux si le stockage local est indisponible', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqué');
      },
      setItem: () => {
        throw new Error('bloqué');
      },
      removeItem: () => {
        throw new Error('bloqué');
      },
    });
    expect(() => saveAppSession('dashboard')).not.toThrow();
    expect(loadAppSession()).toBeNull();
    expect(() => clearAppSession()).not.toThrow();
  });
});
