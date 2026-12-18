import React, { useEffect, useRef, useState } from 'react';
import { pdf, type DocumentProps } from '@react-pdf/renderer';
import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentLoadingTask,
} from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Download, Loader2 } from 'lucide-react';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PDFCanvasPreviewProps {
  /** Document react-pdf à prévisualiser (compte rendu ou fiches A5). */
  pdfDocument: React.ReactElement<DocumentProps>;
  /**
   * Clé de rendu : le PDF est régénéré quand elle change (format, dossier,
   * personnalisation de l'en-tête/pied, courbe d'électrophorèse…).
   */
  renderKey: string;
  /** Nom du fichier proposé si le rendu canvas échoue. */
  fileLabel: string;
}

const PDF_FALLBACK_MESSAGE =
  "L'aperçu intégré n'a pas pu être affiché. Le PDF reste téléchargeable.";
const RENDER_ERROR_MESSAGE =
  "Impossible de générer l'aperçu du compte rendu. Réessayez ou téléchargez le PDF.";

/**
 * Aperçu PDF sans plugin natif.
 *
 * Le visualiseur PDF de Chrome n'est pas toujours disponible (webview,
 * navigateur embarqué, plugin désactivé) et affiche alors une zone noire.
 * Ici, le PDF est réellement généré par @react-pdf, puis rendu page par page
 * dans un canvas par pdf.js : l'aperçu est identique au document imprimé et
 * ne dépend d'aucun plugin.
 */
export const PDFCanvasPreview: React.FC<PDFCanvasPreviewProps> = ({
  pdfDocument,
  renderKey,
  fileLabel,
}) => {
  const [pages, setPages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [retry, setRetry] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef(pdfDocument);
  documentRef.current = pdfDocument;

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    const render = async () => {
      setLoading(true);
      setError(null);
      setPages([]);

      try {
        const blob = await pdf(documentRef.current).toBlob();
        if (cancelled) return;
        const data = new Uint8Array(await blob.arrayBuffer());
        loadingTask = getDocument({
          data,
          standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`,
        });
        const pdfDocument = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy().catch(() => undefined);
          loadingTask = null;
          return;
        }

        const containerWidth =
          containerRef.current?.clientWidth ??
          Math.min(window.innerWidth - 80, 900);
        const maxWidth = Math.max(320, Math.min(containerWidth, 940));
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        const images: string[] = [];

        for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
          if (cancelled) return;
          const page = await pdfDocument.getPage(pageNumber);
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = (maxWidth * dpr) / baseViewport.width;
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas 2D indisponible');
          context.fillStyle = '#FFFFFF';
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: context, viewport, canvas }).promise;
          images.push(canvas.toDataURL('image/png'));
          page.cleanup();
          if (cancelled) return;
        }

        if (!cancelled) setPages(images);
      } catch (caught) {
        // Un rendu annulé (changement de format, fermeture) n'est pas une erreur.
        if (!cancelled) {
          console.error('PDFCanvasPreview:', caught);
          setError(RENDER_ERROR_MESSAGE);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void render();

    return () => {
      cancelled = true;
      loadingTask?.destroy().catch(() => undefined);
      loadingTask = null;
    };
  }, [renderKey, retry]);

  const download = async () => {
    setDownloading(true);
    try {
      const blob = await pdf(documentRef.current).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileLabel;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      console.error('PDFCanvasPreview (téléchargement):', caught);
      setError(PDF_FALLBACK_MESSAGE);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-auto rounded bg-slate-100 p-3"
    >
      {loading ? (
        <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: '#5B46F6' }} />
          <span className="text-sm font-semibold">Génération de l'aperçu en cours…</span>
        </div>
      ) : error ? (
        <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-sm font-semibold text-red-600">{error}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Réessayer
            </button>
            <button
              type="button"
              onClick={download}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#5B46F6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4C39E0] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? 'Préparation…' : 'Télécharger le PDF'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {pages.map((src, index) => (
            <figure key={`${renderKey}-${index}`} className="w-full max-w-[940px]">
              <img
                src={src}
                alt={`Page ${index + 1} du compte rendu`}
                className="block w-full bg-white"
                style={{
                  boxShadow: '0 2px 14px rgba(15, 23, 42, 0.16)',
                  marginBottom: 12,
                }}
              />
              <figcaption className="pb-3 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Page {index + 1} / {pages.length}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
};
