import { useState } from 'react';
import { Activity, CheckCircle2, LogOut, RotateCcw, Shield, UserCheck } from 'lucide-react';
import { envConfig } from '../config/env';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../components/States';
import { useOptionalAuth } from '../context/AuthContext';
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
  const auth = useOptionalAuth();
  const { preferences, updatePreferences, resetDemoData, backendConnected } =
    useStudy();

  const [resetNotice, setResetNotice] = useState(false);
  const [statePreview, setStatePreview] = useState<
    'none' | 'loading' | 'empty' | 'error'
  >('none');

  // Auth form state (when Supabase is configured)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);

  // Backend health inspection
  const [health, setHealth] = useState<BackendHealthResponse | null>(null);
  const [healthErr, setHealthErr] = useState<string | null>(null);

  const handleReset = () => {
    resetDemoData();
    setResetNotice(true);
    window.setTimeout(() => setResetNotice(false), 3000);
  };

  const handleAuthSubmit = async (mode: 'signin' | 'signup') => {
    if (!auth) return;
    setAuthMsg(null);
    setAuthErr(null);
    try {
      if (mode === 'signin') {
        await auth.signIn(email, password);
        setAuthMsg('Signed in with Supabase Authentication.');
      } else {
        const res = await auth.signUp(email, password);
        setAuthMsg(
          res.needsConfirmation
            ? 'Check your email to confirm your Supabase account.'
            : 'Account created and signed in.'
        );
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Authentication failed.');
    }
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

          {auth?.isSupabaseConfigured ? (
            auth.user ? (
              <div className="flex items-center justify-between rounded-xl border border-[#13795B]/30 bg-[#13795B]/8 px-4 py-3 text-xs">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#13795B]" aria-hidden="true" />
                  <span className="font-semibold text-[#141B29]">
                    Signed in as {auth.user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => auth.signOut()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#141B29] px-3 py-1.5 font-bold text-white"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4">
                <div className="text-xs font-bold text-[#141B29]">
                  Sign in with Supabase Auth
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAuthSubmit('signin')}
                    className="rounded-lg bg-[#141B29] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAuthSubmit('signup')}
                    className="rounded-lg border border-[#E4DFD3] bg-white px-3.5 py-2 text-xs font-bold text-[#141B29]"
                  >
                    Create Account
                  </button>
                </div>
                {authMsg && <p className="text-xs text-[#13795B]">{authMsg}</p>}
                {authErr && <p className="text-xs text-rose-700">{authErr}</p>}
              </div>
            )
          ) : null}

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
