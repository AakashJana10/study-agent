import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { SubjectSchema } from '../ai/schemas.js';
import type { ServerConfig } from '../config/env.js';
import type { StudyRepository } from '../persistence/types.js';
import { extractAndChunkUpload } from '../services/extraction.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sanitizeSafeFilename, sanitizeText } from '../utils/sanitize.js';

const uploadMetaSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  subject: SubjectSchema.default('Physics'),
  topics: z.string().max(400).optional(),
});

export function createSourcesRouter(
  config: ServerConfig,
  repository: StudyRepository,
  uploadLimiter: RequestHandler
): Router {
  const router = Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: config.upload.maxFileSizeBytes,
      files: 1,
    },
  });

  router.get('/', async (req, res) => {
    const sources = await repository.listSources(req.auth!);
    res.json({ sources });
  });

  router.get('/:id', async (req, res) => {
    const found = await repository.getSourceWithChunks(req.auth!, String(req.params.id));
    if (!found) {
      throw new AppError(404, 'SOURCE_NOT_FOUND', 'Study source not found.');
    }
    res.json(found);
  });

  router.post(
    '/upload',
    uploadLimiter,
    upload.single('file'),
    async (req, res) => {
      if (!req.file) {
        throw new AppError(
          400,
          'NO_FILE_PROVIDED',
          'Please attach a PDF, TXT, or Markdown file using the "file" field.'
        );
      }

      const meta = uploadMetaSchema.parse(req.body ?? {});
      const extraction = await extractAndChunkUpload(
        {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          buffer: req.file.buffer,
        },
        {
          minTextLength: config.upload.minTextLength,
          maxTextLength: config.upload.maxTextLength,
          chunkSizeChars: config.upload.chunkSizeChars,
          chunkOverlapChars: config.upload.chunkOverlapChars,
        }
      );

      const safeFilename = sanitizeSafeFilename(req.file.originalname);
      const sourceId = randomUUID();
      const title =
        meta.title ||
        sanitizeText(safeFilename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')) ||
        'Uploaded Study Source';

      const topics = (meta.topics ?? '')
        .split(',')
        .map((t) => sanitizeText(t))
        .filter(Boolean)
        .slice(0, 8);

      const firstChunkText = extraction.chunks[0]?.content ?? '';
      const summary =
        firstChunkText.slice(0, 220).replace(/\s+/g, ' ').trim() +
        (firstChunkText.length > 220 ? '…' : '');

      const saved = await repository.createSourceWithUpload(req.auth!, {
        id: sourceId,
        title,
        kind: extraction.kind,
        subject: meta.subject,
        topics: topics.length > 0 ? topics : [meta.subject],
        summary,
        mimeType: req.file.mimetype || 'text/plain',
        fileSizeBytes: req.file.size,
        pageCount: extraction.pageCount,
        extractedTextLength: extraction.extractedText.length,
        fileBuffer: req.file.buffer,
        safeFilename,
        chunks: extraction.chunks,
      });

      logger.info('sources.uploaded', {
        userId: req.auth!.userId,
        sourceId: saved.source.id,
        kind: saved.source.kind,
        byteSize: req.file.size,
        chunkCount: saved.chunks.length,
        pageCount: saved.source.pageCount,
      });

      res.status(201).json(saved);
    }
  );

  router.patch('/:id/toggle', async (req, res) => {
    const updated = await repository.toggleSourceSelection(
      req.auth!,
      String(req.params.id)
    );
    if (!updated) {
      throw new AppError(404, 'SOURCE_NOT_FOUND', 'Study source not found.');
    }
    res.json({ source: updated });
  });

  router.delete('/:id', async (req, res) => {
    const removed = await repository.deleteSource(
      req.auth!,
      String(req.params.id)
    );
    if (!removed) {
      throw new AppError(404, 'SOURCE_NOT_FOUND', 'Study source not found.');
    }
    res.status(204).send();
  });

  return router;
}
