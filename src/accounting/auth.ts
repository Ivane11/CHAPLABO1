/**
 * Accès dédié au module Comptabilité.
 *
 * Authentification locale (hors ligne) : aucun état de session n'est
 * persisté. L'espace comptable se reverrouille systématiquement à chaque
 * ouverture, actualisation de page ou sortie du module. Il ne remplace pas
 * une sécurité serveur, mais protège l'accès à l'espace comptable sur le poste.
 */

export const ACCOUNTING_USERNAME = 'Chapmed';
export const ACCOUNTING_PASSWORD = 'chapmed2026';

export function verifyAccountingCredentials(
  username: string,
  password: string
): boolean {
  return (
    username.trim().toLowerCase() === ACCOUNTING_USERNAME.toLowerCase() &&
    password === ACCOUNTING_PASSWORD
  );
}
