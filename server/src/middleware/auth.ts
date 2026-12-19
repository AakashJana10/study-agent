import { createClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import type { ServerConfig } from '../config/env.js';
import type { AuthContextUser } from '../persistence/types.js';
import { AppError } from '../utils/errors.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContextUser;
    }
  }
}

export type AuthMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;

export function createAuthMiddleware(config: ServerConfig): AuthMiddleware {
  const supabaseAuthClient =
    config.persistenceMode === 'supabase'
      ? createClient(config.supabase.url, config.supabase.anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  return async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (config.persistenceMode === 'supabase') {
      if (!token || !supabaseAuthClient) {
        throw new AppError(
          401,
          'UNAUTHORIZED',
          'Missing or malformed Authorization Bearer token.'
        );
      }

      const { data, error } = await supabaseAuthClient.auth.getUser(token);
      if (error || !data?.user) {
        throw new AppError(
          401,
          'INVALID_SESSION',
          'Your authentication session is invalid or expired. Please sign in again.'
        );
      }

      req.auth = {
        userId: data.user.id,
        email: data.user.email,
        accessToken: token,
      };
      next();
      return;
    }

    // Local demonstration mode (no Supabase credentials configured)
    if (
      config.nodeEnv === 'test' &&
      typeof req.headers['x-test-require-auth'] === 'string' &&
      !token
    ) {
      throw new AppError(
        401,
        'UNAUTHORIZED',
        'Authentication required for protected route.'
      );
    }

    const testUserHeader =
      config.nodeEnv === 'test' && typeof req.headers['x-test-user-id'] === 'string'
        ? req.headers['x-test-user-id'].trim()
        : '';

    req.auth = {
      userId: testUserHeader || 'demo-user',
      email: 'demo@exammastery.local',
      accessToken: token || 'demo-token',
    };
    next();
  };
}
