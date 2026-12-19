import { useState } from 'react';
import { Activity, CheckCircle2, RotateCcw, Shield } from 'lucide-react';
import { AuthGate } from '../components/AuthGate';
import { envConfig } from '../config/env';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../components/States';
import { useStudy } from '../context/StudyContext';
import { apiRequest } from '../lib/apiClient';

interface BackendHealthResponse {
  status: string;
  persistenceMode: string;
  ai: {
    sourceProvider: string;
    fastProvider: string;
    enableFallback: boolean;
    providers: Record<string, { configured: boolean; defaultModel: string }>;
  };
}

export function SettingsPage() {
  const { preferences, updatePreferences, resetDemoData, backendConnected } =
    useStudy();

  const [resetNotice, setResetNotice] = useState(false);
  const [statePreview, setStatePreview] = useState<
    'none' | 'loading' | 'empty' | 'error'
  >('none');

  // Backend health inspection
  const [health, setHealth] = useState<BackendHealthResponse | null>(null);
  const [healthErr, setHealthErr] = useState<string | null>(null);

  const handleReset = () => {
    resetDemoData();
    setResetNotice(true);
    window.setTimeout(() => setResetNotice(false), 3000);
  };

  const handleCheckBackendHealth = async () => {
    setHealthErr(null);
    try {
      const data = await apiRequest<BackendHealthResponse>('/api/health');
      setHealth(data);
    } catch (err) {
      setHealthErr(
        err instanceof Error
          ? err.message
          : 'Backend API server is not reachable.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Preferences"
        title="Settings & Environment Config"
        description="Configure study targets, authentication, backend persistence health, and safe client-side flags. API keys remain strictly on the Express server."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Study Preferences */}
        <section className="study-card space-y-4 p-6">
          <h2 className="text-base font-bold text-[#141B29]">
            Exam & Practice Settings
          </h2>

          <label className="block text-xs font-semibold text-[#525C6E]">
            Target Exam Track
            <input
              type="text"
              value={preferences.targetExam}
              onChange={(e) =>
                updatePreferences({ targetExam: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>

          <label className="block text-xs font-semibold text-[#525C6E]">
            Daily Question Goal
            <input
              type="number"
              min={5}
              max={200}
              value={preferences.dailyGoalQuestions}
              onChange={(e) =>
                updatePreferences({
                  dailyGoalQuestions: Math.max(1, Number(e.target.value) || 15),
                })
              }
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-4 py-3 text-sm font-medium text-[#141B29]">
            <span>Apply negative marking (-1) in Practice & Mock Tests</span>
            <input
              type="checkbox"
              checked={preferences.negativeMarkingEnabled}
              onChange={(e) =>
                updatePreferences({
                  negativeMarkingEnabled: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#D95D39]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-4 py-3 text-sm font-medium text-[#141B29]">
            <span>Show Demonstration Mode notice banner</span>
            <input
              type="checkbox"
              checked={preferences.showDemoBanner}
              onChange={(e) =>
                updatePreferences({ showDemoBanner: e.target.checked })
              }
              className="h-4 w-4 accent-[#D95D39]"
            />
          </label>

          <div className="border-t border-[#EFEAE0] pt-4">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D95D39]/40 bg-[#D95D39]/10 px-4 py-2 text-xs font-bold text-[#B84422] hover:bg-[#D95D39]/15"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset All Demo Data</span>
            </button>

            {resetNotice && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#13795B]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Demonstration questions, mistakes, and attempts restored.</span>
              </p>
            )}
          </div>
        </section>

        {/* Auth & Backend Status */}
        <section className="study-card space-y-4 p-6">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#13795B]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141B29]">
              Authentication & Backend Security
            </h2>
          </div>

          <dl className="divide-y divide-[#EFEAE0] rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] text-xs">
            <div className="flex justify-between px-4 py-2.5">
              <dt className="font-mono font-semibold text-[#525C6E]">VITE_DATA_MODE</dt>
              <dd className="font-mono font-bold text-[#13795B]">{envConfig.dataMode}</dd>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <dt className="font-mono font-semibold text-[#525C6E]">Supabase Auth</dt>
              <dd className="font-mono text-[#141B29]">
                {envConfig.hasSupabaseAuth ? 'Configured' : 'Local Demo Mode'}
              </dd>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <dt className="font-mono font-semibold text-[#525C6E]">Express API</dt>
              <dd className="font-mono text-[#141B29]">
                {backendConnected ? 'Reachable (/api)' : 'Standalone Client'}
              </dd>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <dt className="font-mono font-semibold text-[#525C6E]">AI API Keys</dt>
              <dd className="font-mono text-[#13795B]">Server-Side Only</dd>
            </div>
          </dl>

          <AuthGate />

          <div className="space-y-2 border-t border-[#EFEAE0] pt-3">
            <button
              type="button"
              onClick={handleCheckBackendHealth}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] hover:bg-[#FAF8F4]"
            >
              <Activity className="h-4 w-4 text-[#2B59C3]" aria-hidden="true" />
              <span>Check Backend Health (/api/health)</span>
            </button>
            {health && (
              <pre className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3 font-mono text-[11px] text-[#141B29] overflow-x-auto">
                {JSON.stringify(health, null, 2)}
              </pre>
            )}
            {healthErr && <p className="text-xs text-rose-700">{healthErr}</p>}
          </div>
        </section>
      </div>

      {/* Accessible UI State Inspector */}
      <section className="study-card space-y-4 p-6" aria-label="Accessible UI state previews">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#141B29]">
              Accessible Loading, Empty & Error State Check
            </h2>
            <p className="text-xs text-[#525C6E]">
              Inspect reusable feedback states used across ExamMastery
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['none', 'loading', 'empty', 'error'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setStatePreview(mode)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold capitalize ${
                  statePreview === mode
                    ? 'border-[#141B29] bg-[#141B29] text-white'
                    : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                }`}
              >
                {mode === 'none' ? 'Hide Preview' : mode}
              </button>
            ))}
          </div>
        </div>

        {statePreview === 'loading' && <LoadingState />}
        {statePreview === 'empty' && (
          <EmptyState
            title="Preview Empty State"
            description="Shown when no filtered questions, sources, or mistakes match your criteria."
            actionLabel="Reset Preview"
            onAction={() => setStatePreview('none')}
          />
        )}
        {statePreview === 'error' && (
          <ErrorState
            title="Preview Error State"
            description="Shown safely when an optional external service fails or lacks credentials."
            onRetry={() => setStatePreview('none')}
            retryLabel="Dismiss Preview"
          />
        )}
      </section>
    </div>
  );
}
