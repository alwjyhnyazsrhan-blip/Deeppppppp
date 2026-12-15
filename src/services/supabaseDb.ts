import {
  supabase,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  OperationType,
  handleSupabaseError,
  extractSupabaseErrorMessage,
  isMissingTableError,
  isTransientNetworkError,
} from '../supabase';
import {
  applyMonsterAttackToState,
  createTribeMonster,
  getTribeLevelFromPower,
  getTribeMaxMembers,
  mergeTribeMonsterStates,
  MonsterAttackWeaponKey,
  normalizeTribeMonster,
  TribeMonsterState,
} from '../utils/tribeProgression';

/**
 * Generates a valid UUID v4 string (compatible with both PostgreSQL `uuid` and `text` columns).
 */
export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function isUuid(str: unknown): boolean {
  if (typeof str !== 'string' || !str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str.trim());
}

export function formatSupabaseError(err: unknown): string {
  return extractSupabaseErrorMessage(err);
}

export function isTransientRealtimeError(err: unknown, status?: string): boolean {
  if (isTransientNetworkError(err)) {
    return true;
  }
  if (status === 'TIMED_OUT' || status === 'CLOSED') {
    if (!err) return true;
  }
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : err && typeof err === 'object' && typeof (err as any).message === 'string'
          ? String((err as any).message)
          : '';
  const lower = msg.toLowerCase();
  if (!lower && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED')) {
    return true;
  }
  return (
    lower.includes('heartbeat') ||
    lower.includes('timeout') ||
    lower.includes('socket closed') ||
    lower.includes('closed') ||
    lower.includes('aborted') ||
    lower.includes('1006') ||
    lower.includes('1001') ||
    lower.includes('1000') ||
    lower.includes('transport failure') ||
    lower.includes('connection lost') ||
    lower.includes('timed_out') ||
    lower.includes('timed out') ||
    lower.includes('channel_error') ||
    lower.includes('realtime channel') ||
    lower.includes('websocket') ||
    lower.includes('network')
  );
}

// Track write timestamps originated by this browser tab per UID so our own Realtime echoes
// do not overwrite in-flight local edits or trigger redundant React re-renders.
const recentOwnUserWriteTimestamps = new Map<string, Set<string>>();

export function markOwnUserWrite(uid: string, updatedAt: string): void {
  if (!uid || !updatedAt) return;
  let set = recentOwnUserWriteTimestamps.get(uid);
  if (!set) {
    set = new Set<string>();
    recentOwnUserWriteTimestamps.set(uid, set);
  }
  set.add(updatedAt);
  setTimeout(() => {
    set?.delete(updatedAt);
    if (set && set.size === 0) {
      recentOwnUserWriteTimestamps.delete(uid);
    }
  }, 15000);
}

export function isOwnUserWriteEcho(uid: string, updatedAt?: string): boolean {
  if (!uid || !updatedAt) return false;
  return Boolean(recentOwnUserWriteTimestamps.get(uid)?.has(updatedAt));
}

export function rowToUserDoc(row: any): Record<string, any> | null {
  if (!row) return null;
  const jsonData = row.data && typeof row.data === 'object' ? { ...row.data } : {};

  const topGold = row.gold !== undefined && row.gold !== null && !isNaN(Number(row.gold)) ? Number(row.gold) : undefined;
  const topGems = row.gems !== undefined && row.gems !== null && !isNaN(Number(row.gems)) ? Number(row.gems) : undefined;
  const topLevel = row.level !== undefined && row.level !== null && !isNaN(Number(row.level)) ? Number(row.level) : undefined;
  const topName = row.name ? String(row.name) : undefined;
  const topAvatar = row.avatar ? String(row.avatar) : undefined;
  const topEmail = row.email ? String(row.email) : undefined;
  const topTribeId = row.tribe_id !== undefined ? row.tribe_id : undefined;

  const gold = topGold !== undefined ? topGold : (typeof jsonData.gold === 'number' && !isNaN(jsonData.gold) ? jsonData.gold : 0);
  const gems = topGems !== undefined ? topGems : (typeof jsonData.gems === 'number' && !isNaN(jsonData.gems) ? jsonData.gems : 0);
  const level = topLevel !== undefined ? topLevel : (typeof jsonData.level === 'number' && !isNaN(jsonData.level) ? jsonData.level : undefined);
  const username = topName !== undefined ? topName : (jsonData.username || jsonData.displayName || jsonData.name || '');
  const avatar = topAvatar !== undefined ? topAvatar : (jsonData.avatar || jsonData.photoURL || '⚓');
  const email = topEmail !== undefined ? topEmail : (jsonData.email || '');
  const tribeId = topTribeId !== undefined ? topTribeId : jsonData.tribeId;

  jsonData.gold = gold;
  jsonData.gems = gems;
  if (level !== undefined) jsonData.level = level;
  if (username) jsonData.username = username;
  if (avatar) jsonData.avatar = avatar;
  if (email) jsonData.email = email;
  if (tribeId !== undefined) jsonData.tribeId = tribeId;

  return {
    ...jsonData,
    id: String(row.id),
    userId: jsonData.userId || String(row.id),
    username,
    email: String(email).toLowerCase().trim(),
    avatar,
    gold,
    gems,
    level,
    tribeId: tribeId || '',
    updatedAt: jsonData.updatedAt || row.updated_at || new Date().toISOString(),
  };
}

export function userDocToRow(uid: string, docData: Record<string, any>): Record<string, any> {
  const nowIso = docData.updatedAt || new Date().toISOString();
  const cleanEmail = String(docData.email || '').toLowerCase().trim();
  const displayName = String(docData.username || docData.displayName || docData.name || 'قبطان').trim();
  const expVal = typeof docData.exp === 'number' ? docData.exp : 0;
  const computedLevel =
    typeof docData.level === 'number' && !isNaN(docData.level)
      ? Math.round(docData.level)
      : Math.max(1, Math.floor(Math.sqrt(Math.max(0, expVal)) / 10) + 1);

  const goldVal = docData.gold !== undefined && docData.gold !== null && !isNaN(Number(docData.gold))
    ? Math.max(0, Math.round(Number(docData.gold)))
    : 500;
  const gemsVal = docData.gems !== undefined && docData.gems !== null && !isNaN(Number(docData.gems))
    ? Math.max(0, Math.round(Number(docData.gems)))
    : 25;

  const normalizedData = {
    ...docData,
    userId: uid,
    email: cleanEmail,
    username: docData.username ?? displayName,
    gold: goldVal,
    gems: gemsVal,
    level: computedLevel,
    updatedAt: nowIso,
  };

  return {
    id: uid,
    name: displayName,
    email: cleanEmail,
    avatar: String(docData.avatar || docData.photoURL || '⚓'),
    gold: goldVal,
    gems: gemsVal,
    level: computedLevel,
    tribe_id: docData.tribeId ? String(docData.tribeId) : null,
    fcm_token: docData.fcmToken || docData.fcm_token || null,
    last_active_at: docData.lastActiveAt || docData.last_active_at || nowIso,
    data: normalizedData,
    updated_at: nowIso,
  };
}

export async function withNetworkRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  delayMs = 350
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt++;
      if (attempt > maxRetries || !isTransientNetworkError(err)) {
        throw err;
      }
      await new Promise((res) => setTimeout(res, delayMs * attempt));
    }
  }
}

export async function getUserDoc(uid: string): Promise<Record<string, any> | null> {
  if (!uid) return null;
  try {
    const res = await withNetworkRetry(async () => {
      const q = await supabase.from('users').select('*').eq('id', uid).maybeSingle();
      if (q.error) throw q.error;
      return q.data;
    });
    const doc = rowToUserDoc(res);
    if (doc && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(`local_user_backup_${uid}`, JSON.stringify(doc));
      } catch {}
    }
    return doc;
  } catch (error) {
    if (isTransientNetworkError(error) && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(`local_user_backup_${uid}`);
        if (raw) {
          const cached = JSON.parse(raw);
          if (cached && typeof cached === 'object') {
            console.warn(`[Supabase getUserDoc]: Serving local cached user profile for ${uid} during offline/network error.`);
            return cached;
          }
        }
      } catch {}
    }
    handleSupabaseError(error, OperationType.GET, 'users');
    throw error;
  }
}

export async function findUsersByEmail(email: string, max = 10): Promise<Record<string, any>[]> {
  const cleanEmail = String(email || '').toLowerCase().trim();
  if (!cleanEmail) return [];

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', cleanEmail)
    .limit(max);

  if (error) {
    handleSupabaseError(error, OperationType.LIST, 'users');
    throw error;
  }

  let rows = data || [];
  if (rows.length === 0) {
    const { data: jsonRows, error: jsonErr } = await supabase
      .from('users')
      .select('*')
      .filter('data->>email', 'eq', cleanEmail)
      .limit(max);
    if (jsonErr) {
      handleSupabaseError(jsonErr, OperationType.LIST, 'users');
    } else if (Array.isArray(jsonRows)) {
      rows = jsonRows;
    }
  }

  return rows.map((r) => rowToUserDoc(r)).filter(Boolean) as Record<string, any>[];
}

export async function findUsersByUsername(username: string, max = 5): Promise<Record<string, any>[]> {
  const cleanName = String(username || '').trim();
  if (!cleanName) return [];

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('name', cleanName)
    .limit(max);

  if (error) {
    handleSupabaseError(error, OperationType.LIST, 'users');
    throw error;
  }

  let rows = data || [];
  if (rows.length === 0) {
    const { data: jsonRows, error: jsonErr } = await supabase
      .from('users')
      .select('*')
      .filter('data->>username', 'eq', cleanName)
      .limit(max);
    if (jsonErr) {
      handleSupabaseError(jsonErr, OperationType.LIST, 'users');
    } else if (Array.isArray(jsonRows)) {
      rows = jsonRows;
    }
  }

  return rows.map((r) => rowToUserDoc(r)).filter(Boolean) as Record<string, any>[];
}

export async function listAllUsers(): Promise<Record<string, any>[]> {
  try {
    const data = await withNetworkRetry(
      async () => {
        const res = await supabase
          .from('users')
          .select('*')
          .order('gold', { ascending: false });
        if (res.error) throw res.error;
        return res.data;
      },
      2,
      400
    );
    return (data || []).map((r) => rowToUserDoc(r)).filter(Boolean) as Record<string, any>[];
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'users');
    throw error;
  }
}

/**
 * Merges `patch` into the existing `users` row in Supabase (preserving nested JSONB fields,
 * session metadata, and fulfilledPaymentIds unless explicitly overridden) and writes the updated row.
 */
export async function upsertUserDoc(
  uid: string,
  patch: Record<string, any>,
  options?: {
    fullPayload?: boolean;
    increments?: Record<string, number>;
    skipReadIfAbsent?: boolean;
    mustExist?: boolean;
  }
): Promise<Record<string, any>> {
  if (!uid) throw new Error('Missing uid for upsertUserDoc');

  let existingDoc: Record<string, any> = {};
  if (!options?.skipReadIfAbsent) {
    let existingRow: any = null;
    let readErr: any = null;

    try {
      const res = await withNetworkRetry(async () => {
        const q = await supabase.from('users').select('*').eq('id', uid).maybeSingle();
        if (q.error) throw q.error;
        return q.data;
      });
      existingRow = res;
    } catch (err) {
      readErr = err;
    }

    if (readErr) {
      if (isTransientNetworkError(readErr) && typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem(`local_user_backup_${uid}`);
          if (raw) {
            existingDoc = JSON.parse(raw) || {};
          }
        } catch {}
      }
      if (Object.keys(existingDoc).length === 0) {
        handleSupabaseError(readErr, OperationType.GET, 'users');
        throw readErr;
      }
    } else if (existingRow) {
      existingDoc = rowToUserDoc(existingRow) || {};
    } else if (options?.mustExist) {
      throw new Error(`[Supabase upsertUserDoc] Row for user ${uid} does not exist in public.users.`);
    }
  }

  const nowIso = patch.updatedAt || new Date().toISOString();
  const merged: Record<string, any> = {
    ...existingDoc,
    ...patch,
    userId: uid,
    updatedAt: nowIso,
  };

  if (options?.increments) {
    for (const [field, delta] of Object.entries(options.increments)) {
      const base = typeof existingDoc[field] === 'number' ? existingDoc[field] : 0;
      const nextVal = base + delta;
      merged[field] = field === 'gold' || field === 'gems' || field === 'redGems' ? Math.max(0, nextVal) : nextVal;
    }
  }

  markOwnUserWrite(uid, nowIso);
  const row = userDocToRow(uid, merged);

  let savedRow: any = null;
  let writeErr: any = null;

  try {
    const res = await withNetworkRetry(async () => {
      const q = await supabase.from('users').upsert(row, { onConflict: 'id' }).select('*').single();
      if (q.error) throw q.error;
      return q.data;
    });
    savedRow = res;
  } catch (err) {
    writeErr = err;
  }

  if (writeErr) {
    handleSupabaseError(writeErr, OperationType.WRITE, 'users');
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`local_user_backup_${uid}`, JSON.stringify(merged));
      }
    } catch {}
    throw writeErr;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`local_user_backup_${uid}`, JSON.stringify(merged));
    }
  } catch {}

  return rowToUserDoc(savedRow) || merged;
}

export function flushUserDocKeepalive(uid: string, docData: Record<string, any>): void {
  if (!uid || typeof fetch !== 'function') return;
  try {
    const nowIso = new Date().toISOString();
    const row = userDocToRow(uid, { ...docData, userId: uid, updatedAt: nowIso });
    const { id: _id, ...patchBody } = row;
    void fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(patchBody),
    }).catch(() => {});
  } catch {
    // Ignore unload flush errors
  }
}

export async function deleteUserDoc(uid: string): Promise<void> {
  if (!uid) return;
  const { error } = await supabase.from('users').delete().eq('id', uid);
  if (error) {
    handleSupabaseError(error, OperationType.DELETE, 'users');
    throw error;
  }
}

export function subscribeToUserDoc(
  uid: string,
  onData: (data: Record<string, any>) => void,
  onError?: (err: any) => void,
  onDelete?: () => void
): () => void {
  if (!uid) return () => {};

  let isMounted = true;
  let hadDisconnect = false;
  const channelName = `user-doc-${uid}-${Math.random().toString(36).slice(2, 8)}`;
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'users',
        filter: `id=eq.${uid}`,
      },
      (payload) => {
        if (!isMounted) return;
        if (payload.eventType === 'DELETE') {
          console.warn(`[Supabase UserDoc Realtime] User doc ${uid} was DELETED from database.`);
          if (onDelete) {
            onDelete();
          }
          return;
        }
        const row = payload.new as any;
        if (!row) return;
        const parsed = rowToUserDoc(row);
        if (!parsed) return;
        if (isOwnUserWriteEcho(uid, parsed.updatedAt)) {
          return;
        }
        onData(parsed);
      }
    )
    .subscribe((status, err) => {
      if (!isMounted) return;
      if (status === 'SUBSCRIBED') {
        if (hadDisconnect) {
          hadDisconnect = false;
          void getUserDoc(uid)
            .then((fresh) => {
              if (!isMounted) return;
              if (!fresh) {
                onDelete?.();
                return;
              }
              if (!isOwnUserWriteEcho(uid, fresh.updatedAt)) {
                onData(fresh);
              }
            })
            .catch((resyncErr) => {
              console.debug('[Supabase UserDoc Resync Info]:', resyncErr);
            });
        }
        return;
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        hadDisconnect = true;
        console.debug(`[Supabase UserDoc Realtime Info] Status: ${status}`, err);
        if (!isTransientRealtimeError(err, status) && onError) {
          onError(err || new Error(`UserDoc realtime ${status}`));
        }
      }
    });

  return () => {
    isMounted = false;
    supabase.removeChannel(channel);
  };
}

export function subscribeToAllUsers(
  onList: (users: Record<string, any>[]) => void,
  onError?: (err: any) => void,
  onUserDeleted?: (deletedId: string) => void
): () => void {
  let isMounted = true;
  let hadDisconnect = false;
  const usersMap = new Map<string, Record<string, any>>();

  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const emit = () => {
    if (!isMounted) return;
    onList(Array.from(usersMap.values()));
  };

  const loadInitial = async () => {
    try {
      const list = await listAllUsers();
      if (!isMounted) return;
      usersMap.clear();
      list.forEach((u) => {
        usersMap.set(u.id, u);
      });
      emit();
    } catch (err) {
      if (!isMounted) return;
      if (isTransientNetworkError(err) && !retryTimer) {
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (isMounted) void loadInitial();
        }, 4000);
      }
      if (onError) onError(err);
    }
  };

  const handleOnline = () => {
    if (isMounted) void loadInitial();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  void loadInitial();

  const channel = supabase
    .channel(`public-users-feed-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, (payload) => {
      if (!isMounted) return;
      if (payload.eventType === 'DELETE') {
        const oldId = (payload.old as any)?.id;
        if (oldId) {
          usersMap.delete(String(oldId));
          if (onUserDeleted) {
            onUserDeleted(String(oldId));
          }
        }
        emit();
        return;
      }
      const parsed = rowToUserDoc(payload.new);
      if (parsed) {
        usersMap.set(parsed.id, parsed);
        emit();
      }
    })
    .subscribe((status, err) => {
      if (!isMounted) return;
      if (status === 'SUBSCRIBED') {
        if (hadDisconnect) {
          hadDisconnect = false;
          void loadInitial();
        }
        return;
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        hadDisconnect = true;
        console.debug(`[Supabase Users Realtime Info] Status: ${status}`, err);
        if (!isTransientRealtimeError(err, status) && onError) {
          onError(err || new Error(`Users realtime channel ${status}`));
        }
      }
    });

  return () => {
    isMounted = false;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    supabase.removeChannel(channel);
  };
}

// ============================================================================
// TRIBES (public.tribes & public.tribe_members)
// ============================================================================

let warnedMissingTribeMembers = false;

function warnMissingTribeMembersOnce(err: unknown): void {
  if (warnedMissingTribeMembers) return;
  warnedMissingTribeMembers = true;
  console.warn(
    '[Supabase] Table public.tribe_members is not created yet (PGRST205/42P01). Falling back to leader_id from public.tribes until tribe_members is created.',
    err
  );
}

function toDbIdValue(id: unknown): string | number {
  const clean = String(id ?? '').trim();
  if (/^\d+$/.test(clean)) {
    const num = Number(clean);
    if (Number.isSafeInteger(num)) return num;
  }
  return clean;
}

let tribesSupportsDataColumn = true;
let tribesSupportsUpdatedAtColumn = true;
const tribeOpQueues = new Map<string, Promise<unknown>>();

function runSerializedTribeOp<T>(tribeId: string, fn: () => Promise<T>): Promise<T> {
  const cleanTid = String(tribeId || '').trim() || '__global__';
  const prev = tribeOpQueues.get(cleanTid) || Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  tribeOpQueues.set(cleanTid, next);
  void next.finally(() => {
    if (tribeOpQueues.get(cleanTid) === next) {
      tribeOpQueues.delete(cleanTid);
    }
  });
  return next;
}

function isMissingTribeColumnError(err: any, columnName: string): boolean {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  const col = columnName.toLowerCase();
  if (code === 'PGRST204' || code === '42703') {
    return msg.includes(col) || msg.includes('schema cache') || msg.includes('does not exist');
  }
  return msg.includes(col) && (msg.includes('schema cache') || msg.includes('does not exist'));
}

function isMonsterCreatedAtCompatible(monsterCreatedAt: unknown, tribeCreatedAt: unknown): boolean {
  if (!monsterCreatedAt || !tribeCreatedAt) return true;
  const mMs = new Date(String(monsterCreatedAt)).getTime();
  const tMs = new Date(String(tribeCreatedAt)).getTime();
  if (!Number.isFinite(mMs) || !Number.isFinite(tMs)) return true;
  return Math.abs(mMs - tMs) <= 15_000;
}

function extractTribeExtraData(obj: Record<string, any>, fallbackCreatedAt?: string): Record<string, any> {
  const extra: Record<string, any> = {};
  if (obj.emblem !== undefined) extra.emblem = String(obj.emblem || '🏴‍☠️').trim() || '🏴‍☠️';
  if (obj.description !== undefined) extra.description = String(obj.description || '').trim();
  if (obj.statement !== undefined) extra.statement = String(obj.statement || '').trim();
  if (obj.donations !== undefined) extra.donations = Math.max(0, Number(obj.donations) || 0);
  if (obj.lastUpdated !== undefined) extra.lastUpdated = String(obj.lastUpdated);
  if (obj.lastTribeMonsterRaidAt !== undefined) {
    extra.lastTribeMonsterRaidAt = Math.max(0, Number(obj.lastTribeMonsterRaidAt) || 0);
  }
  if (obj.lastTribeMonsterRaidLeader !== undefined) {
    extra.lastTribeMonsterRaidLeader = String(obj.lastTribeMonsterRaidLeader || '').trim();
  }
  if (obj.activeTribeMonsterRaidId !== undefined) {
    extra.activeTribeMonsterRaidId = String(obj.activeTribeMonsterRaidId || '').trim();
  }
  if (obj.lastTribeMonsterLockReason !== undefined) {
    extra.lastTribeMonsterLockReason = String(obj.lastTribeMonsterLockReason || '').trim();
  }
  if (obj.monster !== undefined && obj.monster !== null) {
    extra.monster = normalizeTribeMonster(obj.monster);
    const resolvedCreatedAt = obj.monsterCreatedAt || obj.createdAt || obj.created_at || fallbackCreatedAt;
    if (resolvedCreatedAt) {
      extra.monsterCreatedAt = String(resolvedCreatedAt);
    }
  } else if (obj.monsterCreatedAt !== undefined) {
    extra.monsterCreatedAt = String(obj.monsterCreatedAt);
  }
  return extra;
}

export function rowToTribe(row: any, membersFromDb?: string[]): Record<string, any> | null {
  if (!row || row.id === undefined || row.id === null) return null;
  const level = Math.max(1, Number(row.level) || 1);
  const power = Math.max(0, Number(row.power) || 0);
  const maxMembers = Math.max(1, Number(row.max_members) || Math.max(10, level * 5));
  const members = Array.isArray(membersFromDb) ? membersFromDb : [];
  const jsonData = row.data && typeof row.data === 'object' ? row.data : {};

  const createdAt = row.created_at || jsonData.createdAt || new Date().toISOString();
  const lastUpdated = jsonData.lastUpdated || row.updated_at || createdAt;
  const emblem = String(jsonData.emblem || row.emblem || '🏴‍☠️').trim() || '🏴‍☠️';
  const description = String(jsonData.description ?? row.description ?? '').trim();
  const statement = String(jsonData.statement ?? row.statement ?? '').trim();
  const donations = Number(jsonData.donations ?? row.donations ?? 0) || 0;

  const rawRowMonster =
    jsonData.monster && isMonsterCreatedAtCompatible(jsonData.monsterCreatedAt, createdAt)
      ? jsonData.monster
      : row.monster || undefined;

  const result: Record<string, any> = {
    id: String(row.id),
    name: String(row.name || '').trim(),
    leaderId: String(row.leader_id || '').trim(),
    leaderName: String(row.leader_name || '').trim(),
    level,
    power,
    maxMembers,
    members,
    membersCount: members.length,
    createdAt,
    lastUpdated,
    emblem,
    description,
    statement,
    donations,
    monster: normalizeTribeMonster(rawRowMonster),
  };

  const raidAt = Number(jsonData.lastTribeMonsterRaidAt || 0) || 0;
  if (raidAt > 0) result.lastTribeMonsterRaidAt = raidAt;
  if (jsonData.lastTribeMonsterRaidLeader) {
    result.lastTribeMonsterRaidLeader = String(jsonData.lastTribeMonsterRaidLeader).trim();
  }
  if (jsonData.activeTribeMonsterRaidId) {
    result.activeTribeMonsterRaidId = String(jsonData.activeTribeMonsterRaidId).trim();
  }
  if (jsonData.lastTribeMonsterLockReason) {
    result.lastTribeMonsterLockReason = String(jsonData.lastTribeMonsterLockReason).trim();
  }

  return result;
}

export function tribeToRow(tribeObj: Record<string, any>, includeId: boolean = false): Record<string, any> {
  const level = Math.max(1, Number(tribeObj.level) || 1);
  const power = Math.max(0, Number(tribeObj.power) || 0);
  const maxMembers = Math.max(1, Number(tribeObj.maxMembers || tribeObj.max_members) || 10);
  const createdAt = tribeObj.createdAt || tribeObj.created_at || new Date().toISOString();
  const nowIso = new Date().toISOString();

  const row: Record<string, any> = {
    name: String(tribeObj.name || '').trim(),
    leader_id: String(tribeObj.leaderId || tribeObj.leader_id || '').trim(),
    leader_name: String(tribeObj.leaderName || tribeObj.leader_name || '').trim(),
    level,
    power,
    max_members: maxMembers,
    created_at: createdAt,
  };

  if (tribesSupportsDataColumn) {
    const existingData = tribeObj.data && typeof tribeObj.data === 'object' ? { ...tribeObj.data } : {};
    row.data = {
      ...existingData,
      emblem: String(tribeObj.emblem || existingData.emblem || '🏴‍☠️').trim() || '🏴‍☠️',
      description: String(tribeObj.description ?? existingData.description ?? '').trim(),
      statement: String(tribeObj.statement ?? existingData.statement ?? '').trim(),
      donations: Math.max(power, Number(tribeObj.donations ?? existingData.donations ?? power) || 0),
      lastUpdated: String(tribeObj.lastUpdated || existingData.lastUpdated || nowIso),
      ...extractTribeExtraData(tribeObj, createdAt),
    };
  }
  if (tribesSupportsUpdatedAtColumn) {
    row.updated_at = nowIso;
  }

  if (includeId && tribeObj.id !== undefined && tribeObj.id !== null && String(tribeObj.id).trim() !== '') {
    row.id = toDbIdValue(tribeObj.id);
  }

  return row;
}

export async function addTribeMemberInDb(
  tribeId: string,
  userId: string,
  role: string = 'member',
  options?: { skipExistingCheck?: boolean }
): Promise<void> {
  const cleanTid = String(tribeId || '').trim();
  const cleanUid = String(userId || '').trim();
  if (!cleanTid) {
    throw new Error('معرف القبيلة (tribe_id) مطلوب للإضافة في tribe_members.');
  }
  if (!cleanUid) {
    throw new Error('معرف اللاعب المسجل (user_id) مطلوب للإضافة في tribe_members.');
  }

  const dbTid = toDbIdValue(cleanTid);

  if (!options?.skipExistingCheck) {
    const { data: existing, error: checkErr } = await supabase
      .from('tribe_members')
      .select('id, role')
      .eq('tribe_id', dbTid)
      .eq('user_id', cleanUid)
      .maybeSingle();

    if (checkErr) {
      if (isMissingTableError(checkErr)) {
        warnMissingTribeMembersOnce(checkErr);
        throw checkErr;
      }
      if (checkErr.code === '22P02' && String(checkErr.message || '').toLowerCase().includes('uuid')) {
        throw new Error(
          `نوع عمود tribe_id في جدول public.tribe_members هو uuid بينما id في public.tribes هو bigint (${cleanTid}). يرجى تعديل tribe_id إلى bigint في Supabase SQL Editor.`
        );
      }
      handleSupabaseError(checkErr, OperationType.GET, 'tribe_members');
      throw checkErr;
    }

    if (existing?.id !== undefined && existing?.id !== null) {
      if (existing.role !== role) {
        const { error: updErr } = await supabase
          .from('tribe_members')
          .update({ role })
          .eq('id', existing.id);
        if (updErr) {
          handleSupabaseError(updErr, OperationType.UPDATE, 'tribe_members');
          throw updErr;
        }
      }
      return;
    }
  }

  const baseRow = {
    tribe_id: dbTid,
    user_id: cleanUid,
    role,
    joined_at: new Date().toISOString(),
  };

  let { error: insertErr } = await supabase
    .from('tribe_members')
    .insert(baseRow);

  if (insertErr && insertErr.code === '23502' && String(insertErr.message || '').toLowerCase().includes('id')) {
    const retryRes = await supabase
      .from('tribe_members')
      .insert({ ...baseRow, id: Date.now() });
    insertErr = retryRes.error;
  }

  if (insertErr) {
    if (insertErr.code === '22P02' && String(insertErr.message || '').toLowerCase().includes('uuid')) {
      throw new Error(
        `نوع عمود tribe_id في جدول public.tribe_members هو uuid بينما id في public.tribes هو bigint (${cleanTid}). يرجى تعديل tribe_id إلى bigint في Supabase SQL Editor.`
      );
    }
    handleSupabaseError(insertErr, OperationType.CREATE, 'tribe_members');
    throw insertErr;
  }
}

export async function removeTribeMemberInDb(tribeId: string, userId: string): Promise<void> {
  const cleanTid = String(tribeId || '').trim();
  const cleanUid = String(userId || '').trim();
  if (!cleanTid || !cleanUid) return;

  const { error } = await supabase
    .from('tribe_members')
    .delete()
    .eq('tribe_id', toDbIdValue(cleanTid))
    .eq('user_id', cleanUid);

  if (error) {
    if (isMissingTableError(error)) {
      warnMissingTribeMembersOnce(error);
      return;
    }
    if (error.code === '22P02') return;
    handleSupabaseError(error, OperationType.DELETE, 'tribe_members');
    throw error;
  }
}

export async function transferTribeLeadershipInDb(
  tribeId: string,
  newLeaderId: string,
  newLeaderName: string,
  oldLeaderId?: string
): Promise<Record<string, any> | null> {
  const cleanTid = String(tribeId || '').trim();
  const cleanNewUid = String(newLeaderId || '').trim();
  const cleanOldUid = String(oldLeaderId || '').trim();
  const cleanNewName = String(newLeaderName || '').trim() || 'قبطان';
  if (!cleanTid || !cleanNewUid) {
    throw new Error('معرف القبيلة ومعرف القائد الجديد مطلوبان لنقل القيادة.');
  }

  const updatedTribe = await updateTribeDoc(cleanTid, {
    leaderId: cleanNewUid,
    leaderName: cleanNewName,
    lastUpdated: new Date().toISOString(),
  });

  const dbTid = toDbIdValue(cleanTid);

  if (cleanOldUid && cleanOldUid !== cleanNewUid) {
    const { error: demoteErr } = await supabase
      .from('tribe_members')
      .update({ role: 'member' })
      .eq('tribe_id', dbTid)
      .eq('user_id', cleanOldUid);
    if (demoteErr && !isMissingTableError(demoteErr) && demoteErr.code !== '22P02') {
      handleSupabaseError(demoteErr, OperationType.UPDATE, 'tribe_members');
    }
  }

  try {
    await addTribeMemberInDb(cleanTid, cleanNewUid, 'leader');
  } catch (err: any) {
    if (!isMissingTableError(err)) {
      console.error('[Supabase transferTribeLeadershipInDb Role Sync Error]:', err);
    }
  }

  return updatedTribe;
}

export interface TribeMonsterLockInfo {
  raidAt: number;
  raidLeader?: string;
  raidId?: string;
  lockReason?: string;
}

function isCreatedAtCompatible(stampA?: string, stampB?: string): boolean {
  if (!stampA || !stampB) return true;
  const msA = new Date(String(stampA)).getTime();
  const msB = new Date(String(stampB)).getTime();
  if (!Number.isFinite(msA) || !Number.isFinite(msB)) return true;
  return Math.abs(msA - msB) <= 15_000;
}

function readTribeMonsterLocalCache(tribeId: string): Record<string, any> | null {
  const cleanTid = String(tribeId || '').trim();
  if (!cleanTid || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`tribe_monster_cache_${cleanTid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function cacheTribeMonsterSnapshot(
  tribeId: string,
  monster: any,
  tribeCreatedAt?: string,
  lockInfo?: TribeMonsterLockInfo | null
): void {
  const cleanTid = String(tribeId || '').trim();
  if (!cleanTid || typeof localStorage === 'undefined') return;
  try {
    const prevParsed = readTribeMonsterLocalCache(cleanTid) || {};
    const prevCreatedAt = prevParsed.tribeCreatedAt ? String(prevParsed.tribeCreatedAt) : undefined;
    const resolvedCreatedAt = tribeCreatedAt || prevCreatedAt;
    const sameInstance = !tribeCreatedAt || !prevCreatedAt || isCreatedAtCompatible(tribeCreatedAt, prevCreatedAt);

    let nextMonster = monster ? normalizeTribeMonster(monster) : (sameInstance && prevParsed.monster ? normalizeTribeMonster(prevParsed.monster) : undefined);
    if (nextMonster && sameInstance && prevParsed.monster) {
      nextMonster = mergeTribeMonsterStates(nextMonster, prevParsed.monster);
    }

    const prevLock = sameInstance && prevParsed.lockInfo && typeof prevParsed.lockInfo === 'object' ? prevParsed.lockInfo : null;
    const prevLockAt = Number(prevLock?.raidAt || 0) || 0;
    const nextLockAt = Number(lockInfo?.raidAt || 0) || 0;
    const mergedLock =
      nextLockAt > 0 && nextLockAt >= prevLockAt
        ? {
            raidAt: nextLockAt,
            raidLeader: String(lockInfo?.raidLeader || prevLock?.raidLeader || '').trim(),
            raidId: String(lockInfo?.raidId || prevLock?.raidId || '').trim(),
            lockReason: String(lockInfo?.lockReason || prevLock?.lockReason || '').trim(),
          }
        : prevLock;

    const cachedPayload: Record<string, any> = {
      ...(nextMonster ? { monster: nextMonster } : {}),
      ...(mergedLock ? { lockInfo: mergedLock } : {}),
      cachedAt: Date.now(),
      ...(resolvedCreatedAt ? { tribeCreatedAt: resolvedCreatedAt } : {}),
    };
    localStorage.setItem(`tribe_monster_cache_${cleanTid}`, JSON.stringify(cachedPayload));
  } catch {
    // Ignore storage errors
  }
}

export function cacheTribeLockSnapshot(
  tribeId: string,
  lockInfo: TribeMonsterLockInfo,
  tribeCreatedAt?: string
): void {
  cacheTribeMonsterSnapshot(tribeId, undefined, tribeCreatedAt, lockInfo);
}

export function getCachedTribeLock(tribeId: string, tribeCreatedAt?: string): TribeMonsterLockInfo | null {
  const parsed = readTribeMonsterLocalCache(tribeId);
  if (!parsed || !parsed.lockInfo || typeof parsed.lockInfo !== 'object') return null;
  if (tribeCreatedAt) {
    const tribeMs = new Date(tribeCreatedAt).getTime();
    if (parsed.tribeCreatedAt) {
      if (!isCreatedAtCompatible(parsed.tribeCreatedAt, tribeCreatedAt)) return null;
    } else if (typeof parsed.cachedAt === 'number' && Number.isFinite(tribeMs) && parsed.cachedAt < tribeMs - 60_000) {
      return null;
    } else {
      return null;
    }
  }
  const raidAt = Number(parsed.lockInfo.raidAt || 0) || 0;
  if (raidAt <= 0) return null;
  return {
    raidAt,
    raidLeader: String(parsed.lockInfo.raidLeader || '').trim(),
    raidId: String(parsed.lockInfo.raidId || '').trim(),
    lockReason: String(parsed.lockInfo.lockReason || '').trim(),
  };
}

export async function saveTribeMonsterStateToDb(
  tribeId: string,
  monster: any,
  tribeCreatedAt?: string,
  lockInfo?: TribeMonsterLockInfo | null
): Promise<void> {
  const cleanTid = String(tribeId || '').trim();
  if (!cleanTid || !monster) return;

  const norm = normalizeTribeMonster(monster);
  const nowIso = new Date().toISOString();

  const prevCached = readTribeMonsterLocalCache(cleanTid);
  const resolvedCreatedAt =
    tribeCreatedAt || (prevCached?.tribeCreatedAt ? String(prevCached.tribeCreatedAt) : undefined);

  cacheTribeMonsterSnapshot(cleanTid, norm, resolvedCreatedAt, lockInfo);
  const effectiveLock = lockInfo || getCachedTribeLock(cleanTid, resolvedCreatedAt);

  try {
    const { error } = await supabase.from('harbor_events').upsert({
      id: `tribe_monster_${cleanTid}`,
      type: 'TRIBE_MONSTER_STATE',
      target_id: cleanTid,
      data: {
        monster: norm,
        updatedAt: nowIso,
        ...(resolvedCreatedAt ? { tribeCreatedAt: resolvedCreatedAt } : {}),
        ...(effectiveLock && effectiveLock.raidAt > 0 ? { lockInfo: effectiveLock } : {}),
      },
      created_at: nowIso,
    }, { onConflict: 'id' });
    if (error) {
      handleSupabaseError(error, OperationType.WRITE, 'harbor_events');
    }
  } catch (err) {
    console.error('[Supabase saveTribeMonsterStateToDb Error]:', err);
  }
}

export function flushTribeStateKeepalive(tribeObj: Record<string, any> | null | undefined): void {
  if (!tribeObj || !tribeObj.id || typeof fetch !== 'function') return;
  const cleanTid = String(tribeObj.id).trim();
  if (!cleanTid) return;
  try {
    const nowIso = new Date().toISOString();
    const createdAt = tribeObj.createdAt ? String(tribeObj.createdAt) : undefined;
    const normMonster = tribeObj.monster ? normalizeTribeMonster(tribeObj.monster) : undefined;
    const raidAt = Number(tribeObj.lastTribeMonsterRaidAt || 0) || 0;
    const lockInfo: TribeMonsterLockInfo | null =
      raidAt > 0
        ? {
            raidAt,
            raidLeader: String(tribeObj.lastTribeMonsterRaidLeader || '').trim(),
            raidId: String(tribeObj.activeTribeMonsterRaidId || '').trim(),
            lockReason: String(tribeObj.lastTribeMonsterLockReason || '').trim(),
          }
        : getCachedTribeLock(cleanTid, createdAt);

    if (normMonster) {
      cacheTribeMonsterSnapshot(cleanTid, normMonster, createdAt, lockInfo);
    } else if (lockInfo) {
      cacheTribeLockSnapshot(cleanTid, lockInfo, createdAt);
    }

    const row = tribeToRow(
      {
        ...tribeObj,
        ...(normMonster ? { monster: normMonster } : {}),
        ...(lockInfo && lockInfo.raidAt > 0
          ? {
              lastTribeMonsterRaidAt: lockInfo.raidAt,
              lastTribeMonsterRaidLeader: lockInfo.raidLeader || '',
              activeTribeMonsterRaidId: lockInfo.raidId || '',
              lastTribeMonsterLockReason: lockInfo.lockReason || '',
            }
          : {}),
        lastUpdated: nowIso,
      },
      false
    );
    const { id: _id, created_at: _ca, ...patchBody } = row;
    if (!tribesSupportsDataColumn) delete patchBody.data;
    if (!tribesSupportsUpdatedAtColumn) delete patchBody.updated_at;

    void fetch(`${SUPABASE_URL}/rest/v1/tribes?id=eq.${encodeURIComponent(cleanTid)}`, {
      method: 'PATCH',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(patchBody),
    }).catch(() => {});

    if (normMonster) {
      void fetch(`${SUPABASE_URL}/rest/v1/harbor_events?on_conflict=id`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          id: `tribe_monster_${cleanTid}`,
          type: 'TRIBE_MONSTER_STATE',
          target_id: cleanTid,
          data: {
            monster: normMonster,
            updatedAt: nowIso,
            ...(createdAt ? { tribeCreatedAt: createdAt } : {}),
            ...(lockInfo && lockInfo.raidAt > 0 ? { lockInfo } : {}),
          },
          created_at: nowIso,
        }),
      }).catch(() => {});
    }
  } catch {
    // Ignore unload flush errors
  }
}

export function getCachedTribeMonster(tribeId: string, tribeCreatedAt?: string): any | null {
  const cleanTid = String(tribeId || '').trim();
  if (!cleanTid) return null;
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(`tribe_monster_cache_${cleanTid}`);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object') return null;
      if (parsed.monster) {
        if (tribeCreatedAt) {
          const tribeMs = new Date(tribeCreatedAt).getTime();
          if (parsed.tribeCreatedAt) {
            const cacheTribeMs = new Date(parsed.tribeCreatedAt).getTime();
            if (Number.isFinite(tribeMs) && Number.isFinite(cacheTribeMs)) {
              return Math.abs(cacheTribeMs - tribeMs) <= 15_000 ? parsed.monster : null;
            }
          }
          if (typeof parsed.cachedAt === 'number' && Number.isFinite(tribeMs) && parsed.cachedAt < tribeMs - 60_000) {
            return null;
          }
        }
        return parsed.monster;
      }
      // Legacy un-wrapped cache format: ignore for freshly created tribes to prevent stale inheritance
      if (tribeCreatedAt) {
        const tribeMs = new Date(tribeCreatedAt).getTime();
        if (Number.isFinite(tribeMs) && Date.now() - tribeMs < 86_400_000) {
          return null;
        }
      }
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function isMonsterEventValidForTribe(
  eventRow: { data?: any; created_at?: string } | null | undefined,
  tribeCreatedAt?: string
): boolean {
  if (!eventRow?.data?.monster && !eventRow?.data?.lockInfo) return false;
  if (!tribeCreatedAt) return true;
  const tribeMs = new Date(tribeCreatedAt).getTime();
  if (!Number.isFinite(tribeMs)) return true;

  const evTribeCreatedAt = eventRow.data?.tribeCreatedAt;
  if (evTribeCreatedAt) {
    const evTribeMs = new Date(evTribeCreatedAt).getTime();
    if (Number.isFinite(evTribeMs)) {
      // Explicit tribeCreatedAt stamp is authoritative even if client clock differs from server clock
      return Math.abs(evTribeMs - tribeMs) <= 15_000;
    }
  }
  if (eventRow.created_at) {
    const evMs = new Date(eventRow.created_at).getTime();
    if (Number.isFinite(evMs) && evMs < tribeMs - 60_000) {
      return false;
    }
  }
  return true;
}

function resolveTribeMonsterFromSources(
  row: any,
  eventRow: { data?: any; created_at?: string } | null | undefined,
  tribeId: string
): TribeMonsterState {
  const createdAt = row?.created_at ? String(row.created_at) : undefined;
  const jsonData = row?.data && typeof row.data === 'object' ? row.data : {};
  const rowMonsterValid =
    jsonData.monster && isMonsterCreatedAtCompatible(jsonData.monsterCreatedAt, createdAt)
      ? normalizeTribeMonster(jsonData.monster)
      : row?.monster
      ? normalizeTribeMonster(row.monster)
      : null;

  const eventMonsterValid =
    eventRow?.data?.monster && isMonsterEventValidForTribe(eventRow, createdAt)
      ? normalizeTribeMonster(eventRow.data.monster)
      : null;

  const cachedRaw = getCachedTribeMonster(tribeId, createdAt);
  const cachedMonsterValid = cachedRaw ? normalizeTribeMonster(cachedRaw) : null;

  const candidates = [rowMonsterValid, eventMonsterValid, cachedMonsterValid].filter(Boolean) as TribeMonsterState[];
  if (candidates.length === 0) {
    return createTribeMonster(1, 0);
  }
  return candidates.reduce((acc, cur) => mergeTribeMonsterStates(acc, cur));
}

function resolveTribeLockFromSources(
  row: any,
  eventRow: { data?: any; created_at?: string } | null | undefined,
  tribeId: string
): TribeMonsterLockInfo | null {
  const createdAt = row?.created_at ? String(row.created_at) : undefined;
  const jsonData = row?.data && typeof row.data === 'object' ? row.data : {};
  const rowLockAt = Number(jsonData.lastTribeMonsterRaidAt || 0) || 0;
  const rowLock: TribeMonsterLockInfo | null =
    rowLockAt > 0
      ? {
          raidAt: rowLockAt,
          raidLeader: String(jsonData.lastTribeMonsterRaidLeader || '').trim(),
          raidId: String(jsonData.activeTribeMonsterRaidId || '').trim(),
          lockReason: String(jsonData.lastTribeMonsterLockReason || '').trim(),
        }
      : null;

  const evLockRaw = eventRow?.data?.lockInfo;
  const evLockAt =
    evLockRaw && typeof evLockRaw === 'object' && isMonsterEventValidForTribe(eventRow, createdAt)
      ? Number(evLockRaw.raidAt || 0) || 0
      : 0;
  const evLock: TribeMonsterLockInfo | null =
    evLockAt > 0
      ? {
          raidAt: evLockAt,
          raidLeader: String(evLockRaw.raidLeader || '').trim(),
          raidId: String(evLockRaw.raidId || '').trim(),
          lockReason: String(evLockRaw.lockReason || '').trim(),
        }
      : null;

  const cachedLock = getCachedTribeLock(tribeId, createdAt);

  const candidates = [rowLock, evLock, cachedLock].filter(
    (c): c is TribeMonsterLockInfo => Boolean(c && c.raidAt > 0)
  );
  if (candidates.length === 0) return null;
  return candidates.reduce((best, cur) => (cur.raidAt > best.raidAt ? cur : best));
}

function applyResolvedTribeMonsterAndLock(
  parsed: Record<string, any> | null,
  row: any,
  eventRow: { data?: any; created_at?: string } | null | undefined,
  tribeId: string
): Record<string, any> | null {
  if (!parsed) return null;
  parsed.monster = resolveTribeMonsterFromSources(row, eventRow, tribeId);
  const resolvedLock = resolveTribeLockFromSources(row, eventRow, tribeId);
  if (resolvedLock && resolvedLock.raidAt > 0) {
    parsed.lastTribeMonsterRaidAt = resolvedLock.raidAt;
    if (resolvedLock.raidLeader) parsed.lastTribeMonsterRaidLeader = resolvedLock.raidLeader;
    if (resolvedLock.raidId) parsed.activeTribeMonsterRaidId = resolvedLock.raidId;
    if (resolvedLock.lockReason) parsed.lastTribeMonsterLockReason = resolvedLock.lockReason;
  }
  return parsed;
}

export async function listTribes(): Promise<Record<string, any>[]> {
  let tribesRes: any;
  let membersRes: any;
  let monstersRes: any;
  try {
    [tribesRes, membersRes, monstersRes] = await withNetworkRetry(
      async () => {
        const results = await Promise.all([
          supabase.from('tribes').select('*'),
          supabase.from('tribe_members').select('*'),
          supabase.from('harbor_events').select('target_id, data, created_at').eq('type', 'TRIBE_MONSTER_STATE'),
        ]);
        if (results[0].error && isTransientNetworkError(results[0].error)) {
          throw results[0].error;
        }
        return results;
      },
      2,
      400
    );
  } catch (err) {
    handleSupabaseError(err, OperationType.LIST, 'tribes');
    throw err;
  }

  if (tribesRes.error) {
    handleSupabaseError(tribesRes.error, OperationType.LIST, 'tribes');
    throw tribesRes.error;
  }

  const membersByTribe = new Map<string, string[]>();
  let useLeaderFallback = false;

  if (membersRes.error) {
    if (isMissingTableError(membersRes.error)) {
      warnMissingTribeMembersOnce(membersRes.error);
      useLeaderFallback = true;
    } else {
      handleSupabaseError(membersRes.error, OperationType.LIST, 'tribe_members');
      throw membersRes.error;
    }
  } else {
    for (const m of membersRes.data || []) {
      const tid = String(m.tribe_id ?? '').trim();
      const uid = String(m.user_id ?? '').trim();
      if (tid && uid) {
        const list = membersByTribe.get(tid) || [];
        if (!list.includes(uid)) list.push(uid);
        membersByTribe.set(tid, list);
      }
    }
  }

  const monsterRowByTribe = new Map<string, any>();
  if (Array.isArray(monstersRes.data)) {
    for (const row of monstersRes.data) {
      const tid = String(row.target_id || '').trim();
      if (tid && row.data?.monster) {
        monsterRowByTribe.set(tid, row);
      }
    }
  }

  const list: Record<string, any>[] = [];
  for (const r of tribesRes.data || []) {
    const tid = String(r.id ?? '').trim();
    if (!tid) continue;
    const fallbackMembers = r.leader_id ? [String(r.leader_id).trim()] : [];
    const members = useLeaderFallback ? fallbackMembers : (membersByTribe.get(tid) || []);
    const parsed = applyResolvedTribeMonsterAndLock(
      rowToTribe(r, members),
      r,
      monsterRowByTribe.get(tid),
      tid
    );
    if (parsed) {
      list.push(parsed);
    }
  }

  return list.sort((a, b) => (b.power || 0) - (a.power || 0));
}

export async function getTribeDoc(tribeId: string): Promise<Record<string, any> | null> {
  const cleanTid = String(tribeId || '').trim();
  if (!cleanTid) return null;

  const dbTid = toDbIdValue(cleanTid);
  const { data, error } = await supabase
    .from('tribes')
    .select('*')
    .eq('id', dbTid)
    .maybeSingle();

  if (error) {
    if (error.code === '22P02') return null;
    handleSupabaseError(error, OperationType.GET, 'tribes');
    throw error;
  }
  if (!data) return null;

  const [memberRowsRes, monsterRes] = await Promise.all([
    supabase
      .from('tribe_members')
      .select('user_id')
      .eq('tribe_id', toDbIdValue(data.id)),
    supabase
      .from('harbor_events')
      .select('data, created_at')
      .eq('id', `tribe_monster_${cleanTid}`)
      .maybeSingle(),
  ]);

  let members: string[] = [];
  if (memberRowsRes.error) {
    if (isMissingTableError(memberRowsRes.error) || memberRowsRes.error.code === '22P02') {
      if (isMissingTableError(memberRowsRes.error)) {
        warnMissingTribeMembersOnce(memberRowsRes.error);
      }
      members = data.leader_id ? [String(data.leader_id).trim()] : [];
    } else {
      handleSupabaseError(memberRowsRes.error, OperationType.LIST, 'tribe_members');
      throw memberRowsRes.error;
    }
  } else {
    members = (memberRowsRes.data || [])
      .map((m: any) => String(m.user_id || '').trim())
      .filter(Boolean);
  }

  return applyResolvedTribeMonsterAndLock(rowToTribe(data, members), data, monsterRes.data, cleanTid);
}

export async function findTribeByName(name: string): Promise<Record<string, any> | null> {
  const clean = String(name || '').trim();
  if (!clean) return null;

  const { data, error } = await supabase
    .from('tribes')
    .select('*')
    .eq('name', clean)
    .limit(1);

  if (error) {
    handleSupabaseError(error, OperationType.LIST, 'tribes');
    throw error;
  }

  if (!Array.isArray(data) || data.length === 0) return null;
  const row = data[0];
  const cleanTid = String(row.id ?? '').trim();
  const [{ data: memberRows, error: memErr }, monsterRes] = await Promise.all([
    supabase
      .from('tribe_members')
      .select('user_id')
      .eq('tribe_id', toDbIdValue(row.id)),
    cleanTid
      ? supabase
          .from('harbor_events')
          .select('data, created_at')
          .eq('id', `tribe_monster_${cleanTid}`)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null } as any),
  ]);

  let members: string[] = [];
  if (memErr) {
    if (isMissingTableError(memErr) || memErr.code === '22P02') {
      if (isMissingTableError(memErr)) {
        warnMissingTribeMembersOnce(memErr);
      }
      members = row.leader_id ? [String(row.leader_id).trim()] : [];
    } else {
      handleSupabaseError(memErr, OperationType.LIST, 'tribe_members');
      throw memErr;
    }
  } else {
    members = (memberRows || [])
      .map((m: any) => String(m.user_id || '').trim())
      .filter(Boolean);
  }

  const parsed = rowToTribe(row, members);
  return cleanTid ? applyResolvedTribeMonsterAndLock(parsed, row, monsterRes?.data, cleanTid) : parsed;
}

export async function tribeNameExists(name: string): Promise<boolean> {
  const clean = String(name || '').trim();
  if (!clean) return false;
  const { data, error } = await supabase
    .from('tribes')
    .select('id')
    .eq('name', clean)
    .limit(1);
  if (error) {
    handleSupabaseError(error, OperationType.LIST, 'tribes');
    throw error;
  }
  return Array.isArray(data) && data.length > 0;
}

async function safeUpdateTribeRow(
  dbId: string | number,
  cleanTid: string,
  payload: Record<string, any>
): Promise<{ data: any; error: any }> {
  const working = { ...payload };
  if (!tribesSupportsDataColumn) delete working.data;
  if (!tribesSupportsUpdatedAtColumn) delete working.updated_at;
  if (Object.keys(working).length === 0) return { data: null, error: null };

  const attempt = async (idVal: string | number) => {
    return supabase
      .from('tribes')
      .update(working)
      .eq('id', idVal)
      .select('*')
      .maybeSingle();
  };

  let { data, error } = await attempt(dbId);

  if (!data && !error) {
    const altId = typeof dbId === 'number' ? String(cleanTid) : Number(cleanTid);
    if (!isNaN(Number(altId)) || typeof altId === 'string') {
      const retryAlt = await attempt(altId);
      data = retryAlt.data;
      error = retryAlt.error;
    }
  }

  if (error && tribesSupportsDataColumn && isMissingTribeColumnError(error, 'data')) {
    tribesSupportsDataColumn = false;
    delete working.data;
    if (Object.keys(working).length > 0) {
      const retry = await attempt(dbId);
      data = retry.data;
      error = retry.error;
    } else {
      return { data: null, error: null };
    }
  }

  if (error && tribesSupportsUpdatedAtColumn && isMissingTribeColumnError(error, 'updated_at')) {
    tribesSupportsUpdatedAtColumn = false;
    delete working.updated_at;
    if (Object.keys(working).length > 0) {
      const retry = await attempt(dbId);
      data = retry.data;
      error = retry.error;
    } else {
      return { data: null, error: null };
    }
  }

  return { data, error };
}

export async function createTribeDoc(tribeData: Record<string, any>): Promise<Record<string, any>> {
  const leaderId = String(tribeData.leaderId || tribeData.leader_id || '').trim();
  if (!leaderId) {
    throw new Error('معرف قائد القبيلة (leader_id) غير موجود. يرجى تسجيل الدخول أولاً.');
  }
  const cleanName = String(tribeData.name || '').trim();
  if (!cleanName) {
    throw new Error('اسم القبيلة مطلوب.');
  }

  const pristineMonster = createTribeMonster(1, 0);
  const initialCreatedAt = String(tribeData.createdAt || tribeData.created_at || new Date().toISOString());

  const row = tribeToRow(
    {
      ...tribeData,
      name: cleanName,
      leaderId,
      leaderName: String(tribeData.leaderName || tribeData.leader_name || '').trim() || 'قبطان',
      level: 1,
      power: 0,
      donations: 0,
      createdAt: initialCreatedAt,
      monster: pristineMonster,
      monsterCreatedAt: initialCreatedAt,
    },
    false
  );

  // Remove user from any previous tribe memberships before creating a new tribe
  try {
    await supabase.from('tribe_members').delete().eq('user_id', leaderId);
  } catch {
    // Ignore if table missing
  }

  const tryInsert = async (insertRow: Record<string, any>) => {
    const working = { ...insertRow };
    if (!tribesSupportsDataColumn) delete working.data;
    if (!tribesSupportsUpdatedAtColumn) delete working.updated_at;

    let res = await supabase.from('tribes').insert(working).select('*').single();

    if (res.error && tribesSupportsDataColumn && isMissingTribeColumnError(res.error, 'data')) {
      tribesSupportsDataColumn = false;
      delete working.data;
      res = await supabase.from('tribes').insert(working).select('*').single();
    }
    if (res.error && tribesSupportsUpdatedAtColumn && isMissingTribeColumnError(res.error, 'updated_at')) {
      tribesSupportsUpdatedAtColumn = false;
      delete working.updated_at;
      res = await supabase.from('tribes').insert(working).select('*').single();
    }
    if (res.error && res.error.code === '23502' && String(res.error.message || '').toLowerCase().includes('id')) {
      res = await supabase.from('tribes').insert({ ...working, id: Date.now() }).select('*').single();
    }
    return res;
  };

  const { data, error } = await tryInsert(row);

  if (error) {
    handleSupabaseError(error, OperationType.CREATE, 'tribes');
    throw error;
  }

  const createdId = String(data?.id ?? '');
  if (!createdId) {
    throw new Error('لم يرجع Supabase معرّف القبيلة بعد الإنشاء.');
  }

  // Purge any old monster state, orphan members, old tribe chats, or join/invite events for this tribe ID
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`tribe_monster_cache_${createdId}`);
    }
    await Promise.all([
      supabase.from('tribe_members').delete().eq('tribe_id', toDbIdValue(createdId)),
      supabase.from('chats').delete().eq('channel', `tribe_${createdId}`),
      supabase.from('harbor_events').delete().eq('id', `tribe_monster_${createdId}`),
      supabase.from('harbor_events').delete().eq('target_id', createdId),
      supabase.from('harbor_events').delete().filter('data->payload->>tribeId', 'eq', createdId),
      supabase.from('users').update({ tribe_id: null }).eq('tribe_id', createdId).neq('id', leaderId),
    ]);
  } catch {
    // Ignore cleanup errors
  }

  const tribeCreatedIso = String(data?.created_at || row.created_at || initialCreatedAt);

  // Persist monsterCreatedAt matching DB created_at into tribes.data AND harbor_events
  if (tribesSupportsDataColumn && data?.data && String(data.data.monsterCreatedAt || '') !== tribeCreatedIso) {
    await safeUpdateTribeRow(toDbIdValue(createdId), createdId, {
      data: { ...data.data, monsterCreatedAt: tribeCreatedIso },
    }).catch(() => {});
  }

  // Initialize pristine level 1 Tribe Monster with 0 points and empty logs
  await saveTribeMonsterStateToDb(createdId, pristineMonster, tribeCreatedIso);

  try {
    await addTribeMemberInDb(createdId, leaderId, 'leader', { skipExistingCheck: true });
  } catch (memberErr) {
    if (isMissingTableError(memberErr)) {
      warnMissingTribeMembersOnce(memberErr);
    } else {
      await supabase.from('tribes').delete().eq('id', toDbIdValue(createdId));
      throw memberErr;
    }
  }

  const freshTribeObj = rowToTribe(data, [leaderId]) || {
    id: createdId,
    name: row.name,
    leaderId,
    leaderName: row.leader_name,
    level: 1,
    power: 0,
    maxMembers: row.max_members,
    members: [leaderId],
    membersCount: 1,
    createdAt: tribeCreatedIso,
    emblem: String(tribeData.emblem || '🏴‍☠️').trim() || '🏴‍☠️',
    description: String(tribeData.description || '').trim(),
    statement: '',
  };

  freshTribeObj.monster = pristineMonster;
  freshTribeObj.power = 0;
  freshTribeObj.donations = 0;
  freshTribeObj.level = 1;
  return freshTribeObj;
}

export async function updateTribeDoc(
  tribeId: string,
  patch: Record<string, any>,
  increments?: Record<string, number>
): Promise<Record<string, any> | null> {
  const cleanTid = String(tribeId || '').trim();
  if (!cleanTid) return null;

  return runSerializedTribeOp(cleanTid, async () => {
    const dbId = toDbIdValue(cleanTid);
    const { data: existingRow, error: readErr } = await supabase
      .from('tribes')
      .select('*')
      .eq('id', dbId)
      .maybeSingle();

    if (readErr && readErr.code !== '22P02') {
      handleSupabaseError(readErr, OperationType.GET, 'tribes');
    }

    const existingData =
      existingRow?.data && typeof existingRow.data === 'object' ? { ...existingRow.data } : {};
    const existingPower = Math.max(0, Number(existingRow?.power) || 0);
    const existingLevel = Math.max(1, Number(existingRow?.level) || 1);
    const existingDonations = Math.max(
      existingPower,
      Number(existingData.donations ?? existingPower) || 0
    );
    const existingCreatedAt = existingRow?.created_at ? String(existingRow.created_at) : undefined;

    const updatePayload: Record<string, any> = {};
    if (patch.name !== undefined) updatePayload.name = String(patch.name).trim();
    if (patch.leaderId !== undefined || patch.leader_id !== undefined) {
      updatePayload.leader_id = String(patch.leaderId ?? patch.leader_id ?? '').trim();
    }
    if (patch.leaderName !== undefined || patch.leader_name !== undefined) {
      updatePayload.leader_name = String(patch.leaderName ?? patch.leader_name ?? '').trim();
    }
    if (patch.level !== undefined) updatePayload.level = Math.max(1, Number(patch.level) || 1);
    if (patch.power !== undefined) updatePayload.power = Math.max(0, Number(patch.power) || 0);
    if (patch.maxMembers !== undefined || patch.max_members !== undefined) {
      updatePayload.max_members = Math.max(1, Number(patch.maxMembers ?? patch.max_members) || 10);
    }

    if (increments) {
      if (typeof increments.power === 'number') {
        updatePayload.power = Math.max(0, existingPower + increments.power);
      }
      if (typeof increments.level === 'number') {
        updatePayload.level = Math.max(1, existingLevel + increments.level);
      }
    }

    const dataExtraPatch = extractTribeExtraData(patch, existingCreatedAt);
    if (increments && typeof increments.donations === 'number') {
      dataExtraPatch.donations = Math.max(
        0,
        existingDonations + increments.donations
      );
    }

    const nowIso = new Date().toISOString();
    if (Object.keys(dataExtraPatch).length > 0 && tribesSupportsDataColumn) {
      updatePayload.data = {
        ...existingData,
        ...dataExtraPatch,
        lastUpdated: String(dataExtraPatch.lastUpdated || nowIso),
      };
    }

    if (Object.keys(updatePayload).length === 0) {
      return existingRow ? rowToTribe(existingRow) : null;
    }

    if (tribesSupportsUpdatedAtColumn) {
      updatePayload.updated_at = nowIso;
    }

    const lockForEvent: TribeMonsterLockInfo | null =
      Number(updatePayload.data?.lastTribeMonsterRaidAt || existingData.lastTribeMonsterRaidAt || 0) > 0
        ? {
            raidAt: Number(updatePayload.data?.lastTribeMonsterRaidAt || existingData.lastTribeMonsterRaidAt || 0),
            raidLeader: String(updatePayload.data?.lastTribeMonsterRaidLeader || existingData.lastTribeMonsterRaidLeader || '').trim(),
            raidId: String(updatePayload.data?.activeTribeMonsterRaidId || existingData.activeTribeMonsterRaidId || '').trim(),
            lockReason: String(updatePayload.data?.lastTribeMonsterLockReason || existingData.lastTribeMonsterLockReason || '').trim(),
          }
        : null;

    if (lockForEvent) {
      cacheTribeLockSnapshot(cleanTid, lockForEvent, existingCreatedAt);
    }

    const { data, error } = await safeUpdateTribeRow(dbId, cleanTid, updatePayload);

    if (patch.monster !== undefined || lockForEvent) {
      const monsterForEvent =
        patch.monster !== undefined
          ? patch.monster
          : existingData.monster || createTribeMonster(1, 0);
      await saveTribeMonsterStateToDb(cleanTid, monsterForEvent, existingCreatedAt, lockForEvent);
    }

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      handleSupabaseError(error, OperationType.UPDATE, 'tribes');
      return null;
    }

    if (!data) return null;

    const { data: memRows } = await supabase
      .from('tribe_members')
      .select('user_id')
      .eq('tribe_id', toDbIdValue(data.id));
    const members = Array.isArray(memRows)
      ? memRows.map((m: any) => String(m.user_id || '').trim()).filter(Boolean)
      : undefined;

    return rowToTribe(data, members) || null;
  });
}

export interface MonsterHitBatchItem {
  attackerId: string;
  attackerName: string;
  attackerAvatar?: string;
  weaponKey: MonsterAttackWeaponKey;
  weaponLabel: string;
  damage: number;
  pointsEarned: number;
  applyHpDamage?: boolean;
  isKillOverride?: boolean;
  expectedMonsterLevel?: number;
  rawMonster?: any;
  lockInfo?: TribeMonsterLockInfo | null;
  hitId?: string;
}

export async function recordTribeMonsterHitsBatchInDb(params: {
  tribeId: string;
  hits: MonsterHitBatchItem[];
}): Promise<Record<string, any> | null> {
  const cleanTid = String(params.tribeId || '').trim();
  const hits = Array.isArray(params.hits) ? params.hits : [];
  if (!cleanTid || hits.length === 0) return null;

  return runSerializedTribeOp(cleanTid, async () => {
    const dbId = toDbIdValue(cleanTid);
    const [{ data: rawTribeRow, error: tribeErr }, { data: memRows }, { data: monsterEvRow }] =
      await Promise.all([
        supabase.from('tribes').select('*').eq('id', dbId).maybeSingle(),
        supabase.from('tribe_members').select('user_id').eq('tribe_id', dbId),
        supabase
          .from('harbor_events')
          .select('data, created_at')
          .eq('id', `tribe_monster_${cleanTid}`)
          .maybeSingle(),
      ]);

    if (tribeErr && tribeErr.code !== '22P02') {
      handleSupabaseError(tribeErr, OperationType.GET, 'tribes');
    }

    const members = Array.isArray(memRows)
      ? memRows.map((m: any) => String(m.user_id || '').trim()).filter(Boolean)
      : rawTribeRow?.leader_id
      ? [String(rawTribeRow.leader_id).trim()]
      : [];

    const existingTribe = rawTribeRow
      ? rowToTribe(rawTribeRow, members)
      : null;

    const createdAt = rawTribeRow?.created_at ? String(rawTribeRow.created_at) : undefined;
    const rowJson = rawTribeRow?.data && typeof rawTribeRow.data === 'object' ? rawTribeRow.data : {};
    const dbRowMonster =
      rowJson.monster && isMonsterCreatedAtCompatible(rowJson.monsterCreatedAt, createdAt)
        ? normalizeTribeMonster(rowJson.monster)
        : rawTribeRow?.monster
        ? normalizeTribeMonster(rawTribeRow.monster)
        : null;
    const dbEvMonster =
      monsterEvRow?.data?.monster && isMonsterEventValidForTribe(monsterEvRow, createdAt)
        ? normalizeTribeMonster(monsterEvRow.data.monster)
        : null;
    const dbMonsterCandidates = [dbRowMonster, dbEvMonster].filter(Boolean) as TribeMonsterState[];
    let workingMonster: TribeMonsterState =
      dbMonsterCandidates.length > 0
        ? dbMonsterCandidates.reduce((acc, cur) => mergeTribeMonsterStates(acc, cur))
        : hits[0]?.rawMonster
        ? normalizeTribeMonster(hits[0].rawMonster)
        : createTribeMonster(1, 0);

    // Preserve member ship lock if commitTribeMonsterMemberShipInDb has not landed yet
    const extraMemberShips: Record<string, string> = {};
    for (const h of hits) {
      const mShips = h.rawMonster?.currentRoundMemberShips;
      if (mShips && typeof mShips === 'object') {
        for (const [uidKey, shipVal] of Object.entries(mShips)) {
          if (uidKey && shipVal && !workingMonster.currentRoundMemberShips?.[uidKey]) {
            extraMemberShips[uidKey] = String(shipVal);
          }
        }
      }
    }
    if (Object.keys(extraMemberShips).length > 0) {
      workingMonster = {
        ...workingMonster,
        currentRoundMemberShips: {
          ...(workingMonster.currentRoundMemberShips || {}),
          ...extraMemberShips,
        },
      };
    }

    const rowLockAt = Number(rowJson.lastTribeMonsterRaidAt || 0) || 0;
    const rowDbLock: TribeMonsterLockInfo | null =
      rowLockAt > 0
        ? {
            raidAt: rowLockAt,
            raidLeader: String(rowJson.lastTribeMonsterRaidLeader || '').trim(),
            raidId: String(rowJson.activeTribeMonsterRaidId || '').trim(),
            lockReason: String(rowJson.lastTribeMonsterLockReason || '').trim(),
          }
        : null;
    const evLockRaw = monsterEvRow?.data?.lockInfo;
    const evLockAt =
      evLockRaw && typeof evLockRaw === 'object' && isMonsterEventValidForTribe(monsterEvRow, createdAt)
        ? Number(evLockRaw.raidAt || 0) || 0
        : 0;
    const evDbLock: TribeMonsterLockInfo | null =
      evLockAt > 0
        ? {
            raidAt: evLockAt,
            raidLeader: String(evLockRaw.raidLeader || '').trim(),
            raidId: String(evLockRaw.raidId || '').trim(),
            lockReason: String(evLockRaw.lockReason || '').trim(),
          }
        : null;
    const dbLockCandidates = [rowDbLock, evDbLock].filter(
      (c): c is TribeMonsterLockInfo => Boolean(c && c.raidAt > 0)
    );
    const dbExistingLock =
      dbLockCandidates.length > 0
        ? dbLockCandidates.reduce((best, cur) => (cur.raidAt > best.raidAt ? cur : best))
        : null;

    const isDbCurrentlyLocked = Boolean(
      dbExistingLock &&
        dbExistingLock.raidAt > 0 &&
        dbExistingLock.lockReason !== 'solo_defeat' &&
        Date.now() - dbExistingLock.raidAt < 86_400_000
    );
    const batchMatchesDbLock = Boolean(
      dbExistingLock?.raidId &&
        hits.some((h) => h.lockInfo?.raidId && h.lockInfo.raidId === dbExistingLock.raidId)
    );

    if (isDbCurrentlyLocked && !batchMatchesDbLock) {
      return {
        ...(existingTribe || {
          id: cleanTid,
          name: 'القبيلة',
          leaderId: hits[0].attackerId,
          leaderName: hits[0].attackerName,
          members: [hits[0].attackerId],
          power: 0,
          donations: 0,
          level: 1,
          maxMembers: getTribeMaxMembers(1),
        }),
        monster: workingMonster,
        lastTribeMonsterRaidAt: dbExistingLock!.raidAt,
        lastTribeMonsterRaidLeader: dbExistingLock!.raidLeader || '',
        activeTribeMonsterRaidId: dbExistingLock!.raidId || '',
        lastTribeMonsterLockReason: dbExistingLock!.lockReason || '',
        rejectedBecauseLocked: true,
        lastAppliedKillerPoints: 0,
      };
    }

    let totalTribeBonus = 0;
    let totalKillerPoints = 0;
    let resolvedLock: TribeMonsterLockInfo | null = dbExistingLock;

    for (const h of hits) {
      const { nextMonster, tribeDonationsDelta, killerPointsEarned, isKill } = applyMonsterAttackToState({
        rawMonster: workingMonster,
        attackerId: h.attackerId,
        attackerName: h.attackerName,
        attackerAvatar: h.attackerAvatar,
        weaponKey: h.weaponKey,
        weaponLabel: h.weaponLabel,
        damage: h.damage,
        pointsEarned: h.pointsEarned,
        applyHpDamage: h.applyHpDamage,
        isKillOverride: h.isKillOverride,
        expectedMonsterLevel: h.expectedMonsterLevel,
        hitId: h.hitId,
      });
      workingMonster = nextMonster;
      totalTribeBonus += Math.max(0, Number(tribeDonationsDelta) || 0);
      totalKillerPoints += Math.max(0, Number(killerPointsEarned) || 0);

      if (h.lockInfo && h.lockInfo.raidAt > 0) {
        if (!resolvedLock || h.lockInfo.raidAt >= resolvedLock.raidAt) {
          resolvedLock = h.lockInfo;
        }
      } else if (isKill && (!resolvedLock || resolvedLock.lockReason === 'solo_defeat')) {
        const lockNow = Date.now();
        resolvedLock = {
          raidAt: lockNow,
          raidLeader: h.attackerName || 'قبطان',
          raidId: `tribe_lock_solo_victory_${lockNow}_${Math.random().toString(36).slice(2, 6)}`,
          lockReason: 'solo_victory',
        };
      }
    }

    const nextMonster = normalizeTribeMonster(workingMonster);
    const nextPower = Math.max(0, (Number(existingTribe?.power) || 0) + totalTribeBonus);
    const nextDonations = Math.max(0, Number(existingTribe?.donations) || 0);
    const nextLevel = getTribeLevelFromPower(nextPower);
    const nextMaxMembers = getTribeMaxMembers(nextLevel);
    const nowIso = new Date().toISOString();

    const prevJsonData =
      rawTribeRow?.data && typeof rawTribeRow.data === 'object' ? { ...rawTribeRow.data } : {};
    const nextJsonData: Record<string, any> = {
      ...prevJsonData,
      emblem: String(existingTribe?.emblem || prevJsonData.emblem || '🏴‍☠️').trim() || '🏴‍☠️',
      description: String(existingTribe?.description ?? prevJsonData.description ?? '').trim(),
      statement: String(existingTribe?.statement ?? prevJsonData.statement ?? '').trim(),
      donations: nextDonations,
      lastUpdated: nowIso,
      monster: nextMonster,
      ...(existingTribe?.createdAt ? { monsterCreatedAt: existingTribe.createdAt } : {}),
      ...(resolvedLock && resolvedLock.raidAt > 0
        ? {
            lastTribeMonsterRaidAt: resolvedLock.raidAt,
            lastTribeMonsterRaidLeader: resolvedLock.raidLeader || '',
            activeTribeMonsterRaidId: resolvedLock.raidId || '',
            lastTribeMonsterLockReason: resolvedLock.lockReason || '',
          }
        : {}),
    };

    const updateFields: Record<string, any> = {
      level: nextLevel,
      power: nextPower,
      max_members: nextMaxMembers,
      ...(tribesSupportsDataColumn ? { data: nextJsonData } : {}),
      ...(tribesSupportsUpdatedAtColumn ? { updated_at: nowIso } : {}),
    };

    const firstHit = hits[0];
    let [{ data, error }] = await Promise.all([
      safeUpdateTribeRow(dbId, cleanTid, updateFields),
      saveTribeMonsterStateToDb(cleanTid, nextMonster, existingTribe?.createdAt, resolvedLock),
    ]);

    if (!data && !error) {
      const upsertRow: Record<string, any> = {
        id: dbId,
        name: existingTribe?.name || 'القبيلة',
        leader_id: existingTribe?.leaderId || firstHit.attackerId,
        leader_name: existingTribe?.leaderName || firstHit.attackerName,
        ...updateFields,
      };
      const upRes = await supabase
        .from('tribes')
        .upsert(upsertRow, { onConflict: 'id' })
        .select('*')
        .maybeSingle();
      data = upRes.data;
      error = upRes.error;
    }

    if (error && error.code !== 'PGRST116') {
      handleSupabaseError(error, OperationType.UPDATE, 'tribes');
    }

    const parsedReturned = data ? rowToTribe(data, existingTribe?.members) : null;
    const baseTribe: Record<string, any> = parsedReturned ||
      existingTribe || {
        id: cleanTid,
        name: 'القبيلة',
        leaderId: firstHit.attackerId,
        leaderName: firstHit.attackerName,
        members: [firstHit.attackerId],
      };
    return {
      ...baseTribe,
      level: nextLevel,
      power: nextPower,
      donations: nextDonations,
      maxMembers: nextMaxMembers,
      monster: nextMonster,
      ...(resolvedLock && resolvedLock.raidAt > 0
        ? {
            lastTribeMonsterRaidAt: resolvedLock.raidAt,
            lastTribeMonsterRaidLeader: resolvedLock.raidLeader || '',
            activeTribeMonsterRaidId: resolvedLock.raidId || '',
            lastTribeMonsterLockReason: resolvedLock.lockReason || '',
          }
        : {}),
      lastAppliedKillerPoints: Math.max(0, Number(totalKillerPoints) || 0),
    };
  });
}

export async function recordTribeMonsterContributionInDb(params: {
  tribeId: string;
  attackerId: string;
  attackerName: string;
  attackerAvatar?: string;
  weaponKey: MonsterAttackWeaponKey;
  weaponLabel: string;
  damage: number;
  pointsEarned: number;
  applyHpDamage?: boolean;
  isKillOverride?: boolean;
  expectedMonsterLevel?: number;
  rawMonster?: any;
  tribeDonationsDelta?: number;
  lockInfo?: TribeMonsterLockInfo | null;
  hitId?: string;
}): Promise<Record<string, any> | null> {
  return recordTribeMonsterHitsBatchInDb({
    tribeId: params.tribeId,
    hits: [
      {
        attackerId: params.attackerId,
        attackerName: params.attackerName,
        attackerAvatar: params.attackerAvatar,
        weaponKey: params.weaponKey,
        weaponLabel: params.weaponLabel,
        damage: params.damage,
        pointsEarned: params.pointsEarned,
        applyHpDamage: params.applyHpDamage,
        isKillOverride: params.isKillOverride,
        expectedMonsterLevel: params.expectedMonsterLevel,
        rawMonster: params.rawMonster,
        lockInfo: params.lockInfo,
        hitId: params.hitId,
      },
    ],
  });
}

export async function commitTribeMonsterMemberShipInDb(params: {
  tribeId: string;
  memberId: string;
  shipId: string;
  expectedMonsterLevel?: number;
}): Promise<Record<string, any> | null> {
  const cleanTid = String(params.tribeId || '').trim();
  const memberId = String(params.memberId || '').trim();
  const shipId = String(params.shipId || '').trim();
  if (!cleanTid || !memberId || !shipId) return null;

  return runSerializedTribeOp(cleanTid, async () => {
    const dbId = toDbIdValue(cleanTid);
    const [existing, rawRowRes] = await Promise.all([
      getTribeDoc(cleanTid),
      supabase.from('tribes').select('data').eq('id', dbId).maybeSingle(),
    ]);
    if (!existing) return null;

    const monster = normalizeTribeMonster(existing.monster);
    if (typeof params.expectedMonsterLevel === 'number' && monster.level > params.expectedMonsterLevel) {
      return existing;
    }

    const currentMap = { ...(monster.currentRoundMemberShips || {}) };
    if (currentMap[memberId]) {
      return existing;
    }

    currentMap[memberId] = shipId;
    const nextMonster: TribeMonsterState = {
      ...monster,
      currentRoundMemberShips: currentMap,
    };

    const nowIso = new Date().toISOString();
    if (tribesSupportsDataColumn) {
      const prevJsonData =
        rawRowRes.data?.data && typeof rawRowRes.data.data === 'object' ? { ...rawRowRes.data.data } : {};
      await safeUpdateTribeRow(dbId, cleanTid, {
        data: {
          ...prevJsonData,
          lastUpdated: nowIso,
          monster: nextMonster,
          ...(existing.createdAt ? { monsterCreatedAt: existing.createdAt } : {}),
        },
        ...(tribesSupportsUpdatedAtColumn ? { updated_at: nowIso } : {}),
      });
    }

    await saveTribeMonsterStateToDb(cleanTid, nextMonster, existing.createdAt);

    return {
      ...existing,
      monster: nextMonster,
    };
  });
}

export async function deleteTribeDoc(tribeId: string, requesterUserId: string): Promise<void> {
  const cleanTid = String(tribeId || '').trim();
  const cleanRequester = String(requesterUserId || '').trim();
  if (!cleanTid) return;
  if (!cleanRequester) {
    throw new Error('⛔ غير مصرح: شيخ القبيلة فقط هو من يستطيع حذف القبيلة.');
  }

  const dbTid = toDbIdValue(cleanTid);

  const { data: tribeRow, error: fetchErr } = await supabase
    .from('tribes')
    .select('id, leader_id')
    .eq('id', dbTid)
    .maybeSingle();

  if (fetchErr) {
    if (fetchErr.code === '22P02') return;
    handleSupabaseError(fetchErr, OperationType.GET, 'tribes');
    throw fetchErr;
  }

  if (!tribeRow) return;

  if (String(tribeRow.leader_id || '').trim() !== cleanRequester) {
    throw new Error('⛔ غير مصرح: لا يمكن لأي عضو حذف القبيلة، شيخ القبيلة فقط هو من يستطيع حذفها.');
  }

  const { error: memErr } = await supabase
    .from('tribe_members')
    .delete()
    .eq('tribe_id', dbTid);

  if (memErr) {
    if (isMissingTableError(memErr)) {
      warnMissingTribeMembersOnce(memErr);
    } else if (memErr.code !== '22P02') {
      handleSupabaseError(memErr, OperationType.DELETE, 'tribe_members');
      throw memErr;
    }
  }

  const { error: tribeErr } = await supabase
    .from('tribes')
    .delete()
    .eq('id', dbTid)
    .eq('leader_id', cleanRequester);

  if (tribeErr) {
    if (tribeErr.code === '22P02') return;
    handleSupabaseError(tribeErr, OperationType.DELETE, 'tribes');
    throw tribeErr;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`tribe_monster_cache_${cleanTid}`);
    }
    await Promise.all([
      supabase.from('chats').delete().eq('channel', `tribe_${cleanTid}`),
      supabase.from('harbor_events').delete().eq('id', `tribe_monster_${cleanTid}`),
      supabase.from('harbor_events').delete().eq('target_id', cleanTid),
      supabase.from('harbor_events').delete().filter('data->payload->>tribeId', 'eq', cleanTid),
      supabase.from('users').select('id, data').eq('tribe_id', cleanTid).then(async ({ data: staleUsers }) => {
        if (!Array.isArray(staleUsers) || staleUsers.length === 0) return;
        await Promise.all(
          staleUsers.map((u: any) => {
            const nextJson = u.data && typeof u.data === 'object' ? { ...u.data } : {};
            nextJson.tribeId = '';
            nextJson.tribeName = '';
            nextJson.tribeDonations = 0;
            nextJson.donations = 0;
            return supabase
              .from('users')
              .update({ tribe_id: null, data: nextJson, updated_at: new Date().toISOString() })
              .eq('id', u.id);
          })
        );
      }),
    ]);
  } catch {
    // Ignore cleanup errors
  }
}

export function subscribeToTribes(
  onList: (tribes: Record<string, any>[]) => void,
  onError?: (err: any) => void
): () => void {
  let isMounted = true;
  let hadDisconnect = false;
  let emitTimer: ReturnType<typeof setTimeout> | null = null;

  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const emitList = async () => {
    try {
      const list = await listTribes();
      if (!isMounted) return;
      onList(list);
    } catch (err) {
      if (!isMounted) return;
      if (isTransientNetworkError(err) && !retryTimer) {
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (isMounted) void emitList();
        }, 4000);
      }
      if (onError) onError(err);
    }
  };

  const scheduleEmit = () => {
    if (!isMounted) return;
    if (emitTimer) clearTimeout(emitTimer);
    emitTimer = setTimeout(() => {
      emitTimer = null;
      void emitList();
    }, 60);
  };

  void emitList();

  const channel = supabase
    .channel(`public-tribes-feed-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tribes' }, () => {
      scheduleEmit();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tribe_members' }, () => {
      scheduleEmit();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'harbor_events' }, (payload) => {
      const row = (payload.new || payload.old) as any;
      const rowType = String(row?.type || '');
      const rowId = String(row?.id || '');
      if (rowType === 'TRIBE_MONSTER_STATE' || rowId.startsWith('tribe_monster_')) {
        scheduleEmit();
      }
    })
    .subscribe((status, err) => {
      if (!isMounted) return;
      if (status === 'SUBSCRIBED') {
        if (hadDisconnect) {
          hadDisconnect = false;
          void emitList();
        }
        return;
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        hadDisconnect = true;
        console.debug(`[Supabase Tribes Realtime Info] Status: ${status}`, err);
        if (!isTransientRealtimeError(err, status) && onError) {
          onError(err || new Error(`Tribes realtime channel ${status}`));
        }
      }
    });

  return () => {
    isMounted = false;
    if (emitTimer) {
      clearTimeout(emitTimer);
      emitTimer = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    supabase.removeChannel(channel);
  };
}

// ============================================================================
// HARBOR EVENTS (Combat, Social, Friend Requests, Global Notifications, Tickets)
// ============================================================================

export function rowToHarborEvent(row: any): Record<string, any> | null {
  if (!row) return null;
  const jsonData = row.data && typeof row.data === 'object' ? row.data : {};
  const payloadObj =
    jsonData.payload && typeof jsonData.payload === 'object' ? jsonData.payload : jsonData;

  return {
    ...jsonData,
    id: String(row.id),
    type: row.type || jsonData.type || '',
    attackerId: jsonData.attackerId || row.attacker_id || '',
    defenderId: jsonData.defenderId || row.target_id || '',
    attackerName: jsonData.attackerName || '',
    attackerAvatar: jsonData.attackerAvatar || '⚓',
    payload: payloadObj,
    status: jsonData.status || 'PENDING',
    createdAt: jsonData.createdAt || row.created_at || row.updated_at || new Date().toISOString(),
  };
}

let harborEventsSupportsUpdatedAt = true;

function isMissingHarborColumnError(err: any, columnName = 'updated_at'): boolean {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  const col = columnName.toLowerCase();
  if (code === 'PGRST204') return msg.includes(col) || msg.includes('schema cache');
  if (code === '42703') return msg.includes(col) || msg.includes('does not exist');
  return msg.includes(col) && (msg.includes('schema cache') || msg.includes('does not exist'));
}

export async function insertHarborEvent(params: {
  id?: string;
  type: string;
  attackerId?: string;
  attackerName?: string;
  attackerAvatar?: string;
  defenderId?: string;
  payload?: Record<string, any>;
  status?: string;
  extra?: Record<string, any>;
}): Promise<{ id: string; event: Record<string, any> }> {
  const eventId = params.id || generateUuid();
  const nowIso = new Date().toISOString();

  const fullData: Record<string, any> = {
    ...(params.extra || {}),
    type: params.type,
    attackerId: params.attackerId || '',
    attackerName: params.attackerName || '',
    attackerAvatar: params.attackerAvatar || '⚓',
    defenderId: params.defenderId || '',
    payload: params.payload || {},
    status: params.status || 'PENDING',
    createdAt: nowIso,
  };

  const baseRow: Record<string, any> = {
    id: eventId,
    type: params.type,
    attacker_id: params.attackerId || null,
    target_id: params.defenderId || null,
    data: fullData,
  };

  const rowToInsert: Record<string, any> = harborEventsSupportsUpdatedAt
    ? { ...baseRow, updated_at: nowIso }
    : baseRow;

  let { data, error } = await supabase
    .from('harbor_events')
    .insert([rowToInsert])
    .select('*')
    .single();

  if (error && harborEventsSupportsUpdatedAt && isMissingHarborColumnError(error, 'updated_at')) {
    harborEventsSupportsUpdatedAt = false;
    const retry = await supabase
      .from('harbor_events')
      .insert([baseRow])
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    handleSupabaseError(error, OperationType.CREATE, 'harbor_events');
    throw error;
  }

  return {
    id: String(data?.id || eventId),
    event: rowToHarborEvent(data) || { id: eventId, ...fullData },
  };
}

export async function updateHarborEvent(eventId: string, patch: Record<string, any>): Promise<void> {
  if (!eventId) return;
  const { data: existing, error: readErr } = await supabase
    .from('harbor_events')
    .select('*')
    .eq('id', eventId)
    .maybeSingle();

  if (readErr) {
    handleSupabaseError(readErr, OperationType.GET, 'harbor_events');
    throw readErr;
  }
  if (!existing) return;

  const existingData = existing.data && typeof existing.data === 'object' ? existing.data : {};
  const nextData = {
    ...existingData,
    ...patch,
  };

  const { error: updErr } = await supabase
    .from('harbor_events')
    .update({ data: nextData })
    .eq('id', eventId);

  if (updErr) {
    handleSupabaseError(updErr, OperationType.UPDATE, 'harbor_events');
    throw updErr;
  }
}

export async function deleteHarborEvent(eventId: string): Promise<void> {
  if (!eventId) return;
  const { error } = await supabase.from('harbor_events').delete().eq('id', eventId);
  if (error) {
    handleSupabaseError(error, OperationType.DELETE, 'harbor_events');
    throw error;
  }
}

async function safeSelectHarborEvents(
  buildQuery: (withOrder: boolean) => any
): Promise<Record<string, any>[]> {
  try {
    const data = await withNetworkRetry(
      async () => {
        let { data: rows, error } = await buildQuery(harborEventsSupportsUpdatedAt);
        if (error && harborEventsSupportsUpdatedAt && isMissingHarborColumnError(error, 'updated_at')) {
          harborEventsSupportsUpdatedAt = false;
          const retry = await buildQuery(false);
          rows = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        return rows;
      },
      2,
      400
    );
    const mapped = (data || []).map((r: any) => rowToHarborEvent(r)).filter(Boolean) as Record<string, any>[];
    mapped.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return mapped;
  } catch (error) {
    handleSupabaseError(error, OperationType.LIST, 'harbor_events');
    throw error;
  }
}

export async function listHarborEventsByDefender(
  defenderIds: string[],
  limitCount = 30
): Promise<Record<string, any>[]> {
  const cleanIds = Array.from(new Set(defenderIds.filter(Boolean)));
  if (cleanIds.length === 0) return [];

  return safeSelectHarborEvents((withOrder) => {
    let q = supabase.from('harbor_events').select('*').in('target_id', cleanIds);
    if (withOrder) q = q.order('updated_at', { ascending: false });
    return q.limit(limitCount);
  });
}

export async function listHarborEventsByAttacker(
  attackerId: string,
  limitCount = 30
): Promise<Record<string, any>[]> {
  if (!attackerId) return [];

  return safeSelectHarborEvents((withOrder) => {
    let q = supabase.from('harbor_events').select('*').eq('attacker_id', attackerId);
    if (withOrder) q = q.order('updated_at', { ascending: false });
    return q.limit(limitCount);
  });
}

export async function listHarborEventsByTypes(
  types: string[],
  limitCount = 25
): Promise<Record<string, any>[]> {
  if (!types || types.length === 0) return [];

  return safeSelectHarborEvents((withOrder) => {
    let q = supabase.from('harbor_events').select('*').in('type', types);
    if (withOrder) q = q.order('updated_at', { ascending: false });
    return q.limit(limitCount);
  });
}

interface HarborEventsSubscriber {
  id: string;
  channelName: string;
  onChange: (eventType: 'INSERT' | 'UPDATE' | 'DELETE', ev: Record<string, any> | null, rawRow?: any) => void;
  onError?: (err: any) => void;
  onReconnect?: () => void;
}

const harborEventsSubscribers = new Map<string, HarborEventsSubscriber>();
let harborEventsChannel: ReturnType<typeof supabase.channel> | null = null;
let harborEventsHadDisconnect = false;
let harborEventsChannelSeq = 0;

function ensureHarborEventsChannel() {
  if (harborEventsChannel) return;
  harborEventsHadDisconnect = false;
  harborEventsChannelSeq += 1;
  const activeChannel = supabase
    .channel(`harbor-events-hub-${harborEventsChannelSeq}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'harbor_events' }, (payload) => {
      if (harborEventsSubscribers.size === 0) return;
      if (payload.eventType === 'DELETE') {
        harborEventsSubscribers.forEach((sub) => {
          try {
            sub.onChange('DELETE', null, payload.old);
          } catch (cbErr) {
            console.error(`[Supabase HarborEvents Listener Error] (${sub.channelName}):`, cbErr);
          }
        });
        return;
      }
      const ev = rowToHarborEvent(payload.new);
      harborEventsSubscribers.forEach((sub) => {
        try {
          sub.onChange(payload.eventType as 'INSERT' | 'UPDATE', ev, payload.new);
        } catch (cbErr) {
          console.error(`[Supabase HarborEvents Listener Error] (${sub.channelName}):`, cbErr);
        }
      });
    })
    .subscribe((status, err) => {
      if (harborEventsChannel !== activeChannel) return;
      if (status === 'SUBSCRIBED') {
        if (harborEventsHadDisconnect) {
          harborEventsHadDisconnect = false;
          harborEventsSubscribers.forEach((sub) => {
            try {
              sub.onReconnect?.();
            } catch (reconnectErr) {
              console.debug(`[Supabase HarborEvents Reconnect Info] (${sub.channelName}):`, reconnectErr);
            }
          });
        }
        return;
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        harborEventsHadDisconnect = true;
        console.debug(`[Supabase HarborEvents Realtime Info] Status: ${status}`, err);
        if (!isTransientRealtimeError(err, status)) {
          harborEventsSubscribers.forEach((sub) => {
            sub.onError?.(err || new Error(`HarborEvents realtime ${status}`));
          });
        }
      }
    });
  harborEventsChannel = activeChannel;
}

export function subscribeToHarborEvents(
  channelName: string,
  onChange: (eventType: 'INSERT' | 'UPDATE' | 'DELETE', ev: Record<string, any> | null, rawRow?: any) => void,
  onError?: (err: any) => void,
  onReconnect?: () => void
): () => void {
  const subId = `${channelName}-${Math.random().toString(36).slice(2, 10)}`;
  harborEventsSubscribers.set(subId, {
    id: subId,
    channelName,
    onChange,
    onError,
    onReconnect,
  });
  ensureHarborEventsChannel();

  return () => {
    harborEventsSubscribers.delete(subId);
    if (harborEventsSubscribers.size === 0 && harborEventsChannel) {
      const ch = harborEventsChannel;
      harborEventsChannel = null;
      harborEventsHadDisconnect = false;
      supabase.removeChannel(ch);
    }
  };
}

// ============================================================================
// CHATS
// ============================================================================

export async function insertChatMessage(params: {
  userId: string;
  userName: string;
  userAvatar: string;
  message: string;
  channel?: string;
  createdAt?: string;
}) {
  const nowIso = params.createdAt || new Date().toISOString();
  const chatId = generateUuid();
  const { data, error } = await supabase
    .from('chats')
    .insert([
      {
        id: chatId,
        user_id: params.userId,
        user_name: params.userName,
        user_avatar: params.userAvatar,
        message: params.message,
        channel: params.channel || 'global',
        created_at: nowIso,
      },
    ])
    .select()
    .single();

  if (error) {
    console.error('[Supabase Chat Insert Error]:', error);
    throw error;
  }

  return data;
}

interface ChatsSubscriber {
  id: string;
  channelName: string;
  onChange: (eventType: 'INSERT' | 'UPDATE' | 'DELETE', newRow: any, oldRow?: any) => void;
  onError?: (err: any) => void;
  onReconnect?: () => void;
}

const chatsSubscribers = new Map<string, ChatsSubscriber>();
let chatsChannel: ReturnType<typeof supabase.channel> | null = null;
let chatsHadDisconnect = false;
let chatsChannelSeq = 0;

function ensureChatsChannel() {
  if (chatsChannel) return;
  chatsHadDisconnect = false;
  chatsChannelSeq += 1;
  const activeChannel = supabase
    .channel(`chats-hub-${chatsChannelSeq}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, (payload) => {
      if (chatsSubscribers.size === 0) return;
      chatsSubscribers.forEach((sub) => {
        try {
          sub.onChange(payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE', payload.new, payload.old);
        } catch (cbErr) {
          console.error(`[Supabase Chats Listener Error] (${sub.channelName}):`, cbErr);
        }
      });
    })
    .subscribe((status, err) => {
      if (chatsChannel !== activeChannel) return;
      if (status === 'SUBSCRIBED') {
        if (chatsHadDisconnect) {
          chatsHadDisconnect = false;
          chatsSubscribers.forEach((sub) => {
            try {
              sub.onReconnect?.();
            } catch (reconnectErr) {
              console.debug(`[Supabase Chats Reconnect Info] (${sub.channelName}):`, reconnectErr);
            }
          });
        }
        return;
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        chatsHadDisconnect = true;
        console.debug(`[Supabase Chats Realtime Info] Status: ${status}`, err);
        if (!isTransientRealtimeError(err, status)) {
          chatsSubscribers.forEach((sub) => {
            sub.onError?.(err || new Error(`Chats realtime ${status}`));
          });
        }
      }
    });
  chatsChannel = activeChannel;
}

export function subscribeToChats(
  channelName: string,
  onChange: (eventType: 'INSERT' | 'UPDATE' | 'DELETE', newRow: any, oldRow?: any) => void,
  onError?: (err: any) => void,
  onReconnect?: () => void
): () => void {
  const subId = `${channelName}-${Math.random().toString(36).slice(2, 10)}`;
  chatsSubscribers.set(subId, {
    id: subId,
    channelName,
    onChange,
    onError,
    onReconnect,
  });
  ensureChatsChannel();

  return () => {
    chatsSubscribers.delete(subId);
    if (chatsSubscribers.size === 0 && chatsChannel) {
      const ch = chatsChannel;
      chatsChannel = null;
      chatsHadDisconnect = false;
      supabase.removeChannel(ch);
    }
  };
}
