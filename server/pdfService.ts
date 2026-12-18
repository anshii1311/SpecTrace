import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { PDFDocument } from 'pdf-lib';
import type {
  ConflictItem,
  IndexedDocument,
  IndexedPage,
  InspectedPageRef,
  ModalityType,
  QueryAnalysisResult,
  RetrievalPassTrace,
  RetrievedEvidence,
  SufficiencyLevel,
} from '../src/types/specTrace.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');
const FAST_MODEL = 'gemini-3.5-flash-lite';

function ensureStorage(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: 45000,
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Never sleep-retry daily quota exhaustion or invalid key errors
      if (msg.includes('per day') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        throw err;
      }
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw lastError;
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/[\{\[][\s\S]*[\}\]]/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

const documentsMap = new Map<string, IndexedDocument>();
const pdfBufferCache = new Map<string, Buffer>();
const queriesMap = new Map<string, QueryAnalysisResult>();

function getPdfBytes(docId: string): Buffer | null {
  const cached = pdfBufferCache.get(docId);
  if (cached) return cached;
  const pdfPath = path.join(UPLOADS_DIR, `${docId}.pdf`);
  if (!fs.existsSync(pdfPath)) return null;
  const buf = fs.readFileSync(pdfPath);
  pdfBufferCache.set(docId, buf);
  return buf;
}

export function loadPersistedDocuments(): IndexedDocument[] {
  ensureStorage();
  if (documentsMap.size === 0 && fs.existsSync(INDEX_FILE)) {
    try {
      const raw = fs.readFileSync(INDEX_FILE, 'utf8');
      const parsed = JSON.parse(raw) as IndexedDocument[];
      for (const doc of parsed) {
        const pdfPath = path.join(UPLOADS_DIR, `${doc.id}.pdf`);
        if (fs.existsSync(pdfPath)) {
          documentsMap.set(doc.id, doc);
        }
      }
    } catch {
      // Ignore corrupt index
    }
  }
  return Array.from(documentsMap.values());
}

function persistDocuments(): void {
  ensureStorage();
  const list = Array.from(documentsMap.values());
  fs.writeFileSync(INDEX_FILE, JSON.stringify(list, null, 2), 'utf8');
}

export function listDocuments(): IndexedDocument[] {
  return loadPersistedDocuments();
}

export function getDocumentPdfPath(docId: string): string | null {
  loadPersistedDocuments();
  if (!documentsMap.has(docId)) return null;
  const pdfPath = path.join(UPLOADS_DIR, `${docId}.pdf`);
  return fs.existsSync(pdfPath) ? pdfPath : null;
}

export function deleteDocument(docId: string): boolean {
  loadPersistedDocuments();
  const existed = documentsMap.delete(docId);
  pdfBufferCache.delete(docId);
  const pdfPath = path.join(UPLOADS_DIR, `${docId}.pdf`);
  if (fs.existsSync(pdfPath)) {
    fs.unlinkSync(pdfPath);
  }
  persistDocuments();
  return existed;
}

async function slicePdfPages(pdfBytes: Uint8Array, pageNumbers: number[]): Promise<Buffer> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const outDoc = await PDFDocument.create();
  const validIndices = pageNumbers
    .map((p) => p - 1)
    .filter((idx) => idx >= 0 && idx < total);
  if (validIndices.length === 0) {
    throw new Error('No valid page indices to slice.');
  }
  const copied = await outDoc.copyPages(srcDoc, validIndices);
  for (const page of copied) {
    outDoc.addPage(page);
  }
  const saved = await outDoc.save();
  return Buffer.from(saved);
}

export async function savePreindexedPdf(
  filename: string,
  buffer: Buffer,
  summary: string,
  pages: IndexedPage[]
): Promise<IndexedDocument> {
  ensureStorage();
  loadPersistedDocuments();

  const id = crypto.randomUUID().slice(0, 12);
  const pdfPath = path.join(UPLOADS_DIR, `${id}.pdf`);
  fs.writeFileSync(pdfPath, buffer);
  pdfBufferCache.set(id, buffer);

  const modalityCounts = { text: 0, table: 0, figure: 0 };
  for (const page of pages) {
    for (const el of page.elements) {
      if (el.modality === 'text') modalityCounts.text += 1;
      else if (el.modality === 'table') modalityCounts.table += 1;
      else if (el.modality === 'figure') modalityCounts.figure += 1;
    }
  }

  const doc: IndexedDocument = {
    id,
    name: filename,
    pageCount: pages.length,
    sizeBytes: buffer.length,
    uploadedAt: new Date().toISOString(),
    summary,
    modalityCounts,
    pages,
  };
  documentsMap.set(doc.id, doc);
  persistDocuments();
  return doc;
}

interface BatchIndexResponse {
  pages: Array<{
    pageNumber: number;
    title: string;
    rawPreview: string;
    elements: Array<{
      modality: ModalityType;
      label: string;
      summary: string;
      keywords: string[];
    }>;
  }>;
  batchSummary?: string;
}

const BATCH_INDEX_SCHEMA = {
  type: 'object',
  properties: {
    batchSummary: { type: 'string' },
    pages: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pageNumber: { type: 'integer' },
          title: { type: 'string' },
          rawPreview: { type: 'string' },
          elements: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                modality: { type: 'string', enum: ['text', 'table', 'figure'] },
                label: { type: 'string' },
                summary: { type: 'string' },
                keywords: { type: 'array', items: { type: 'string' } },
              },
              required: ['modality', 'label', 'summary', 'keywords'],
            },
          },
        },
        required: ['pageNumber', 'title', 'rawPreview', 'elements'],
      },
    },
  },
  required: ['pages'],
};

export async function indexAndSavePdf(filename: string, buffer: Buffer): Promise<IndexedDocument> {
  ensureStorage();
  loadPersistedDocuments();

  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();
  if (pageCount === 0) {
    throw new Error(`"${filename}" contains zero pages.`);
  }

  const id = crypto.randomUUID().slice(0, 12);
  const pdfPath = path.join(UPLOADS_DIR, `${id}.pdf`);
  fs.writeFileSync(pdfPath, buffer);
  pdfBufferCache.set(id, buffer);

  const ai = getAiClient();
  const maxIndexPages = Math.min(pageCount, 60);
  const batchSize = 12;
  const batches: number[][] = [];
  for (let start = 1; start <= maxIndexPages; start += batchSize) {
    const end = Math.min(start + batchSize - 1, maxIndexPages);
    const nums: number[] = [];
    for (let p = start; p <= end; p++) nums.push(p);
    batches.push(nums);
  }

  const indexedPages: IndexedPage[] = [];
  const batchSummaries: string[] = [];

  for (let i = 0; i < batches.length; i += 5) {
    const chunk = batches.slice(i, i + 5);
    const results = await Promise.all(
      chunk.map(async (pageNums) => {
        const slicedBuf = await slicePdfPages(buffer, pageNums);
        const startP = pageNums[0];
        const endP = pageNums[pageNums.length - 1];

        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: FAST_MODEL,
            store: false,
            system_instruction:
              `Index every page (${startP}..${endP}) in the attached PDF slice. Map the 1st page to pageNumber ${startP} sequentially through ${endP}. List text sections ("text"), tables ("table"), and figures/charts/diagrams ("figure") with key numerical values, units, and keywords.`,
            input: [
              {
                type: 'document',
                mime_type: 'application/pdf',
                data: slicedBuf.toString('base64'),
              },
              {
                type: 'text',
                text: `Index pages ${startP} through ${endP} of "${filename}".`,
              },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: BATCH_INDEX_SCHEMA,
            },
          })
        );

        return {
          pageNums,
          parsed: parseJsonSafe<BatchIndexResponse>(interaction.output_text, { pages: [] }),
        };
      })
    );

    for (const { pageNums, parsed } of results) {
      if (parsed.batchSummary) batchSummaries.push(parsed.batchSummary);
      for (let idx = 0; idx < pageNums.length; idx++) {
        const targetPage = pageNums[idx];
        const found =
          parsed.pages.find((p) => p.pageNumber === targetPage) ||
          parsed.pages[idx];
        if (found) {
          indexedPages.push({
            pageNumber: targetPage,
            title: found.title || `Page ${targetPage}`,
            rawPreview: found.rawPreview || '',
            elements: Array.isArray(found.elements) ? found.elements : [],
          });
        } else {
          indexedPages.push({
            pageNumber: targetPage,
            title: `Page ${targetPage}`,
            rawPreview: 'Indexed page content available for multimodal inspection.',
            elements: [],
          });
        }
      }
    }
  }

  for (let p = maxIndexPages + 1; p <= pageCount; p++) {
    indexedPages.push({
      pageNumber: p,
      title: `Page ${p}`,
      rawPreview: 'Page beyond initial index cap; available for targeted deep retrieval.',
      elements: [
        {
          modality: 'text',
          label: `Page ${p}`,
          summary: 'Additional page available for inspection.',
          keywords: [],
        },
      ],
    });
  }

  indexedPages.sort((a, b) => a.pageNumber - b.pageNumber);

  const modalityCounts = { text: 0, table: 0, figure: 0 };
  for (const page of indexedPages) {
    for (const el of page.elements) {
      if (el.modality === 'text') modalityCounts.text += 1;
      else if (el.modality === 'table') modalityCounts.table += 1;
      else if (el.modality === 'figure') modalityCounts.figure += 1;
    }
  }

  const doc: IndexedDocument = {
    id,
    name: filename,
    pageCount,
    sizeBytes: buffer.length,
    uploadedAt: new Date().toISOString(),
    summary:
      batchSummaries[0] ||
      indexedPages[0]?.rawPreview ||
      `${filename} (${pageCount} pages)`,
    modalityCounts,
    pages: indexedPages,
  };

  documentsMap.set(doc.id, doc);
  persistDocuments();
  return doc;
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'of', 'on', 'and', 'or', 'in', 'to', 'for', 'a', 'an', 'what',
  'when', 'where', 'which', 'how', 'are', 'was', 'were', 'with', 'from', 'by', 'this',
  'that', 'these', 'those', 'does', 'do', 'can', 'will', 'about', 'into', 'than', 'its',
]);

function tokenizeQuery(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9.+-]+/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    )
  );
}

function selectCandidatePagesFast(
  question: string,
  docs: IndexedDocument[],
  maxPages: number,
  excludeKeys: Set<string>,
  extraQueries: string[] = []
): { searchQueries: string[]; pages: InspectedPageRef[] } {
  const combinedText = [question, ...extraQueries].join(' ');
  const tokens = tokenizeQuery(combinedText);
  const wantsTable = /table|rating|spec|limit|parameter|value|matrix|delta|threshold|min|max/i.test(combinedText);
  const wantsFigure = /figure|fig|chart|plot|curve|diagram|graph|efficiency|derating|peak|schematic/i.test(combinedText);

  type ScoredCandidate = {
    doc: IndexedDocument;
    page: IndexedPage;
    score: number;
    matchedTerms: string[];
  };

  const candidates: ScoredCandidate[] = [];

  for (const doc of docs) {
    for (const page of doc.pages) {
      const key = `${doc.id}:${page.pageNumber}`;
      if (excludeKeys.has(key)) continue;

      const haystackTitle = page.title.toLowerCase();
      const haystackPreview = page.rawPreview.toLowerCase();
      const elementsText = page.elements
        .map((e) => `${e.modality} ${e.label} ${e.summary} ${e.keywords.join(' ')}`)
        .join(' ')
        .toLowerCase();

      let score = 0;
      const matchedTerms: string[] = [];

      for (const tok of tokens) {
        let termHits = 0;
        if (haystackTitle.includes(tok)) termHits += 4;
        if (elementsText.includes(tok)) termHits += 3;
        if (haystackPreview.includes(tok)) termHits += 2;
        if (termHits > 0) {
          score += termHits;
          matchedTerms.push(tok);
        }
      }

      if (wantsTable && page.elements.some((e) => e.modality === 'table')) {
        score += 2.5;
      }
      if (wantsFigure && page.elements.some((e) => e.modality === 'figure')) {
        score += 2.5;
      }
      if (score === 0 && page.elements.length > 0) {
        score = 0.2;
      }

      candidates.push({ doc, page, score, matchedTerms });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const selected: InspectedPageRef[] = [];
  const pickedKeys = new Set<string>();

  if (docs.length > 1 && maxPages >= 2) {
    for (const doc of docs) {
      const bestForDoc = candidates.find(
        (c) => c.doc.id === doc.id && !pickedKeys.has(`${c.doc.id}:${c.page.pageNumber}`)
      );
      if (bestForDoc && selected.length < maxPages) {
        pickedKeys.add(`${bestForDoc.doc.id}:${bestForDoc.page.pageNumber}`);
        selected.push({
          documentId: bestForDoc.doc.id,
          documentName: bestForDoc.doc.name,
          pageNumber: bestForDoc.page.pageNumber,
          reason:
            bestForDoc.matchedTerms.length > 0
              ? `Matched terms: ${bestForDoc.matchedTerms.slice(0, 4).join(', ')}`
              : 'Cross-document index sweep',
        });
      }
    }
  }

  for (const cand of candidates) {
    if (selected.length >= maxPages) break;
    const key = `${cand.doc.id}:${cand.page.pageNumber}`;
    if (pickedKeys.has(key)) continue;
    pickedKeys.add(key);
    selected.push({
      documentId: cand.doc.id,
      documentName: cand.doc.name,
      pageNumber: cand.page.pageNumber,
      reason:
        cand.matchedTerms.length > 0
          ? `Matched terms: ${cand.matchedTerms.slice(0, 4).join(', ')}`
          : 'Corpus coverage sweep',
    });
  }

  return {
    searchQueries: extraQueries.length > 0 ? extraQueries : [question],
    pages: selected,
  };
}

interface CombinedPassResponse {
  newEvidence: Array<{
    documentId: string;
    pageNumber: number;
    modality: ModalityType;
    sourceLabel: string;
    excerpt: string;
    relevanceNote: string;
  }>;
  sufficiency: SufficiencyLevel;
  sufficiencyRationale: string;
  gapAnalysis: string;
  followUpQueries: string[];
  abstained: boolean;
  abstentionReason: string;
  answer: string;
  conflicts: Array<{
    topic: string;
    severity: 'high' | 'moderate';
    description: string;
    claimAIndex: number;
    claimAStatement: string;
    claimBIndex: number;
    claimBStatement: string;
  }>;
}

const COMBINED_PASS_SCHEMA = {
  type: 'object',
  properties: {
    newEvidence: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          documentId: { type: 'string' },
          pageNumber: { type: 'integer' },
          modality: { type: 'string', enum: ['text', 'table', 'figure'] },
          sourceLabel: { type: 'string' },
          excerpt: { type: 'string' },
          relevanceNote: { type: 'string' },
        },
        required: ['documentId', 'pageNumber', 'modality', 'sourceLabel', 'excerpt', 'relevanceNote'],
      },
    },
    sufficiency: { type: 'string', enum: ['sufficient', 'partial', 'insufficient'] },
    sufficiencyRationale: { type: 'string' },
    gapAnalysis: { type: 'string' },
    followUpQueries: { type: 'array', items: { type: 'string' } },
    abstained: { type: 'boolean' },
    abstentionReason: { type: 'string' },
    answer: { type: 'string' },
    conflicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          severity: { type: 'string', enum: ['high', 'moderate'] },
          description: { type: 'string' },
          claimAIndex: { type: 'integer' },
          claimAStatement: { type: 'string' },
          claimBIndex: { type: 'integer' },
          claimBStatement: { type: 'string' },
        },
        required: [
          'topic',
          'severity',
          'description',
          'claimAIndex',
          'claimAStatement',
          'claimBIndex',
          'claimBStatement',
        ],
      },
    },
  },
  required: [
    'newEvidence',
    'sufficiency',
    'sufficiencyRationale',
    'gapAnalysis',
    'followUpQueries',
    'abstained',
    'abstentionReason',
    'answer',
    'conflicts',
  ],
};

async function inspectAndSynthesizePass(
  ai: GoogleGenAI,
  question: string,
  targets: InspectedPageRef[],
  docsById: Map<string, IndexedDocument>,
  priorEvidence: RetrievedEvidence[],
  passNumber: 1 | 2
): Promise<{
  addedEvidence: RetrievedEvidence[];
  parsed: CombinedPassResponse;
}> {
  if (targets.length === 0) {
    return {
      addedEvidence: [],
      parsed: {
        newEvidence: [],
        sufficiency: priorEvidence.length > 0 ? 'partial' : 'insufficient',
        sufficiencyRationale: 'No uninspected pages remained to check.',
        gapAnalysis: 'All candidate pages already inspected.',
        followUpQueries: [],
        abstained: priorEvidence.length === 0,
        abstentionReason:
          priorEvidence.length === 0
            ? 'No evidence supporting the question was found in the inspected documents.'
            : '',
        answer:
          priorEvidence.length === 0
            ? 'Abstaining: no relevant evidence was found across the inspected pages.'
            : '',
        conflicts: [],
      },
    };
  }

  const slicedEntries = await Promise.all(
    targets.map(async (target) => {
      const rawBytes = getPdfBytes(target.documentId);
      if (!rawBytes) return null;
      const singlePageBuf = await slicePdfPages(rawBytes, [target.pageNumber]);
      return { target, base64: singlePageBuf.toString('base64') };
    })
  );

  const inputBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'document'; mime_type: 'application/pdf'; data: string }
  > = [];

  for (const entry of slicedEntries) {
    if (!entry) continue;
    inputBlocks.push({
      type: 'text',
      text: `--- SOURCE PAGE: documentId="${entry.target.documentId}", documentName="${entry.target.documentName}", originalPageNumber=${entry.target.pageNumber} ---`,
    });
    inputBlocks.push({
      type: 'document',
      mime_type: 'application/pdf',
      data: entry.base64,
    });
  }

  const priorCount = priorEvidence.length;
  const priorBlock =
    priorCount > 0
      ? `\nExisting Prior Evidence (numbered [1]..[${priorCount}]):\n` +
        priorEvidence
          .map(
            (ev) =>
              `[${ev.citationIndex}] (${ev.documentName}, p.${ev.pageNumber}, ${ev.modality}, "${ev.sourceLabel}"): ${ev.excerpt}`
          )
          .join('\n')
      : '';

  inputBlocks.push({
    type: 'text',
    text:
      `User Question: "${question}"\n` +
      priorBlock +
      `\n\nTask:\n` +
      `1. Extract all relevant evidence from the attached PDF pages (text, tables, and visual figures/plots/schematics) into "newEvidence". Use exact documentId and originalPageNumber from each SOURCE PAGE header.\n` +
      `2. Numbering rule for "answer" and "conflicts": priorEvidence occupies indices [1]..[${priorCount}]; your newly extracted items in "newEvidence" occupy indices [${priorCount + 1}]..[${priorCount} + newEvidence.length] in exact array order.\n` +
      `3. Write "answer" using ONLY these numbered evidence items, with inline citations like [1], [2].\n` +
      `4. Detect any conflicting values/limits/claims across ALL evidence (prior + new) and report them in "conflicts" with claimAIndex and claimBIndex.\n` +
      `5. Evaluate "sufficiency" ("sufficient", "partial", or "insufficient"). If the documents do NOT support answering the question (absent or explicitly excluded), set "abstained": true, "sufficiency": "insufficient", explain what is missing in "abstentionReason" and "answer", and never guess.`,
  });

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: FAST_MODEL,
      store: false,
      system_instruction:
        'You are a strict multimodal technical PDF verification engine. Ground every claim in exact page evidence across text, tables, and figures. Never fabricate facts outside the attached PDFs and prior evidence.',
      input: inputBlocks,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: COMBINED_PASS_SCHEMA,
      },
    })
  );

  const parsed = parseJsonSafe<CombinedPassResponse>(interaction.output_text, {
    newEvidence: [],
    sufficiency: 'insufficient',
    sufficiencyRationale: 'Unable to parse structured verification output.',
    gapAnalysis: 'Extraction returned no structured evidence.',
    followUpQueries: [],
    abstained: true,
    abstentionReason: 'Could not verify grounded evidence from the inspected pages.',
    answer: 'Abstaining: could not extract verified evidence for this question.',
    conflicts: [],
  });

  const addedEvidence: RetrievedEvidence[] = [];
  for (const ev of parsed.newEvidence || []) {
    const doc = docsById.get(ev.documentId);
    if (!doc || ev.pageNumber < 1 || ev.pageNumber > doc.pageCount) continue;
    const nextIdx = priorEvidence.length + addedEvidence.length + 1;
    addedEvidence.push({
      id: `ev-${nextIdx}`,
      citationIndex: nextIdx,
      documentId: ev.documentId,
      documentName: doc.name,
      pageNumber: ev.pageNumber,
      modality: ev.modality,
      sourceLabel: ev.sourceLabel,
      excerpt: ev.excerpt,
      relevanceNote: ev.relevanceNote,
      retrievalPass: passNumber,
    });
  }

  return { addedEvidence, parsed };
}

function buildResultFromPass(
  question: string,
  allEvidence: RetrievedEvidence[],
  parsed: CombinedPassResponse,
  trace: RetrievalPassTrace[],
  totalCorpusPages: number
): QueryAnalysisResult {
  const evidenceByIdx = new Map(allEvidence.map((e) => [e.citationIndex, e]));

  const conflicts: ConflictItem[] = (parsed.conflicts || [])
    .map((c, idx) => {
      const evA = evidenceByIdx.get(c.claimAIndex);
      const evB = evidenceByIdx.get(c.claimBIndex);
      if (!evA || !evB) return null;
      return {
        id: `conflict-${idx + 1}`,
        topic: c.topic,
        severity: c.severity === 'high' ? 'high' : 'moderate',
        description: c.description,
        claimA: {
          documentId: evA.documentId,
          documentName: evA.documentName,
          pageNumber: evA.pageNumber,
          modality: evA.modality,
          sourceLabel: evA.sourceLabel,
          valueOrStatement: c.claimAStatement,
          citationIndex: evA.citationIndex,
        },
        claimB: {
          documentId: evB.documentId,
          documentName: evB.documentName,
          pageNumber: evB.pageNumber,
          modality: evB.modality,
          sourceLabel: evB.sourceLabel,
          valueOrStatement: c.claimBStatement,
          citationIndex: evB.citationIndex,
        },
      } as ConflictItem;
    })
    .filter((c): c is ConflictItem => c !== null);

  const inspectedCount = new Set(
    trace.flatMap((t) => t.pagesInspected.map((p) => `${p.documentId}:${p.pageNumber}`))
  ).size;
  const uninspectedPagesCount = Math.max(0, totalCorpusPages - inspectedCount);

  return {
    queryId: crypto.randomUUID().slice(0, 12),
    question,
    timestamp: new Date().toISOString(),
    sufficiency: parsed.abstained ? 'insufficient' : parsed.sufficiency,
    sufficiencyRationale: parsed.sufficiencyRationale,
    abstained: Boolean(parsed.abstained),
    abstentionReason: parsed.abstained ? parsed.abstentionReason : undefined,
    answer: parsed.answer,
    evidence: allEvidence,
    conflicts,
    retrievalTrace: trace,
    uninspectedPagesCount,
    canExpandSearch: uninspectedPagesCount > 0,
  };
}

export async function runTwoPassQuery(params: {
  question: string;
  documentIds?: string[];
  mode?: 'auto' | 'exhaustive';
  onProgress?: (stage: string, detail: string) => void;
}): Promise<QueryAnalysisResult> {
  const allDocs = loadPersistedDocuments();
  const scopeDocs =
    params.documentIds && params.documentIds.length > 0
      ? allDocs.filter((d) => params.documentIds!.includes(d.id))
      : allDocs;

  if (scopeDocs.length === 0) {
    throw new Error('Please upload at least one technical PDF document before asking a question.');
  }

  const ai = getAiClient();
  const docsById = new Map(scopeDocs.map((d) => [d.id, d]));
  const totalCorpusPages = scopeDocs.reduce((acc, d) => acc + d.pageCount, 0);
  const inspectedKeys = new Set<string>();
  const allEvidence: RetrievedEvidence[] = [];
  const trace: RetrievalPassTrace[] = [];

  // PASS 1: Pick top 3 pages across docs in <1ms, inspect + synthesize in 1 fast call
  const pass1Selection = selectCandidatePagesFast(params.question, scopeDocs, 3, inspectedKeys);
  for (const p of pass1Selection.pages) {
    inspectedKeys.add(`${p.documentId}:${p.pageNumber}`);
  }

  params.onProgress?.(
    'pass1',
    `Pass 1: Inspecting ${pass1Selection.pages.length} candidate ${pass1Selection.pages.length === 1 ? 'page' : 'pages'}...`
  );

  const pass1 = await inspectAndSynthesizePass(
    ai,
    params.question,
    pass1Selection.pages,
    docsById,
    [],
    1
  );
  allEvidence.push(...pass1.addedEvidence);

  trace.push({
    passNumber: 1,
    searchQueries: pass1Selection.searchQueries,
    pagesInspected: pass1Selection.pages,
    sufficiencyAfterPass: pass1.parsed.sufficiency,
    gapAnalysis: pass1.parsed.gapAnalysis,
  });

  const inspectedDocIds = new Set(pass1Selection.pages.map((p) => p.documentId));
  const uncoveredDocsExist = scopeDocs.some((d) => !inspectedDocIds.has(d.id));
  const hasRemainingPages = inspectedKeys.size < totalCorpusPages;

  // Only run Pass 2 if Pass 1 was NOT sufficient, user asked for exhaustive, or another doc wasn't covered
  const shouldRunPass2 =
    hasRemainingPages &&
    (pass1.parsed.sufficiency !== 'sufficient' ||
      params.mode === 'exhaustive' ||
      uncoveredDocsExist);

  let finalParsed = pass1.parsed;

  if (shouldRunPass2) {
    const pass2Selection = selectCandidatePagesFast(
      params.question,
      scopeDocs,
      4,
      inspectedKeys,
      pass1.parsed.followUpQueries
    );

    if (pass2Selection.pages.length > 0) {
      params.onProgress?.(
        'pass2',
        `Pass 2: Checking ${pass2Selection.pages.length} additional pages for gaps & conflicts...`
      );

      for (const p of pass2Selection.pages) {
        inspectedKeys.add(`${p.documentId}:${p.pageNumber}`);
      }

      const pass2 = await inspectAndSynthesizePass(
        ai,
        params.question,
        pass2Selection.pages,
        docsById,
        allEvidence,
        2
      );
      allEvidence.push(...pass2.addedEvidence);
      finalParsed = pass2.parsed;

      trace.push({
        passNumber: 2,
        searchQueries:
          pass1.parsed.followUpQueries.length > 0
            ? pass1.parsed.followUpQueries
            : pass2Selection.searchQueries,
        pagesInspected: pass2Selection.pages,
        sufficiencyAfterPass: pass2.parsed.sufficiency,
        gapAnalysis: pass2.parsed.gapAnalysis,
      });
    }
  }

  const result = buildResultFromPass(
    params.question,
    allEvidence,
    finalParsed,
    trace,
    totalCorpusPages
  );
  queriesMap.set(result.queryId, result);
  return result;
}

export async function expandQueryRetrieval(params: {
  queryId: string;
  documentIds?: string[];
}): Promise<QueryAnalysisResult> {
  const prev = queriesMap.get(params.queryId);
  if (!prev) {
    throw new Error('Previous query session not found.');
  }
  const allDocs = loadPersistedDocuments();
  const scopeDocs =
    params.documentIds && params.documentIds.length > 0
      ? allDocs.filter((d) => params.documentIds!.includes(d.id))
      : allDocs;
  const docsById = new Map(scopeDocs.map((d) => [d.id, d]));
  const totalCorpusPages = scopeDocs.reduce((acc, d) => acc + d.pageCount, 0);

  const inspectedKeys = new Set<string>();
  for (const t of prev.retrievalTrace) {
    for (const p of t.pagesInspected) {
      inspectedKeys.add(`${p.documentId}:${p.pageNumber}`);
    }
  }

  const ai = getAiClient();
  const lastGap =
    prev.retrievalTrace[prev.retrievalTrace.length - 1]?.gapAnalysis ||
    prev.sufficiencyRationale;

  const extraSelection = selectCandidatePagesFast(
    prev.question,
    scopeDocs,
    5,
    inspectedKeys,
    [lastGap]
  );

  const allEvidence: RetrievedEvidence[] = [...prev.evidence];
  const trace: RetrievalPassTrace[] = [...prev.retrievalTrace];

  const extra = await inspectAndSynthesizePass(
    ai,
    prev.question,
    extraSelection.pages,
    docsById,
    allEvidence,
    2
  );
  allEvidence.push(...extra.addedEvidence);

  if (extraSelection.pages.length > 0) {
    trace.push({
      passNumber: 2,
      searchQueries: extraSelection.searchQueries,
      pagesInspected: extraSelection.pages,
      sufficiencyAfterPass: extra.parsed.sufficiency,
      gapAnalysis: extra.parsed.gapAnalysis,
    });
  }

  const updated = buildResultFromPass(
    prev.question,
    allEvidence,
    extra.parsed,
    trace,
    totalCorpusPages
  );
  queriesMap.set(updated.queryId, updated);
  return updated;
}
