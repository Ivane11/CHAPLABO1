/**
 * Libellés et sources d'impression de la NFS.
 *
 * Le modèle de compte rendu du laboratoire utilise des noms simples
 * (« Globules blancs », « Hémoglobine », « VGM »…) plutôt que les noms
 * techniques du catalogue. Les identifiants et les unités restent ceux de
 * l'application : seul l'affichage papier est adapté.
 *
 * Le modèle ne comporte que onze lignes. Pour rester fidèle aux automates,
 * deux d'entre elles changent de source selon le profil de formule :
 * - 3-part (BC-30S) : la ligne « Monocytes » reprend MID% ;
 * - 5-part : la ligne « Granulocytes » reprend NEUT%.
 * Les valeurs sont copiées dans un objet d'impression, sans jamais modifier
 * les résultats stockés.
 */
import type { NfsDifferentialMode } from '../data/automates';
import { NFS_PRINT_PARAM_IDS } from '../data/automates';

const NFS_PRINT_LABELS: Record<string, string> = {
  NFS_WBC: 'Globules blancs',
  NFS_RBC: 'Globules rouges',
  NFS_HGB: 'Hémoglobine',
  NFS_HCT: 'Hématocrite',
  NFS_MCV: 'VGM',
  NFS_MCH: 'TCMH',
  NFS_MCHC: 'CCMH',
  NFS_PLT: 'Plaquettes',
  NFS_GRA_PCT: 'Granulocytes',
  NFS_LYM_PCT: 'Lymphocytes',
  NFS_MONO_PCT: 'Monocytes',
};

/** Libellé imprimé d'un paramètre NFS, ou son nom de catalogue par défaut. */
export function getNfsPrintLabel(parameter: {
  id: string;
  name: string;
}): string {
  return NFS_PRINT_LABELS[parameter.id] ?? parameter.name;
}

/** Vrai si la valeur NFS est réellement renseignée (0 compris). */
export function hasNfsValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

/**
 * Clé native de l'automate qui alimente une ligne du modèle.
 * Les autres lignes utilisent directement leur propre clé.
 */
export function getNfsModelSourceId(
  modelParameterId: string,
  mode: NfsDifferentialMode
): string {
  if (mode === '3-part' && modelParameterId === 'NFS_MONO_PCT') {
    return 'NFS_MID_PCT';
  }
  if (mode !== '3-part' && modelParameterId === 'NFS_GRA_PCT') {
    return 'NFS_NEUT_PCT';
  }
  return modelParameterId;
}

/**
 * Clé réellement utilisée pour une ligne imprimée.
 *
 * La clé native du profil courant est prioritaire. Si elle est vide, une
 * valeur historique présente sous la clé du modèle est conservée pour ne pas
 * perdre les dossiers saisis avant ce mapping.
 */
export function getNfsModelResultId(
  modelParameterId: string,
  mode: NfsDifferentialMode,
  results: Record<string, any>
): string {
  const sourceId = getNfsModelSourceId(modelParameterId, mode);
  if (sourceId === modelParameterId) return modelParameterId;
  return hasNfsValue(results[sourceId]) ? sourceId : modelParameterId;
}

/**
 * Copie des résultats NFS où chaque ligne du modèle porte la valeur de sa
 * source automate. L'objet d'origine n'est jamais modifié.
 */
export function buildNfsPrintResults(
  results: Record<string, any>,
  mode: NfsDifferentialMode
): Record<string, any> {
  const next = { ...results };

  for (const modelId of NFS_PRINT_PARAM_IDS) {
    const sourceId = getNfsModelResultId(modelId, mode, results);
    if (sourceId === modelId) continue;
    next[modelId] = results[sourceId];
  }

  return next;
}
