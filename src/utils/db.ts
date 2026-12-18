/**
 * Compatibilité : les imports historiques `utils/db` continuent de fonctionner.
 * Le schéma est désormais défini dans `src/database/schema.ts`.
 */
export { db, ChaplabDatabase, DB_NAME, DB_VERSION } from '../database/schema';
