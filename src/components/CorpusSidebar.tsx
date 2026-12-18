import { useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  FilePlus2,
  FileText,
  Loader2,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type { IndexedDocument } from '../types/specTrace';

interface CorpusSidebarProps {
  documents: IndexedDocument[];
  selectedDocIds: string[];
  activeViewerDocId: string | null;
  uploading: boolean;
  loadingSamples: boolean;
  onUploadFiles: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
  onToggleScopeDoc: (docId: string) => void;
  onSelectAllScope: () => void;
  onInspectDocument: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CorpusSidebar({
  documents,
  selectedDocIds,
  activeViewerDocId,
  uploading,
  loadingSamples,
  onUploadFiles,
  onLoadSamples,
  onToggleScopeDoc,
  onSelectAllScope,
  onInspectDocument,
  onDeleteDocument,
}: CorpusSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`rounded-lg border border-dashed p-3.5 text-center transition-colors ${
            dragActive
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <Upload className="mx-auto mb-1.5 h-5 w-5 text-slate-400" />
          <p className="text-xs font-medium text-slate-700">
            {uploading ? 'Indexing PDF pages...' : 'Drop technical PDFs here'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Extracts text, tables, and figures
          </p>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                <span>Indexing...</span>
              </>
            ) : (
              <>
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Browse PDF Files</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          disabled={loadingSamples || uploading}
          onClick={onLoadSamples}
          className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          {loadingSamples ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>Loading sample corpus...</span>
            </>
          ) : (
            <span>Load Sample Technical Docs</span>
          )}
        </button>
      </div>

      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
        <span className="text-xs font-semibold text-slate-700">
          Document Corpus ({documents.length})
        </span>
        {documents.length > 1 && (
          <button
            type="button"
            onClick={onSelectAllScope}
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            Select all
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {documents.length === 0 ? (
          <div className="p-4 text-xs leading-relaxed text-slate-500">
            No documents indexed yet. Upload technical datasheets, standards, or test reports to begin querying.
          </div>
        ) : (
          documents.map((doc) => {
            const isChecked = selectedDocIds.includes(doc.id);
            const isViewing = activeViewerDocId === doc.id;
            return (
              <div
                key={doc.id}
                className={`p-3.5 transition-colors ${
                  isViewing ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleScopeDoc(doc.id)}
                    title={isChecked ? 'Exclude from search scope' : 'Include in search scope'}
                    className="mt-0.5 text-slate-500 hover:text-blue-700 shrink-0"
                  >
                    {isChecked ? (
                      <CheckSquare className="h-4 w-4 text-blue-700" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-300" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onInspectDocument(doc.id)}
                      className="flex w-full items-start gap-1.5 text-left group"
                    >
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-700" />
                      <span className="truncate text-xs font-semibold text-slate-800 group-hover:text-blue-700">
                        {doc.name}
                      </span>
                    </button>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                      <span>{doc.pageCount} pp.</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(doc.sizeBytes)}</span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 tabular-nums">
                      <span>{doc.modalityCounts.text} text</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.modalityCounts.table} tables</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.modalityCounts.figure} figures</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <a
                      href={`/api/documents/${doc.id}/pdf`}
                      download={doc.name}
                      title={`Download ${doc.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-blue-700 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteDocument(doc.id)}
                      title={`Remove ${doc.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-rose-700 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
