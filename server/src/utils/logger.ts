const SENSITIVE_KEY_PATTERN =
  /(api[_-]?key|token|secret|authorization|password|service[_-]?role)/i;

const SECRET_VALUE_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /gsk_[0-9A-Za-z]{20,}/g,
  /eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g,
  /Bearer\s+[A-Za-z0-9\-_.]+/gi,
];

function redactString(input: string): string {
  let out = input;
  for (const pat of SECRET_VALUE_PATTERNS) {
    out = out.replace(pat, '[REDACTED]');
  }
  return out;
}

export function sanitizeLogMeta(
  meta: Record<string, unknown> = {}
): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEY_PATTERN.test(key) || key === 'content' || key === 'rawText') {
      safe[key] = '[REDACTED]';
      continue;
    }
    if (typeof value === 'string') {
      safe[key] = redactString(value).slice(0, 240);
    } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      safe[key] = value;
    } else if (Array.isArray(value)) {
      safe[key] = `[Array(${value.length})]`;
    } else if (value instanceof Error) {
      safe[key] = redactString(value.message).slice(0, 240);
    } else if (typeof value === 'object') {
      safe[key] = '[Object]';
    }
  }
  return safe;
}

export const logger = {
  info(event: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    console.info(JSON.stringify({ level: 'info', event, ...sanitizeLogMeta(meta) }));
  },
  warn(event: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    console.warn(JSON.stringify({ level: 'warn', event, ...sanitizeLogMeta(meta) }));
  },
  error(event: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    console.error(JSON.stringify({ level: 'error', event, ...sanitizeLogMeta(meta) }));
  },
};
