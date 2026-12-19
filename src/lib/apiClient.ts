import { envConfig } from '../config/env';

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    retryable?: boolean;
    details?: Record<string, unknown>;
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryable: boolean;

  constructor(status: number, code: string, message: string, retryable = false) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function buildUrl(path: string): string {
  return `${envConfig.apiBaseUrl}${path}`;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    formData?: FormData;
    accessToken?: string | null;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (!options.formData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.accessToken) {
    headers['Authorization'] = `Bearer ${options.accessToken}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path), {
      method: options.method ?? 'GET',
      headers,
      signal: options.signal,
      body: options.formData
        ? options.formData
        : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError(
        499,
        'REQUEST_CANCELLED',
        'Generation request was cancelled.',
        false
      );
    }
    if (options.signal?.aborted) {
      throw new ApiClientError(
        499,
        'REQUEST_CANCELLED',
        'Generation request was cancelled.',
        false
      );
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the ExamMastery backend API server. Verify the Express server is running.',
      true
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errBody = (parsed ?? {}) as ApiErrorBody;
    const isProxyHtmlError = parsed === null && res.status >= 500;
    throw new ApiClientError(
      res.status,
      isProxyHtmlError
        ? 'BACKEND_UNREACHABLE'
        : errBody.error?.code || 'API_ERROR',
      isProxyHtmlError
        ? 'Backend API server is not reachable. Start the Express server (npm run dev:all) or switch to Mock/Offline mode.'
        : errBody.error?.message || `Request failed with status ${res.status}`,
      isProxyHtmlError ? true : Boolean(errBody.error?.retryable)
    );
  }

  if (parsed === null && text) {
    throw new ApiClientError(
      502,
      'INVALID_API_RESPONSE',
      'Received non-JSON response from API endpoint. Ensure the Express backend is running.',
      true
    );
  }

  return parsed as T;
}
