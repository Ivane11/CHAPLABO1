import React from 'react';
import { AlertTriangle, Calculator } from 'lucide-react';
import { ExamDefinition, ExamParameter, Patient } from '../../types';
import { evaluateParameterValue, getEffectiveReference } from '../../utils/interpretation';
import {
  checkNfsConsistency,
  validateLeukocytePercentages,
} from '../../engines/calculation/hematology';
import {
  getNfsDifferentialMode,
  NFS_PRINT_PARAM_IDS,
} from '../../data/automates';
import {
  getNfsModelSourceId,
  getNfsPrintLabel,
  hasNfsValue,
} from '../../utils/nfsPrint';
import { ExamFormFrame } from './ExamFormFrame';
import { ExamCommentField } from './ExamCommentField';
import { ExamFormMeta, ExamFormTheme } from './types';

interface NfsFormProps {
  exam: ExamDefinition;
  resultsData: Record<string, any>;
  activePatient: Patient;
  theme: ExamFormTheme;
  readOnly?: boolean;
  onResultChange?: (paramId: string, value: any) => void;
  automate?: string;
  onAutomateChange?: (automate: string) => void;
  meta?: ExamFormMeta;
  lastSavedAt?: string | null;
}

/**
 * Le formulaire de saisie reprend strictement les onze lignes du modèle
 * papier du laboratoire, dans le même ordre que l'impression.
 * Les autres paramètres NFS restent stockés dans les dossiers existants,
 * mais ne sont ni affichés ni modifiés ici.
 */
const NFS_NUMERATION_IDS = NFS_PRINT_PARAM_IDS.slice(0, 8);
const NFS_FORMULA_IDS = NFS_PRINT_PARAM_IDS.slice(8);

const formatNumber = (value: number | undefined) => {
  if (value === undefined) return '—';
  return Number.isInteger(value) ? String(value) : String(value).replace('.', ',');
};

const referenceLabel = (
  ref: ReturnType<typeof getEffectiveReference>
): { text: string; available: boolean } => {
  if (!ref) return { text: '', available: false };
  if (ref.min !== undefined && ref.max !== undefined) {
    return { text: `${formatNumber(ref.min)} – ${formatNumber(ref.max)}`, available: true };
  }
  if (ref.expected) return { text: ref.expected, available: true };
  if (ref.text) return { text: ref.text, available: true };
  return { text: '', available: false };
};

export const NfsForm: React.FC<NfsFormProps> = ({
  exam,
  resultsData,
  activePatient,
  theme,
  readOnly = false,
  onResultChange,
  automate,
  onAutomateChange,
  meta,
}) => {
  const nfsMode = getNfsDifferentialMode(automate);

  const params = React.useMemo(() => {
    const map = new Map<string, ExamParameter>();
    for (const section of exam.sections) {
      for (const param of section.parameters) map.set(param.id, param);
    }
    return map;
  }, [exam]);

  const formulaSubtitle =
    nfsMode === '3-part'
      ? 'Profil 3-part : la ligne Monocytes reprend MID% de l’automate.'
      : nfsMode === 'manual'
        ? 'Formule lue au microscope : la ligne Granulocytes reprend NEUT%.'
        : 'Profil 5-part : la ligne Granulocytes reprend NEUT% de l’automate.';

  const sections = React.useMemo(() => {
    const modelSections = [
      {
        title: 'Numération',
        subtitle: 'Les huit lignes de numération du modèle du laboratoire',
        ids: NFS_NUMERATION_IDS,
      },
      {
        title: 'Formule leucocytaire',
        subtitle: formulaSubtitle,
        ids: NFS_FORMULA_IDS,
      },
    ];

    return modelSections
      .map((section) => ({
        ...section,
        parameters: section.ids
          .map((id) => params.get(id))
          .filter((param): param is ExamParameter => Boolean(param)),
      }))
      .filter((section) => section.parameters.length > 0);
  }, [params, formulaSubtitle]);

  // En 5-part, les éosinophiles et basophiles ne figurent plus dans le
  // formulaire simplifié. Les neutraliser évite une alerte « formule
  // incomplète » alors que la somme contrôlée ne porte que sur les trois
  // lignes affichées (granulocytes, lymphocytes, monocytes).
  const formulaCheckResults = React.useMemo(() => {
    if (nfsMode === '3-part') return resultsData;
    return {
      ...resultsData,
      NFS_EOS_PCT: 0,
      NFS_BASO_PCT: 0,
    };
  }, [resultsData, nfsMode]);

  const percentCheck = validateLeukocytePercentages(formulaCheckResults, nfsMode);
  const consistency = checkNfsConsistency(formulaCheckResults, nfsMode);

  const hasFormulaValue =
    nfsMode === '3-part'
      ? ['NFS_LYM_PCT', 'NFS_MID_PCT', 'NFS_GRA_PCT'].some((key) =>
          hasNfsValue(resultsData[key])
        )
      : ['NFS_NEUT_PCT', 'NFS_LYM_PCT', 'NFS_MONO_PCT'].some((key) =>
          hasNfsValue(resultsData[key])
        );

  const warningMessages: string[] = [];
  if (hasFormulaValue && percentCheck.sum !== null && !percentCheck.isComplete) {
    // Le contrôle interne nomme les sources automate ; l'alerte reprend les
    // libellés du modèle affichés dans le formulaire.
    const missing = percentCheck.missing.map((name) => {
      if (name === 'Neutrophiles') return 'Granulocytes';
      if (name === 'Cellules MID') return 'Monocytes';
      return name;
    });
    warningMessages.push(`Formule leucocytaire incomplète : ${missing.join(', ')}`);
  }
  for (const issue of consistency.issues) warningMessages.push(issue.message);

  const hasEnteredValue = Object.entries(resultsData).some(
    ([key, value]) =>
      key.startsWith('NFS_') && value !== '' && value !== undefined && value !== null
  );
  if (hasEnteredValue && consistency.missingRequired.length > 0) {
    warningMessages.push(
      `Paramètres obligatoires manquants : ${consistency.missingRequired.join(', ')}`
    );
  }
  const uniqueWarnings = Array.from(new Set(warningMessages));

  const handleChange = (paramId: string, value: string) => {
    if (readOnly || !onResultChange) return;
    onResultChange(paramId, value);
  };

  const handleEnterNavigation = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    const target = event.target as HTMLElement;
    if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
    event.preventDefault();
    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])'
      )
    );
    const index = focusable.indexOf(target);
    focusable[index + 1]?.focus();
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const text = event.clipboardData.getData('text');
    if (!text.includes('\n') && !text.includes('\t')) return;
    const active = document.activeElement as HTMLInputElement | null;
    if (!active || active.tagName !== 'INPUT') return;

    const inputs = Array.from(
      event.currentTarget.querySelectorAll<HTMLInputElement>('input[data-nfs-input="true"]')
    );
    const start = inputs.indexOf(active);
    if (start < 0) return;

    const values = text
      .trim()
      .split(/\r?\n/)
      .flatMap((line) => line.split('\t'))
      .map((value) => value.trim());
    if (values.length < 2) return;

    event.preventDefault();
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    )?.set;
    values.forEach((value, offset) => {
      const input = inputs[start + offset];
      if (!input || !setter) return;
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  return (
    <ExamFormFrame
      exam={exam}
      activePatient={activePatient}
      theme={theme}
      meta={meta}
      readOnly={readOnly}
      automate={automate}
      onAutomateChange={onAutomateChange}
    >
      <div
        className="overflow-hidden rounded border border-slate-300 bg-white"
        onKeyDown={handleEnterNavigation}
        onPaste={handlePaste}
      >
        <table className="w-full table-fixed border-collapse text-left text-[12px]">
          <colgroup>
            <col className="w-[31%]" />
            <col className="w-[15%]" />
            <col className="w-[9%]" />
            <col className="w-[25%]" />
            <col className="w-[20%]" />
          </colgroup>
          <thead>
            <tr
              className="h-7 border-b border-slate-300 text-[10px] uppercase"
              style={{ background: theme.headerBg, color: 'white' }}
            >
              <th className="border-r border-white/20 px-2 font-bold">Paramètre</th>
              <th className="border-r border-white/20 px-2 text-center font-bold">Résultat</th>
              <th className="border-r border-white/20 px-1 text-center font-bold">Unité</th>
              <th className="border-r border-white/20 px-2 text-center font-bold">Référence</th>
              <th className="px-2 text-center font-bold">Origine</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((section) => (
              <React.Fragment key={section.title}>
                <tr className="border-b border-slate-300/70 bg-slate-100/80">
                  <td colSpan={5} className="px-2 py-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-700">
                      {section.title}
                    </span>
                    <span className="ml-2 text-[9px] font-medium text-slate-500">
                      {section.subtitle}
                    </span>
                  </td>
                </tr>
                {section.parameters.map((param, index) => {
                  // La ligne affichée est celle du modèle ; la valeur est lue
                  // et écrite dans la clé native de l'automate.
                  const sourceId = getNfsModelSourceId(param.id, nfsMode);
                  const sourceParam = params.get(sourceId) ?? param;
                  const raw = resultsData[sourceId];
                  const hasValue = raw !== undefined && raw !== '' && raw !== null;
                  const ref = getEffectiveReference(param, activePatient, exam.id, resultsData);
                  const refInfo = referenceLabel(ref);
                  const evaluation = evaluateParameterValue(
                    raw,
                    param,
                    activePatient,
                    exam.id,
                    resultsData
                  );
                  const isOutOfRange =
                    hasValue &&
                    evaluation.status !== 'NORMAL' &&
                    evaluation.status !== 'UNDEFINED';
                  const displayName = getNfsPrintLabel(param);
                  const sourceHint =
                    sourceId === param.id
                      ? param.name
                      : `${param.name} — source automate : ${sourceParam.name}`;

                  return (
                    <tr
                      key={param.id}
                      className={`h-8 border-b border-slate-200/80 ${
                        index % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'
                      }`}
                    >
                      <td
                        className="truncate border-r border-slate-200 px-2 font-medium text-slate-800"
                        title={sourceHint}
                      >
                        {displayName}
                      </td>
                      <td className="border-r border-slate-200 px-1 text-center">
                        {readOnly ? (
                          <div className="flex h-6 items-center justify-center font-mono text-[12px] font-semibold text-slate-900">
                            {raw ?? ''}
                          </div>
                        ) : param.type === 'select' ? (
                          <select
                            value={raw ?? ''}
                            onChange={(event) => handleChange(sourceId, event.target.value)}
                            className="h-6 w-full cursor-pointer rounded border border-slate-300 bg-white px-1 text-center font-mono text-[12px] outline-none focus:border-[var(--nfs-accent)] focus:ring-1 focus:ring-[var(--nfs-accent)]"
                            style={{ '--nfs-accent': theme.border } as React.CSSProperties}
                          >
                            <option value=""></option>
                            {param.options?.map((option: string) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={param.type === 'number' ? 'number' : 'text'}
                            step="any"
                            inputMode={param.type === 'number' ? 'decimal' : undefined}
                            data-nfs-input="true"
                            value={raw ?? ''}
                            onChange={(event) => handleChange(sourceId, event.target.value)}
                            className={`h-6 w-full rounded border px-1 text-center font-mono text-[12px] font-semibold outline-none focus:ring-1 ${
                              isOutOfRange
                                ? 'border-red-400 bg-red-50 text-red-800 focus:border-red-500 focus:ring-red-300'
                                : 'border-slate-300 bg-white text-slate-900 focus:border-[var(--nfs-accent)] focus:ring-[var(--nfs-accent)]'
                            }`}
                            style={{ '--nfs-accent': theme.border } as React.CSSProperties}
                          />
                        )}
                      </td>
                      <td className="border-r border-slate-200 px-1 text-center font-mono text-[10px] text-slate-500">
                        {param.unit || '—'}
                      </td>
                      <td
                        className={`border-r border-slate-200 px-2 text-center font-mono text-[10px] ${
                          refInfo.available ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {refInfo.text}
                      </td>
                      <td className="px-1 text-center">
                        {sourceParam.calculated ? (
                          <span
                            className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600"
                            title="Valeur calculée par CHAPLAB à partir des autres paramètres"
                          >
                            <Calculator className="h-2.5 w-2.5" />
                            CHAPLAB
                          </span>
                        ) : sourceParam.automateCalculated ? (
                          <span
                            className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600"
                            title="Paramètre dérivé par l’automate, non mesuré directement"
                          >
                            <Calculator className="h-2.5 w-2.5" />
                            Automate
                          </span>
                        ) : (
                          <span className="text-[9px] font-semibold uppercase text-slate-400">
                            Mesuré
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {uniqueWarnings.length > 0 && (
        <div className="mt-1.5 flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] leading-snug text-amber-800">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          <div className="flex flex-col">
            {uniqueWarnings.map((message) => (
              <span key={message}>{message}</span>
            ))}
          </div>
        </div>
      )}

      <ExamCommentField
        examId={exam.id}
        resultsData={resultsData}
        theme={theme}
        readOnly={readOnly}
        onResultChange={onResultChange}
        label="Commentaire biologique"
        placeholder="Anomalies morphologiques, remarque sur la formule, conclusion…"
      />
    </ExamFormFrame>
  );
};
