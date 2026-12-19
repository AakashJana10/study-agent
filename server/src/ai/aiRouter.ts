import { ZodError } from 'zod';
import type { AIProviderName, ServerConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sanitizeGeneratedPayload } from '../utils/sanitize.js';
import { GeminiProvider } from './providers/geminiProvider.js';
import { GroqProvider } from './providers/groqProvider.js';
import { MockAIProvider } from './providers/mockProvider.js';
import {
  ProviderConfigError,
  TransientAIError,
  type AIProvider,
  type StructuredGenerateParams,
} from './providers/types.js';
import type { ProviderSelection } from './schemas.js';

export interface RouteGenerationInput<T>
  extends Omit<StructuredGenerateParams<T>, 'signal'> {
  taskKind: 'source-heavy' | 'fast';
  preferredProvider?: ProviderSelection;
  allowFallback?: boolean;
  abortSignal?: AbortSignal;
}

export interface RouteGenerationOutput<T> {
  data: T;
  providerUsed: AIProviderName;
  modelId: string;
  fallbackUsed: boolean;
  attempts: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AIRouter {
  private readonly config: ServerConfig;
  private readonly providers: Record<AIProviderName, AIProvider>;

  constructor(
    config: ServerConfig,
    customProviders?: Partial<Record<AIProviderName, AIProvider>>
  ) {
    this.config = config;
    this.providers = {
      gemini:
        customProviders?.gemini ??
        new GeminiProvider({
          apiKey: config.ai.geminiApiKey,
          model: config.ai.geminiModel,
          sourceModel: config.ai.geminiSourceModel,
        }),
      groq:
        customProviders?.groq ??
        new GroqProvider({
          apiKey: config.ai.groqApiKey,
          model: config.ai.groqModel,
          structuredMode: config.ai.groqStructuredMode,
        }),
      mock: customProviders?.mock ?? new MockAIProvider(),
    };
  }

  public getProviderStatus(): Record<
    AIProviderName,
    { configured: boolean; defaultModel: string }
  > {
    return {
      gemini: {
        configured: this.providers.gemini.isConfigured(),
        defaultModel: this.providers.gemini.getDefaultModel(true),
      },
      groq: {
        configured: this.providers.groq.isConfigured(),
        defaultModel: this.providers.groq.getDefaultModel(false),
      },
      mock: {
        configured: true,
        defaultModel: this.providers.mock.getDefaultModel(false),
      },
    };
  }

  private resolvePrimaryProvider(
    taskKind: 'source-heavy' | 'fast',
    preferred?: ProviderSelection
  ): AIProviderName {
    if (preferred && preferred !== 'auto') {
      return preferred;
    }
    return taskKind === 'source-heavy'
      ? this.config.ai.sourceProvider
      : this.config.ai.fastProvider;
  }

  private resolveFallbackProvider(primary: AIProviderName): AIProviderName | null {
    if (primary === 'mock') return null;

    const configuredFallback = this.config.ai.fallbackProvider;
    if (
      configuredFallback &&
      configuredFallback !== primary &&
      this.providers[configuredFallback].isConfigured()
    ) {
      return configuredFallback;
    }

    const alternate: AIProviderName = primary === 'gemini' ? 'groq' : 'gemini';
    if (this.providers[alternate].isConfigured()) {
      return alternate;
    }
    return null;
  }

  private async runWithTimeoutAndRetries<T>(
    provider: AIProvider,
    input: RouteGenerationInput<T>
  ) {
    let attempt = 0;
    const maxAttempts = 1 + this.config.ai.maxRetries;
    let lastError: unknown;

    while (attempt < maxAttempts) {
      attempt += 1;
      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      if (input.abortSignal) {
        if (input.abortSignal.aborted) {
          controller.abort();
        } else {
          input.abortSignal.addEventListener('abort', onExternalAbort, { once: true });
        }
      }
      const timer = setTimeout(() => controller.abort(), this.config.ai.timeoutMs);

      try {
        const res = await provider.generateStructured(
          {
            schemaName: input.schemaName,
            schema: input.schema,
            systemPrompt: input.systemPrompt,
            userPrompt: input.userPrompt,
            modelOverride: input.modelOverride,
            signal: controller.signal,
            mockContext: input.mockContext,
          },
          { isSourceHeavy: input.taskKind === 'source-heavy' }
        );
        const validated = input.schema.safeParse(res.data);
        if (!validated.success) {
          throw new AppError(
            502,
            'AI_SCHEMA_VALIDATION_FAILED',
            `${provider.name} returned malformed structured output that failed schema validation.`,
            { retryable: false }
          );
        }
        return { res: { ...res, data: validated.data }, attempts: attempt };
      } catch (err) {
        const normalizedErr =
          err instanceof ZodError
            ? new AppError(
                502,
                'AI_SCHEMA_VALIDATION_FAILED',
                `${provider.name} returned malformed structured output that failed schema validation.`,
                { retryable: false }
              )
            : err;
        lastError = normalizedErr;
        if (input.abortSignal?.aborted) {
          throw new AppError(499, 'GENERATION_CANCELLED', 'AI generation was cancelled.', {
            retryable: false,
          });
        }
        const retryable =
          normalizedErr instanceof TransientAIError ||
          (normalizedErr instanceof AppError && normalizedErr.retryable);
        if (!retryable || attempt >= maxAttempts) {
          throw normalizedErr;
        }
        const backoffMs = Math.min(1500, 150 * Math.pow(2, attempt - 1));
        await sleep(backoffMs);
      } finally {
        clearTimeout(timer);
        if (input.abortSignal) {
          input.abortSignal.removeEventListener('abort', onExternalAbort);
        }
      }
    }

    throw lastError;
  }

  public async execute<T>(
    input: RouteGenerationInput<T>
  ): Promise<RouteGenerationOutput<T>> {
    const primaryName = this.resolvePrimaryProvider(
      input.taskKind,
      input.preferredProvider
    );
    const primary = this.providers[primaryName];
    const allowFallback =
      input.allowFallback ?? this.config.ai.enableFallback;

    if (!primary.isConfigured()) {
      if (allowFallback) {
        const fallbackName = this.resolveFallbackProvider(primaryName);
        if (fallbackName) {
          const fallbackProvider = this.providers[fallbackName];
          logger.warn('ai.primary_unconfigured_using_fallback', {
            primary: primaryName,
            fallback: fallbackName,
            taskKind: input.taskKind,
          });
          const { res, attempts } = await this.runWithTimeoutAndRetries(
            fallbackProvider,
            input
          );
          return {
            data: sanitizeGeneratedPayload(res.data),
            providerUsed: res.provider,
            modelId: res.modelId,
            fallbackUsed: true,
            attempts,
          };
        }
      }
      throw new AppError(
        503,
        'AI_PROVIDER_NOT_CONFIGURED',
        `Selected AI provider "${primaryName}" is missing its server API key. Configure it on the server or choose "mock" for offline demonstration.`
      );
    }

    try {
      const { res, attempts } = await this.runWithTimeoutAndRetries(primary, input);
      return {
        data: sanitizeGeneratedPayload(res.data),
        providerUsed: res.provider,
        modelId: res.modelId,
        fallbackUsed: false,
        attempts,
      };
    } catch (err) {
      const isFallbackEligible =
        allowFallback &&
        (err instanceof TransientAIError ||
          err instanceof ProviderConfigError ||
          (err instanceof AppError && err.retryable));

      if (isFallbackEligible) {
        const fallbackName = this.resolveFallbackProvider(primaryName);
        if (fallbackName) {
          logger.warn('ai.transient_failure_fallback', {
            primary: primaryName,
            fallback: fallbackName,
            taskKind: input.taskKind,
          });
          const { res, attempts } = await this.runWithTimeoutAndRetries(
            this.providers[fallbackName],
            input
          );
          return {
            data: sanitizeGeneratedPayload(res.data),
            providerUsed: res.provider,
            modelId: res.modelId,
            fallbackUsed: true,
            attempts,
          };
        }
      }

      if (err instanceof TransientAIError) {
        throw new AppError(504, 'AI_PROVIDER_UNAVAILABLE', err.message, {
          retryable: true,
        });
      }
      if (err instanceof ProviderConfigError) {
        throw new AppError(503, 'AI_PROVIDER_NOT_CONFIGURED', err.message);
      }
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError(
        502,
        'AI_SCHEMA_VALIDATION_FAILED',
        'AI output failed structured JSON validation.'
      );
    }
  }
}
