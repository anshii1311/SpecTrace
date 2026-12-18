import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  GitCompareArrows,
  Loader2,
  PanelRightOpen,
  Search,
  Send,
  Upload,
} from 'lucide-react';
import {
  AnswerVerificationCard,
} from './components/AnswerVerificationCard';
import { CorpusIndexView } from './components/CorpusIndexView';
import { CorpusSidebar } from './components/CorpusSidebar';
import {
  PdfPageViewer,
  type ActiveCitationHighlight,
} from './components/PdfPageViewer';
import type {
  IndexedDocument,
  ModalityType,
  QueryAnalysisResult,
} from './types/specTrace';

type ActiveTab = 'workspace' | 'index' | 'conflicts' | 'trace';

const SUGGESTED_QUESTIONS = [
  {
    label: 'Multimodal + Conflict Check',
    question:
      'What are the maximum operating junction temperature (TJ), over-current trip threshold (IOCP), and peak conversion efficiency at 12V-to-3.3V?',
  },
  {
    label: 'Figure + Derating Retrieval',
    question:
      'At what ambient temperature does output current derating begin, and what is the continuous current limit at 105 C?',
  },
  {
    label: 'Abstention Verification',
    question:
      'What is the total ionizing dose (TID) radiation hardness limit and MTBF rating for the X-700?',
  },
];

export default function App() {
  const topFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [documents, setDocuments] = useState<IndexedDocument[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [loadingSamples, setLoadingSamples] = useState(false);

  const [question, setQuestion] = useState('');
  const [retrievalMode, setRetrievalMode] = useState<'auto' | 'exhaustive'>('auto');
  const [querying, setQuerying] = useState(false);
  const [queryProgress, setQueryProgress] = useState<string>('Selecting candidate pages...');
  const [expandingQueryId, setExpandingQueryId] = useState<string | null>(null);
  const [results, setResults] = useState<QueryAnalysisResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // PDF Viewer state
  const [viewerOpen, setViewerOpen] = useState(true);
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);
  const [viewerPage, setViewerPage] = useState(1);
  const [activeHighlight, setActiveHighlight] = useState<ActiveCitationHighlight | null>(null);
  const [activeEvidenceId, setActiveEvidenceId] = useState<string | null>(null);

  const syncDocuments = useCallback((docs: IndexedDocument[], preferSelectNewIds?: string[]) => {
    setDocuments(docs);
    setSelectedDocIds((prev) => {
      const validPrev = prev.filter((id) => docs.some((d) => d.id === id));
      if (preferSelectNewIds && preferSelectNewIds.length > 0) {
        return Array.from(new Set([...validPrev, ...preferSelectNewIds]));
      }
      if (validPrev.length === 0 && docs.length > 0) {
        return docs.map((d) => d.id);
      }
      return validPrev;
    });
    setViewerDocId((prev) => {
      if (prev && docs.some((d) => d.id === prev)) return prev;
      return docs[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    fetch('/api/documents')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load documents.');
        syncDocuments(data.documents || []);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to connect to document server.');
      })
      .finally(() => setLoadingDocs(false));
  }, [syncDocuments]);

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      for (const f of files) {
        formData.append('files', f);
      }
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to index uploaded PDFs.');
      const addedIds = (data.added || []).map((d: IndexedDocument) => d.id);
      syncDocuments(data.documents || [], addedIds);
      if (addedIds[0]) {
        setViewerDocId(addedIds[0]);
        setViewerPage(1);
        setViewerOpen(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSamples = async () => {
    setLoadingSamples(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/documents/load-samples', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load sample documents.');
      const addedIds = (data.added || []).map((d: IndexedDocument) => d.id);
      syncDocuments(data.documents || [], addedIds);
      if (data.documents?.length > 0) {
        setViewerDocId(data.documents[0].id);
        setViewerPage(1);
        setViewerOpen(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load sample PDFs.');
    } finally {
      setLoadingSamples(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete document.');
      syncDocuments(data.documents || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove document.');
    }
  };

  const handleToggleScopeDoc = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSelectAllScope = () => {
    setSelectedDocIds(documents.map((d) => d.id));
  };

  const handleInspectCitation = (citation: {
    citationIndex?: number;
    documentId: string;
    pageNumber: number;
    modality: ModalityType;
    sourceLabel: string;
    excerpt?: string;
    evidenceId?: string;
  }) => {
    setViewerDocId(citation.documentId);
    setViewerPage(citation.pageNumber);
    setActiveHighlight({
      citationIndex: citation.citationIndex,
      documentId: citation.documentId,
      pageNumber: citation.pageNumber,
      modality: citation.modality,
      sourceLabel: citation.sourceLabel,
      excerpt: citation.excerpt,
    });
    setActiveEvidenceId(citation.evidenceId ?? null);
    setViewerOpen(true);
  };

  const submitQuestion = async (overrideText?: string) => {
    const q = (overrideText ?? question).trim();
    if (!q) return;
    if (documents.length === 0) {
      setErrorMsg('Upload at least one PDF document or load the sample corpus first.');
      return;
    }

    const scopeIds = selectedDocIds.length > 0 ? selectedDocIds : documents.map((d) => d.id);
    setQuerying(true);
    setQueryProgress('Selecting candidate pages from corpus index...');
    setErrorMsg(null);
    setActiveTab('workspace');

    try {
      const res = await fetch('/api/query/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          documentIds: scopeIds,
          mode: retrievalMode,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Query execution failed.');
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response is unavailable.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult: QueryAnalysisResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventType = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataStr += line.slice(5).trim();
            }
          }
          if (!dataStr) continue;
          const payload = JSON.parse(dataStr);
          if (eventType === 'progress' && payload.detail) {
            setQueryProgress(payload.detail);
          } else if (eventType === 'result' && payload.result) {
            finalResult = payload.result as QueryAnalysisResult;
          } else if (eventType === 'error') {
            throw new Error(payload.error || 'Query execution failed.');
          }
        }
      }

      if (!finalResult) {
        throw new Error('No analysis result was returned.');
      }

      setResults((prev) => [finalResult!, ...prev]);
      if (!overrideText) setQuestion('');

      if (finalResult.evidence.length > 0) {
        const first = finalResult.evidence[0];
        setViewerDocId(first.documentId);
        setViewerPage(first.pageNumber);
        setActiveHighlight({
          citationIndex: first.citationIndex,
          documentId: first.documentId,
          pageNumber: first.pageNumber,
          modality: first.modality,
          sourceLabel: first.sourceLabel,
          excerpt: first.excerpt,
        });
        setActiveEvidenceId(first.id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete verification query.');
    } finally {
      setQuerying(false);
    }
  };

  const handleExpandRetrieval = async (queryId: string) => {
    setExpandingQueryId(queryId);
    setErrorMsg(null);
    try {
      const scopeIds = selectedDocIds.length > 0 ? selectedDocIds : documents.map((d) => d.id);
      const res = await fetch('/api/query/expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queryId, documentIds: scopeIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Additional retrieval failed.');
      const updated: QueryAnalysisResult = data.result;
      setResults((prev) => prev.map((r) => (r.queryId === queryId ? updated : r)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to expand retrieval.');
    } finally {
      setExpandingQueryId(null);
    }
  };

  const allConflicts = results.flatMap((r) =>
    r.conflicts.map((c) => ({ ...c, queryQuestion: r.question }))
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Hidden top-bar upload trigger */}
      <input
        ref={topFileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Top Bar Contract: 3 zones, gap-8, single row */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('workspace');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          SpecTrace
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'workspace', label: 'Workspace' },
              { id: 'index', label: 'Document Index' },
              { id: 'conflicts', label: 'Conflicts' },
              { id: 'trace', label: 'Retrieval Log' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`border-b-2 py-4 text-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-700 font-semibold text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={uploading}
            onClick={() => topFileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Indexing PDF...' : 'Upload PDF'}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workbench Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Rail: Document Corpus */}
        <CorpusSidebar
          documents={documents}
          selectedDocIds={selectedDocIds}
          activeViewerDocId={viewerDocId}
          uploading={uploading}
          loadingSamples={loadingSamples}
          onUploadFiles={handleUploadFiles}
          onLoadSamples={handleLoadSamples}
          onToggleScopeDoc={handleToggleScopeDoc}
          onSelectAllScope={handleSelectAllScope}
          onInspectDocument={(docId) => {
            setViewerDocId(docId);
            setViewerPage(1);
            setActiveHighlight(null);
            setViewerOpen(true);
          }}
          onDeleteDocument={handleDeleteDocument}
        />

        {/* Center Main Stage */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-slate-50">
          {/* Secondary Workspace Bar (only for PDF viewer toggle & scope summary) */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
              <span className="font-medium text-slate-800">Active Scope:</span>
              <span className="tabular-nums">
                {selectedDocIds.length} of {documents.length}{' '}
                {documents.length === 1 ? 'document' : 'documents'}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="tabular-nums">
                {documents
                  .filter((d) => selectedDocIds.includes(d.id))
                  .reduce((sum, d) => sum + d.pageCount, 0)}{' '}
                pages
              </span>
            </div>

            {!viewerOpen && (
              <button
                type="button"
                onClick={() => setViewerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
                <span>Show PDF Inspector</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-4xl space-y-5">
              {errorMsg && (
                <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 text-rose-700 shrink-0" />
                  <div className="flex-1 leading-relaxed">{errorMsg}</div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="font-medium text-rose-700 hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {activeTab === 'workspace' && (
                <>
                  {/* Query Composer */}
                  <section className="rounded-xl border border-slate-200 bg-white p-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        submitQuestion();
                      }}
                    >
                      <label htmlFor="query-input" className="sr-only">
                        Ask a technical question about your uploaded PDFs
                      </label>
                      <textarea
                        id="query-input"
                        rows={2}
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            submitQuestion();
                          }
                        }}
                        placeholder={
                          documents.length === 0
                            ? 'Upload technical PDFs or load sample documents to ask questions...'
                            : 'Ask a technical question across text, tables, and figures (e.g., thermal limits, curve peaks, revision deltas)...'
                        }
                        className="w-full resize-none border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                      />

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                          <button
                            type="button"
                            onClick={() => setRetrievalMode('auto')}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              retrievalMode === 'auto'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Adaptive Two-Pass
                          </button>
                          <button
                            type="button"
                            onClick={() => setRetrievalMode('exhaustive')}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              retrievalMode === 'exhaustive'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Exhaustive Sweep
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={querying || !question.trim() || documents.length === 0}
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                        >
                          {querying ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Retrieving & Verifying...</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span>Ask & Verify</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>

                    {/* Quick Verification Queries */}
                    {documents.length > 0 && (
                      <div className="mt-3 border-t border-slate-100 pt-3">
                        <p className="mb-2 text-[11px] font-medium text-slate-500">
                          Verification test queries:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {SUGGESTED_QUESTIONS.map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              disabled={querying}
                              onClick={() => {
                                setQuestion(item.question);
                                submitQuestion(item.question);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800 disabled:opacity-50 transition-colors"
                            >
                              <span>{item.label}</span>
                              <ArrowUpRight className="h-3 w-3 text-slate-400" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Active Loading State */}
                  {querying && (
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
                        <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                        <span>{queryProgress}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Inspecting sliced PDF pages across text, tables, and figures with page-level citation grounding.
                      </p>
                    </div>
                  )}

                  {/* Empty State */}
                  {!loadingDocs && results.length === 0 && !querying && (
                    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                      <Search className="mx-auto mb-3 h-7 w-7 text-slate-300" />
                      <h1 className="font-display text-base font-semibold text-slate-900 text-balance">
                        Multimodal Technical PDF Verification
                      </h1>
                      <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600">
                        {documents.length === 0
                          ? 'Upload engineering datasheets, standards, or test reports—or load the built-in X-700 sample corpus—to extract grounded answers from text, tables, and figures with page citations.'
                          : 'Your corpus is indexed and ready. Ask a question above or run one of the verification test queries to inspect page citations, sufficiency checks, conflict detection, and abstention.'}
                      </p>
                      {documents.length === 0 && (
                        <div className="mt-4 flex items-center justify-center gap-3">
                          <button
                            type="button"
                            disabled={loadingSamples}
                            onClick={handleLoadSamples}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            {loadingSamples ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Indexing sample PDFs...</span>
                              </>
                            ) : (
                              <span>Load Sample Technical PDFs</span>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Query Results Feed */}
                  <div className="space-y-5">
                    {results.map((res) => (
                      <AnswerVerificationCard
                        key={res.queryId}
                        result={res}
                        expanding={expandingQueryId === res.queryId}
                        activeEvidenceId={activeEvidenceId}
                        onInspectCitation={handleInspectCitation}
                        onExpandRetrieval={handleExpandRetrieval}
                      />
                    ))}
                  </div>
                </>
              )}

              {activeTab === 'index' && (
                <CorpusIndexView
                  documents={documents}
                  onInspectElement={(target) => {
                    handleInspectCitation(target);
                  }}
                />
              )}

              {activeTab === 'conflicts' && (
                <div className="space-y-4">
                  {allConflicts.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                      <GitCompareArrows className="mx-auto mb-3 h-7 w-7 text-slate-300" />
                      <p className="text-sm font-semibold text-slate-800">
                        No Conflicts Logged in Session
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        When a query detects contradictory values or statements across pages or documents, every discrepancy appears here with side-by-side citations.
                      </p>
                    </div>
                  ) : (
                    allConflicts.map((conflict, idx) => (
                      <div
                        key={`${conflict.id}-${idx}`}
                        className="rounded-xl border border-rose-200 bg-white p-5"
                      >
                        <p className="text-[11px] font-medium text-slate-500">
                          Query: {conflict.queryQuestion}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">
                            {conflict.topic}
                          </h3>
                          <span className="font-mono text-xs text-rose-800">
                            {conflict.severity === 'high' ? 'High severity' : 'Moderate'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                          {conflict.description}
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                          {[conflict.claimA, conflict.claimB].map((side, sIdx) => (
                            <div
                              key={sIdx}
                              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                            >
                              <div className="flex items-center justify-between text-[11px] text-slate-600">
                                <span className="font-medium truncate">{side.documentName}</span>
                                <span className="font-mono tabular-nums">p. {side.pageNumber}</span>
                              </div>
                              <p className="mt-1.5 text-xs font-medium text-slate-900">
                                {side.valueOrStatement}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  handleInspectCitation({
                                    citationIndex: side.citationIndex,
                                    documentId: side.documentId,
                                    pageNumber: side.pageNumber,
                                    modality: side.modality,
                                    sourceLabel: side.sourceLabel,
                                    excerpt: side.valueOrStatement,
                                  })
                                }
                                className="mt-2 text-xs font-medium text-blue-700 hover:underline"
                              >
                                Inspect p. {side.pageNumber}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'trace' && (
                <div className="space-y-4">
                  {results.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                      <p className="text-sm font-semibold text-slate-800">
                        No Retrieval Traces Yet
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Submit a question in the Workspace tab to view Pass 1 initial retrieval, sufficiency decisions, and Pass 2 additional search traces.
                      </p>
                    </div>
                  ) : (
                    results.map((r) => (
                      <div
                        key={r.queryId}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">{r.question}</h3>
                          <span className="font-mono text-xs text-slate-600">
                            Final: {r.abstained ? 'abstained' : r.sufficiency}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {r.retrievalTrace.map((t, idx) => (
                            <div
                              key={idx}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-800">
                                  Pass {t.passNumber}
                                </span>
                                <span className="font-mono text-[11px] text-slate-600">
                                  {t.sufficiencyAfterPass}
                                </span>
                              </div>
                              <p className="mt-1 text-slate-600">
                                Pages:{' '}
                                {t.pagesInspected
                                  .map((p) => `${p.documentName} p.${p.pageNumber}`)
                                  .join(', ')}
                              </p>
                              <p className="mt-1 text-slate-600">{t.gapAnalysis}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Right Pane: Interactive Live PDF Page Inspector */}
        {viewerOpen && (
          <div className="w-[460px] xl:w-[520px] shrink-0 h-full">
            <PdfPageViewer
              documents={documents}
              activeDocId={viewerDocId}
              pageNumber={viewerPage}
              highlight={activeHighlight}
              onSelectDocument={(id) => {
                setViewerDocId(id);
                setViewerPage(1);
                setActiveHighlight(null);
              }}
              onPageChange={(page) => setViewerPage(page)}
              onClose={() => setViewerOpen(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
