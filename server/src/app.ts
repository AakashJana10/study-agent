import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { AIRouter } from './ai/aiRouter.js';
import type { AIProvider } from './ai/providers/types.js';
import { loadServerConfig, type ServerConfig } from './config/env.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { DemoStudyRepository } from './persistence/demoRepository.js';
import { SupabaseStudyRepository } from './persistence/supabaseRepository.js';
import type { StudyRepository } from './persistence/types.js';
import { createAIRouter } from './routes/ai.js';
import { createHealthRouter } from './routes/health.js';
import { createSourcesRouter } from './routes/sources.js';
import { createStudyRouter } from './routes/study.js';
import { AppError } from './utils/errors.js';

export interface CreateAppOptions {
  config?: ServerConfig;
  repository?: StudyRepository;
  customProviders?: Partial<Record<'gemini' | 'groq' | 'mock', AIProvider>>;
}

export function createApp(options: CreateAppOptions = {}): {
  app: Express;
  config: ServerConfig;
  repository: StudyRepository;
  aiRouter: AIRouter;
} {
  const config = options.config ?? loadServerConfig();
  const repository =
    options.repository ??
    (config.persistenceMode === 'supabase'
      ? new SupabaseStudyRepository(config)
      : new DemoStudyRepository());
  const aiRouter = new AIRouter(config, options.customProviders);

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_FORBIDDEN', 'Origin not allowed.'));
      },
      credentials: false,
    })
  );
  app.use(express.json({ limit: '256kb' }));

  const { apiLimiter, aiAndUploadLimiter } = createRateLimiters(config);
  const requireAuth = createAuthMiddleware(config);

  app.use('/api', apiLimiter);
  app.use('/api/health', createHealthRouter(config, aiRouter));

  app.use('/api/sources', requireAuth, createSourcesRouter(config, repository, aiAndUploadLimiter));
  app.use('/api/ai', requireAuth, createAIRouter(aiRouter, repository, aiAndUploadLimiter));
  app.use('/api', requireAuth, createStudyRouter(repository));

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'ROUTE_NOT_FOUND', 'API endpoint does not exist.'));
  });

  app.use(errorHandler);

  return { app, config, repository, aiRouter };
}
