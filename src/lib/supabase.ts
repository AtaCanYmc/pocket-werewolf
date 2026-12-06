import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseCredentials } from '@/types/game';

/**
 * Extracts the Supabase project ref from a URL like https://<ref>.supabase.co.
 */
export function parseProjectRef(url: string): string | null {
  try {
    const host = new URL(url.trim()).hostname;
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Builds a shareable 1-click setup URL that auto-configures Supabase credentials for friends.
 */
export function buildSetupShareUrl(url: string, key: string, roomCode?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('sb_url', url.trim());
  params.set('sb_key', key.trim());
  if (roomCode) params.set('code', roomCode);
  return `${base}?${params.toString()}`;
}

function importCredentialsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const sbUrl = params.get('sb_url')?.trim();
  const sbKey = params.get('sb_key')?.trim();
  if (!sbUrl || !sbKey) return;

  try {
    const parsed = new URL(sbUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      localStorage.setItem('PW_SUPABASE_URL', sbUrl);
      localStorage.setItem('PW_SUPABASE_KEY', sbKey);
    }
  } catch {
    // Ignore invalid URL
  }

  params.delete('sb_url');
  params.delete('sb_key');
  const remaining = params.toString();
  const cleanUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
  window.history.replaceState({}, '', cleanUrl);
}

/**
 * Retrieves Supabase configuration credentials from LocalStorage or environment variables.
 */
export function getSupabaseCredentials(): SupabaseCredentials {
  importCredentialsFromUrl();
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
  schemaMissing?: boolean;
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
      const msg = error.message || '';
      const schemaMissing =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        msg.includes('does not exist') ||
        msg.includes('Could not find the table');
      return { ok: false, latencyMs, schemaMissing, error: msg };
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
