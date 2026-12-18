import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  PanelRightClose,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { IndexedDocument, ModalityType } from '../types/specTrace';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface ActiveCitationHighlight {
  citationIndex?: number;
  documentId: string;
  pageNumber: number;
  modality: ModalityType;
  sourceLabel: string;
  excerpt?: string;
}

interface PdfPageViewerProps {
  documents: IndexedDocument[];
  activeDocId: string | null;
  pageNumber: number;
  highlight: ActiveCitationHighlight | null;
  onSelectDocument: (docId: string) => void;
  onPageChange: (page: number) => void;
  onClose?: () => void;
}

export function PdfPageViewer({
  documents,
  activeDocId,
  pageNumber,
  highlight,
  onSelectDocument,
  onPageChange,
  onClose,
}: PdfPageViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [pageInput, setPageInput] = useState(String(pageNumber));

  const activeDoc = documents.find((d) => d.id === activeDocId) ?? null;

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  // Load PDF document when activeDocId changes
  useEffect(() => {
    let cancelled = false;
    if (!activeDocId) {
      pdfDocRef.current = null;
      setNumPages(0);
      return;
    }

    setLoadingPdf(true);
    setError(null);

    const loadingTask = pdfjsLib.getDocument({ url: `/api/documents/${activeDocId}/pdf` });
    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          pdf.cleanup().catch(() => undefined);
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setLoadingPdf(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load PDF preview.');
        setLoadingPdf(false);
      });

    return () => {
      cancelled = true;
      loadingTask.destroy().catch(() => undefined);
    };
  }, [activeDocId]);

  // Render active page to canvas
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || loadingPdf) return;

    const safePage = Math.max(1, Math.min(pageNumber, pdf.numPages));
    let cancelled = false;
    setRenderingPage(true);

    pdf
      .getPage(safePage)
      .then(async (page) => {
        if (cancelled) return;

        const containerWidth = containerRef.current?.clientWidth
          ? Math.max(320, containerRef.current.clientWidth - 32)
          : 460;
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = containerWidth / baseViewport.width;
        const effectiveScale = fitScale * zoomScale;
        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = window.devicePixelRatio || 1;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
        }

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) {
          setRenderingPage(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.name === 'RenderingCancelledException') return;
        setError(err instanceof Error ? err.message : 'Failed to render PDF page.');
        setRenderingPage(false);
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    };
  }, [activeDocId, pageNumber, zoomScale, loadingPdf, numPages]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed) && numPages > 0) {
      onPageChange(Math.max(1, Math.min(parsed, numPages)));
    } else {
      setPageInput(String(pageNumber));
    }
  };

  if (documents.length === 0) {
    return (
      <aside className="flex h-full flex-col items-center justify-center border-l border-slate-200 bg-white px-6 text-center">
        <FileText className="mb-3 h-8 w-8 text-slate-300" />
        <p className="text-sm font-medium text-slate-700">Document Inspector</p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
          Upload a technical PDF or load the sample engineering documents to inspect pages and jump directly to cited tables and figures.
        </p>
      </aside>
    );
  }

  return (
    <aside className="flex h-full flex-col border-l border-slate-200 bg-slate-50">
      {/* Top Document Switcher & Controls */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <label htmlFor="pdf-doc-select" className="sr-only">
            Active PDF document
          </label>
          <select
            id="pdf-doc-select"
            value={activeDocId ?? ''}
            onChange={(e) => onSelectDocument(e.target.value)}
            className="w-full truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {documents.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name} ({doc.pageCount} pp.)
              </option>
            ))}
          </select>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Hide PDF Inspector"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors shrink-0"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Pagination & Zoom Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
            disabled={pageNumber <= 1 || loadingPdf}
            aria-label="Previous page"
            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5 px-1">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={handleJumpSubmit}
              className="w-10 rounded border border-slate-200 bg-slate-50 py-0.5 text-center font-mono text-xs tabular-nums text-slate-800 focus:border-blue-600 focus:outline-none"
            />
            <span className="font-mono text-xs tabular-nums text-slate-500">
              / {numPages || activeDoc?.pageCount || 1}
            </span>
          </form>

          <button
            type="button"
            onClick={() => onPageChange(Math.min(numPages || 1, pageNumber + 1))}
            disabled={pageNumber >= numPages || loadingPdf}
            aria-label="Next page"
            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoomScale((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomScale(1.0)}
            className="px-1.5 py-0.5 font-mono text-xs tabular-nums text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            {Math.round(zoomScale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoomScale((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Active Citation Verification Banner */}
      {highlight &&
        highlight.documentId === activeDocId &&
        highlight.pageNumber === pageNumber && (
          <div className="border-b border-blue-200 bg-blue-50/70 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-900">
              {highlight.citationIndex !== undefined && (
                <span className="font-mono font-semibold text-blue-700">
                  [{highlight.citationIndex}]
                </span>
              )}
              <span className="capitalize">{highlight.modality}</span>
              <span aria-hidden="true" className="text-blue-400">
                ·
              </span>
              <span className="truncate">{highlight.sourceLabel}</span>
              <span aria-hidden="true" className="text-blue-400">
                ·
              </span>
              <span className="font-mono tabular-nums shrink-0">p. {highlight.pageNumber}</span>
            </div>
            {highlight.excerpt && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-blue-800/90">
                {highlight.excerpt}
              </p>
            )}
          </div>
        )}

      {/* Rendered PDF Page Canvas */}
      <div
        ref={containerRef}
        className="relative flex-1 overflow-auto p-4 flex flex-col items-center"
      >
        {(loadingPdf || renderingPage) && (
          <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
            <span>{loadingPdf ? 'Loading PDF document...' : 'Rendering page...'}</span>
          </div>
        )}

        {error && (
          <div className="w-full rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="rounded border border-slate-200 bg-white shadow-sm">
          <canvas ref={canvasRef} className="block" />
        </div>
      </div>
    </aside>
  );
}
