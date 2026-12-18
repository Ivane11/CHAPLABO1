import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ExamDefinition,
  LabSettings,
  ReferenceCondition,
  ReferenceRangeRecord,
  ReferenceStatus,
} from '../../types';
import { db } from '../../utils/db';
import {
  approveReference,
  createReference,
  listReferences,
  ReferenceInput,
  referenceApprovalErrors,
  retireReference,
  updateReference,
} from '../../database/references';
import { LEGACY_REFERENCE_SOURCE } from '../../database/builders';

interface Props {
  catalog: ExamDefinition[];
  settings: LabSettings;
}

type EditorMode = 'create' | 'edit' | 'approve';

interface EditorState {
  mode: EditorMode;
  record?: ReferenceRangeRecord;
  draft: ReferenceInput;
  actor: string;
  error?: string;
}

const STATUS_META: Record<
  ReferenceStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Brouillon',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  VERIFIED: {
    label: 'Vérifié',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  APPROVED: {
    label: 'Approuvé',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  RETIRED: {
    label: 'Retiré',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

const CONDITION_LABEL: Record<ReferenceCondition, string> = {
  NONE: 'Population générale',
  PREGNANCY: 'Grossesse',
  POSTPARTUM: 'Post-partum',
  OTHER: 'Autre contexte',
};

const formatDate = (iso?: string): string =>
  iso ? new Date(iso).toLocaleDateString('fr-FR') : '—';

const formatValue = (record: ReferenceRangeRecord): string => {
  const unit = record.unit ? ` ${record.unit}` : '';
  if (record.min !== undefined && record.max !== undefined)
    return `${record.min} – ${record.max}${unit}`;
  if (record.min !== undefined) return `≥ ${record.min}${unit}`;
  if (record.max !== undefined) return `≤ ${record.max}${unit}`;
  if (record.expected) return `Attendu : ${record.expected}`;
  if (record.text) return record.text;
  return 'Valeur non renseignée';
};

const contextLabel = (record: ReferenceRangeRecord): string => {
  if (record.condition === 'PREGNANCY') {
    return record.trimester
      ? `Grossesse · T${record.trimester}`
      : 'Grossesse · tous trimestres';
  }
  if (record.condition === 'POSTPARTUM') return 'Post-partum';
  if (record.condition === 'OTHER') return 'Autre contexte';
  return 'Population générale';
};

const toInput = (record: ReferenceRangeRecord): ReferenceInput => ({
  examId: record.examId,
  parameterId: record.parameterId,
  unit: record.unit,
  min: record.min,
  max: record.max,
  expected: record.expected,
  text: record.text,
  minAge: record.minAge,
  maxAge: record.maxAge,
  sex: record.sex,
  condition: record.condition ?? 'NONE',
  trimester: record.trimester,
  allowDuringPregnancy: record.allowDuringPregnancy,
  method: record.method,
  sampleType: record.sampleType,
  population: record.population,
  source: record.source,
  sourceVersion: record.sourceVersion,
  publishedAt: record.publishedAt,
});

const parseOptionalNumber = (value: string): number | undefined => {
  if (value.trim() === '') return undefined;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
};

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#5B46F6] focus:ring-2 focus:ring-[#5B46F6]/10';
const labelClass = 'block text-[11px] font-semibold text-slate-600 mb-1';

export const ReferenceCatalogView: React.FC<Props> = ({ catalog, settings }) => {
  const [records, setRecords] = useState<ReferenceRangeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReferenceStatus>('ALL');
  const [examFilter, setExamFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | ReferenceCondition>(
    'ALL'
  );
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [retireTarget, setRetireTarget] = useState<ReferenceRangeRecord | null>(null);
  const [retireReason, setRetireReason] = useState('');
  const [retireActor, setRetireActor] = useState(settings.labBiologist || '');
  const [retireError, setRetireError] = useState('');

  const examById = useMemo(
    () => new Map(catalog.map((exam) => [exam.id, exam])),
    [catalog]
  );

  const parameterByKey = useMemo(() => {
    const map = new Map<string, { name: string; unit?: string; type: string }>();
    for (const exam of catalog) {
      for (const section of exam.sections) {
        for (const parameter of section.parameters) {
          map.set(`${exam.id}::${parameter.id}`, {
            name: parameter.name,
            unit: parameter.unit,
            type: parameter.type,
          });
        }
      }
    }
    return map;
  }, [catalog]);

  const reload = async () => {
    setLoading(true);
    try {
      setRecords(await listReferences(db));
      setError('');
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Impossible de charger le référentiel biologique.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const counts = useMemo(() => {
    let draft = 0;
    let approved = 0;
    let retired = 0;
    let toDocument = 0;
    for (const record of records) {
      if (record.status === 'DRAFT') {
        draft += 1;
        if (referenceApprovalErrors(record).length > 0) toDocument += 1;
      } else if (record.status === 'APPROVED' || record.status === 'VERIFIED') {
        approved += 1;
      } else if (record.status === 'RETIRED') {
        retired += 1;
      }
    }
    return { total: records.length, draft, approved, retired, toDocument };
  }, [records]);

  const examOptions = useMemo(() => {
    const ids = new Set(records.map((record) => record.examId));
    return catalog
      .filter((exam) => ids.has(exam.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalog, records]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return records.filter((record) => {
      if (statusFilter !== 'ALL' && record.status !== statusFilter) return false;
      if (examFilter !== 'ALL' && record.examId !== examFilter) return false;
      if (
        conditionFilter !== 'ALL' &&
        (record.condition ?? 'NONE') !== conditionFilter
      )
        return false;
      if (!needle) return true;
      const exam = examById.get(record.examId);
      const parameter = parameterByKey.get(
        `${record.examId}::${record.parameterId}`
      );
      return [
        exam?.name,
        exam?.shortName,
        record.examId,
        record.parameterId,
        parameter?.name,
        record.source,
        record.population,
        record.method,
        record.sampleType,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [
    records,
    query,
    statusFilter,
    examFilter,
    conditionFilter,
    examById,
    parameterByKey,
  ]);

  const groups = useMemo(() => {
    const byExam = new Map<string, Map<string, ReferenceRangeRecord[]>>();
    for (const record of filtered) {
      const parameters = byExam.get(record.examId) ?? new Map();
      const list = parameters.get(record.parameterId) ?? [];
      list.push(record);
      parameters.set(record.parameterId, list);
      byExam.set(record.examId, parameters);
    }
    return [...byExam.entries()]
      .map(([examId, parameters]) => ({
        examId,
        exam: examById.get(examId),
        parameters: [...parameters.entries()]
          .map(([parameterId, items]) => ({
            parameterId,
            parameter: parameterByKey.get(`${examId}::${parameterId}`),
            items: [...items].sort((a, b) => a.id.localeCompare(b.id)),
          }))
          .sort((a, b) =>
            (a.parameter?.name ?? a.parameterId).localeCompare(
              b.parameter?.name ?? b.parameterId
            )
          ),
      }))
      .sort((a, b) =>
        (a.exam?.name ?? a.examId).localeCompare(b.exam?.name ?? b.examId)
      );
  }, [filtered, examById, parameterByKey]);

  const firstExamWithParameters = useMemo(
    () =>
      catalog.find((exam) =>
        exam.sections.some((section) =>
          section.parameters.some((parameter) => parameter.type !== 'textarea')
        )
      ),
    [catalog]
  );

  const openCreate = (examId?: string, parameterId?: string) => {
    const exam =
      (examId ? examById.get(examId) : undefined) ?? firstExamWithParameters;
    const parameters =
      exam?.sections
        .flatMap((section) => section.parameters)
        .filter((parameter) => parameter.type !== 'textarea') ?? [];
    const parameter =
      (parameterId
        ? parameters.find((item) => item.id === parameterId)
        : undefined) ?? parameters[0];
    setEditor({
      mode: 'create',
      draft: {
        examId: exam?.id ?? '',
        parameterId: parameter?.id ?? '',
        unit: parameter?.unit,
        condition: 'NONE',
      },
      actor: settings.labBiologist || '',
    });
  };

  const openRecord = (record: ReferenceRangeRecord, mode: EditorMode) => {
    setEditor({
      mode,
      record,
      draft: toInput(record),
      actor: settings.labBiologist || '',
    });
  };

  const patchDraft = (patch: Partial<ReferenceInput>) => {
    setEditor((previous) =>
      previous
        ? {
            ...previous,
            draft: { ...previous.draft, ...patch },
            error: undefined,
          }
        : previous
    );
  };

  const actorName = (value: string) => value.trim() || 'Biologiste';

  const handleSaveDraft = async () => {
    if (!editor) return;
    if (
      editor.record &&
      (editor.record.status === 'APPROVED' ||
        editor.record.status === 'VERIFIED') &&
      !window.confirm(
        'Cette révision va réinitialiser la validation de la plage. Continuer ?'
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      if (editor.mode === 'create') {
        await createReference(db, editor.draft, actorName(editor.actor));
        setNotice('Référence créée en brouillon. Elle doit être documentée puis approuvée.');
      } else if (editor.record) {
        await updateReference(
          db,
          editor.record.id,
          editor.draft,
          actorName(editor.actor)
        );
        setNotice(
          'Référence enregistrée en brouillon. Une validation antérieure est réinitialisée.'
        );
      }
      setEditor(null);
      await reload();
    } catch (e) {
      setEditor((previous) =>
        previous
          ? {
              ...previous,
              error:
                e instanceof Error ? e.message : "Échec de l'enregistrement.",
            }
          : previous
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!editor) return;

    // Contrôle AVANT toute écriture : un échec de validation ne doit ni
    // versionner ni « gouverner » la plage, sinon l'interprétation basculerait
    // en « non interprété » à cause d'une simple tentative refusée.
    const candidate: ReferenceRangeRecord = {
      id: editor.record?.id ?? 'pending',
      status: 'DRAFT',
      version: editor.record?.version ?? 1,
      condition: 'NONE',
      ...editor.draft,
    };
    const approvalErrors: string[] = [];
    if (!editor.draft.examId || !editor.draft.parameterId) {
      approvalErrors.push("L'examen et le paramètre sont obligatoires.");
    }
    if (!editor.actor.trim()) {
      approvalErrors.push('Le nom du biologiste validateur est obligatoire.');
    }
    approvalErrors.push(...referenceApprovalErrors(candidate));
    if (approvalErrors.length > 0) {
      setEditor((previous) =>
        previous
          ? { ...previous, error: approvalErrors.join(' ') }
          : previous
      );
      return;
    }

    setBusy(true);
    setNotice('');
    let createdRecord: ReferenceRangeRecord | undefined;
    try {
      let recordId = editor.record?.id;
      if (editor.mode === 'create') {
        createdRecord = await createReference(
          db,
          editor.draft,
          editor.actor.trim()
        );
        recordId = createdRecord.id;
      } else if (editor.record) {
        const updated = await updateReference(
          db,
          editor.record.id,
          editor.draft,
          editor.actor.trim()
        );
        recordId = updated.id;
      }
      if (!recordId) throw new Error('Référence introuvable.');
      await approveReference(
        db,
        recordId,
        editor.actor.trim(),
        'Validation depuis l’administration du référentiel.'
      );
      setNotice('Référence approuvée. La décision est horodatée et journalisée.');
      setEditor(null);
      await reload();
    } catch (e) {
      setEditor((previous) =>
        previous
          ? {
              ...previous,
              // Si le brouillon vient d'être créé, conserver son identifiant
              // pour qu'un nouvel essai mette à jour la même ligne.
              mode: previous.record || createdRecord ? 'approve' : previous.mode,
              record: previous.record ?? createdRecord,
              error:
                e instanceof Error
                  ? e.message
                  : "Échec de l'approbation de la référence.",
            }
          : previous
      );
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleRetire = async () => {
    if (!retireTarget) return;
    if (!retireReason.trim()) {
      setRetireError('Le motif de retrait est obligatoire.');
      return;
    }
    if (!retireActor.trim()) {
      setRetireError('Le nom du biologiste est obligatoire.');
      return;
    }
    setBusy(true);
    setRetireError('');
    try {
      await retireReference(
        db,
        retireTarget.id,
        retireActor.trim(),
        retireReason.trim()
      );
      setRetireTarget(null);
      setRetireReason('');
      setNotice('Référence retirée. Elle reste consultable dans l’historique.');
      await reload();
    } catch (e) {
      setRetireError(
        e instanceof Error ? e.message : 'Échec du retrait de la référence.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Référentiel Biologique
          </h2>
          <p className="mt-1 max-w-3xl text-xs text-slate-500">
            Intervalles de référence contextualisés, sourcés et versionnés. Une
            plage ne peut être approuvée que par un biologiste identifié, avec une
            source et une population documentées.
          </p>
        </div>
        <button
          onClick={() => openCreate()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#5B46F6] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#4a37d9]"
        >
          <Plus className="h-4 w-4" />
          Nouvelle référence
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-bold">
            Les plages héritées de la version 2.5.0 sont en brouillon.
          </p>
          <p className="mt-1 leading-relaxed">
            Tant qu’aucune plage n’est approuvée pour un paramètre, le catalogue
            historique reste utilisé en compatibilité. Dès qu’une plage est
            approuvée, le paramètre n’utilise plus que le référentiel validé : les
            contextes non couverts (grossesse, âge, sexe) sont alors signalés
            « Non interprété », jamais « Normal ».
          </p>
        </div>
      </div>

      {(notice || error) && (
        <div
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            error
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          <span>{error || notice}</span>
          <button
            onClick={() => {
              setError('');
              setNotice('');
            }}
            className="shrink-0 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: 'Plages au total',
            value: counts.total,
            className: 'text-slate-900',
          },
          {
            label: 'Brouillons',
            value: counts.draft,
            className: 'text-amber-600',
          },
          {
            label: 'À documenter',
            value: counts.toDocument,
            className: 'text-orange-600',
          },
          {
            label: 'Approuvées',
            value: counts.approved,
            className: 'text-emerald-600',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs"
          >
            <div className={`text-2xl font-bold tabular-nums ${card.className}`}>
              {card.value}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500">
              {card.label}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher un examen, un paramètre, une source…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="lg:col-span-3">
            <select
              value={examFilter}
              onChange={(event) => setExamFilter(event.target.value)}
              className={inputClass}
            >
              <option value="ALL">Tous les examens</option>
              {examOptions.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.shortName || exam.name}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'ALL' | ReferenceStatus)
              }
              className={inputClass}
            >
              <option value="ALL">Tous les statuts</option>
              <option value="DRAFT">Brouillons</option>
              <option value="VERIFIED">Vérifiées</option>
              <option value="APPROVED">Approuvées</option>
              <option value="RETIRED">Retirées</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <select
              value={conditionFilter}
              onChange={(event) =>
                setConditionFilter(
                  event.target.value as 'ALL' | ReferenceCondition
                )
              }
              className={inputClass}
            >
              <option value="ALL">Tous les contextes</option>
              <option value="NONE">Population générale</option>
              <option value="PREGNANCY">Grossesse</option>
              <option value="POSTPARTUM">Post-partum</option>
              <option value="OTHER">Autre</option>
            </select>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
          <Filter className="h-3.5 w-3.5" />
          {filtered.length} plage(s) affichée(s) sur {records.length}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-xs text-slate-500">
          Chargement du référentiel…
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-xs text-slate-500">
          Aucune plage ne correspond aux filtres. Le référentiel est peut-être
          encore en cours d’initialisation.
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div
              key={group.examId}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {group.exam?.name ?? group.examId}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {group.exam?.category ?? 'Catégorie inconnue'} ·{' '}
                    {group.parameters.reduce(
                      (total, parameter) => total + parameter.items.length,
                      0
                    )}{' '}
                    plage(s)
                  </p>
                </div>
                <ShieldCheck className="h-4 w-4 text-slate-400" />
              </div>

              <div className="divide-y divide-slate-100">
                {group.parameters.map((parameter) => (
                  <div key={parameter.parameterId} className="px-4 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {parameter.parameter?.name ?? parameter.parameterId}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {parameter.parameterId}
                          {parameter.parameter?.unit
                            ? ` · ${parameter.parameter.unit}`
                            : ''}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          openCreate(group.examId, parameter.parameterId)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-[#5B46F6]/40 hover:text-[#5B46F6]"
                      >
                        <Plus className="h-3 w-3" />
                        Ajouter un contexte
                      </button>
                    </div>

                    <div className="mt-2 space-y-2">
                      {parameter.items.map((record) => {
                        const status = STATUS_META[record.status];
                        return (
                          <div
                            key={record.id}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    {contextLabel(record)}
                                  </span>
                                  {record.sex && (
                                    <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                                      {record.sex === 'F' ? 'Femme' : 'Homme'}
                                    </span>
                                  )}
                                  {(record.minAge !== undefined ||
                                    record.maxAge !== undefined) && (
                                    <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                      {record.minAge ?? 0}–
                                      {record.maxAge ?? '∞'} ans
                                    </span>
                                  )}
                                  {record.allowDuringPregnancy && (
                                    <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                      Autorisée grossesse
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1.5 text-sm font-bold text-slate-900">
                                  {formatValue(record)}
                                </div>
                                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
                                  <span>
                                    Source :{' '}
                                    <span
                                      className={
                                        !record.source ||
                                        record.source === LEGACY_REFERENCE_SOURCE
                                          ? 'font-semibold text-amber-600'
                                          : 'text-slate-700'
                                      }
                                    >
                                      {record.source || 'non renseignée'}
                                    </span>
                                  </span>
                                  <span>
                                    Population :{' '}
                                    <span
                                      className={
                                        !record.population ||
                                        record.population ===
                                          'À valider par le biologiste'
                                          ? 'font-semibold text-amber-600'
                                          : 'text-slate-700'
                                      }
                                    >
                                      {record.population || 'non renseignée'}
                                    </span>
                                  </span>
                                  <span>Version {record.version}</span>
                                  {record.locallyValidatedAt && (
                                    <span>
                                      Validée le{' '}
                                      {formatDate(record.locallyValidatedAt)}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.className}`}
                                >
                                  {status.label}
                                </span>
                                <div className="flex items-center gap-1">
                                  {record.status === 'DRAFT' && (
                                    <>
                                      <button
                                        onClick={() =>
                                          openRecord(record, 'approve')
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                                      >
                                        <CheckCircle2 className="h-3 w-3" />
                                        Valider
                                      </button>
                                      <button
                                        onClick={() =>
                                          openRecord(record, 'edit')
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-[#5B46F6]/40 hover:text-[#5B46F6]"
                                      >
                                        <Pencil className="h-3 w-3" />
                                        Compléter
                                      </button>
                                    </>
                                  )}
                                  {(record.status === 'APPROVED' ||
                                    record.status === 'VERIFIED') && (
                                    <>
                                      <button
                                        onClick={() =>
                                          openRecord(record, 'edit')
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-[#5B46F6]/40 hover:text-[#5B46F6]"
                                      >
                                        <Pencil className="h-3 w-3" />
                                        Réviser
                                      </button>
                                      <button
                                        onClick={() => {
                                          setRetireTarget(record);
                                          setRetireReason('');
                                          setRetireActor(
                                            settings.labBiologist || ''
                                          );
                                          setRetireError('');
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                                      >
                                        <Ban className="h-3 w-3" />
                                        Retirer
                                      </button>
                                    </>
                                  )}
                                  {record.status === 'RETIRED' && (
                                    <button
                                      onClick={() => openRecord(record, 'edit')}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-[#5B46F6]/40 hover:text-[#5B46F6]"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      Réactiver en brouillon
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {editor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {editor.mode === 'create'
                    ? 'Nouvelle référence'
                    : editor.mode === 'approve'
                    ? 'Valider la référence'
                    : 'Modifier la référence'}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {editor.mode === 'approve'
                    ? 'Complétez la source et la population, puis approuvez. La décision sera horodatée.'
                    : 'Les modifications d’une plage approuvée la ramènent en brouillon.'}
                </p>
              </div>
              <button
                onClick={() => setEditor(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 px-5 py-4">
              {editor.mode === 'create' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Examen *</label>
                    <select
                      value={editor.draft.examId}
                      onChange={(event) => {
                        const exam = examById.get(event.target.value);
                        const parameters =
                          exam?.sections
                            .flatMap((section) => section.parameters)
                            .filter(
                              (parameter) => parameter.type !== 'textarea'
                            ) ?? [];
                        patchDraft({
                          examId: event.target.value,
                          parameterId: parameters[0]?.id ?? '',
                          unit: parameters[0]?.unit,
                        });
                      }}
                      className={inputClass}
                    >
                      {catalog.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Paramètre *</label>
                    <select
                      value={editor.draft.parameterId}
                      onChange={(event) => {
                        const exam = examById.get(editor.draft.examId);
                        const parameter = exam?.sections
                          .flatMap((section) => section.parameters)
                          .find((item) => item.id === event.target.value);
                        patchDraft({
                          parameterId: event.target.value,
                          unit: parameter?.unit,
                        });
                      }}
                      className={inputClass}
                    >
                      {(examById.get(editor.draft.examId)?.sections ?? [])
                        .flatMap((section) => section.parameters)
                        .filter((parameter) => parameter.type !== 'textarea')
                        .map((parameter) => (
                          <option key={parameter.id} value={parameter.id}>
                            {parameter.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <div className="font-bold text-slate-800">
                    {examById.get(editor.draft.examId)?.name ??
                      editor.draft.examId}
                  </div>
                  <div className="text-slate-500">
                    {parameterByKey.get(
                      `${editor.draft.examId}::${editor.draft.parameterId}`
                    )?.name ?? editor.draft.parameterId}
                  </div>
                </div>
              )}

              <section>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Contexte physiologique
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelClass}>Condition</label>
                    <select
                      value={editor.draft.condition ?? 'NONE'}
                      onChange={(event) =>
                        patchDraft({
                          condition: event.target.value as ReferenceCondition,
                          trimester:
                            event.target.value === 'PREGNANCY'
                              ? editor.draft.trimester
                              : undefined,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="NONE">Population générale</option>
                      <option value="PREGNANCY">Grossesse</option>
                      <option value="POSTPARTUM">Post-partum</option>
                      <option value="OTHER">Autre</option>
                    </select>
                  </div>
                  {editor.draft.condition === 'PREGNANCY' && (
                    <div>
                      <label className={labelClass}>Trimestre</label>
                      <select
                        value={editor.draft.trimester ?? ''}
                        onChange={(event) =>
                          patchDraft({
                            trimester: event.target.value
                              ? (Number(event.target.value) as 1 | 2 | 3)
                              : undefined,
                          })
                        }
                        className={inputClass}
                      >
                        <option value="">Tous trimestres</option>
                        <option value="1">1er trimestre</option>
                        <option value="2">2e trimestre</option>
                        <option value="3">3e trimestre</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className={labelClass}>Sexe</label>
                    <select
                      value={editor.draft.sex ?? ''}
                      onChange={(event) =>
                        patchDraft({
                          sex:
                            event.target.value === ''
                              ? undefined
                              : (event.target.value as 'M' | 'F'),
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">Indifférent</option>
                      <option value="F">Femme</option>
                      <option value="M">Homme</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Âge minimum</label>
                    <input
                      type="number"
                      min={0}
                      value={editor.draft.minAge ?? ''}
                      onChange={(event) =>
                        patchDraft({
                          minAge: parseOptionalNumber(event.target.value),
                        })
                      }
                      className={inputClass}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Âge maximum</label>
                    <input
                      type="number"
                      min={0}
                      value={editor.draft.maxAge ?? ''}
                      onChange={(event) =>
                        patchDraft({
                          maxAge: parseOptionalNumber(event.target.value),
                        })
                      }
                      className={inputClass}
                      placeholder="ex. 14"
                    />
                  </div>
                </div>
                {editor.draft.condition === 'NONE' && (
                  <label className="mt-2 flex items-start gap-2 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={Boolean(editor.draft.allowDuringPregnancy)}
                      onChange={(event) =>
                        patchDraft({
                          allowDuringPregnancy: event.target.checked
                            ? true
                            : undefined,
                        })
                      }
                      className="mt-0.5"
                    />
                    <span>
                      Autoriser explicitement cette plage pendant la grossesse en
                      l’absence de référence obstétricale dédiée. À utiliser avec
                      justification.
                    </span>
                  </label>
                )}
              </section>

              <section>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Valeurs de référence
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelClass}>Borne minimale</label>
                    <input
                      type="number"
                      step="any"
                      value={editor.draft.min ?? ''}
                      onChange={(event) =>
                        patchDraft({ min: parseOptionalNumber(event.target.value) })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Borne maximale</label>
                    <input
                      type="number"
                      step="any"
                      value={editor.draft.max ?? ''}
                      onChange={(event) =>
                        patchDraft({ max: parseOptionalNumber(event.target.value) })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Unité</label>
                    <input
                      value={editor.draft.unit ?? ''}
                      onChange={(event) => patchDraft({ unit: event.target.value })}
                      className={inputClass}
                      placeholder="g/dL, %, G/L…"
                    />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>
                      Valeur attendue (qualitatif)
                    </label>
                    <input
                      value={editor.draft.expected ?? ''}
                      onChange={(event) =>
                        patchDraft({ expected: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. Positif ou Négatif"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Texte de référence</label>
                    <input
                      value={editor.draft.text ?? ''}
                      onChange={(event) =>
                        patchDraft({ text: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. Absence de parasite"
                    />
                  </div>
                </div>
              </section>

              <section>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Documentation et traçabilité
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Source *</label>
                    <input
                      value={editor.draft.source ?? ''}
                      onChange={(event) =>
                        patchDraft({ source: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. OMS, recommandations biologiques 2024 ; CABA…"
                    />
                    {editor.draft.source === LEGACY_REFERENCE_SOURCE && (
                      <p className="mt-1 text-[10px] font-semibold text-amber-600">
                        La mention d’héritage 2.5.0 ne permet pas l’approbation :
                        remplacez-la par une source documentée.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Version de la source</label>
                    <input
                      value={editor.draft.sourceVersion ?? ''}
                      onChange={(event) =>
                        patchDraft({ sourceVersion: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. 2024.1"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Date de publication</label>
                    <input
                      type="date"
                      value={editor.draft.publishedAt ?? ''}
                      onChange={(event) =>
                        patchDraft({ publishedAt: event.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Population *</label>
                    <input
                      value={editor.draft.population ?? ''}
                      onChange={(event) =>
                        patchDraft({ population: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. Adultes, femmes enceintes T1, nouveau-nés…"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Méthode analytique</label>
                    <input
                      value={editor.draft.method ?? ''}
                      onChange={(event) =>
                        patchDraft({ method: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. Sysmex XN-L 550"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Type de prélèvement</label>
                    <input
                      value={editor.draft.sampleType ?? ''}
                      onChange={(event) =>
                        patchDraft({ sampleType: event.target.value })
                      }
                      className={inputClass}
                      placeholder="ex. Sang total EDTA"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Biologiste validateur</label>
                    <input
                      value={editor.actor}
                      onChange={(event) =>
                        setEditor((previous) =>
                          previous
                            ? {
                                ...previous,
                                actor: event.target.value,
                                error: undefined,
                              }
                            : previous
                        )
                      }
                      className={inputClass}
                      placeholder="Nom du biologiste"
                    />
                  </div>
                </div>
              </section>

              {editor.error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                  {editor.error}
                </div>
              )}
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3">
              <button
                onClick={() => setEditor(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>
              <div className="flex items-center gap-2">
                {editor.mode !== 'approve' && (
                  <button
                    onClick={handleSaveDraft}
                    disabled={busy}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Enregistrer le brouillon
                  </button>
                )}
                {(editor.mode === 'create' ||
                  editor.mode === 'approve' ||
                  editor.record?.status === 'DRAFT') && (
                  <button
                    onClick={handleApprove}
                    disabled={busy}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {editor.mode === 'create'
                      ? 'Créer et approuver'
                      : 'Enregistrer et approuver'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {retireTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Retirer cette référence ?
                </h3>
                <p className="mt-1 text-[11px] text-slate-500">
                  Elle ne sera plus appliquée. Le retrait reste traçable dans le
                  journal d’audit.
                </p>
              </div>
              <button
                onClick={() => setRetireTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <div className="font-bold">
                {parameterByKey.get(
                  `${retireTarget.examId}::${retireTarget.parameterId}`
                )?.name ?? retireTarget.parameterId}
              </div>
              <div className="mt-0.5">{formatValue(retireTarget)}</div>
            </div>
            <div className="mt-3 space-y-3">
              <div>
                <label className={labelClass}>Motif du retrait *</label>
                <textarea
                  value={retireReason}
                  onChange={(event) => setRetireReason(event.target.value)}
                  rows={3}
                  className={inputClass}
                  placeholder="ex. Référence remplacée par la version 2025 du fournisseur."
                />
              </div>
              <div>
                <label className={labelClass}>Biologiste *</label>
                <input
                  value={retireActor}
                  onChange={(event) => setRetireActor(event.target.value)}
                  className={inputClass}
                />
              </div>
              {retireError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                  {retireError}
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRetireTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                onClick={handleRetire}
                disabled={busy}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirmer le retrait
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
