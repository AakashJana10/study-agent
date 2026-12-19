import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export type AIProviderName = 'gemini' | 'groq' | 'mock';
export type PersistenceMode = 'demo' | 'supabase';
export type GroqStructuredMode = 'auto' | 'json_schema' | 'json_object';

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  corsOrigins: string[];
  persistenceMode: PersistenceMode;
  supabase: {
    url: string;
    anonKey: string;
    serviceRoleKey: string;
    storageBucket: string;
  };
  ai: {
    sourceProvider: AIProviderName;
    fastProvider: AIProviderName;
    enableFallback: boolean;
    fallbackProvider: AIProviderName;
    timeoutMs: number;
    maxRetries: number;
    geminiApiKey: string;
    geminiModel: string;
    geminiSourceModel: string;
    groqApiKey: string;
    groqModel: string;
    groqStructuredMode: GroqStructuredMode;
  };
  upload: {
    maxFileSizeBytes: number;
    minTextLength: number;
    maxTextLength: number;
    chunkSizeChars: number;
    chunkOverlapChars: number;
  };
  rateLimit: {
    windowMs: number;
    maxRequests: number;
    aiMaxRequests: number;
  };
}

function parseProvider(value: string | undefined, fallback: AIProviderName): AIProviderName {
  if (value === 'gemini' || value === 'groq' || value === 'mock') {
    return value;
  }
  return fallback;
}

function parseGroqMode(value: string | undefined): GroqStructuredMode {
  if (value === 'json_schema' || value === 'json_object' || value === 'auto') {
    return value;
  }
  return 'auto';
}

function parseIntEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const supabaseUrl = (env.SUPABASE_URL ?? '').trim();
  const supabaseAnonKey = (env.SUPABASE_ANON_KEY ?? '').trim();
  const supabaseServiceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  const hasSupabaseCreds = Boolean(
    supabaseUrl && supabaseAnonKey && supabaseServiceRoleKey
  );

  const requestedMode = env.PERSISTENCE_MODE?.trim().toLowerCase();
  const persistenceMode: PersistenceMode =
    requestedMode === 'supabase' || (requestedMode !== 'demo' && hasSupabaseCreds)
      ? 'supabase'
      : 'demo';

  if (persistenceMode === 'supabase' && (!supabaseUrl || !supabaseAnonKey)) {
    throw new Error(
      'PERSISTENCE_MODE=supabase requires SUPABASE_URL and SUPABASE_ANON_KEY on the server.'
    );
  }

  const geminiApiKey = (env.GEMINI_API_KEY ?? '').trim();
  const groqApiKey = (env.GROQ_API_KEY ?? '').trim();

  const defaultSourceProvider: AIProviderName = geminiApiKey ? 'gemini' : 'mock';
  const defaultFastProvider: AIProviderName = groqApiKey
    ? 'groq'
    : geminiApiKey
    ? 'gemini'
    : 'mock';

  const rawOrigins = env.CORS_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173';

  return {
    port: parseIntEnv(env.PORT, 3001),
    nodeEnv: env.NODE_ENV ?? 'development',
    corsOrigins: rawOrigins
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    persistenceMode,
    supabase: {
      url: supabaseUrl,
      anonKey: supabaseAnonKey,
      serviceRoleKey: supabaseServiceRoleKey,
      storageBucket: env.SUPABASE_STORAGE_BUCKET?.trim() || 'study-sources',
    },
    ai: {
      sourceProvider: parseProvider(env.AI_SOURCE_PROVIDER, defaultSourceProvider),
      fastProvider: parseProvider(env.AI_FAST_PROVIDER, defaultFastProvider),
      enableFallback: env.AI_ENABLE_FALLBACK !== 'false',
      fallbackProvider: parseProvider(
        env.AI_FALLBACK_PROVIDER,
        groqApiKey ? 'groq' : geminiApiKey ? 'gemini' : 'mock'
      ),
      timeoutMs: parseIntEnv(env.AI_TIMEOUT_MS, 25000),
      maxRetries: Math.min(4, Math.max(0, Number.parseInt(env.AI_MAX_RETRIES ?? '2', 10) || 2)),
      geminiApiKey,
      geminiModel: env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
      geminiSourceModel: env.GEMINI_SOURCE_MODEL?.trim() || env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
      groqApiKey,
      groqModel: env.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b',
      groqStructuredMode: parseGroqMode(env.GROQ_STRUCTURED_MODE),
    },
    upload: {
      maxFileSizeBytes: parseIntEnv(env.MAX_UPLOAD_BYTES, 5 * 1024 * 1024),
      minTextLength: parseIntEnv(env.MIN_EXTRACTED_TEXT_CHARS, 20),
      maxTextLength: parseIntEnv(env.MAX_EXTRACTED_TEXT_CHARS, 120000),
      chunkSizeChars: parseIntEnv(env.CHUNK_SIZE_CHARS, 2400),
      chunkOverlapChars: Math.min(500, parseIntEnv(env.CHUNK_OVERLAP_CHARS, 200)),
    },
    rateLimit: {
      windowMs: parseIntEnv(env.RATE_LIMIT_WINDOW_MS, 60000),
      maxRequests: parseIntEnv(env.RATE_LIMIT_MAX_REQUESTS, 100),
      aiMaxRequests: parseIntEnv(env.RATE_LIMIT_AI_MAX, 20),
    },
  };
}
