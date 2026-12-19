// Sanitize text and structured JSON outputs without corrupting mathematical inequalities (e.g., x < 4 or k > -4).

const SCRIPT_STYLE_BLOCK_REGEX = /<(script|style|iframe|object|embed|svg)\b[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAG_REGEX = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?\/?>/g;
const UNCLOSED_DANGEROUS_TAG_REGEX = /<\/?(?:script|style|iframe|object|embed|svg)\b[^>]*/gi;
const DANGEROUS_URI_REGEX = /\b(?:javascript|vbscript|data:text\/html)\s*:/gi;
const INLINE_HANDLER_REGEX = /\bon[a-z]+\s*=/gi;

function stripControlChars(input: string): string {
  let result = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      continue;
    }
    result += input[i];
  }
  return result;
}

export function sanitizeText(input: string): string {
  let out = stripControlChars(input);
  // Loop up to 3 passes to defeat nested tag-smuggling such as <scr<script>ipt>
  for (let i = 0; i < 3; i += 1) {
    const next = out
      .replace(SCRIPT_STYLE_BLOCK_REGEX, '')
      .replace(HTML_TAG_REGEX, '')
      .replace(UNCLOSED_DANGEROUS_TAG_REGEX, '');
    if (next === out) break;
    out = next;
  }
  return out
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
