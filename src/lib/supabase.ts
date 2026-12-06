import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseCredentials } from '@/types/game';

/**
 * Retrieves Supabase configuration credentials from LocalStorage or environment variables.
 */
export function getSupabaseCredentials(): SupabaseCredentials {
  const customUrl = localStorage.getItem('PW_SUPABASE_URL');
  const customKey = localStorage.getItem('PW_SUPABASE_KEY');

  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  const url = (customUrl || envUrl || '').trim();
  const key = (customKey || envKey || '').trim();

  let isUrlValid = false;
  if (url) {
    try {
      const parsed = new URL(url);
      isUrlValid = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      isUrlValid = false;
    }
  }

  return {
    url,
    key,
    isConfigured: Boolean(isUrlValid && key)
  };
}

/**
 * Saves custom Supabase credentials to LocalStorage and triggers a reload.
 */
export function saveSupabaseCredentials(url: string, key: string): void {
  if (url) localStorage.setItem('PW_SUPABASE_URL', url.trim());
  else localStorage.removeItem('PW_SUPABASE_URL');

  if (key) localStorage.setItem('PW_SUPABASE_KEY', key.trim());
  else localStorage.removeItem('PW_SUPABASE_KEY');

  window.location.reload();
}

let supabaseInstance: SupabaseClient | null = null;

/**
 * Returns the singleton Supabase client instance if configured.
 */
export function getSupabase(): SupabaseClient | null {
  const { url, key, isConfigured } = getSupabaseCredentials();

  if (!isConfigured) {
    return null;
  }

  if (!supabaseInstance) {
    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }

  return supabaseInstance;
}

export interface SupabaseTestResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

/**
 * Tests connectivity against a Supabase project URL and anon key without mutating saved state.
 */
export async function testSupabaseConnection(url: string, key: string): Promise<SupabaseTestResult> {
  const cleanUrl = url.trim();
  const cleanKey = key.trim();

  let isUrlValid = false;
  if (cleanUrl) {
    try {
      const parsed = new URL(cleanUrl);
      isUrlValid = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      isUrlValid = false;
    }
  }

  if (!isUrlValid || !cleanKey) {
    return { ok: false, latencyMs: 0, error: 'Invalid URL or API key' };
  }

  const start = performance.now();
  try {
    const client = createClient(cleanUrl, cleanKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    const { error } = await client.from('rooms').select('id', { head: true }).limit(1);
    const latencyMs = Math.round(performance.now() - start);
    if (error) {
      return { ok: false, latencyMs, error: error.message };
    }
    return { ok: true, latencyMs };
  } catch (err: unknown) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      ok: false,
      latencyMs,
      error: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}
