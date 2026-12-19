import { Router } from 'express';
import type { AIRouter } from '../ai/aiRouter.js';
import type { ServerConfig } from '../config/env.js';

export function createHealthRouter(config: ServerConfig, aiRouter: AIRouter): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const providerStatus = aiRouter.getProviderStatus();
    res.json({
      status: 'ok',
      service: 'exammastery-api',
      persistenceMode: config.persistenceMode,
      ai: {
        sourceProvider: config.ai.sourceProvider,
        fastProvider: config.ai.fastProvider,
        enableFallback: config.ai.enableFallback,
        providers: providerStatus,
      },
      limits: {
        maxUploadBytes: config.upload.maxFileSizeBytes,
        maxExtractedTextChars: config.upload.maxTextLength,
        chunkSizeChars: config.upload.chunkSizeChars,
      },
    });
  });

  return router;
}
