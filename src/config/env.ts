export interface AppEnvConfig {
  appName: string;
  appTagline: string;
  dataMode: 'demo' | 'api';
  apiBaseUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  hasSupabaseAuth: boolean;
  enableDemoBanner: boolean;
  defaultExamTarget: string;
}

export function getEnvConfig(): AppEnvConfig {
  const rawMode = import.meta.env.VITE_DATA_MODE;
  const rawBanner = import.meta.env.VITE_ENABLE_DEMO_BANNER;
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const hasSupabaseAuth = Boolean(supabaseUrl && supabaseAnonKey);

  const dataMode: 'demo' | 'api' =
    rawMode === 'api' || hasSupabaseAuth ? 'api' : 'demo';

  return {
    appName: import.meta.env.VITE_APP_NAME || 'ExamMastery',
    appTagline:
      import.meta.env.VITE_APP_TAGLINE ||
      'Practise, Diagnose Mark Loss, and Revise Mistakes',
    dataMode,
    apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, ''),
    supabaseUrl,
    supabaseAnonKey,
    hasSupabaseAuth,
    enableDemoBanner: rawBanner !== 'false',
    defaultExamTarget:
      import.meta.env.VITE_DEFAULT_EXAM_TARGET || 'STEM Entrance & Mastery Prep',
  };
}

export const envConfig = getEnvConfig();
