import path from 'node:path';
import { extractText, getDocumentProxy } from 'unpdf';
import { AppError } from '../utils/errors.js';
import { sanitizeText } from '../utils/sanitize.js';

export type UploadedFileKind = 'pdf' | 'txt' | 'markdown';

export interface ExtractedChunkInput {
  chunkIndex: number;
  pageNumber: number | null;
  charStart: number;
  charEnd: number;
  content: string;
}

export interface ExtractionResult {
  kind: UploadedFileKind;
  pageCount: number | null;
  extractedText: string;
  chunks: ExtractedChunkInput[];
}

export interface ExtractionLimits {
  minTextLength: number;
  maxTextLength: number;
  chunkSizeChars: number;
  chunkOverlapChars: number;
}

const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');

const ALLOWED_EXTENSION_MAP: Record<string, UploadedFileKind> = {
  '.pdf': 'pdf',
  '.txt': 'txt',
  '.md': 'markdown',
  '.markdown': 'markdown',
};

const ALLOWED_MIME_BY_KIND: Record<UploadedFileKind, Set<string>> = {
  pdf: new Set(['application/pdf']),
  txt: new Set(['text/plain']),
  markdown: new Set(['text/markdown', 'text/x-markdown', 'text/plain']),
};

export function detectAllowedFileKind(
  originalname: string,
  mimetype: string,
  buffer: Buffer
): UploadedFileKind {
  const ext = path.extname(originalname).toLowerCase();
  const kind = ALLOWED_EXTENSION_MAP[ext];
  if (!kind) {
    throw new AppError(
      400,
      'UNSUPPORTED_FILE_TYPE',
      'Only PDF (.pdf), plain text (.txt), and Markdown (.md, .markdown) files are supported.'
    );
  }

  const normalizedMime = (mimetype || '').split(';')[0].trim().toLowerCase();
  const allowedMimes = ALLOWED_MIME_BY_KIND[kind];
  const isOctetStream = normalizedMime === 'application/octet-stream' || normalizedMime === '';

  if (!allowedMimes.has(normalizedMime) && !isOctetStream) {
    throw new AppError(
      400,
      'INVALID_MIME_TYPE',
      `Unexpected MIME type "${normalizedMime}" for ${ext} file.`
    );
  }

  if (kind === 'pdf') {
    if (buffer.length < 5 || !buffer.subarray(0, 5).equals(PDF_MAGIC)) {
      throw new AppError(
        400,
        'INVALID_PDF_SIGNATURE',
        'File has a .pdf extension but does not start with a valid %PDF- header.'
      );
    }
  } else {
    // Reject binary files masquerading as .txt or .md
    if (buffer.includes(0x00) || (buffer.length >= 5 && buffer.subarray(0, 5).equals(PDF_MAGIC))) {
      throw new AppError(
        400,
        'BINARY_IN_TEXT_FILE',
        'Binary data detected inside text or Markdown upload.'
      );
    }
  }

  return kind;
}

export function chunkDocumentPages(
  pages: { pageNumber: number | null; text: string }[],
  chunkSizeChars: number,
  chunkOverlapChars: number
): ExtractedChunkInput[] {
  const chunks: ExtractedChunkInput[] = [];
  let globalOffset = 0;
  let chunkIndex = 0;

  for (const page of pages) {
    const clean = page.text.replace(/\r\n/g, '\n').trim();
    if (!clean) continue;

    let pos = 0;
    while (pos < clean.length) {
      let end = Math.min(clean.length, pos + chunkSizeChars);
      if (end < clean.length) {
        const newlineBreak = clean.lastIndexOf('\n', end);
        const spaceBreak = clean.lastIndexOf(' ', end);
        const bestBreak = Math.max(newlineBreak, spaceBreak);
        if (bestBreak > pos + Math.floor(chunkSizeChars * 0.5)) {
          end = bestBreak;
        }
      }

      const slice = clean.slice(pos, end).trim();
      if (slice.length > 0) {
        chunks.push({
          chunkIndex,
          pageNumber: page.pageNumber,
          charStart: globalOffset + pos,
          charEnd: globalOffset + end,
          content: slice,
        });
        chunkIndex += 1;
      }

      if (end >= clean.length) break;
      const nextPos = end - chunkOverlapChars;
      pos = nextPos > pos ? nextPos : end;
    }

    globalOffset += clean.length + 1;
  }

  return chunks;
}

function countMeaningfulChars(text: string): number {
  return text.replace(/[\s\p{C}]/gu, '').length;
}

export async function extractAndChunkUpload(
  file: { originalname: string; mimetype: string; buffer: Buffer },
  limits: ExtractionLimits
): Promise<ExtractionResult> {
  const kind = detectAllowedFileKind(file.originalname, file.mimetype, file.buffer);

  if (kind === 'pdf') {
    let proxy: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;
    try {
      proxy = await getDocumentProxy(new Uint8Array(file.buffer));
      const extracted = await extractText(proxy, { mergePages: false });
      const rawPages = Array.isArray(extracted.text)
        ? extracted.text
        : [String(extracted.text ?? '')];

      const cleanedPages = rawPages.map((p, idx) => ({
        pageNumber: idx + 1,
        text: sanitizeText(p),
      }));

      const combined = cleanedPages
        .map((p) => p.text)
        .filter(Boolean)
        .join('\n\n');

      const totalPages = extracted.totalPages || rawPages.length;
      const meaningfulChars = countMeaningfulChars(combined);
      const isSparseMultiPageScan =
        totalPages >= 2 && meaningfulChars < 80 && meaningfulChars / totalPages < 15;

      if (meaningfulChars < limits.minTextLength || isSparseMultiPageScan) {
        throw new AppError(
          422,
          'SCANNED_PDF_UNSUPPORTED',
          'No extractable text layer was found in this PDF. Image-only or scanned PDFs cannot be processed without OCR; please upload a text-based PDF, TXT, or Markdown file.',
          {
            details: {
              pageCount: totalPages,
              extractedChars: meaningfulChars,
            },
          }
        );
      }

      if (combined.length > limits.maxTextLength) {
        throw new AppError(
          413,
          'EXTRACTED_TEXT_TOO_LONG',
          `Extracted PDF text exceeds maximum allowed length of ${limits.maxTextLength} characters.`
        );
      }

      const chunks = chunkDocumentPages(
        cleanedPages,
        limits.chunkSizeChars,
        limits.chunkOverlapChars
      );

      return {
        kind,
        pageCount: extracted.totalPages || rawPages.length,
        extractedText: combined,
        chunks,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        422,
        'PDF_EXTRACTION_FAILED',
        'Could not parse this PDF file. Please verify it is a valid, unencrypted, text-based PDF.'
      );
    } finally {
      if (proxy) {
        try {
          await proxy.loadingTask.destroy();
        } catch {
          // Ignore PDF.js cleanup errors
        }
      }
    }
  }

  // TXT / Markdown decoding
  let decoded: string;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(file.buffer);
  } catch {
    throw new AppError(
      400,
      'INVALID_UTF8_TEXT',
      'Uploaded text/Markdown file must be valid UTF-8.'
    );
  }

  const sanitized = sanitizeText(decoded);
  if (countMeaningfulChars(sanitized) < limits.minTextLength) {
    throw new AppError(
      422,
      'TEXT_TOO_SHORT',
      `Uploaded study material must contain at least ${limits.minTextLength} non-whitespace characters.`
    );
  }

  if (sanitized.length > limits.maxTextLength) {
    throw new AppError(
      413,
      'TEXT_TOO_LONG',
      `Uploaded text exceeds maximum allowed length of ${limits.maxTextLength} characters.`
    );
  }

  const chunks = chunkDocumentPages(
    [{ pageNumber: null, text: sanitized }],
    limits.chunkSizeChars,
    limits.chunkOverlapChars
  );

  return {
    kind,
    pageCount: null,
    extractedText: sanitized,
    chunks,
  };
}
