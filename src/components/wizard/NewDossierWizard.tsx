import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Search,
  Printer,
  Save,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  Stethoscope,
  Plus,
  ChevronRight,
  ChevronLeft,
  MessageSquare
} from 'lucide-react';
import { DossierReport, ExamDefinition, Patient, Prescriber } from '../../types';
import {
  evaluateParameterValue,
  getEffectiveReference,
  interpretHematologyNFS,
} from '../../utils/interpretation';
import { ExamResultForm } from '../forms/ExamResultForm';
import { getExamFormTheme } from '../forms/examTheme';
import { recomputeNfsDerivedValues } from '../../engines/calculation/hematology';
import {
  getConsolidatedExamCommentKey,
  getExamCommentText,
} from '../../utils/examComments';
import { generateDossierId, generatePatientId } from '../../utils/idGenerator';
import {
  CLINICAL_PACKS,
  computePackPricing,
  formatFcfa,
  getPackExamIds,
  type PackId,
} from '../../data/packs';

interface NewDossierWizardProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  catalog: ExamDefinition[];
  prescribers: Prescriber[];
  existingDossiers: DossierReport[];
  initialPatientId?: string;
  initialPackId?: string;
  editDossier?: DossierReport;
  onCreateDossier: (dossier: DossierReport, newPatient?: Patient, shouldPrint?: boolean) => void;
  onUpdateDossier?: (dossier: DossierReport) => void;
}

export const NewDossierWizard: React.FC<NewDossierWizardProps> = ({
  isOpen,
  onClose,
  patients,
  catalog,
  prescribers,
  existingDossiers,
  initialPatientId,
  initialPackId,
  editDossier,
  onCreateDossier,
  onUpdateDossier,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errorMessage, setErrorMessage] = useState('');

  // Step 1: Patient mode (existing vs new)
  const [patientMode, setPatientMode] = useState<'existing' | 'new'>(
    patients.length === 0 ? 'new' : 'existing'
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    editDossier ? editDossier.patientId : initialPatientId || patients[0]?.id || ''
  );

  // New patient form fields
  const [newPatientNom, setNewPatientNom] = useState('');
  const [newPatientPrenom, setNewPatientPrenom] = useState('');
  const [newPatientSexe, setNewPatientSexe] = useState<'M' | 'F'>('M');
  const [newPatientAge, setNewPatientAge] = useState<number>(30);
  const [newPatientDob, setNewPatientDob] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('+225 ');
  const [newPatientPrescripteur, setNewPatientPrescripteur] = useState(
    prescribers[0]?.nom || ''
  );
  const [newPatientService, setNewPatientService] = useState('Consultation Externe');
  const [newPatientClinical, setNewPatientClinical] = useState('');

  // Step 2: Exams & Parameters
  const [sampleType, setSampleType] = useState(editDossier?.sampleType || 'Sang total EDTA');
  const [automateType, setAutomateType] = useState(editDossier?.automateType || '');
  const [dossierDate, setDossierDate] = useState(
    editDossier ? editDossier.date : new Date().toISOString().slice(0, 10)
  );
  const [dossierTime, setDossierTime] = useState(
    editDossier?.heurePrelevement || new Date().toTimeString().slice(0, 5)
  );
  const [technicien, setTechnicien] = useState(editDossier?.technicien || '');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const draftKey = `chaplab:draft:${editDossier?.id ?? 'new-dossier'}`;
  const [examSearch, setExamSearch] = useState('');
  const [selectedExamIds, setSelectedExamIds] = useState<string[]>(() => {
    if (editDossier) return editDossier.examensInclus || [];
    const packExamIds = initialPackId ? getPackExamIds(initialPackId) : [];
    if (packExamIds.length > 0) return packExamIds;
    return ['EXM-NFS', 'EXM-GOUTTE-EPAISSE'];
  });

  // Step 3: Results inputs — vides par défaut, jamais préremplis
  const [resultsData, setResultsData] = useState<Record<string, any>>(() => {
    if (editDossier) return { ...editDossier.resultats };
    // Aucun préremplissage automatique : les résultats doivent être saisis par le biologiste
    return {};
  });
  const [examAutomates, setExamAutomates] = useState<Record<string, string>>(() => editDossier?.examAutomates || {});
  const [observations, setObservations] = useState(editDossier?.observations || '');

  // Enregistrement local automatique du brouillon de saisie (jamais une validation).
  useEffect(() => {
    if (step !== 3) return;
    const timer = window.setTimeout(() => {
      try {
        const savedAt = new Date().toISOString();
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({ resultsData, examAutomates, savedAt })
        );
        setLastSavedAt(
          new Date().toLocaleTimeString('fr-FR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch {
        // Le brouillon local ne doit jamais bloquer la saisie.
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [resultsData, examAutomates, step, draftKey]);

  // Patient affiché dans les formulaires. Un dossier ne peut jamais être
  // saisi sans patient : si la base est vide, le brouillon de nouveau patient
  // sert de contexte et l'utilisateur est invité à le renseigner.
  const newPatientDraft: Patient = {
    id: generatePatientId(patients),
    nom: newPatientNom || 'NOUVEAU',
    prenom: newPatientPrenom || 'PATIENT',
    sexe: newPatientSexe,
    age: Number(newPatientAge) || 30,
    dateNaissance: newPatientDob,
    telephone: newPatientPhone,
    prescripteur: newPatientPrescripteur,
    service: newPatientService,
    prelevement: sampleType,
    renseignementsCliniques: newPatientClinical,
    dateCreation: new Date().toISOString().slice(0, 10),
  };

  const existingPatient =
    patients.find((p) => p.id === selectedPatientId) || patients[0];
  const activePatient: Patient =
    patientMode === 'existing' && existingPatient ? existingPatient : newPatientDraft;
  const canContinueFromPatientStep =
    patientMode === 'new'
      ? Boolean(newPatientNom.trim() && newPatientPrenom.trim())
      : Boolean(existingPatient);

  // Quick Pack selection helpers — composition issue de la définition unique des packs
  const handleApplyPack = (packType: PackId) => {
    const packExamIds = getPackExamIds(packType);
    if (packExamIds.length > 0) setSelectedExamIds(packExamIds);

    if (packType === 'PACK_BPN') {
      setSampleType('Sang total EDTA + Sérum + Urines');
    } else if (packType === 'BILAN_METABOLIQUE') {
      setSampleType('Sérum à jeun + Plasma fluoré');
    } else if (packType === 'BILAN_PEDIATRIQUE') {
      setSampleType('Sang total EDTA');
    }
  };

  const handleResultChange = (paramId: string, val: any) => {
    setResultsData((prev) => {
      const updated = { ...prev, [paramId]: val };

      // Les valeurs absolues de la NFS sont recalculées, jamais saisies comme des mesures.
      const isNfsDerivedInput =
        paramId === 'NFS_WBC' ||
        paramId.startsWith('NFS_NEUT_') ||
        paramId.startsWith('NFS_LYM_') ||
        paramId.startsWith('NFS_MONO_') ||
        paramId.startsWith('NFS_EOS_') ||
        paramId.startsWith('NFS_BASO_') ||
        // Formule 3-part : MID% et GRA% alimentent aussi les valeurs absolues.
        paramId.startsWith('NFS_MID_') ||
        paramId.startsWith('NFS_GRA_');
      if (isNfsDerivedInput) {
        return recomputeNfsDerivedValues(updated);
      }

      return updated;
    });
  };

  const handleAutoInterpret = () => {
    if (selectedExamIds.includes('EXM-NFS')) {
      const interp = interpretHematologyNFS(resultsData, activePatient);
      setResultsData((prev) => {
        const lead = getExamCommentText(prev, 'EXM-NFS');
        return {
          ...prev,
          [getConsolidatedExamCommentKey('EXM-NFS')]: `${
            lead ? `${lead}\n\n` : ''
          }Conclusion Biologique : ${interp.summary}`,
        };
      });
    }
  };

  const handleFinalSubmit = (shouldPrint: boolean) => {
    const createdPatient: Patient | undefined =
      patientMode === 'new' ? activePatient : undefined;

    const examTitle =
      selectedExamIds.length === 1
        ? catalog.find((e) => e.id === selectedExamIds[0])?.name || 'Bilan d’analyse'
        : selectedExamIds.includes('EXM-ELECTRO-HB') && selectedExamIds.includes('EXM-SERO-TOXOPLASMOSE')
        ? 'Pack Bilan Prénatal Maternité (BPN)'
        : selectedExamIds.includes('EXM-BIO-CREATININE')
        ? 'Bilan Métabolique & Biochimie'
        : 'Analyses Médicales Multi-paramètres';

    const finalDossier: DossierReport = {
      id: editDossier ? editDossier.id : generateDossierId(existingDossiers),
      patientId: activePatient.id,
      date: dossierDate,
      heurePrelevement: dossierTime,
      technicien: technicien || undefined,
      nomExamen: examTitle,
      type:
        selectedExamIds.length > 3
          ? 'PACK_BPN'
          : selectedExamIds.length > 1
          ? 'MULTIPLE'
          : 'STANDARD',
      sampleType,
      automateType,
      prescripteur: activePatient.prescripteur || '',
      service: activePatient.service || '',
      // Un nouveau dossier commence en EN_COURS — la validation est une action séparée
      statut: editDossier ? editDossier.statut : 'EN_COURS',
      // Ne pas inventer de biologiste validateur — sera renseigné lors de la validation réelle
      biologisteValidateur: editDossier ? editDossier.biologisteValidateur : undefined,
      dateValidation: editDossier ? editDossier.dateValidation : undefined,
      observations: observations,
      examensInclus: selectedExamIds,
      resultats: resultsData,
      examAutomates: examAutomates,
    };

    if (editDossier && onUpdateDossier) {
      onUpdateDossier(finalDossier);
    } else {
      onCreateDossier(finalDossier, createdPatient, shouldPrint);
    }

    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 select-none">
      <div className="bg-white rounded-sm border border-slate-300 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Wizard Header */}
        <div className="px-3 py-2 border-b border-slate-300 flex items-center justify-between bg-white border-l-4 border-l-[#5B46F6]">
          <h3 className="text-[13px] font-bold text-slate-900 uppercase">
            {editDossier ? 'MODIFICATION DU DOSSIER' : "NOUVEAU DOSSIER D'ANALYSE"}
          </h3>
          <button
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper Tabs */}
        <div className="flex items-center border-b border-slate-300 bg-white text-[12px] font-semibold">
          <button
            onClick={() => setStep(1)}
            className={`h-7 px-4 border-r border-slate-300 flex items-center gap-1.5 transition-colors ${
              step === 1 ? 'bg-[#5B46F6] text-white' : step > 1 ? 'bg-[#EEEDFC] text-[#5B46F6]' : 'bg-slate-50 text-slate-400'
            }`}
          >
            <span>1</span>
            <span>Patient</span>
          </button>
          <button
            onClick={() => {
              if (step >= 2 || canContinueFromPatientStep) {
                setStep(2);
                setErrorMessage('');
              }
            }}
            className={`h-7 px-4 border-r border-slate-300 flex items-center gap-1.5 transition-colors ${
              step === 2 ? 'bg-[#5B46F6] text-white' : step > 2 ? 'bg-[#EEEDFC] text-[#5B46F6]' : 'bg-slate-50 text-slate-400'
            }`}
          >
            <span>2</span>
            <span>Examens & Bilans</span>
          </button>
          <button
            onClick={() => {
              if (step >= 3 || (selectedExamIds.length > 0 && canContinueFromPatientStep)) {
                setStep(3);
                setErrorMessage('');
              }
            }}
            className={`h-7 px-4 border-r border-slate-300 flex items-center gap-1.5 transition-colors ${
              step === 3 ? 'bg-[#5B46F6] text-white' : 'bg-slate-50 text-slate-400'
            }`}
          >
            <span>3</span>
            <span>Résultats & Valid.</span>
          </button>
        </div>

        {/* Error notification banner */}
        {errorMessage && (
          <div className="h-7 mx-3 mt-3 px-3 bg-[#FEE2E2] flex items-center gap-2">
            <AlertCircle className="w-[12px] h-[12px] shrink-0 text-[#DC2626]" />
            <span className="text-[#DC2626] text-[11px] font-semibold">{errorMessage}</span>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3">
          {/* STEP 1: PATIENT */}
          {step === 1 && (
            <div className="flex flex-col gap-3">
              {/* Patient Mode Tabs */}
              <div className="flex items-center">
                <button
                  type="button"
                  disabled={patients.length === 0}
                  onClick={() => {
                    setPatientMode('existing');
                    setErrorMessage('');
                  }}
                  className={`h-7 px-4 text-[12px] font-bold rounded-l-sm border border-slate-300 transition-colors ${
                    patients.length === 0
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      : patientMode === 'existing'
                      ? 'bg-[#5B46F6] text-white border-[#5B46F6]'
                      : 'bg-white text-slate-600 hover:bg-slate-50 border-r-0'
                  }`}
                >
                  Patient Existant
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPatientMode('new');
                    setErrorMessage('');
                  }}
                  className={`h-7 px-4 text-[12px] font-bold rounded-r-sm border border-slate-300 transition-colors ${
                    patientMode === 'new'
                      ? 'bg-[#5B46F6] text-white border-[#5B46F6]'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Nouveau Patient
                </button>
              </div>

              {patientMode === 'existing' ? (
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Sélectionner le patient :
                    </label>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                      className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none cursor-pointer"
                    >
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nom} {p.prenom} — #{p.id} ({p.age} ans)
                        </option>
                      ))}
                    </select>
                    {patients.length === 0 && (
                      <p className="mt-1 text-[11px] text-amber-700">
                        Aucun patient enregistré. Sélectionnez « Nouveau Patient » pour créer le
                        dossier.
                      </p>
                    )}
                  </div>

                  {/* Summary card of chosen patient */}
                  {activePatient && (
                    <div className="border border-slate-300 border-l-[3px] border-l-blue-600 p-2 bg-white flex flex-col gap-0.5">
                      <div className="font-bold text-slate-900 text-[12px]">
                        {activePatient.nom} {activePatient.prenom} (#{activePatient.id})
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        {activePatient.age} ans · {activePatient.sexe === 'F' ? 'Féminin' : 'Masculin'} · {activePatient.telephone}
                      </div>
                      <div className="text-slate-600 text-[11px]">
                        Prescripteur : {activePatient.prescripteur} ({activePatient.service})
                      </div>
                      {activePatient.renseignementsCliniques && (
                        <div className="text-[11px] text-blue-700 italic mt-1">
                          Indication : {activePatient.renseignementsCliniques}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* New Patient Form Fields */
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Nom de famille *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPatientNom}
                        onChange={(e) => {
                          setNewPatientNom(e.target.value);
                          setErrorMessage('');
                        }}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Prénom(s) *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPatientPrenom}
                        onChange={(e) => {
                          setNewPatientPrenom(e.target.value);
                          setErrorMessage('');
                        }}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Sexe *
                      </label>
                      <select
                        value={newPatientSexe}
                        onChange={(e) => setNewPatientSexe(e.target.value as any)}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="M">Masculin</option>
                        <option value="F">Féminin</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Âge (ans) *
                      </label>
                      <input
                        type="number"
                        value={newPatientAge}
                        onChange={(e) => setNewPatientAge(Number(e.target.value))}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] font-mono text-slate-900 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Téléphone
                      </label>
                      <input
                        type="text"
                        value={newPatientPhone}
                        onChange={(e) => setNewPatientPhone(e.target.value)}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] font-mono text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Prescripteur référent
                      </label>
                      <input
                        type="text"
                        value={newPatientPrescripteur}
                        onChange={(e) => setNewPatientPrescripteur(e.target.value)}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Service demandeur
                      </label>
                      <input
                        type="text"
                        value={newPatientService}
                        onChange={(e) => setNewPatientService(e.target.value)}
                        className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Renseignements Cliniques
                    </label>
                    <textarea
                      rows={2}
                      value={newPatientClinical}
                      onChange={(e) => setNewPatientClinical(e.target.value)}
                      className="w-full bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm p-2 text-[12px] text-slate-900 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: EXAMS & PACKS */}
          {step === 2 && (
            <div className="flex flex-col gap-3">
              {/* Pre-analytical parameters (Sample & Automate) */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-sm">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Date de Prélèvement
                  </label>
                  <input
                    type="date"
                    value={dossierDate}
                    onChange={(e) => setDossierDate(e.target.value)}
                    className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Heure
                  </label>
                  <input
                    type="time"
                    value={dossierTime}
                    onChange={(e) => setDossierTime(e.target.value)}
                    className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Type d'Échantillon *
                  </label>
                  <select
                    value={sampleType}
                    onChange={(e) => setSampleType(e.target.value)}
                    className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none cursor-pointer"
                  >
                    <option value="Sang total EDTA">Sang total EDTA</option>
                    <option value="Sérum">Sérum</option>
                    <option value="Plasma hépariné">Plasma hépariné</option>
                    <option value="Sang total EDTA + Sérum">Sang total EDTA + Sérum</option>
                    <option value="Sang total EDTA + Sérum + Urines">Sang total EDTA + Sérum + Urines</option>
                    <option value="Urines (milieu de jet)">Urines (milieu de jet)</option>
                    <option value="Selles">Selles</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Technicien
                  </label>
                  <input
                    type="text"
                    value={technicien}
                    onChange={(e) => setTechnicien(e.target.value)}
                    placeholder="Nom du technicien"
                    className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[12px] text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Statut
                  </label>
                  <div className="flex h-7 items-center rounded-sm border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-600">
                    {editDossier?.statut || 'Brouillon'}
                  </div>
                </div>

              </div>

              {/* Quick Packs Selector Buttons */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Sélection Rapide par Pack Clinique :
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CLINICAL_PACKS.map((pack) => {
                    const { price } = computePackPricing(pack, catalog);
                    const buttonClass =
                      pack.id === 'PACK_BPN'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : pack.id === 'BILAN_METABOLIQUE'
                        ? 'bg-blue-600 hover:bg-blue-700'
                        : 'bg-emerald-600 hover:bg-emerald-700';
                    const label =
                      pack.id === 'PACK_BPN'
                        ? 'Pack BPN Maternité'
                        : pack.id === 'BILAN_METABOLIQUE'
                        ? 'Bilan Métabolique'
                        : 'Bilan Pédiatrique BPS';
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => handleApplyPack(pack.id)}
                        className={`p-2 text-center cursor-pointer rounded-full shadow-sm transition-colors border-none smooth-press ${buttonClass}`}
                      >
                        <div className="text-[12px] font-bold text-white">{label}</div>
                        <div className="mt-0.5 text-[10px] font-semibold text-white/90">
                          {formatFcfa(price)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Individual Exams Selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-700">
                    Sélection Personnalisée ({selectedExamIds.length} retenus) :
                  </label>
                  <div className="relative w-48">
                    <input
                      type="text"
                      value={examSearch}
                      onChange={(e) => setExamSearch(e.target.value)}
                      placeholder="Filtrer..."
                      className="w-full h-7 bg-white border border-slate-300 focus:border-[#5B46F6] rounded-sm px-2 text-[11px] outline-none"
                    />
                  </div>
                </div>

                <div className="h-48 overflow-y-auto border border-slate-300 rounded-sm bg-white">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <tbody>
                      {catalog
                        .filter((e) =>
                          e.name.toLowerCase().includes(examSearch.toLowerCase()) ||
                          e.category.toLowerCase().includes(examSearch.toLowerCase())
                        )
                        .map((exam) => {
                          const isSelected = selectedExamIds.includes(exam.id);
                          return (
                            <tr
                              key={exam.id}
                              className="border-b border-slate-200 hover:bg-slate-50 cursor-pointer"
                              onClick={() => {
                                setErrorMessage('');
                                if (!isSelected) {
                                  setSelectedExamIds((prev) => [...prev, exam.id]);
                                } else {
                                  setSelectedExamIds((prev) =>
                                    prev.filter((id) => id !== exam.id)
                                  );
                                }
                              }}
                            >
                              <td className="w-8 px-2 py-1 text-center border-r border-slate-200">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  readOnly
                                  className="w-[12px] h-[12px] text-[#5B46F6] border-slate-300 rounded-sm cursor-pointer"
                                />
                              </td>
                              <td className="px-2 py-1 font-bold text-slate-800 border-r border-slate-200">
                                {exam.name}
                              </td>
                              <td className="px-2 py-1 text-[11px] text-slate-500 border-r border-slate-200">
                                {exam.category}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: RESULTS ENTRY */}
          {step === 3 && (
            <div className="flex flex-col gap-3 pb-2">
              <div className="flex items-center justify-between h-6 px-2 bg-slate-100 border border-slate-300 rounded-sm text-[11px] text-slate-700 font-semibold">
                <span>
                  Saisie pour {activePatient.nom} {activePatient.prenom}
                </span>
                <span className="flex items-center gap-3">
                  {lastSavedAt && (
                    <span className="text-[10px] font-normal text-emerald-600">
                      Brouillon enregistré à {lastSavedAt}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleAutoInterpret}
                    className="flex items-center gap-1 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> Auto-interprétation
                  </button>
                </span>
              </div>

              {selectedExamIds.map((examId) => {
                const exam = catalog.find((e) => e.id === examId);
                if (!exam) return null;
                const theme = getExamFormTheme(exam);

                return (
                  <ExamResultForm
                    key={exam.id}
                    exam={exam}
                    resultsData={resultsData}
                    activePatient={activePatient}
                    theme={theme}
                    onResultChange={handleResultChange}
                    automate={examAutomates[exam.id]}
                    onAutomateChange={(val) => setExamAutomates(prev => ({ ...prev, [exam.id]: val }))}
                    meta={{
                      dossierId: editDossier?.id,
                      date: dossierDate,
                      time: dossierTime,
                      statut: editDossier?.statut || 'Brouillon',
                      technicien: technicien || undefined,
                    }}
                    lastSavedAt={lastSavedAt}
                  />
                );
              })}


            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="p-3 border-t border-slate-300 bg-slate-50 flex items-center justify-between">
          <div>
            {step > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setStep((s) => (s - 1) as any);
                    setErrorMessage('');
                  }}
                  className="flex items-center gap-1 h-8 px-4 border border-slate-300 text-[12px] font-bold text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer shadow-sm"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Précédent</span>
                </button>
              )}
            </div>
  
            <div className="flex items-center gap-2">
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 1 && !canContinueFromPatientStep) {
                      setErrorMessage(
                        patientMode === 'existing'
                          ? 'Aucun patient sélectionné. Créez un nouveau patient pour continuer.'
                          : 'Veuillez renseigner le nom et le prénom du patient.'
                      );
                      return;
                    }
                    if (step === 2 && selectedExamIds.length === 0) {
                      setErrorMessage('Veuillez sélectionner au moins un examen à analyser.');
                      return;
                    }
                    setErrorMessage('');
                    setStep((s) => (s + 1) as any);
                  }}
                  className="flex items-center gap-1 h-8 px-4 bg-blue-600 text-white text-[12px] font-bold rounded-full hover:bg-blue-700 transition-colors cursor-pointer shadow-sm"
                >
                  <span>Continuer</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleFinalSubmit(false)}
                    className="flex items-center gap-1.5 h-8 px-4 bg-emerald-600 text-white text-[12px] font-bold rounded-full hover:bg-emerald-700 transition-colors cursor-pointer shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>Enregistrer seul</span>
                  </button>
  
                  <button
                    type="button"
                    onClick={() => handleFinalSubmit(true)}
                    className="flex items-center gap-1.5 h-8 px-4 bg-blue-600 text-white text-[12px] font-bold rounded-full hover:bg-blue-700 transition-colors cursor-pointer shadow-sm"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Enregistrer & Imprimer</span>
                  </button>
                </>
              )}
          </div>
        </div>
      </div>
    </div>
  );
};
