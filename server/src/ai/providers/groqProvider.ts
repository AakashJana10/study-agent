import Groq from 'groq-sdk';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { GroqStructuredMode } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';
import {
  ProviderConfigError,
  TransientAIError,
  type AIProvider,
  type ProviderGenerationResponse,
  type StructuredGenerateParams,
} from './types.js';

function normalizeStrictJsonSchema(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(normalizeStrictJsonSchema);
  }
  if (node !== null && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      if (k === '$schema') continue;
      out[k] = normalizeStrictJsonSchema(v);
    }
    if (out.type === 'object' && out.properties && typeof out.properties === 'object') {
      out.additionalProperties = false;
      out.required = Object.keys(out.properties as Record<string, unknown>);
    }
    return out;
  }
  return node;
}

function supportsStrictSchema(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  return (
    lower.includes('gpt-oss') ||
    lower.includes('llama-4') ||
    lower.includes('kimi')
  );
}

function isTransientStatus(status: number | undefined): boolean {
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

export class GroqProvider implements AIProvider {
  public readonly name = 'groq' as const;
  private readonly apiKey: string;
  private readonly defaultModel: string;
  private readonly structuredMode: GroqStructuredMode;
  private client: Groq | null = null;

  constructor(options: {
    apiKey: string;
    model: string;
    structuredMode: GroqStructuredMode;
  }) {
    this.apiKey = options.apiKey;
    this.defaultModel = options.model;
    this.structuredMode = options.structuredMode;
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  public getDefaultModel(): string {
    return this.defaultModel;
  }

  private getClient(): Groq {
    if (!this.isConfigured()) {
      throw new ProviderConfigError('groq', 'GROQ_API_KEY is not configured on the server.');
    }
    if (!this.client) {
      this.client = new Groq({ apiKey: this.apiKey });
    }
    return this.client;
  }

  private async requestWithFormat<T>(
    client: Groq,
    modelId: string,
    params: StructuredGenerateParams<T>,
    useJsonSchema: boolean
  ): Promise<string> {
    const rawJsonSchema = normalizeStrictJsonSchema(
      zodToJsonSchema(params.schema, { $refStrategy: 'none' })
    ) as Record<string, unknown>;

    const systemContent = useJsonSchema
      ? params.systemPrompt
      : `${params.systemPrompt}\n\nRespond ONLY with a valid JSON object matching this schema:\n${JSON.stringify(rawJsonSchema)}`;

    const responseFormat = (
      useJsonSchema
        ? {
            type: 'json_schema',
            json_schema: {
              name: params.schemaName.replace(/[^a-zA-Z0-9_-]/g, '_'),
              strict: true,
              schema: rawJsonSchema,
            },
          }
        : { type: 'json_object' }
    ) as unknown as Groq.Chat.Completions.CompletionCreateParams.ResponseFormat;

    const completion = await client.chat.completions.create(
      {
        model: modelId,
        temperature: 0.2,
        max_tokens: 2048,
        messages: [
          { role: 'system', content: systemContent },
          { role: 'user', content: params.userPrompt },
        ],
        response_format: responseFormat,
      },
      { signal: params.signal }
    );

    return completion.choices[0]?.message?.content ?? '';
  }

  public async generateStructured<T>(
    params: StructuredGenerateParams<T>
  ): Promise<ProviderGenerationResponse<T>> {
    const client = this.getClient();
    const modelId = params.modelOverride || this.defaultModel;

    const preferJsonSchema =
      this.structuredMode === 'json_schema' ||
      (this.structuredMode === 'auto' && supportsStrictSchema(modelId));

    try {
      let rawText: string;
      try {
        rawText = await this.requestWithFormat(client, modelId, params, preferJsonSchema);
      } catch (innerErr) {
        const status = extractStatusCode(innerErr);
        // If configured model rejected strict json_schema (400), degrade cleanly to json_object
        if (preferJsonSchema && status === 400 && this.structuredMode === 'auto') {
          rawText = await this.requestWithFormat(client, modelId, params, false);
        } else {
          throw innerErr;
        }
      }

      if (!rawText) {
        throw new TransientAIError('groq', 'Groq returned an empty completion payload.');
      }

      const parsed: unknown = JSON.parse(rawText);
      const validated = params.schema.parse(parsed);

      return {
        data: validated,
        provider: 'groq',
        modelId,
      };
    } catch (err) {
      if (err instanceof ProviderConfigError || err instanceof TransientAIError) {
        throw err;
      }
      if (params.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        throw new TransientAIError('groq', 'Groq request timed out.', 504);
      }
      const status = extractStatusCode(err);
      if (isTransientStatus(status)) {
        throw new TransientAIError(
          'groq',
          `Groq returned transient status ${status}.`,
          status
        );
      }
      if (err instanceof SyntaxError) {
        throw new AppError(
          502,
          'AI_INVALID_JSON',
          'Groq response was not valid JSON.',
          { retryable: true }
        );
      }
      throw new AppError(
        502,
        'GROQ_PROVIDER_ERROR',
        'Groq generation failed. Check model configuration or try fallback.',
        { retryable: false }
      );
    }
  }
}
