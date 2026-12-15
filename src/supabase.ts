import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://hiaxhimwqfxilfbgleyr.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpYXhoaW13cWZ4aWxmYmdsZXlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NTk3NjksImV4cCI6MjExMTUzNTc2OX0.zpKstej5FpIU7g762D6j_5rjg0eKqOH8Cim7SzwG-Bo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  realtime: {
    heartbeatIntervalMs: 25000,
    timeout: 30000,
    reconnectAfterMs: (tries: number) => {
      const delays = [1000, 2000, 5000, 10000];
      return delays[tries - 1] ?? 15000;
    },
    params: {
      eventsPerSecond: 20,
    },
  },
});

export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const obj = error as Record<string, unknown>;
  const code = String(obj.code || '').trim();
  const msg = String(obj.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

// Test Supabase connection on startup across all core tables and log any error explicitly without hiding
export async function testSupabaseConnection() {
  try {
    console.log('[Supabase] Testing direct database connection (no local cache) to:', SUPABASE_URL);
    const tables = ['users', 'tribes', 'tribe_members', 'chats', 'harbor_events'] as const;
    const results = await Promise.all(
      tables.map(async (table) => {
        const { data, error } = await supabase.from(table).select('*').limit(1);
        if (error) {
          if (table === 'tribe_members' && isMissingTableError(error)) {
            console.warn('[Supabase Connection Warning - tribe_members]: Table public.tribe_members does not exist yet in Supabase.', error);
          } else if (isTransientNetworkError(error)) {
            console.warn(`[Supabase Connection Network Warning - ${table}]:`, error);
          } else {
            console.error(`[Supabase Connection Error - ${table}]:`, JSON.stringify(error, null, 2), error);
          }
        }
        return { table, ok: !error, sampleCount: data?.length ?? 0 };
      })
    );
    const allOk = results.every((r) => r.ok);
    if (allOk) {
      console.log('[Supabase Connection Success!]: Connected directly to users, tribes, tribe_members, chats, and harbor_events.');
    }
  } catch (err) {
    if (isTransientNetworkError(err)) {
      console.warn('[Supabase Connection Network Warning]:', err);
    } else {
      console.error('[Supabase Connection Exception]:', err);
    }
  }
}

testSupabaseConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SupabaseErrorInfo {
  error: string;
  operationType: OperationType;
  table: string | null;
}

export function extractSupabaseErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object') {
    const obj = error as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message) {
      const code = typeof obj.code === 'string' ? ` (${obj.code})` : '';
      const hint = typeof obj.hint === 'string' && obj.hint ? ` — ${obj.hint}` : '';
      const details = typeof obj.details === 'string' && obj.details ? ` — ${obj.details}` : '';
      return `${obj.message}${code}${details}${hint}`;
    }
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error);
}

export function isTransientNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = extractSupabaseErrorMessage(error).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network error') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('the operation was aborted') ||
    msg.includes('aborterror') ||
    msg.includes('err_connection') ||
    msg.includes('err_internet_disconnected') ||
    msg.includes('connection refused') ||
    msg.includes('connection reset') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('timed out')
  );
}

export function handleSupabaseError(error: unknown, operationType: OperationType, table: string | null): SupabaseErrorInfo {
  const errInfo: SupabaseErrorInfo = {
    error: extractSupabaseErrorMessage(error),
    operationType,
    table,
  };
  if (isTransientNetworkError(error)) {
    console.warn('[Supabase Network Warning (transient/offline)]:', JSON.stringify(errInfo, null, 2));
  } else {
    console.error('[Supabase Database Error]:', JSON.stringify(errInfo, null, 2), error);
  }
  return errInfo;
}
