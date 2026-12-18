export type ModalityType = 'text' | 'table' | 'figure';

export type SufficiencyLevel = 'sufficient' | 'partial' | 'insufficient';

export interface PageElementIndex {
  modality: ModalityType;
  label: string;
  summary: string;
  keywords: string[];
}

export interface IndexedPage {
  pageNumber: number;
  title: string;
  rawPreview: string;
  elements: PageElementIndex[];
}

export interface IndexedDocument {
  id: string;
  name: string;
  pageCount: number;
  sizeBytes: number;
  uploadedAt: string;
  summary: string;
  modalityCounts: {
    text: number;
    table: number;
    figure: number;
  };
  pages: IndexedPage[];
}

export interface RetrievedEvidence {
  id: string;
  citationIndex: number;
  documentId: string;
  documentName: string;
  pageNumber: number;
  modality: ModalityType;
  sourceLabel: string;
  excerpt: string;
  relevanceNote: string;
  retrievalPass: 1 | 2;
}

export interface ConflictSide {
  documentId: string;
  documentName: string;
  pageNumber: number;
  modality: ModalityType;
  sourceLabel: string;
  valueOrStatement: string;
  citationIndex?: number;
}

export interface ConflictItem {
  id: string;
  topic: string;
  severity: 'high' | 'moderate';
  description: string;
  claimA: ConflictSide;
  claimB: ConflictSide;
}

export interface InspectedPageRef {
  documentId: string;
  documentName: string;
  pageNumber: number;
  reason: string;
}

export interface RetrievalPassTrace {
  passNumber: 1 | 2;
  searchQueries: string[];
  pagesInspected: InspectedPageRef[];
  sufficiencyAfterPass: SufficiencyLevel;
  gapAnalysis: string;
}

export interface QueryAnalysisResult {
  queryId: string;
  question: string;
  timestamp: string;
  sufficiency: SufficiencyLevel;
  sufficiencyRationale: string;
  abstained: boolean;
  abstentionReason?: string;
  answer: string;
  evidence: RetrievedEvidence[];
  conflicts: ConflictItem[];
  retrievalTrace: RetrievalPassTrace[];
  uninspectedPagesCount: number;
  canExpandSearch: boolean;
}
