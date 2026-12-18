import { useState } from 'react';
import { BarChart3, ExternalLink, FileText, Search, Table2 } from 'lucide-react';
import type { IndexedDocument, ModalityType } from '../types/specTrace';

interface CorpusIndexViewProps {
  documents: IndexedDocument[];
  onInspectElement: (target: {
    documentId: string;
    pageNumber: number;
    modality: ModalityType;
    sourceLabel: string;
    excerpt: string;
  }) => void;
}

export function CorpusIndexView({ documents, onInspectElement }: CorpusIndexViewProps) {
  const [search, setSearch] = useState('');
  const [modalityFilter, setModalityFilter] = useState<'all' | ModalityType>('all');

  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-slate-800">No Indexed Document Elements</p>
        <p className="mt-1 text-xs text-slate-500">
          Upload technical PDFs or load the sample documents from the left sidebar to inspect extracted text sections, tables, and figures.
        </p>
      </div>
    );
  }

  const rows = documents.flatMap((doc) =>
    doc.pages.flatMap((page) =>
      page.elements
        .filter((el) => {
          if (modalityFilter !== 'all' && el.modality !== modalityFilter) return false;
          if (!search.trim()) return true;
          const q = search.toLowerCase();
          return (
            el.label.toLowerCase().includes(q) ||
            el.summary.toLowerCase().includes(q) ||
            doc.name.toLowerCase().includes(q) ||
            el.keywords.some((k) => k.toLowerCase().includes(q))
          );
        })
        .map((el, idx) => ({
          key: `${doc.id}-${page.pageNumber}-${idx}`,
          documentId: doc.id,
          documentName: doc.name,
          pageNumber: page.pageNumber,
          element: el,
        }))
    )
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter indexed text, tables, and figures..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'text', 'table', 'figure'] as const).map((mod) => (
            <button
              key={mod}
              type="button"
              onClick={() => setModalityFilter(mod)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                modalityFilter === mod
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mod === 'all' ? 'All Modalities' : `${mod}s`}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-4 py-2.5 font-semibold">Modality</th>
              <th className="px-4 py-2.5 font-semibold">Section / Table / Figure</th>
              <th className="px-4 py-2.5 font-semibold">Document</th>
              <th className="px-4 py-2.5 font-semibold text-right">Page</th>
              <th className="px-4 py-2.5 font-semibold text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No matching document elements found.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-medium capitalize text-slate-700">
                      {row.element.modality === 'table' ? (
                        <Table2 className="h-3.5 w-3.5 text-slate-500" />
                      ) : row.element.modality === 'figure' ? (
                        <BarChart3 className="h-3.5 w-3.5 text-slate-500" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      {row.element.modality}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="font-semibold text-slate-900">{row.element.label}</p>
                    <p className="mt-1 leading-relaxed text-slate-600">{row.element.summary}</p>
                  </td>
                  <td className="px-4 py-3 align-top text-slate-600 max-w-[180px] truncate">
                    {row.documentName}
                  </td>
                  <td className="px-4 py-3 align-top text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    p. {row.pageNumber}
                  </td>
                  <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onInspectElement({
                          documentId: row.documentId,
                          pageNumber: row.pageNumber,
                          modality: row.element.modality,
                          sourceLabel: row.element.label,
                          excerpt: row.element.summary,
                        })
                      }
                      className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
