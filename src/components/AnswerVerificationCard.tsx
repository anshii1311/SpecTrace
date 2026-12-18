import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  GitCompareArrows,
  Loader2,
  SearchCheck,
  ShieldAlert,
  Table2,
} from 'lucide-react';
import type {
  ModalityType,
  QueryAnalysisResult,
  RetrievedEvidence,
} from '../types/specTrace';

interface AnswerVerificationCardProps {
  result: QueryAnalysisResult;
  expanding: boolean;
  activeEvidenceId: string | null;
  onInspectCitation: (citation: {
    citationIndex?: number;
    documentId: string;
    pageNumber: number;
    modality: ModalityType;
    sourceLabel: string;
    excerpt?: string;
    evidenceId?: string;
  }) => void;
  onExpandRetrieval: (queryId: string) => void;
}

function ModalityIcon({ modality }: { modality: ModalityType }) {
  if (modality === 'table') return <Table2 className="h-3.5 w-3.5 text-slate-600" />;
  if (modality === 'figure') return <BarChart3 className="h-3.5 w-3.5 text-slate-600" />;
  return <FileText className="h-3.5 w-3.5 text-slate-600" />;
}

function formatModalityLabel(modality: ModalityType): string {
  if (modality === 'table') return 'Table';
  if (modality === 'figure') return 'Figure';
  return 'Text';
}

export function AnswerVerificationCard({
  result,
  expanding,
  activeEvidenceId,
  onInspectCitation,
  onExpandRetrieval,
}: AnswerVerificationCardProps) {
  const [modalityFilter, setModalityFilter] = useState<'all' | ModalityType>('all');
  const [traceOpen, setTraceOpen] = useState<boolean>(result.retrievalTrace.length > 1 || result.abstained);

  const evidenceByIndex = new Map<number, RetrievedEvidence>();
  for (const ev of result.evidence) {
    evidenceByIndex.set(ev.citationIndex, ev);
  }

  const filteredEvidence =
    modalityFilter === 'all'
      ? result.evidence
      : result.evidence.filter((ev) => ev.modality === modalityFilter);

  const counts = {
    all: result.evidence.length,
    text: result.evidence.filter((e) => e.modality === 'text').length,
    table: result.evidence.filter((e) => e.modality === 'table').length,
    figure: result.evidence.filter((e) => e.modality === 'figure').length,
  };

  const pass1Count = result.retrievalTrace.find((t) => t.passNumber === 1)?.pagesInspected.length ?? 0;
  const pass2Count = result.retrievalTrace
    .filter((t) => t.passNumber === 2)
    .reduce((acc, t) => acc + t.pagesInspected.length, 0);

  const handleCitationClick = (indexNum: number) => {
    const ev = evidenceByIndex.get(indexNum);
    if (!ev) return;
    onInspectCitation({
      citationIndex: ev.citationIndex,
      documentId: ev.documentId,
      pageNumber: ev.pageNumber,
      modality: ev.modality,
      sourceLabel: ev.sourceLabel,
      excerpt: ev.excerpt,
      evidenceId: ev.id,
    });
  };

  const renderCitedAnswer = (text: string) => {
    const parts = text.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (match) {
        const num = parseInt(match[1], 10);
        const target = evidenceByIndex.get(num);
        if (target) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCitationClick(num)}
              title={`${target.documentName}, p. ${target.pageNumber} (${target.sourceLabel})`}
              className="mx-0.5 inline-flex items-center rounded border border-blue-200 bg-blue-50 px-1 py-0.2 font-mono text-[11px] font-semibold text-blue-700 hover:bg-blue-100 hover:border-blue-300 transition-colors align-baseline"
            >
              [{num}]
            </button>
          );
        }
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const sufficiencyStyles = result.abstained
    ? {
        box: 'border-rose-200 bg-rose-50/70 text-rose-900',
        icon: <ShieldAlert className="h-4 w-4 text-rose-700 shrink-0" />,
        label: 'Abstained — Insufficient Evidence',
      }
    : result.sufficiency === 'sufficient'
      ? {
          box: 'border-emerald-200 bg-emerald-50/60 text-emerald-950',
          icon: <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />,
          label: 'Sufficient Evidence Verified',
        }
      : {
          box: 'border-amber-200 bg-amber-50/60 text-amber-950',
          icon: <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />,
          label: 'Partial Evidence — Gaps Identified',
        };

  return (
    <article className="rounded-xl border border-slate-200 bg-white">
      {/* Question Header */}
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900 leading-snug">
            {result.question}
          </h2>
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-slate-500">
            <span>Pass 1: {pass1Count} pp.</span>
            {pass2Count > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Pass 2: +{pass2Count} pp.</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{result.evidence.length} citations</span>
          </div>
        </div>

        {/* Sufficiency Banner */}
        <div className={`mt-3 rounded-lg border px-3.5 py-2.5 ${sufficiencyStyles.box}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {sufficiencyStyles.icon}
              <span className="text-xs font-semibold">{sufficiencyStyles.label}</span>
            </div>
            {result.conflicts.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>
                  {result.conflicts.length} {result.conflicts.length === 1 ? 'conflict' : 'conflicts'} detected
                </span>
              </div>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed opacity-90">{result.sufficiencyRationale}</p>
        </div>
      </div>

      {/* Main Answer or Abstention Notice */}
      <div className="px-5 py-4">
        {result.abstained ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-900">
              <AlertOctagon className="h-4 w-4 text-rose-700 shrink-0" />
              <span>System Abstained from Answering</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-800">
              {result.abstentionReason || result.answer}
            </p>
            {result.answer && result.abstentionReason && result.answer !== result.abstentionReason && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{result.answer}</p>
            )}
          </div>
        ) : (
          <div className="prose prose-slate max-w-none text-sm leading-relaxed text-slate-800 whitespace-pre-line">
            {renderCitedAnswer(result.answer)}
          </div>
        )}

        {/* Conflict Detection Section */}
        {result.conflicts.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-3 flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4 text-rose-700" />
              <h3 className="text-xs font-semibold text-slate-900">
                Conflicting Information Detected ({result.conflicts.length})
              </h3>
            </div>

            <div className="space-y-3">
              {result.conflicts.map((conflict) => (
                <div
                  key={conflict.id}
                  className="rounded-lg border border-rose-200 bg-rose-50/30 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{conflict.topic}</span>
                    <span className="font-mono text-[11px] font-medium text-rose-800">
                      {conflict.severity === 'high' ? 'High-severity discrepancy' : 'Moderate discrepancy'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{conflict.description}</p>

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {[conflict.claimA, conflict.claimB].map((side, sIdx) => (
                      <div
                        key={sIdx}
                        className="flex flex-col justify-between rounded-md border border-slate-200 bg-white p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-medium text-slate-700 truncate">
                              {side.documentName}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              p. {side.pageNumber}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatModalityLabel(side.modality)} · {side.sourceLabel}
                          </p>
                          <p className="mt-2 text-xs font-medium text-slate-900">
                            {side.valueOrStatement}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onInspectCitation({
                              citationIndex: side.citationIndex,
                              documentId: side.documentId,
                              pageNumber: side.pageNumber,
                              modality: side.modality,
                              sourceLabel: side.sourceLabel,
                              excerpt: side.valueOrStatement,
                            })
                          }
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline self-start"
                        >
                          <span>Inspect p. {side.pageNumber}</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Retrieved Multimodal Evidence Section */}
        {result.evidence.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xs font-semibold text-slate-900">
                Retrieved Source Citations ({result.evidence.length})
              </h3>

              {/* Interactive Segmented Filter Controls */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { key: 'all', label: `All (${counts.all})` },
                    { key: 'text', label: `Text (${counts.text})` },
                    { key: 'table', label: `Tables (${counts.table})` },
                    { key: 'figure', label: `Figures (${counts.figure})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setModalityFilter(tab.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      modalityFilter === tab.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {filteredEvidence.length === 0 ? (
                <div className="p-3.5 text-xs text-slate-500">
                  No {modalityFilter} citations were retrieved for this query.
                </div>
              ) : (
                filteredEvidence.map((ev) => {
                  const isHighlighted = activeEvidenceId === ev.id;
                  return (
                    <div
                      key={ev.id}
                      className={`p-3.5 transition-colors ${
                        isHighlighted ? 'bg-blue-50/50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-mono font-semibold text-blue-700">
                            [{ev.citationIndex}]
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                            <ModalityIcon modality={ev.modality} />
                            <span>{formatModalityLabel(ev.modality)}</span>
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-medium text-slate-700">{ev.sourceLabel}</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-600">{ev.documentName}</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-600">
                            p. {ev.pageNumber}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-500">Pass {ev.retrievalPass}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onInspectCitation({
                              citationIndex: ev.citationIndex,
                              documentId: ev.documentId,
                              pageNumber: ev.pageNumber,
                              modality: ev.modality,
                              sourceLabel: ev.sourceLabel,
                              excerpt: ev.excerpt,
                              evidenceId: ev.id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>View p. {ev.pageNumber}</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>

                      <p className="mt-2 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
                        {ev.excerpt}
                      </p>
                      <p className="mt-1.5 text-xs text-slate-500">{ev.relevanceNote}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Iterative Retrieval Pipeline Trace & Manual Deeper Retrieval */}
        <div className="mt-5 border-t border-slate-100 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTraceOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {traceOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <SearchCheck className="h-3.5 w-3.5 text-slate-500" />
              <span>
                Retrieval Trace ({result.retrievalTrace.length}{' '}
                {result.retrievalTrace.length === 1 ? 'pass' : 'passes'})
              </span>
            </button>

            {result.canExpandSearch && (
              <button
                type="button"
                disabled={expanding}
                onClick={() => onExpandRetrieval(result.queryId)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {expanding ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                    <span>Searching additional pages...</span>
                  </>
                ) : (
                  <span>
                    Search Additional Pages ({result.uninspectedPagesCount} uninspected)
                  </span>
                )}
              </button>
            )}
          </div>

          {traceOpen && (
            <div className="mt-3 space-y-2.5">
              {result.retrievalTrace.map((pass, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      Pass {pass.passNumber}{' '}
                      {pass.passNumber === 1
                        ? '— Initial Candidate Retrieval'
                        : '— Additional Gap-Driven Retrieval'}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      Sufficiency after pass: {pass.sufficiencyAfterPass}
                    </span>
                  </div>

                  {pass.searchQueries.length > 0 && (
                    <p className="mt-1.5 text-slate-600">
                      <span className="font-medium text-slate-700">Queries: </span>
                      {pass.searchQueries.join(' · ')}
                    </p>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
                    <span className="font-medium text-slate-700">Inspected pages:</span>
                    {pass.pagesInspected.map((p, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() =>
                          onInspectCitation({
                            documentId: p.documentId,
                            pageNumber: p.pageNumber,
                            modality: 'text',
                            sourceLabel: p.reason,
                          })
                        }
                        className="font-mono text-[11px] text-blue-700 hover:underline"
                      >
                        {p.documentName} p.{p.pageNumber}
                      </button>
                    ))}
                  </div>

                  {pass.gapAnalysis && (
                    <p className="mt-1.5 text-slate-600">
                      <span className="font-medium text-slate-700">Assessment: </span>
                      {pass.gapAnalysis}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
