import { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { useOptionalAuth } from '../context/AuthContext';

interface AuthGateProps {
  compact?: boolean;
  title?: string;
  description?: string;
}

export function AuthGate({
  compact = false,
  title = 'Sign in with Supabase Auth',
  description = 'Authenticate to sync uploaded PDFs, AI-generated study packs, and mistake diagnostics to your personal account.',
}: AuthGateProps) {
  const auth = useOptionalAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);

  if (!auth?.isSupabaseConfigured) {
    return null;
  }

  if (auth.loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-4 py-3 text-xs text-[#525C6E]"
      >
        Checking authentication session…
      </div>
    );
  }

  if (auth.user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#13795B]/30 bg-[#13795B]/8 px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-[#13795B]" aria-hidden="true" />
          <span className="font-semibold text-[#141B29]">
            Signed in as {auth.user.email}
          </span>
        </div>
        <button
          type="button"
          onClick={() => auth.signOut()}
          className="inline-flex items-center gap-1 rounded-lg bg-[#141B29] px-3 py-1.5 font-bold text-white hover:bg-[#232D42]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    );
  }

  const handleSubmit = async (mode: 'signin' | 'signup') => {
    setAuthMsg(null);
    setAuthErr(null);
    if (!email.trim() || !password) {
      setAuthErr('Enter both your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await auth.signIn(email.trim(), password);
        setAuthMsg('Signed in with Supabase Authentication.');
        setPassword('');
      } else {
        const res = await auth.signUp(email.trim(), password);
        setAuthMsg(
          res.needsConfirmation
            ? 'Check your email to confirm your Supabase account.'
            : 'Account created and signed in.'
        );
        setPassword('');
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`space-y-3 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <div className="flex items-start gap-2">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#2B59C3]"
          aria-hidden="true"
        />
        <div>
          <div className="text-xs font-bold text-[#141B29]">{title}</div>
          {!compact && (
            <p className="mt-0.5 text-xs text-[#525C6E]">{description}</p>
          )}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <input
          type="email"
          aria-label="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="student@example.com"
          className="w-full rounded-lg border border-[#E4DFD3] bg-white px-3 py-2 text-xs text-[#141B29]"
        />
        <input
          type="password"
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full rounded-lg border border-[#E4DFD3] bg-white px-3 py-2 text-xs text-[#141B29]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleSubmit('signin')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#141B29] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{submitting ? 'Working…' : 'Sign In'}</span>
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleSubmit('signup')}
          className="rounded-lg border border-[#E4DFD3] bg-white px-3.5 py-2 text-xs font-bold text-[#141B29] disabled:opacity-50"
        >
          Create Account
        </button>
      </div>

      {authMsg && (
        <p role="status" className="text-xs font-semibold text-[#13795B]">
          {authMsg}
        </p>
      )}
      {authErr && (
        <p role="alert" className="text-xs font-semibold text-rose-700">
          {authErr}
        </p>
      )}
    </div>
  );
}
