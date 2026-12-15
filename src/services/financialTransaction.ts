import { auth } from '../firebase';
import { OperationType, handleSupabaseError } from '../supabase';
import { getUserDoc, upsertUserDoc } from './supabaseDb';
import { ShipState, CrewMember, ShipTowerUpgradeState, FishStorageUpgradeState } from '../types';
import { getOrCreateDeviceId } from './sessionManager';

/**
 * Checks if the browser currently has an active internet connection.
 */
export const isNetworkOnline = (): boolean => {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
};

export type ToastType = 'success' | 'error' | 'warning' | 'info';

/**
 * Dispatches a non-blocking in-game toast notification across all screens.
 */
export const emitToast = (message: string, type: ToastType = 'info'): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('app-toast', {
        detail: { message, type, timestamp: Date.now() },
      })
    );
  }
};

/**
 * Dispatches a global event when a financial operation is blocked due to offline status.
 */
export const notifyOfflineBlocked = (actionDescription?: string): void => {
  const message = actionDescription
    ? `⚠️ تعذر إتمام [${actionDescription}] لعدم وجود اتصال نشط بالإنترنت!\nتم إيقاف العملية فوراً لحماية أصولك ورصيدك من التضارب.`
    : `⚠️ لا يوجد اتصال نشط بالإنترنت!\nتم إيقاف العملية المالية تماماً لمنع التضارب وضمان مزامنة رصيدك مع السيرفر السحابي. يرجى التحقق من اتصالك والمحاولة مجدداً.`;

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('financial-offline-blocked', {
        detail: { message, timestamp: Date.now() },
      })
    );
  }
};

// Per-UID serialized async queue so concurrent writes / transactions to Supabase users table
// execute sequentially without colliding.
const userDocQueues = new Map<string, Promise<void>>();
const userDocActiveCounts = new Map<string, number>();

export const isUserDocBusy = (uid?: string | null): boolean => {
  if (!uid) return false;
  return (userDocActiveCounts.get(uid) || 0) > 0;
};

export const runSerializedUserDocOp = async <T>(
  uid: string,
  op: () => Promise<T>
): Promise<T> => {
  if (!uid) {
    return op();
  }

  const prev = userDocQueues.get(uid) || Promise.resolve();
  userDocActiveCounts.set(uid, (userDocActiveCounts.get(uid) || 0) + 1);

  const run = prev.then(
    () => op(),
    () => op()
  );

  const settled = run.then(
    () => undefined,
    () => undefined
  );
  userDocQueues.set(uid, settled);

  try {
    return await run;
  } finally {
    const remaining = Math.max(0, (userDocActiveCounts.get(uid) || 1) - 1);
    if (remaining === 0) {
      userDocActiveCounts.delete(uid);
      if (userDocQueues.get(uid) === settled) {
        userDocQueues.delete(uid);
      }
    } else {
      userDocActiveCounts.set(uid, remaining);
    }
  }
};

export const isVersionConflictError = (error: any): boolean => {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    code === 'aborted' ||
    code === '40001' ||
    msg.includes('serialization') ||
    msg.includes('deadlock') ||
    msg.includes('conflict') ||
    msg.includes('contention')
  );
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export interface FinancialTransactionParams {
  /** Gold delta: negative to deduct (spend/buy/upgrade), positive to add (sell/reward) */
  goldDelta?: number;
  /** Gems delta: negative to deduct, positive to add */
  gemsDelta?: number;
  /** Optional red gems delta */
  redGemsDelta?: number;
  /** Direct ship array modification */
  ships?: ShipState[];
  /** Updated crew array modification */
  crew?: CrewMember[];
  /** Updated crew services modification */
  crewServices?: Record<string, any>;
  /** Updated crew inventory stocks */
  crewInventory?: Record<string, number>;
  /** Updated crew 24-hour expiration timestamps (ms epoch) */
  crewExpirations?: Record<string, number>;
  /** Updated shield inventory stocks */
  shieldInventory?: Record<string, number>;
  /** Updated fish inventory */
  fishInventory?: Record<string, number>;
  /** Updated ship tower level */
  shipTowerLevel?: number;
  /** Active or cleared ship tower upgrade timer */
  shipTowerUpgrade?: ShipTowerUpgradeState | null;
  /** Updated fish storage level */
  fishStorageLevel?: number;
  /** Active or cleared fish storage upgrade timer */
  fishStorageUpgrade?: FishStorageUpgradeState | null;
  /** Updated weapons arsenal */
  weapons?: Record<string, number>;
  /** Description for logging and user messages */
  reason: string;
  /** Verified gateway payment reference for one-time anti-replay fulfillment */
  paymentOrderId?: string;
  /** Fallback local state callbacks if necessary */
  onLocalApply?: (result: {
    newGold: number;
    newGems: number;
  }) => void;
}

export interface FinancialTransactionResult {
  success: boolean;
  newGold?: number;
  newGems?: number;
  error?: string;
  isOffline?: boolean;
}

/**
 * Executes a financial transaction against the Supabase `users` table
 * with per-UID serialization, retry/backoff, and strict online checks.
 */
export const executeFinancialTransaction = async (
  params: FinancialTransactionParams
): Promise<FinancialTransactionResult> => {
  if (!isNetworkOnline()) {
    notifyOfflineBlocked(params.reason);
    return {
      success: false,
      isOffline: true,
      error: 'الإنترنت مفصول. تم إيقاف العملية لمنع التضارب.',
    };
  }

  const user = auth.currentUser;

  if (user) {
    const MAX_CONFLICT_RETRIES = 4;

    try {
      const result = await runSerializedUserDocOp(user.uid, async () => {
        let lastError: any = null;

        for (let attempt = 1; attempt <= MAX_CONFLICT_RETRIES; attempt++) {
          try {
            const data = await getUserDoc(user.uid);
            if (!data) {
              throw new Error('لم يتم العثور على ملف المستخدم في قاعدة بيانات Supabase.');
            }

            // Concurrent multi-device session check
            const serverDeviceId = data.currentDeviceId;
            const localDeviceId = getOrCreateDeviceId();
            const sessionStatus = data.sessionStatus;

            if ((serverDeviceId && localDeviceId && serverDeviceId !== localDeviceId) || sessionStatus === 'EXPIRED') {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('session-terminated-by-other-device', {
                    detail: {
                      message: 'تم تسجيل الدخول إلى هذا الحساب من جهاز أو متصفح آخر.',
                      device: data.lastLoginDevice || 'جهاز آخر',
                      lastLoginAt: data.lastLoginAt,
                    },
                  })
                );
              }
              throw new Error(
                'SESSION_TERMINATED_BY_OTHER_DEVICE: تم تسجيل الدخول إلى حسابك من جهاز آخر. تم إنهاء جلستك الحالية ومنع هذه العملية.'
              );
            }

            const currentGold = typeof data.gold === 'number' ? data.gold : 0;
            const currentGems = typeof data.gems === 'number' ? data.gems : 0;
            const currentRedGems = typeof data.redGems === 'number' ? data.redGems : 0;

            const goldDelta = Math.round(params.goldDelta || 0);
            const gemsDelta = Math.round(params.gemsDelta || 0);
            const redGemsDelta = Math.round(params.redGemsDelta || 0);

            if (goldDelta < 0 && currentGold < Math.abs(goldDelta)) {
              throw new Error(
                `⚠️ الذهب غير كافٍ لإتمام هذه العملية! الرصيد الفعلي المتوفر: ${currentGold.toLocaleString('en-US')} 🪙 ذهب.`
              );
            }

            if (gemsDelta < 0 && currentGems < Math.abs(gemsDelta)) {
              throw new Error(
                `⚠️ الجواهر غير كافية لإتمام هذه العملية! الرصيد الفعلي المتوفر: ${currentGems.toLocaleString('en-US')} 💎 جوهرة.`
              );
            }

            const calculatedGold = Math.max(0, currentGold + goldDelta);
            const calculatedGems = Math.max(0, currentGems + gemsDelta);
            const calculatedRedGems = Math.max(0, currentRedGems + redGemsDelta);

            const committedFields: Record<string, any> = {
              gold: calculatedGold,
              gems: calculatedGems,
              redGems: calculatedRedGems,
            };

            if (params.ships !== undefined) committedFields.ships = params.ships;
            if (params.fishInventory !== undefined) committedFields.fishInventory = params.fishInventory;
            if (typeof params.shipTowerLevel === 'number') committedFields.shipTowerLevel = params.shipTowerLevel;
            if (params.shipTowerUpgrade !== undefined) committedFields.shipTowerUpgrade = params.shipTowerUpgrade;
            if (typeof params.fishStorageLevel === 'number') committedFields.fishStorageLevel = params.fishStorageLevel;
            if (params.fishStorageUpgrade !== undefined) committedFields.fishStorageUpgrade = params.fishStorageUpgrade;
            if (params.weapons !== undefined) committedFields.weapons = params.weapons;
            if (params.crew !== undefined) committedFields.crew = params.crew;
            if (params.crewServices !== undefined) committedFields.crewServices = params.crewServices;
            if (params.crewInventory !== undefined) committedFields.crewInventory = params.crewInventory;
            if (params.crewExpirations !== undefined) committedFields.crewExpirations = params.crewExpirations;
            if (params.shieldInventory !== undefined) committedFields.shieldInventory = params.shieldInventory;

            if (params.paymentOrderId) {
              const fulfilledIds: string[] = Array.isArray(data.fulfilledPaymentIds)
                ? data.fulfilledPaymentIds.filter((id: unknown): id is string => typeof id === 'string')
                : [];
              if (fulfilledIds.includes(params.paymentOrderId)) {
                throw new Error('⚠️ تم استلام مكافأة عملية الدفع هذه مسبقاً ولا يمكن صرفها مرة أخرى.');
              }
              committedFields.fulfilledPaymentIds = [...fulfilledIds, params.paymentOrderId].slice(-100);
            }

            await upsertUserDoc(user.uid, {
              ...committedFields,
              updatedAt: new Date().toISOString(),
            });

            return {
              newGold: calculatedGold,
              newGems: calculatedGems,
              committedFields,
            };
          } catch (attemptErr: any) {
            lastError = attemptErr;
            if (isVersionConflictError(attemptErr) && attempt < MAX_CONFLICT_RETRIES) {
              const backoffMs = 140 * attempt + Math.floor(Math.random() * 140);
              await sleep(backoffMs);
              continue;
            }
            throw attemptErr;
          }
        }

        throw lastError || new Error('تعذر إتمام المعاملة بعد عدة محاولات.');
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('financial-transaction-committed', {
            detail: {
              uid: user.uid,
              patch: result.committedFields,
              timestamp: Date.now(),
            },
          })
        );
      }

      return {
        success: true,
        newGold: result.newGold,
        newGems: result.newGems,
      };
    } catch (error: any) {
      const errMsg = error?.message || String(error);
      const isNetworkErr =
        errMsg.includes('offline') ||
        errMsg.includes('unavailable') ||
        errMsg.includes('network') ||
        errMsg.includes('Failed to fetch') ||
        errMsg.includes('failed to fetch');

      if (isNetworkErr || !isNetworkOnline()) {
        notifyOfflineBlocked(params.reason);
        return {
          success: false,
          isOffline: true,
          error: 'انقطع الاتصال بالإنترنت أثناء تنفيذ العملية. تم إلغاء المعاملة بأمان.',
        };
      }

      const isConflictErr = isVersionConflictError(error);
      if (isConflictErr) {
        console.warn('Financial transaction conflict after retries:', errMsg);
      } else {
        console.error('Financial transaction failed (Supabase):', error);
        handleSupabaseError(error, OperationType.WRITE, 'users');
      }

      const userFacingMsg = isConflictErr
        ? '⚠️ حدث تزامن مزدوج مع السحابة أثناء حفظ العملية، يرجى المحاولة مرة أخرى.'
        : errMsg.startsWith('⚠️')
          ? errMsg
          : `❌ تعذر إتمام العملية: ${errMsg}`;

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('financial-transaction-error', {
            detail: {
              message: userFacingMsg,
              reason: params.reason,
              timestamp: Date.now(),
            },
          })
        );
      }

      return {
        success: false,
        error: userFacingMsg,
      };
    }
  }

  if (params.paymentOrderId) {
    return {
      success: false,
      error: '⚠️ يجب تسجيل الدخول بحساب حقيقي مرتبط بالسحابة لإتمام عمليات الشحن المالي.',
    };
  }

  if (params.onLocalApply) {
    params.onLocalApply({
      newGold: 0,
      newGems: 0,
    });
  }

  return {
    success: true,
  };
};

export interface OptimisticFinancialTransactionParams extends FinancialTransactionParams {
  /** Synchronous optimistic UI update executed immediately on click */
  onOptimisticApply: () => void;
  /** Optional rollback callback if background Supabase sync fails */
  onRollback?: (result: FinancialTransactionResult) => void;
  /** Optional confirmation callback after Supabase commits */
  onConfirmed?: (result: FinancialTransactionResult) => void;
}

/**
 * Applies UI state immediately (0ms Optimistic UI) and executes the Supabase
 * financial transaction asynchronously in the background via the per-UID serialized queue.
 */
export const dispatchOptimisticFinancialTransaction = (
  params: OptimisticFinancialTransactionParams
): boolean => {
  if (!isNetworkOnline()) {
    notifyOfflineBlocked(params.reason);
    return false;
  }

  const expectedUid = auth.currentUser?.uid || null;

  // 1. Apply UI state immediately without waiting for network
  params.onOptimisticApply();

  // 2. Persist in the background through serialized per-UID queue
  void executeFinancialTransaction(params).then((res) => {
    if (!res.success) {
      try {
        params.onRollback?.(res);
      } catch (rollbackErr) {
        console.error('Rollback handler error:', rollbackErr);
      }
      if (typeof window !== 'undefined' && expectedUid) {
        window.dispatchEvent(
          new CustomEvent('financial-transaction-rollback', {
            detail: {
              uid: expectedUid,
              result: res,
              reason: params.reason,
              timestamp: Date.now(),
            },
          })
        );
      }
    } else {
      try {
        params.onConfirmed?.(res);
      } catch (confirmedErr) {
        console.error('Confirmed handler error:', confirmedErr);
      }
    }
  });

  return true;
};

