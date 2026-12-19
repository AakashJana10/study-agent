import katex from 'katex';
import React from 'react';

interface MathTextProps {
  text: string;
  className?: string;
}

interface MathBlockProps {
  latex: string;
  className?: string;
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'inline'; value: string }
  | { type: 'display'; value: string };

const UNSAFE_HTML_REGEX = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?\/?>/g;
const UNCLOSED_DANGEROUS_TAG_REGEX = /<\/?(?:script|style|iframe|object|embed|svg)\b[^>]*/gi;
const UNSAFE_URI_REGEX = /\b(?:javascript|vbscript|data:text\/html)\s*:/gi;

function stripUnsafeMarkup(input: string): string {
  let out = input;
  for (let i = 0; i < 3; i += 1) {
    const next = out
      .replace(/<(script|style|iframe|object|embed|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(UNSAFE_HTML_REGEX, '')
      .replace(UNCLOSED_DANGEROUS_TAG_REGEX, '');
    if (next === out) break;
    out = next;
  }
  return out.replace(UNSAFE_URI_REGEX, 'blocked:');
}

function parseMathSegments(input: string): Segment[] {
  const safeInput = stripUnsafeMarkup(input);
  const segments: Segment[] = [];
  const pattern = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  let lastIndex = 0;

  for (const match of safeInput.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: 'text', value: safeInput.slice(lastIndex, index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'display', value: token.slice(2, -2).trim() });
    } else {
      segments.push({ type: 'inline', value: token.slice(1, -1).trim() });
    }
    lastIndex = index + token.length;
  }

  if (lastIndex < safeInput.length) {
    segments.push({ type: 'text', value: safeInput.slice(lastIndex) });
  }

  return segments;
}

function renderLatex(latex: string, displayMode: boolean): string {
  const cleaned = stripUnsafeMarkup(latex);
  try {
    return katex.renderToString(cleaned, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      maxExpand: 500,
    });
  } catch {
    return cleaned;
  }
}

export function MathText({ text, className = '' }: MathTextProps) {
  const segments = parseMathSegments(text);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
        }
        const html = renderLatex(seg.value, seg.type === 'display');
        if (seg.type === 'display') {
          return (
            <span
              key={idx}
              className="block my-2"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return (
          <span
            key={idx}
            className="inline-block align-baseline mx-0.5"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}

export function MathBlock({ latex, className = '' }: MathBlockProps) {
  const html = renderLatex(latex, true);
  return (
    <div
      className={`overflow-x-auto ${className}`}
      aria-label={`Formula: ${latex}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
