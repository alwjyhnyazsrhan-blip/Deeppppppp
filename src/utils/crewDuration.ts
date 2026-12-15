import { ShipState } from '../types';

export const CREW_DURATION_HOURS = 24;
export const CREW_DURATION_MS = CREW_DURATION_HOURS * 60 * 60 * 1000; // 24 hours (86,400,000 ms)

export const TIMED_CREW_KEYS = [
  'thief',
  'guide',
  'luck',
  'cop',
  'sailor',
  'golden_hunter',
] as const;

export type TimedCrewKey = (typeof TIMED_CREW_KEYS)[number];

export const normalizeTimedCrewKey = (key: string): string => {
  if (key === 'police') return 'cop';
  if (key === 'sailors') return 'sailor';
  if (key === 'gold_fisher') return 'golden_hunter';
  if (key === 'repairer_small' || key === 'smallRepair') return 'fixer_sm';
  if (key === 'repairer_medium' || key === 'mediumRepair') return 'fixer_md';
  if (key === 'repairer_large' || key === 'largeRepair') return 'fixer_lg';
  if (key === 'repairer_legendary' || key === 'legendaryRepair') return 'fixer_epic';
  return key;
};

export const isTimedCrewKey = (key: string): boolean => {
  const norm = normalizeTimedCrewKey(key);
  return (TIMED_CREW_KEYS as readonly string[]).includes(norm);
};

export const getCrewAliases = (key: string): string[] => {
  const norm = normalizeTimedCrewKey(key);
  if (norm === 'cop') return ['cop', 'police'];
  if (norm === 'sailor') return ['sailor', 'sailors'];
  if (norm === 'golden_hunter') return ['golden_hunter', 'gold_fisher'];
  return [norm];
};

export const getCrewInventoryQty = (
  crewInventory: Record<string, number> | undefined | null,
  key: string
): number => {
  if (!crewInventory || typeof crewInventory !== 'object') return 0;
  const norm = normalizeTimedCrewKey(key);
  const candidates = Array.from(new Set([key, norm, ...getCrewAliases(norm)]));
  let qty = 0;
  for (const k of candidates) {
    const val = Number(crewInventory[k]);
    if (Number.isFinite(val) && val > qty) {
      qty = val;
    }
  }
  return Math.max(0, Math.floor(qty));
};

export const decrementCrewInventory = (
  crewInventory: Record<string, number> | undefined | null,
  key: string,
  amount: number = 1
): Record<string, number> => {
  const current = getCrewInventoryQty(crewInventory, key);
  const nextQty = Math.max(0, current - Math.max(0, amount));
  const norm = normalizeTimedCrewKey(key);
  const keysToSync = Array.from(new Set([key, norm, ...getCrewAliases(norm)]));
  const nextInv: Record<string, number> = { ...(crewInventory || {}) };
  for (const k of keysToSync) {
    nextInv[k] = nextQty;
  }
  return nextInv;
};

export const getCrewTitleArabic = (key: string): string => {
  const norm = normalizeTimedCrewKey(key);
  switch (norm) {
    case 'thief':
      return 'السارق (حرامي السفن)';
    case 'guide':
      return 'مرشد السفينة';
    case 'luck':
      return 'الحظ السعيد';
    case 'cop':
      return 'الشرطي (حامي السفن)';
    case 'sailor':
      return 'البحار';
    case 'golden_hunter':
      return 'الصياد الذهبي';
    default:
      return key;
  }
};

export const getCrewExpiryTimestamp = (
  crewExpirations: Record<string, any> | undefined | null,
  key: string
): number => {
  if (!crewExpirations || typeof crewExpirations !== 'object') return 0;
  const aliases = getCrewAliases(key);
  let best = 0;
  for (const alias of aliases) {
    const raw = crewExpirations[alias];
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isFinite(num) && num > best) {
      best = num;
    }
  }
  return best;
};

export const getShipCrewExpiryTimestamp = (
  ship: { crewExpirations?: Record<string, any>; assignedCrew?: string[] } | undefined | null,
  globalCrewExpirations: Record<string, any> | undefined | null,
  key: string
): number => {
  if (!ship) return 0;
  const aliases = getCrewAliases(key);
  const isAssignedOnShip = (ship.assignedCrew || []).some((c) => aliases.includes(c));
  if (!isAssignedOnShip) return 0;

  const shipTs = getCrewExpiryTimestamp(ship.crewExpirations, key);
  if (shipTs > 0) return shipTs;
  return getCrewExpiryTimestamp(globalCrewExpirations, key);
};

export const deriveGlobalCrewExpirationsFromShips = (
  ships: Array<{ exists?: boolean; assignedCrew?: string[]; crewExpirations?: Record<string, any> }> | undefined | null
): Record<string, number> => {
  const result: Record<string, number> = {};
  if (!Array.isArray(ships)) return result;

  for (const ship of ships) {
    if (ship.exists === false) continue;
    const assigned = ship.assignedCrew || [];
    for (const rawKey of assigned) {
      const normKey = normalizeTimedCrewKey(rawKey);
      if (!isTimedCrewKey(normKey)) continue;
      const ts = getCrewExpiryTimestamp(ship.crewExpirations, normKey);
      if (ts > (result[normKey] || 0)) {
        result[normKey] = ts;
      }
    }
  }
  return result;
};

export const isCrewExpired = (
  crewExpirations: Record<string, any> | undefined | null,
  key: string,
  now: number = Date.now()
): boolean => {
  if (!isTimedCrewKey(key)) return false;
  const ts = getCrewExpiryTimestamp(crewExpirations, key);
  return ts > 0 && ts <= now;
};

export const isTargetCrewActive = (
  player: {
    ships?: Array<{ exists?: boolean; assignedCrew?: string[]; crewExpirations?: Record<string, any> }>;
    crewServices?: Record<string, any>;
    crewExpirations?: Record<string, any>;
  } | null | undefined,
  key: string,
  now: number = Date.now()
): boolean => {
  if (!player) return false;
  const aliases = getCrewAliases(key);

  if (Array.isArray(player.ships) && player.ships.length > 0) {
    const anyActiveShip = player.ships.some((ship) => {
      if (ship.exists === false) return false;
      const hasOnShip = (ship.assignedCrew || []).some((c) => aliases.includes(c));
      if (!hasOnShip) return false;
      const shipTs = getShipCrewExpiryTimestamp(ship, player.crewExpirations, key);
      if (shipTs > 0 && shipTs <= now) return false;
      return true;
    });
    if (anyActiveShip) return true;
    return false;
  }

  const services = player.crewServices || {};
  const hasServiceFlag = aliases.some((a) => Boolean(services[a]));
  if (!hasServiceFlag) return false;
  const expiryTs = getCrewExpiryTimestamp(player.crewExpirations, key);
  if (expiryTs > 0 && expiryTs <= now) return false;
  return true;
};

export const formatCrewRemainingTime = (
  expiresAt: number | undefined | null,
  now: number = Date.now()
): string => {
  if (!expiresAt || !Number.isFinite(expiresAt) || expiresAt <= now) {
    return 'منتهي';
  }
  const totalSeconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return `${days}ي ${hours}س ${String(minutes).padStart(2, '0')}د`;
  }
  return `${String(hours).padStart(2, '0')}س ${String(minutes).padStart(2, '0')}د ${String(seconds).padStart(2, '0')}ث`;
};

export interface ExpiredShipCrewAssignment {
  shipId: string;
  shipName: string;
  crewKey: string;
}

export interface PruneCrewInput {
  ships: ShipState[];
  crewServices: Record<string, any>;
  crewInventory: Record<string, number>;
  crewExpirations: Record<string, number>;
  now?: number;
}

export interface PruneCrewResult {
  changed: boolean;
  expiredKeys: string[];
  expiredAssignments: ExpiredShipCrewAssignment[];
  ships: ShipState[];
  crewServices: Record<string, any>;
  crewInventory: Record<string, number>;
  crewExpirations: Record<string, number>;
}

/**
 * Prunes ONLY expired ship crew assignments (24 hours from ship assignment).
 * Owned `crewInventory` quantities are NEVER deleted or modified.
 */
export const pruneExpiredCrewState = ({
  ships,
  crewServices,
  crewInventory,
  crewExpirations,
  now = Date.now(),
}: PruneCrewInput): PruneCrewResult => {
  let changed = false;
  const expiredAssignments: ExpiredShipCrewAssignment[] = [];
  const expiredKeySet = new Set<string>();
  const nextServices: Record<string, any> = { ...(crewServices || {}) };

  const nextShips: ShipState[] = (ships || []).map((ship) => {
    const rawAssigned = ship.assignedCrew || [];
    const currentShipExps: Record<string, number> = { ...(ship.crewExpirations || {}) };
    const keptCrew: string[] = [];
    const nextShipExps: Record<string, number> = {};
    let shipModified = false;

    for (const rawKey of rawAssigned) {
      const normKey = normalizeTimedCrewKey(rawKey);
      if (!isTimedCrewKey(normKey)) {
        keptCrew.push(rawKey);
        continue;
      }

      const shipTs = getCrewExpiryTimestamp(currentShipExps, normKey);
      const fallbackGlobalTs = shipTs > 0 ? shipTs : getCrewExpiryTimestamp(crewExpirations, normKey);

      if (fallbackGlobalTs > 0 && fallbackGlobalTs <= now) {
        // Assignment on this ship expired after 24 hours -> remove from ship only
        shipModified = true;
        changed = true;
        expiredKeySet.add(normKey);
        expiredAssignments.push({
          shipId: ship.id,
          shipName: ship.name || 'السفينة',
          crewKey: normKey,
        });
        continue;
      }

      const effectiveExpiry = fallbackGlobalTs > now ? fallbackGlobalTs : now + CREW_DURATION_MS;
      if (shipTs !== effectiveExpiry || currentShipExps[normKey] !== effectiveExpiry) {
        shipModified = true;
        changed = true;
      }

      keptCrew.push(rawKey);
      nextShipExps[normKey] = effectiveExpiry;
    }

    // Check if any stale keys remained in ship.crewExpirations that are not in keptCrew
    const prevExpKeys = Object.keys(currentShipExps);
    const nextExpKeys = Object.keys(nextShipExps);
    if (
      prevExpKeys.length !== nextExpKeys.length ||
      prevExpKeys.some((k) => nextShipExps[k] !== currentShipExps[k])
    ) {
      shipModified = true;
      changed = true;
    }

    if (!shipModified) {
      return ship;
    }

    const removedCount = Math.max(0, rawAssigned.length - keptCrew.length);
    return {
      ...ship,
      assignedCrew: keptCrew,
      crewExpirations: nextShipExps,
      crewPower:
        removedCount > 0
          ? Math.max(0, (ship.crewPower || rawAssigned.length * 15) - removedCount * 15)
          : ship.crewPower,
    };
  });

  // Sync crewServices strictly to whether any ship still has the crew assigned
  for (const timedKey of TIMED_CREW_KEYS) {
    const aliases = getCrewAliases(timedKey);
    const anyShipHas = nextShips.some((s) =>
      (s.assignedCrew || []).some((c) => aliases.includes(c))
    );
    for (const alias of aliases) {
      const currentFlag = Boolean(nextServices[alias]);
      if (currentFlag !== anyShipHas) {
        nextServices[alias] = anyShipHas;
        changed = true;
      }
    }
  }

  // Global crewExpirations reflects the active ship assignments (max remaining expiry across ships)
  const nextExpirations = deriveGlobalCrewExpirationsFromShips(nextShips);
  const oldGlobalKeys = Object.keys(crewExpirations || {});
  const newGlobalKeys = Object.keys(nextExpirations);
  if (
    oldGlobalKeys.length !== newGlobalKeys.length ||
    newGlobalKeys.some((k) => Number(crewExpirations?.[k]) !== nextExpirations[k])
  ) {
    changed = true;
  }

  return {
    changed,
    expiredKeys: Array.from(expiredKeySet),
    expiredAssignments,
    ships: nextShips,
    crewServices: nextServices,
    crewInventory: crewInventory || {},
    crewExpirations: nextExpirations,
  };
};
