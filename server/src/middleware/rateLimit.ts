import rateLimit from 'express-rate-limit';
import type { ServerConfig } from '../config/env.js';

export function createRateLimiters(config: ServerConfig) {
  const apiLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.maxRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.nodeEnv === 'test',
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down and try again shortly.',
        retryable: true,
      },
    },
  });

  const aiAndUploadLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.aiMaxRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.nodeEnv === 'test',
    message: {
      error: {
        code: 'AI_RATE_LIMIT_EXCEEDED',
        message: 'Upload and AI generation rate limit reached. Please wait a minute before retrying.',
        retryable: true,
      },
    },
  });

  return { apiLimiter, aiAndUploadLimiter };
}
