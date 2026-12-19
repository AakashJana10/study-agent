import React from 'react';
import {
  AlertTriangle,
  FlaskConical,
  Inbox,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { ChunkRef, LossReason, SubjectArea } from '../types';

export function DemoBadge({ label = 'Demo Data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D95D39]/30 bg-[#D95D39]/10 px-2.5 py-0.5 text-xs font-semibold text-[#B84422]">
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function AiGeneratedBadge({
  label = 'AI-generated—verify before studying',
}: {
  label?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2B59C3]/30 bg-[#2B59C3]/10 px-2.5 py-0.5 text-xs font-semibold text-[#1E449E]">
      <Sparkles className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SubjectBadge({ subject }: { subject: SubjectArea | 'Mixed' }) {
  const styles: Record<SubjectArea | 'Mixed', string> = {
    Physics: 'bg-[#2B59C3]/10 text-[#2B59C3] border-[#2B59C3]/25',
    Mathematics: 'bg-[#D95D39]/10 text-[#B84422] border-[#D95D39]/25',
    Chemistry: 'bg-[#13795B]/10 text-[#13795B] border-[#13795B]/25',
    Biology: 'bg-amber-500/10 text-amber-800 border-amber-500/25',
    Mixed: 'bg-[#141B29]/10 text-[#141B29] border-[#141B29]/20',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[subject]}`}
    >
      {subject}
    </span>
  );
}

export function LossReasonBadge({ reason }: { reason: LossReason }) {
  const styles: Record<LossReason, string> = {
    'Concept Gap': 'bg-rose-50 text-rose-800 border-rose-200',
    'Calculation Error': 'bg-amber-50 text-amber-800 border-amber-200',
    'Misread Question': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'Time Shortage': 'bg-slate-100 text-slate-800 border-slate-300',
    Guess: 'bg-purple-50 text-purple-800 border-purple-200',
    'Conceptual Gap': 'bg-rose-50 text-rose-800 border-rose-200',
    'Calculation Slip': 'bg-amber-50 text-amber-800 border-amber-200',
    'Misread Prompt': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'Formula Recall': 'bg-orange-50 text-orange-800 border-orange-200',
    'Time Pressure': 'bg-slate-100 text-slate-800 border-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[reason]}`}
    >
      {reason}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  isDemo = true,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  isDemo?: boolean;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-[#E4DFD3] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {eyebrow && (
            <span className="text-xs font-bold uppercase tracking-wider text-[#525C6E]">
              {eyebrow}
            </span>
          )}
          {isDemo && <DemoBadge label="Demo Ready • Offline" />}
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#141B29] sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#525C6E] sm:text-base">
          {description}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'neutral' | 'terracotta' | 'teal' | 'cobalt';
}) {
  const accentMap = {
    neutral: 'border-[#E4DFD3] bg-white',
    terracotta: 'border-[#D95D39]/25 bg-gradient-to-br from-white to-[#D95D39]/[0.04]',
    teal: 'border-[#13795B]/25 bg-gradient-to-br from-white to-[#13795B]/[0.04]',
    cobalt: 'border-[#2B59C3]/25 bg-gradient-to-br from-white to-[#2B59C3]/[0.04]',
  };

  return (
    <div className={`rounded-2xl border p-4 shadow-xs ${accentMap[tone]}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-[#525C6E]">
          {label}
        </span>
        {icon && <span className="text-[#525C6E]">{icon}</span>}
      </div>
      <div className="mt-2 font-mono text-2xl font-bold text-[#141B29]">{value}</div>
      {hint && <p className="mt-1 text-xs text-[#525C6E]">{hint}</p>}
    </div>
  );
}

export function LoadingState({
  title = 'Preparing study workspace',
  description = 'Loading your demonstration modules and mistake diagnostics…',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="study-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2B59C3]/10 text-[#2B59C3]">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#141B29]">{title}</h2>
        <p className="max-w-md text-sm text-[#525C6E]">{description}</p>
      </div>
      <div className="mt-2 flex w-full max-w-sm flex-col gap-2" aria-hidden="true">
        <div className="h-3 w-full animate-pulse rounded-full bg-[#F3EFE6]" />
        <div className="mx-auto h-3 w-3/4 animate-pulse rounded-full bg-[#F3EFE6]" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="study-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EFE6] text-[#525C6E]">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#141B29]">{title}</h2>
        <p className="max-w-md text-sm text-[#525C6E]">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#141B29] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#232D42]"
        >
          {actionLabel}
        </button>
      )}
    </section>
  );
}

export function ChunkRefList({
  chunkRefs,
  provider,
}: {
  chunkRefs?: ChunkRef[];
  provider?: string;
}) {
  if ((!chunkRefs || chunkRefs.length === 0) && !provider) {
    return null;
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {provider && (
        <span className="rounded-md border border-[#2B59C3]/25 bg-[#2B59C3]/8 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2B59C3]">
          Provider: {provider}
        </span>
      )}
      {chunkRefs?.map((ref, idx) => (
        <span
          key={`${ref.chunkIndex}-${idx}`}
          title={ref.excerpt}
          className="rounded-md border border-[#E4DFD3] bg-[#FAF8F4] px-2 py-0.5 font-mono text-[10px] text-[#525C6E]"
        >
          Chunk #{ref.chunkIndex}
          {ref.pageNumber ? ` · p.${ref.pageNumber}` : ''}
        </span>
      ))}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load study data',
  description = 'Something interrupted loading this section. You can retry safely without losing progress.',
  onRetry,
  retryLabel = 'Try again',
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50/70 px-6 py-8 text-center"
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 text-rose-700">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-base font-bold text-rose-950">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-rose-800">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}
