import React, { Suspense, lazy, useState } from 'react';
import { X, FileText } from 'lucide-react';
import { ReportPDF } from './ReportPDF';
import { ReportSheetsPDF } from './ReportSheetsPDF';
import { Patient, DossierReport, LabSettings, ExamDefinition } from '../../types';
import { ElectrophoresisCurve } from '../saisie/ElectrophoresisCurve';

// pdf.js n'est chargé qu'à l'ouverture d'un aperçu : le bundle initial reste léger.
const PDFCanvasPreview = lazy(() =>
  import('./PDFCanvasPreview').then((module) => ({
    default: module.PDFCanvasPreview,
  }))
);

export type ReportPrintMode = 'A4' | 'A5' | 'FICHES_A5';

interface ReportPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  dossier: DossierReport;
  settings: LabSettings;
  catalog: ExamDefinition[];
  /** Mode proposé à l'ouverture. L'utilisateur peut ensuite changer dans l'aperçu. */
  initialMode?: ReportPrintMode;
}

export const ReportPrintModal: React.FC<ReportPrintModalProps> = ({
  isOpen,
  onClose,
  patient,
  dossier,
  settings,
  catalog,
  initialMode = 'A4',
}) => {
  const [loading, setLoading] = useState(true);
  const [curveDataUrl, setCurveDataUrl] = useState<string | undefined>(undefined);
  const [format, setFormat] = useState<ReportPrintMode>(initialMode);

  React.useEffect(() => {
    if (isOpen) setFormat(initialMode);
  }, [isOpen, initialMode]);

  const examsIncluded = catalog.filter((e) => dossier.examensInclus.includes(e.id));
  const hasElectrophoresis = examsIncluded.some((e) => e.id.includes('ELECTRO'));

  // Toute modification du document (format, dossier, résultat, courbe,
  // personnalisation de l'en-tête/pied) doit régénérer l'aperçu canvas.
  const previewKey = JSON.stringify([
    format,
    dossier.id,
    dossier.date,
    dossier.examensInclus,
    dossier.resultats,
    dossier.observations ?? '',
    dossier.biologisteValidateur ?? '',
    curveDataUrl ? 'curve' : 'no-curve',
    settings.reportHeaderTitle ?? '',
    settings.reportHeaderTagline ?? '',
    settings.reportFooterNote ?? '',
    settings.reportFooterLegal ?? '',
    settings.labName ?? '',
    settings.labCenter ?? '',
  ]);
  const previewFileLabel = `compte-rendu-${dossier.id}-${
    format === 'FICHES_A5' ? 'fiches-a5' : format.toLowerCase()
  }.pdf`;

  React.useEffect(() => {
    if (!isOpen) {
      setCurveDataUrl(undefined);
      return;
    }

    if (!hasElectrophoresis) {
      setLoading(false);
      return;
    }

    const captureCurve = () => {
      const svgElement = document.querySelector('.curve-preview-container svg');
      if (!svgElement) {
        setTimeout(captureCurve, 100);
        return;
      }

      const svgData = new XMLSerializer().serializeToString(svgElement);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        if (ctx) {
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          setCurveDataUrl(canvas.toDataURL('image/png'));
          setLoading(false);
        } else {
          setLoading(false);
        }
      };

      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
    };

    captureCurve();
  }, [isOpen, hasElectrophoresis]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}
    >
      <div
        className="bg-white rounded-sm border w-full max-w-5xl h-[90vh] flex flex-col"
        style={{ borderColor: '#DEE2E6' }}
      >
        {/* En-tête */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: '#E2E8F0' }}
        >
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4" style={{ color: '#5B46F6' }} />
            <span
              className="text-[13px] font-bold uppercase tracking-wider"
              style={{ color: '#374151' }}
            >
              Aperçu du Compte-Rendu
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-sm border border-slate-300 overflow-hidden">
              {(
                [
                  {
                    value: 'A4' as const,
                    label: 'A4',
                    title: 'Compte rendu continu au format A4',
                  },
                  {
                    value: 'A5' as const,
                    label: 'A5',
                    title:
                      'Compte rendu continu A5, imprimable en double sur une feuille A4',
                  },
                  {
                    value: 'FICHES_A5' as const,
                    label: 'Fiches A5',
                    title:
                      'Deux fiches A5 par feuille A4 paysage, avec trait de découpe. Un examen par fiche.',
                  },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  onClick={() => setFormat(option.value)}
                  className={`h-7 px-3 text-[11px] font-bold transition-colors ${
                    format === option.value
                      ? 'bg-[#5B46F6] text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title={option.title}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-sm hover:bg-slate-100"
              style={{ color: '#94A3B8' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Le conteneur caché pour le SVG afin de l'exporter en PNG dans react-pdf */}
        {hasElectrophoresis && (
           <div className="curve-preview-container absolute opacity-0 pointer-events-none" style={{ left: '-9999px', width: '800px' }}>
              <ElectrophoresisCurve 
                profil={String(dossier.resultats['ELEC_PROFIL'] || '')}
              />
           </div>
        )}

        {/* Corps - Aperçu PDF rendu en canvas, sans plugin navigateur */}
        <div className="relative min-h-0 flex-1 bg-slate-50 p-3">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-500">
              Génération de l'aperçu en cours...
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="flex h-full min-h-[240px] items-center justify-center text-sm font-bold text-slate-500">
                  Chargement du moteur d'aperçu…
                </div>
              }
            >
              <PDFCanvasPreview
                renderKey={previewKey}
                fileLabel={previewFileLabel}
                pdfDocument={
                  format === 'FICHES_A5' ? (
                    <ReportSheetsPDF
                      patient={patient}
                      dossier={dossier}
                      settings={settings}
                      exams={examsIncluded}
                      curveDataUrl={curveDataUrl}
                    />
                  ) : (
                    <ReportPDF
                      patient={patient}
                      dossier={dossier}
                      settings={settings}
                      exams={examsIncluded}
                      curveDataUrl={curveDataUrl}
                      format={format}
                    />
                  )
                }
              />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
};
