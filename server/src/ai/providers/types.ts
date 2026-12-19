import type { ZodType } from 'zod';
import type { AIProviderName } from '../../config/env.js';

export interface StructuredGenerateParams<T> {
  schemaName: string;
  schema: ZodType<T>;
  systemPrompt: string;
  userPrompt: string;
  modelOverride?: string;
  signal: AbortSignal;
  // Extra metadata used cleanly by the deterministic mock provider
  mockContext?: Record<string, unknown>;
}

export interface ProviderGenerationResponse<T> {
  data: T;
  provider: AIProviderName;
  modelId: string;
}

export interface AIProvider {
  readonly name: AIProviderName;
  isConfigured(): boolean;
  getDefaultModel(isSourceHeavy?: boolean): string;
  generateStructured<T>(
    params: StructuredGenerateParams<T>,
    options?: { isSourceHeavy?: boolean }
  ): Promise<ProviderGenerationResponse<T>>;
}

export class TransientAIError extends Error {
  public readonly provider: AIProviderName;
  public readonly statusCode?: number;

  constructor(provider: AIProviderName, message: string, statusCode?: number) {
    super(message);
    this.name = 'TransientAIError';
    this.provider = provider;
    this.statusCode = statusCode;
  }
}

export class ProviderConfigError extends Error {
  public readonly provider: AIProviderName;

  constructor(provider: AIProviderName, message: string) {
    super(message);
    this.name = 'ProviderConfigError';
    this.provider = provider;
  }
}
