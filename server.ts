import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  deleteDocument,
  expandQueryRetrieval,
  getDocumentPdfPath,
  indexAndSavePdf,
  listDocuments,
  runTwoPassQuery,
  savePreindexedPdf,
} from './server/pdfService.ts';
import { generateSampleTechnicalPdfs } from './server/samplePdfs.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '10mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB per PDF
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      cb(new Error(`Unsupported file "${file.originalname}". Only PDF documents are supported.`));
      return;
    }
    cb(null, true);
  },
});

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('GEMINI_API_KEY')) {
    return {
      status: 400,
      message: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached while inspecting documents. Please retry in a few seconds.',
    };
  }
  return { status: 500, message: raw || 'Unexpected server error.' };
}

app.get('/api/documents', (_req, res) => {
  try {
    const documents = listDocuments();
    res.json({ documents });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/documents/upload', upload.array('files', 10), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      res.status(400).json({ error: 'No PDF files were uploaded.' });
      return;
    }
    const added = await Promise.all(
      files.map((file) => indexAndSavePdf(file.originalname, file.buffer))
    );
    res.json({ added, documents: listDocuments() });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/documents/load-samples', async (_req, res) => {
  try {
    const existingNames = new Set(listDocuments().map((d) => d.name));
    const samples = await generateSampleTechnicalPdfs();
    const toIndex = samples.filter((s) => !existingNames.has(s.filename));
    const added = await Promise.all(
      toIndex.map((sample) =>
        savePreindexedPdf(sample.filename, sample.buffer, sample.summary, sample.pages)
      )
    );
    res.json({ added, documents: listDocuments() });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.get('/api/documents/:id/pdf', (req, res) => {
  const pdfPath = getDocumentPdfPath(req.params.id);
  if (!pdfPath) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  fs.createReadStream(pdfPath).pipe(res);
});

app.delete('/api/documents/:id', (req, res) => {
  const ok = deleteDocument(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  res.json({ documents: listDocuments() });
});

app.post('/api/query', async (req, res) => {
  try {
    const { question, documentIds, mode } = req.body as {
      question?: string;
      documentIds?: string[];
      mode?: 'auto' | 'exhaustive';
    };
    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Please enter a question about your uploaded PDFs.' });
      return;
    }
    const result = await runTwoPassQuery({
      question: question.trim(),
      documentIds: Array.isArray(documentIds) ? documentIds : undefined,
      mode: mode === 'exhaustive' ? 'exhaustive' : 'auto',
    });
    res.json({ result });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/query/stream', async (req, res) => {
  const { question, documentIds, mode } = req.body as {
    question?: string;
    documentIds?: string[];
    mode?: 'auto' | 'exhaustive';
  };
  if (!question || typeof question !== 'string' || !question.trim()) {
    res.status(400).json({ error: 'Please enter a question about your uploaded PDFs.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await runTwoPassQuery({
      question: question.trim(),
      documentIds: Array.isArray(documentIds) ? documentIds : undefined,
      mode: mode === 'exhaustive' ? 'exhaustive' : 'auto',
      onProgress: (stage, detail) => {
        sendEvent('progress', { stage, detail });
      },
    });
    sendEvent('result', { result });
    res.end();
  } catch (err) {
    const { message } = formatApiError(err);
    sendEvent('error', { error: message });
    res.end();
  }
});

app.post('/api/query/expand', async (req, res) => {
  try {
    const { queryId, documentIds } = req.body as {
      queryId?: string;
      documentIds?: string[];
    };
    if (!queryId) {
      res.status(400).json({ error: 'queryId is required.' });
      return;
    }
    const result = await expandQueryRetrieval({
      queryId,
      documentIds: Array.isArray(documentIds) ? documentIds : undefined,
    });
    res.json({ result });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// Express multer error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
);

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpecTrace server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
