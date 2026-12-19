import { GoogleGenAI } from '@google/genai';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { AppError } from '../../utils/errors.js';
import {
  ProviderConfigError,
  TransientAIError,
  type AIProvider,
  type ProviderGenerationResponse,
  type StructuredGenerateParams,
} from './types.js';

function cleanGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(cleanGeminiSchema);
  }
  if (node !== null && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === '$schema' || k === 'additionalProperties') continue;
      out[k] = cleanGeminiSchema(v);
    }
    return out;
  }
  return node;
}

function isTransientHttpStatus(status: number | undefined): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function extractStatusCode(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    if (typeof record.status === 'number') return record.status;
    if (typeof record.statusCode === 'number') return record.statusCode;
  }
  return undefined;
}

export class GeminiProvider implements AIProvider {
  public readonly name = 'gemini' as const;
  private readonly apiKey: string;
  private readonly defaultModel: string;
  private readonly sourceModel: string;
  private client: GoogleGenAI | null = null;

  constructor(options: {
    apiKey: string;
    model: string;
    sourceModel: string;
  }) {
    this.apiKey = options.apiKey;
    this.defaultModel = options.model;
    this.sourceModel = options.sourceModel;
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  public getDefaultModel(isSourceHeavy = false): string {
    return isSourceHeavy ? this.sourceModel : this.defaultModel;
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured()) {
      throw new ProviderConfigError('gemini', 'GEMINI_API_KEY is not configured on the server.');
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  public async generateStructured<T>(
    params: StructuredGenerateParams<T>,
    options?: { isSourceHeavy?: boolean }
  ): Promise<ProviderGenerationResponse<T>> {
    const client = this.getClient();
    const modelId =
      params.modelOverride || this.getDefaultModel(options?.isSourceHeavy);

    const jsonSchema = cleanGeminiSchema(
      zodToJsonSchema(params.schema, { $refStrategy: 'none' })
    );

    try {
      const response = await client.models.generateContent({
        model: modelId,
        contents: params.userPrompt,
        config: {
          systemInstruction: params.systemPrompt,
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchema as Record<string, unknown>,
          abortSignal: params.signal,
          temperature: 0.25,
          maxOutputTokens: 2048,
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new TransientAIError('gemini', 'Gemini returned an empty response payload.');
      }

      const parsedJson: unknown = JSON.parse(rawText);
      const validated = params.schema.parse(parsedJson);

      return {
        data: validated,
        provider: 'gemini',
        modelId,
      };
    } catch (err) {
      if (err instanceof ProviderConfigError || err instanceof TransientAIError) {
        throw err;
      }
      if (params.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        throw new TransientAIError('gemini', 'Gemini request timed out.', 504);
      }
      const status = extractStatusCode(err);
      if (isTransientHttpStatus(status)) {
        throw new TransientAIError(
          'gemini',
          `Gemini returned transient status ${status}.`,
          status
        );
      }
      if (err instanceof SyntaxError) {
        throw new AppError(
          502,
          'AI_INVALID_JSON',
          'Gemini response was not valid JSON.',
          { retryable: true }
        );
      }
      throw new AppError(
        502,
        'GEMINI_PROVIDER_ERROR',
        'Gemini generation failed. Check model configuration or try fallback.',
        { retryable: false }
      );
    }
  }
}
