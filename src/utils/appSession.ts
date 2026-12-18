/**
 * Session de la plateforme CHAPLAB (accès administrateur/laboratoire).
 *
 * La session est conservée dans localStorage : un actualisateur de page ou un
 * redémarrage du navigateur ne déconnecte plus l'utilisateur. Seule l'action
 * explicite « Déconnexion » efface la session.
 */

export const APP_SESSION_KEY = 'chaplab.session';

export interface AppSession {
  authenticated: boolean;
  lastView: string;
  updatedAt: string;
}

/** Vues restaurables après un rechargement (hors 'login'). */
const RESTORABLE_VIEWS = new Set([
  'home',
  'dashboard',
  'patients',
  'packs',
  'exams',
  'references',
  'reports',
  'anatomy',
  'accounting',
  'admin',
]);

export function loadAppSession(): AppSession | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(APP_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppSession> | null;
    if (!parsed || parsed.authenticated !== true) return null;
    return {
      authenticated: true,
      lastView:
        typeof parsed.lastView === 'string' ? parsed.lastView : 'dashboard',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

/**
 * Détermine la vue à rouvrir au chargement. Une fiche patient n'est jamais
 * restaurée directement (le patient consulté n'est pas mémorisé) : on revient
 * au registre des patients.
 */
export function restoreView(lastView: string): string {
  if (lastView === 'patient_profile') return 'patients';
  return RESTORABLE_VIEWS.has(lastView) ? lastView : 'dashboard';
}

export function saveAppSession(lastView: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const session: AppSession = {
      authenticated: true,
      lastView,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(APP_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Stockage indisponible (navigation privée stricte) : la session reste
    // active en mémoire jusqu'au prochain rechargement.
  }
}

export function clearAppSession(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(APP_SESSION_KEY);
  } catch {
    // ignore
  }
}
