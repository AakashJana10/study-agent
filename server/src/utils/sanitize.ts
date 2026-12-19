// Sanitize text and structured JSON outputs without corrupting mathematical inequalities (e.g., x < 4 or k > -4).

const SCRIPT_STYLE_BLOCK_REGEX = /<(script|style|iframe|object|embed|svg)\b[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAG_REGEX = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?\/?>/g;
const DANGEROUS_URI_REGEX = /\b(?:javascript|vbscript|data:text\/html)\s*:/gi;
const INLINE_HANDLER_REGEX = /\bon[a-z]+\s*=/gi;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeText(input: string): string {
  return input
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(SCRIPT_STYLE_BLOCK_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .replace(DANGEROUS_URI_REGEX, 'blocked:')
    .replace(INLINE_HANDLER_REGEX, '')
    .trim();
}

export function sanitizeGeneratedPayload<T>(value: T): T {
  if (typeof value === 'string') {
    return sanitizeText(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeGeneratedPayload(item)) as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeGeneratedPayload(v);
    }
    return out as T;
  }
  return value;
}

export function sanitizeSafeFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() || 'upload';
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}
