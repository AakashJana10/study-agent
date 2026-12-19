import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { envConfig } from '../config/env';

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!envConfig.hasSupabaseAuth) return null;
  if (!browserClient) {
    browserClient = createClient(
      envConfig.supabaseUrl,
      envConfig.supabaseAnonKey
    );
  }
  return browserClient;
}
