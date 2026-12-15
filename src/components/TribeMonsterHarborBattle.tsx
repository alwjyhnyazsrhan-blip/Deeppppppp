import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import tribeMonsterIconImg from '../assets/images/tribe_monster_icon_1796481600139.jpg';
import {
  FIXER_LARGE_ICON,
  FIXER_LEGENDARY_ICON,
  FIXER_MEDIUM_ICON,
  FIXER_SMALL_ICON,
  getShipMaxHeart,
  LUCK_PIRATE_ICON,
  normalizeShipEnergyToCargo,
  WEAPON_ATOMIC_BOMB_ICON,
  WEAPON_LARGE_MISSILE_ICON,
  WEAPON_MEDIA_BOMB_ICON,
  WEAPON_MEDIUM_MISSILE_ICON,
  WEAPON_SMALL_MISSILE_ICON,
} from '../data';
import {
  playAtomicBombDropSound,
  playAtomicBombExplosionSound,
  playLargeRocketExplosionSound,
  playLargeRocketIncomingSound,
  playMediaBombExplosionSound,
  playMediumRocketExplosionSound,
  playMediumRocketIncomingSound,
  playSmallRocketExplosionSound,
  playSmallRocketIncomingSound,
  playWaterPlungeSound,
} from '../utils/explosionSound';
import {
  cropHarborBackdrop,
  removeDarkSkyAndCropMonster,
  segmentTribeMonsterRig,
  useCleanBackdropUrl,
  useMonsterCutoutUrl,
  useTribeMonsterRig,
} from '../utils/transparentSprite';
import {
  MONSTER_WEAPON_CONTRIBUTION_POINTS,
  TRIBE_MONSTER_DEFEAT_TRIBE_BONUS,
  TRIBE_MONSTER_SOLO_PLAYER_POINTS,
  TribeMonsterAttackLog,
} from '../utils/tribeProgression';
import { AtomicBombExplosion } from './AtomicBombExplosion';
import { LargeRocketExplosion } from './LargeRocketExplosion';
import { MediumRocketExplosion } from './MediumRocketExplosion';
import { AdBombStrike, FlyingNavalMissile } from './NavalRocketEffects';
import { RealisticBurnEffect } from './RealisticBurnEffect';
import ShipImage from './ShipImage';
import { SmallRocketExplosion } from './SmallRocketExplosion';

export type MonsterWeaponKey = 'smallRocket' | 'mediumRocket' | 'largeRocket' | 'adBomb' | 'atomicBomb';
export type MonsterActionState = 'idle' | 'walking' | 'windup' | 'strike' | 'recoil' | 'dying';

export interface MonsterWeaponOption {
  key: MonsterWeaponKey;
  legacyKey: string;
  name: string;
  damage: number;
  icon: string;
  accent: string;
  border: string;
  bgGradient: string;
  flightMs: number;
}

export const MONSTER_WEAPON_OPTIONS: MonsterWeaponOption[] = [
  {
    key: 'smallRocket',
    legacyKey: 'small_missile',
    name: 'صاروخ صغير',
    damage: 1000,
    icon: WEAPON_SMALL_MISSILE_ICON,
    accent: '#fb923c',
    border: '#f97316',
    bgGradient: 'linear-gradient(180deg, rgba(124, 45, 18, 0.94) 0%, rgba(41, 15, 7, 0.97) 100%)',
    flightMs: 750,
  },
  {
    key: 'mediumRocket',
    legacyKey: 'medium_missile',
    name: 'صاروخ متوسط',
    damage: 5000,
    icon: WEAPON_MEDIUM_MISSILE_ICON,
    accent: '#fde047',
    border: '#eab308',
    bgGradient: 'linear-gradient(180deg, rgba(113, 63, 18, 0.94) 0%, rgba(42, 22, 6, 0.97) 100%)',
    flightMs: 900,
  },
  {
    key: 'largeRocket',
    legacyKey: 'large_missile',
    name: 'صاروخ كبير',
    damage: 10000,
    icon: WEAPON_LARGE_MISSILE_ICON,
    accent: '#38bdf8',
    border: '#0ea5e9',
    bgGradient: 'linear-gradient(180deg, rgba(12, 74, 110, 0.94) 0%, rgba(7, 30, 52, 0.97) 100%)',
    flightMs: 1200,
  },
  {
    key: 'adBomb',
    legacyKey: 'emp_bomb',
    name: 'رسالة التفجير',
    damage: 45000,
    icon: WEAPON_MEDIA_BOMB_ICON,
    accent: '#4ade80',
    border: '#22c55e',
    bgGradient: 'linear-gradient(180deg, rgba(20, 83, 45, 0.94) 0%, rgba(7, 34, 18, 0.97) 100%)',
    flightMs: 850,
  },
  {
    key: 'atomicBomb',
    legacyKey: 'nuke_bomb',
    name: 'الموت الأسود',
    damage: 70000,
    icon: WEAPON_ATOMIC_BOMB_ICON,
    accent: '#f87171',
    border: '#ef4444',
    bgGradient: 'linear-gradient(180deg, rgba(127, 29, 29, 0.94) 0%, rgba(45, 10, 10, 0.97) 100%)',
    flightMs: 1350,
  },
];

export interface MonsterWeaponVisualEffect {
  id: number;
  weaponKey: MonsterWeaponKey;
  phase: 'flying' | 'impact';
  targetX: string;
  targetY: string;
  surfaceY: string;
  damage: number;
  accent: string;
}

export interface MonsterHitPopup {
  id: number;
  damage: number;
  accent: string;
  offsetX: number;
  attackerName?: string;
}

export const getMonsterWeaponQty = (
  weapons: Record<string, number> | undefined | null,
  key: MonsterWeaponKey,
  legacyKey: string
): number => {
  if (!weapons) return 0;
  const primary = Number(weapons[key]);
  const legacy = Number(weapons[legacyKey]);
  if (Number.isFinite(primary) && primary > 0) return primary;
  if (Number.isFinite(legacy) && legacy > 0) return legacy;
  return Number.isFinite(primary) ? Math.max(0, primary) : Number.isFinite(legacy) ? Math.max(0, legacy) : 0;
};

export const TRIBE_MONSTER_HARBOR_BG_SRC = '/assets/aistudio/IMG-20261205-WA0017_19227ee4.jpg';
const TRIBE_MONSTER_SPRITE_SRC = '/assets/aistudio/IMG-20261205-WA0016_a3267eb3.jpg';

export const TRIBE_MONSTER_SOLO_MAX_HP = 1_100_000;
export const TRIBE_MONSTER_SOLO_STRIKE_DAMAGE = 5_000;

export const TRIBE_MONSTER_SOLO_REWARDS = [
  { key: 'atomicBomb', label: 'قنبلة الموت الأسود', qty: 2, icon: WEAPON_ATOMIC_BOMB_ICON, accent: '#f87171' },
  { key: 'adBomb', label: 'رسالة التفجير', qty: 2, icon: WEAPON_MEDIA_BOMB_ICON, accent: '#4ade80' },
  { key: 'fixer_epic', label: 'مصلح يصلح كل السفن', qty: 3, icon: FIXER_LEGENDARY_ICON, accent: '#facc15' },
  { key: 'fixer_lg', label: 'مصلح كبير', qty: 2, icon: FIXER_LARGE_ICON, accent: '#38bdf8' },
  { key: 'luck', label: 'حظ', qty: 2, icon: LUCK_PIRATE_ICON, accent: '#a7f3d0' },
] as const;

export const TRIBE_MONSTER_COOP_REWARDS = [
  { key: 'atomicBomb', label: 'قنبلة الموت الأسود', qty: 1, icon: WEAPON_ATOMIC_BOMB_ICON, accent: '#f87171' },
  { key: 'adBomb', label: 'رسالة التفجير', qty: 1, icon: WEAPON_MEDIA_BOMB_ICON, accent: '#4ade80' },
  { key: 'fixer_epic', label: 'مصلح يصلح كل السفن', qty: 1, icon: FIXER_LEGENDARY_ICON, accent: '#facc15' },
  { key: 'fixer_lg', label: 'مصلح كبير', qty: 1, icon: FIXER_LARGE_ICON, accent: '#38bdf8' },
  { key: 'luck', label: 'حظ', qty: 1, icon: LUCK_PIRATE_ICON, accent: '#a7f3d0' },
] as const;

interface ShipStrikeVisual {
  id: number;
  damage: number;
  shipDestroyed: boolean;
}

export interface TribeMonsterHarborBattleProps {
  isOpen: boolean;
  onClose: () => void;
  selectedShipId: string;
  currentUserId?: string;
  ships: any[];
  shipsRef: React.MutableRefObject<any[]>;
  setShips: React.Dispatch<React.SetStateAction<any[]>>;
  weapons: Record<string, number>;
  setWeapons: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  tribeId: string;
  tribeName: string;
  monsterLevel: number;
  sharedMonster?: {
    level: number;
    hp: number;
    maxHp: number;
    attackLog?: TribeMonsterAttackLog[];
    currentRoundAttackerIds?: string[];
    currentRoundWeaponPoints?: Record<string, number>;
    currentRoundMemberShips?: Record<string, string>;
    lastDefeatMemberPoints?: Record<string, number>;
  } | null;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onWeaponConsumed?: (info: {
    weaponKey: MonsterWeaponKey;
    legacyKey: string;
    nextWeapons: Record<string, number>;
  }) => void;
  onMonsterWeaponContribution?: (info: {
    weaponKey: MonsterWeaponKey;
    weaponName: string;
    damage: number;
    pointsEarned: number;
    isKill: boolean;
    monsterLevel: number;
    nextHp: number;
  }) => void;
  lastRemoteMonsterHit?: {
    id: number;
    attackerId: string;
    attackerName: string;
    damage: number;
    monsterLevel: number;
  } | null;
  onSoloVictoryRewards: (info: {
    monsterLevel: number;
    roundAttackerIds: string[];
    isCoopKill: boolean;
  }) => void;
  onShipRepairClick?: (ship: any) => void;
  onRepairShip?: (
    shipId: string,
    type: 'small' | 'medium' | 'large' | 'legendary' | 'gold' | 'gems'
  ) => Promise<void> | void;
  crewServices?: Record<string, any>;
  gold?: number;
  gems?: number;
  isRepairModalOpen?: boolean;
  canStartOrContinueSolo?: () => boolean;
  onShipDamaged?: (shipId: string, damage: number, updatedShips: any[]) => void;
}

export const TribeMonsterHarborBattle: React.FC<TribeMonsterHarborBattleProps> = ({
  isOpen,
  onClose,
  selectedShipId,
  currentUserId = '',
  ships,
  shipsRef,
  setShips,
  weapons,
  setWeapons,
  tribeId,
  tribeName,
  monsterLevel,
  sharedMonster = null,
  showToast,
  onWeaponConsumed,
  onMonsterWeaponContribution,
  lastRemoteMonsterHit = null,
  onSoloVictoryRewards,
  onShipRepairClick,
  onRepairShip,
  crewServices = {},
  gold = 0,
  gems: _gems = 0,
  isRepairModalOpen = false,
  canStartOrContinueSolo,
  onShipDamaged,
}) => {
  const cleanBackdropUrl = useCleanBackdropUrl(TRIBE_MONSTER_HARBOR_BG_SRC, 0.175);
  const tribeMonsterUrl = useMonsterCutoutUrl(TRIBE_MONSTER_SPRITE_SRC);
  const tribeMonsterRig = useTribeMonsterRig(TRIBE_MONSTER_SPRITE_SRC);

  const [encounterLevel, setEncounterLevel] = useState<number>(monsterLevel);
  const [monsterMaxHp, setMonsterMaxHp] = useState<number>(TRIBE_MONSTER_SOLO_MAX_HP);
  const [monsterHp, setMonsterHp] = useState<number>(TRIBE_MONSTER_SOLO_MAX_HP);
  const [battleOutcome, setBattleOutcome] = useState<'active' | 'victory' | 'defeat'>('active');
  const [victoryRewardMode, setVictoryRewardMode] = useState<'solo' | 'coop'>('solo');
  const [showOutcomeModal, setShowOutcomeModal] = useState<boolean>(false);
  const [showAttackLogDropdown, setShowAttackLogDropdown] = useState<boolean>(false);

  // Selected ship arrival & sailing state
  const [shipPos, setShipPos] = useState<{ x: number; y: number }>({ x: -16, y: 67 });
  const [shipMoving, setShipMoving] = useState<boolean>(true);
  const [shipArrived, setShipArrived] = useState<boolean>(false);
  const [isShipShaking, setIsShipShaking] = useState<boolean>(false);
  const [shipStrikeVisual, setShipStrikeVisual] = useState<ShipStrikeVisual | null>(null);

  // Monster position & combat state
  const [monsterPos, setMonsterPos] = useState<{ x: number; y: number }>({ x: 74, y: 60 });
  const [monsterFacing, setMonsterFacing] = useState<1 | -1>(-1);
  const [monsterAction, setMonsterAction] = useState<MonsterActionState>('idle');
  const [isMonsterShaking, setIsMonsterShaking] = useState<boolean>(false);
  const [monsterHitPopups, setMonsterHitPopups] = useState<MonsterHitPopup[]>([]);
  const [weaponEffects, setWeaponEffects] = useState<MonsterWeaponVisualEffect[]>([]);
  const [playerAttackCount, setPlayerAttackCount] = useState<number>(0);
  const [sessionTribePoints, setSessionTribePoints] = useState<number>(0);
  const [victoryPlayerPoints, setVictoryPlayerPoints] = useState<number>(TRIBE_MONSTER_SOLO_PLAYER_POINTS);

  const prevOpenRef = useRef<boolean>(false);
  const encounterLevelRef = useRef<number>(monsterLevel);
  const monsterMaxHpRef = useRef<number>(TRIBE_MONSTER_SOLO_MAX_HP);
  const monsterHpRef = useRef<number>(TRIBE_MONSTER_SOLO_MAX_HP);
  const sharedMonsterRef = useRef<{
    level: number;
    hp: number;
    maxHp: number;
    attackLog?: TribeMonsterAttackLog[];
    currentRoundAttackerIds?: string[];
    currentRoundWeaponPoints?: Record<string, number>;
    currentRoundMemberShips?: Record<string, string>;
    lastDefeatMemberPoints?: Record<string, number>;
  } | null>(sharedMonster);
  sharedMonsterRef.current = sharedMonster;
  const currentUserIdRef = useRef<string>(currentUserId || '');
  currentUserIdRef.current = currentUserId || '';
  const battleOutcomeRef = useRef<'active' | 'victory' | 'defeat'>('active');
  const monsterPosRef = useRef<{ x: number; y: number }>({ x: 74, y: 60 });
  const playerAttackCountRef = useRef<number>(0);
  const initialRoundWeaponPtsRef = useRef<number>(0);
  const sessionWeaponPointsRef = useRef<number>(0);
  const attackLockRef = useRef<number>(0);
  const holdMoveUntilRef = useRef<number>(0);
  const pendingTimersRef = useRef<number[]>([]);
  const effectSeqRef = useRef<number>(1);
  const weaponsRef = useRef<Record<string, number>>(weapons || {});
  weaponsRef.current = weapons || {};
  const tribeIdRef = useRef<string>(tribeId || '');
  tribeIdRef.current = tribeId || '';
  const selectedShipIdRef = useRef<string>(selectedShipId || '');
  selectedShipIdRef.current = selectedShipId || '';

  const onWeaponConsumedRef = useRef(onWeaponConsumed);
  onWeaponConsumedRef.current = onWeaponConsumed;
  const onMonsterWeaponContributionRef = useRef(onMonsterWeaponContribution);
  onMonsterWeaponContributionRef.current = onMonsterWeaponContribution;
  const onSoloVictoryRewardsRef = useRef(onSoloVictoryRewards);
  onSoloVictoryRewardsRef.current = onSoloVictoryRewards;
  const onShipRepairClickRef = useRef(onShipRepairClick);
  onShipRepairClickRef.current = onShipRepairClick;
  const canStartOrContinueSoloRef = useRef(canStartOrContinueSolo);
  canStartOrContinueSoloRef.current = canStartOrContinueSolo;
  const onShipDamagedRef = useRef(onShipDamaged);
  onShipDamagedRef.current = onShipDamaged;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Preload cropped backdrop, cutout, and articulated Tribe Monster rig
  useEffect(() => {
    void cropHarborBackdrop(TRIBE_MONSTER_HARBOR_BG_SRC, 0.175);
    void removeDarkSkyAndCropMonster(TRIBE_MONSTER_SPRITE_SRC);
    void segmentTribeMonsterRig(TRIBE_MONSTER_SPRITE_SRC);
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pendingTimersRef.current = pendingTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    pendingTimersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    pendingTimersRef.current.forEach((id) => window.clearTimeout(id));
    pendingTimersRef.current = [];
  }, []);

  // Initialize / reset encounter when opened
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (!isOpen) {
      clearAllTimers();
      battleOutcomeRef.current = 'active';
      setWeaponEffects([]);
      setMonsterHitPopups([]);
      setShipStrikeVisual(null);
      setMonsterAction('idle');
      setIsMonsterShaking(false);
      setIsShipShaking(false);
      setShowOutcomeModal(false);
      setShowAttackLogDropdown(false);
      setPlayerAttackCount(0);
      playerAttackCountRef.current = 0;
      initialRoundWeaponPtsRef.current = 0;
      sessionWeaponPointsRef.current = 0;
      return;
    }

    if (!wasOpen && isOpen) {
      clearAllTimers();
      const activeShared = sharedMonsterRef.current;
      const activeLevel = activeShared ? activeShared.level : monsterLevel;
      const nextMaxHp = TRIBE_MONSTER_SOLO_MAX_HP;
      const nextHp =
        activeShared && typeof activeShared.hp === 'number' && activeShared.hp > 0
          ? Math.min(nextMaxHp, activeShared.hp)
          : nextMaxHp;

      encounterLevelRef.current = activeLevel;
      setEncounterLevel(activeLevel);
      monsterMaxHpRef.current = nextMaxHp;
      setMonsterMaxHp(nextMaxHp);
      monsterHpRef.current = nextHp;
      setMonsterHp(nextHp);

      battleOutcomeRef.current = 'active';
      setBattleOutcome('active');
      setVictoryRewardMode('solo');
      setShowOutcomeModal(false);
      setShowAttackLogDropdown(false);
      setMonsterPos({ x: 74, y: 60 });
      monsterPosRef.current = { x: 74, y: 60 };
      setMonsterFacing(-1);
      setMonsterAction('idle');
      setIsMonsterShaking(false);
      setIsShipShaking(false);
      setMonsterHitPopups([]);
      setShipStrikeVisual(null);
      setWeaponEffects([]);
      setPlayerAttackCount(0);
      playerAttackCountRef.current = 0;
      const myUidAtOpen = (currentUserIdRef.current || '').trim();
      initialRoundWeaponPtsRef.current = myUidAtOpen
        ? Math.max(0, Number(activeShared?.currentRoundWeaponPoints?.[myUidAtOpen] || 0))
        : 0;
      sessionWeaponPointsRef.current = 0;
      setSessionTribePoints(0);
      holdMoveUntilRef.current = 0;

      // Start the chosen ship off-screen left and sail smoothly into the Tribe Monster Harbor
      setShipPos({ x: -16, y: 67 });
      setShipMoving(true);
      setShipArrived(false);

      scheduleTimer(() => {
        playWaterPlungeSound();
        setShipPos({ x: 25, y: 67 });
      }, 60);

      scheduleTimer(() => {
        setShipMoving(false);
        setShipArrived(true);
        playWaterPlungeSound();
      }, 1450);
    }
  }, [isOpen, selectedShipId, monsterLevel, clearAllTimers, scheduleTimer]);

  // Keep open Harbor Tribe Monster HP/level synchronized with shared Tribe Monster state
  useEffect(() => {
    if (!isOpen || !sharedMonster || battleOutcome === 'victory' || battleOutcomeRef.current === 'victory') return;

    if (sharedMonster.level > encounterLevelRef.current) {
      battleOutcomeRef.current = 'victory';
      setBattleOutcome('victory');
      monsterHpRef.current = 0;
      setMonsterHp(0);
      setMonsterAction('dying');
      setShipStrikeVisual(null);
      playWaterPlungeSound();
      showToastRef.current?.('🏆 تم القضاء على وحش القبيلة بواسطة أحد أعضاء قبيلتك!', 'success');
      scheduleTimer(() => {
        onCloseRef.current?.();
      }, 1250);
      return;
    }

    if (sharedMonster.level === encounterLevelRef.current && sharedMonster.hp !== monsterHpRef.current) {
      monsterHpRef.current = sharedMonster.hp;
      setMonsterHp(sharedMonster.hp);
    }
  }, [isOpen, battleOutcome, sharedMonster, scheduleTimer]);

  const lastHandledRemoteHitIdRef = useRef<number>(0);
  useEffect(() => {
    if (!isOpen || !lastRemoteMonsterHit || battleOutcomeRef.current !== 'active') return;
    if (lastRemoteMonsterHit.id === lastHandledRemoteHitIdRef.current) return;
    if (lastRemoteMonsterHit.monsterLevel !== encounterLevelRef.current) return;
    const myId = (currentUserIdRef.current || '').trim();
    if (myId && lastRemoteMonsterHit.attackerId === myId) return;

    lastHandledRemoteHitIdRef.current = lastRemoteMonsterHit.id;
    const popupId = effectSeqRef.current++;
    setIsMonsterShaking(true);
    setMonsterHitPopups((prev) => [
      ...prev.slice(-4),
      {
        id: popupId,
        damage: lastRemoteMonsterHit.damage,
        accent: '#38bdf8',
        offsetX: Math.round((Math.random() - 0.5) * 80),
        attackerName: lastRemoteMonsterHit.attackerName,
      },
    ]);
    scheduleTimer(() => setIsMonsterShaking(false), 320);
    scheduleTimer(() => {
      setMonsterHitPopups((prev) => prev.filter((p) => p.id !== popupId));
    }, 1150);
  }, [isOpen, lastRemoteMonsterHit, scheduleTimer]);

  const selectedShip = useMemo(() => {
    const raw = (ships || []).find((s) => s?.exists !== false && s?.id === selectedShipId);
    return raw ? normalizeShipEnergyToCargo(raw, false) : null;
  }, [ships, selectedShipId]);

  const shipMaxHeart = selectedShip ? getShipMaxHeart(selectedShip) : 10_000;
  const shipCurHeart = selectedShip
    ? typeof selectedShip.heart === 'number'
      ? Math.max(0, Math.min(selectedShip.heart, shipMaxHeart))
      : shipMaxHeart
    : 0;
  const shipHpPct =
    shipMaxHeart <= 0 || shipCurHeart <= 0
      ? 0
      : Math.max(2, Math.min(100, Math.round((shipCurHeart / shipMaxHeart) * 100)));
  const isShipDestroyed = !selectedShip || shipCurHeart <= 0;

  const monsterHpPct =
    monsterHp <= 0 || monsterMaxHp <= 0
      ? 0
      : Math.max(2, Math.min(100, Math.round((monsterHp / monsterMaxHp) * 100)));
  const isMonsterDefeated = battleOutcome === 'victory' || monsterHp <= 0 || monsterAction === 'dying';
  const isMonsterVanished = isMonsterDefeated;
  const isCoopRoundActive = useMemo(() => {
    const myId = (currentUserId || '').trim();
    const raw = Array.isArray(sharedMonster?.currentRoundAttackerIds)
      ? sharedMonster.currentRoundAttackerIds
      : [];
    return raw.some((id) => id && id !== myId);
  }, [sharedMonster?.currentRoundAttackerIds, currentUserId]);
  const attackLogEntries = useMemo<TribeMonsterAttackLog[]>(
    () => (Array.isArray(sharedMonster?.attackLog) ? sharedMonster.attackLog : []),
    [sharedMonster?.attackLog]
  );

  // Automatically resume battle right inside the arena once the destroyed ship is repaired
  useEffect(() => {
    if (!isOpen) return;
    if (battleOutcome === 'defeat' && selectedShip && shipCurHeart > 0) {
      battleOutcomeRef.current = 'active';
      setBattleOutcome('active');
      setShowOutcomeModal(false);
      setShipStrikeVisual(null);
      setMonsterPos({ x: 74, y: 60 });
      monsterPosRef.current = { x: 74, y: 60 };
      setMonsterAction('idle');
      playerAttackCountRef.current = 0;
      setPlayerAttackCount(0);
    }
  }, [isOpen, battleOutcome, selectedShip, shipCurHeart]);

  // Monster counterattack loop: starts after player ship arrives and lands at least 1 attack
  // Full living cycle: coil back & raise claws -> pounce across water onto the ship -> dual claw slash -> spring back!
  const hasAttackedMonsterOnce = playerAttackCount >= 1;
  useEffect(() => {
    if (!isOpen || !shipArrived || battleOutcome !== 'active' || !hasAttackedMonsterOnce || isRepairModalOpen) return;

    let cancelled = false;
    let cycleTimer: number | null = null;

    const runMonsterStrikeCycle = () => {
      if (cancelled || battleOutcomeRef.current !== 'active' || monsterHpRef.current <= 0) return;

      const liveShips = shipsRef.current || [];
      const targetIdx = liveShips.findIndex(
        (s: any) => s?.exists !== false && s?.id === selectedShipIdRef.current
      );
      if (targetIdx < 0) {
        battleOutcomeRef.current = 'defeat';
        setBattleOutcome('defeat');
        setMonsterAction('idle');
        playWaterPlungeSound();
        setShowOutcomeModal(true);
        return;
      }

      const normTarget = normalizeShipEnergyToCargo(liveShips[targetIdx], false);
      const maxH = getShipMaxHeart(normTarget);
      const curH = typeof normTarget.heart === 'number' ? Math.min(normTarget.heart, maxH) : maxH;
      if (curH <= 0) {
        battleOutcomeRef.current = 'defeat';
        setBattleOutcome('defeat');
        setMonsterAction('idle');
        playWaterPlungeSound();
        setShowOutcomeModal(true);
        return;
      }

      // Phase 1: Stalk/creep slightly forward & coil back with raised arms and glowing claws
      setMonsterFacing(-1);
      setMonsterAction('windup');
      const coilX = 66;
      const coilY = 59;
      monsterPosRef.current = { x: coilX, y: coilY };
      setMonsterPos({ x: coilX, y: coilY });
      playWaterPlungeSound();

      cycleTimer = window.setTimeout(() => {
        if (cancelled || battleOutcomeRef.current !== 'active' || monsterHpRef.current <= 0) return;

        // Phase 2: Surge & pounce right onto the ship with lunging claws!
        const pounceX = 35;
        const pounceY = 65;
        monsterPosRef.current = { x: pounceX, y: pounceY };
        setMonsterPos({ x: pounceX, y: pounceY });
        setMonsterFacing(-1);
        setMonsterAction('strike');

        cycleTimer = window.setTimeout(() => {
          if (cancelled || battleOutcomeRef.current !== 'active' || monsterHpRef.current <= 0) return;

          const latestShips = shipsRef.current || [];
          const idx = latestShips.findIndex(
            (s: any) => s?.exists !== false && s?.id === selectedShipIdRef.current
          );
          if (idx < 0) return;

          const latestNorm = normalizeShipEnergyToCargo(latestShips[idx], false);
          const latestMaxH = getShipMaxHeart(latestNorm);
          const latestCurH =
            typeof latestNorm.heart === 'number' ? Math.min(latestNorm.heart, latestMaxH) : latestMaxH;

          const strikeDamage = TRIBE_MONSTER_SOLO_STRIKE_DAMAGE; // 5,000 damage
          const newHeart = Math.max(0, latestCurH - strikeDamage);
          const destroyed = newHeart <= 0;

          const updatedShips = latestShips.map((s: any, i: number) => {
            const norm = normalizeShipEnergyToCargo(s, false);
            const mH = getShipMaxHeart(norm);
            if (i === idx) {
              return {
                ...norm,
                maxHeart: mH,
                heart: newHeart,
                energySyncedToCargo: true,
                ...(destroyed ? { moving: false, status: 'docked' } : {}),
              };
            }
            return norm;
          });

          shipsRef.current = updatedShips;
          setShips(updatedShips);
          onShipDamagedRef.current?.(selectedShipIdRef.current, strikeDamage, updatedShips);

          setIsShipShaking(true);
          setShipStrikeVisual({
            id: Date.now(),
            damage: strikeDamage,
            shipDestroyed: destroyed,
          });
          playMediumRocketExplosionSound();

          scheduleTimer(() => {
            if (!cancelled) setIsShipShaking(false);
          }, 420);

          scheduleTimer(() => {
            if (!cancelled) setShipStrikeVisual(null);
          }, 1350);

          if (destroyed) {
            battleOutcomeRef.current = 'defeat';
            setBattleOutcome('defeat');
            setMonsterAction('idle');
            monsterPosRef.current = { x: 64, y: 60 };
            setMonsterPos({ x: 64, y: 60 });
            playWaterPlungeSound();
            scheduleTimer(() => {
              if (!cancelled) setShowOutcomeModal(true);
            }, 950);
            return;
          }

          // Spring back into water stance during the 1-second pause between strikes
          scheduleTimer(() => {
            if (!cancelled && battleOutcomeRef.current === 'active' && monsterHpRef.current > 0) {
              setMonsterAction('recoil');
              monsterPosRef.current = { x: 68, y: 60 };
              setMonsterPos({ x: 68, y: 60 });
            }
          }, 220);

          // Wait 1.5 seconds (1500ms) before starting the next strike cycle
          cycleTimer = window.setTimeout(() => {
            if (cancelled || battleOutcomeRef.current !== 'active' || monsterHpRef.current <= 0) return;
            runMonsterStrikeCycle();
          }, 1500);
        }, 220);
      }, 250);
    };

    cycleTimer = window.setTimeout(runMonsterStrikeCycle, 250);

    return () => {
      cancelled = true;
      if (cycleTimer !== null) window.clearTimeout(cycleTimer);
    };
  }, [isOpen, shipArrived, battleOutcome, hasAttackedMonsterOnce, isRepairModalOpen, shipsRef, setShips, scheduleTimer]);

  const applyWeaponDamageToMonster = useCallback(
    (weapon: MonsterWeaponOption) => {
      if (battleOutcomeRef.current === 'victory' || monsterHpRef.current <= 0) return;

      const popupId = effectSeqRef.current++;
      setIsMonsterShaking(true);
      setMonsterHitPopups((prev) => [
        ...prev.slice(-4),
        {
          id: popupId,
          damage: weapon.damage,
          accent: weapon.accent,
          offsetX: Math.round((Math.random() - 0.5) * 70),
        },
      ]);

      scheduleTimer(() => setIsMonsterShaking(false), 380);
      scheduleTimer(() => {
        setMonsterHitPopups((prev) => prev.filter((p) => p.id !== popupId));
      }, 1050);

      const prevHp = monsterHpRef.current;
      const actualDamage = Math.min(prevHp, weapon.damage);
      const nextHp = Math.max(0, prevHp - weapon.damage);
      monsterHpRef.current = nextHp;
      setMonsterHp(nextHp);

      const nextCount = playerAttackCountRef.current + 1;
      playerAttackCountRef.current = nextCount;
      setPlayerAttackCount(nextCount);

      const isKill = nextHp <= 0;
      const hitPts = (tribeIdRef.current || '').trim() ? (MONSTER_WEAPON_CONTRIBUTION_POINTS[weapon.key] || 0) : 0;
      const myId = (currentUserIdRef.current || '').trim();
      const priorRoundWeaponPts = myId ? Math.max(0, Number(sharedMonsterRef.current?.currentRoundWeaponPoints?.[myId] || 0)) : 0;

      if ((tribeIdRef.current || '').trim()) {
        if (hitPts > 0) {
          sessionWeaponPointsRef.current += hitPts;
          setSessionTribePoints((prev) => prev + hitPts);
          onMonsterWeaponContributionRef.current?.({
            weaponKey: weapon.key,
            weaponName: weapon.name,
            damage: actualDamage,
            pointsEarned: hitPts,
            isKill,
            monsterLevel: encounterLevelRef.current,
            nextHp,
          });
        }
      }

      if (isKill) {
        const existingRoundAttackers = Array.isArray(sharedMonsterRef.current?.currentRoundAttackerIds)
          ? sharedMonsterRef.current!.currentRoundAttackerIds!
          : [];
        const mergedRoundAttackers = Array.from(
          new Set([...existingRoundAttackers, ...(myId ? [myId] : [])].map((id) => String(id || '').trim()).filter(Boolean))
        );
        const otherAttackers = mergedRoundAttackers.filter((id) => id && id !== myId);
        const isCoopKill = otherAttackers.length > 0;
        const accumulatedRoundWeaponPts = Math.max(
          priorRoundWeaponPts + hitPts,
          initialRoundWeaponPtsRef.current + sessionWeaponPointsRef.current
        );
        const earnedPlayerPts = isCoopKill
          ? accumulatedRoundWeaponPts
          : TRIBE_MONSTER_SOLO_PLAYER_POINTS;

        setVictoryRewardMode(isCoopKill ? 'coop' : 'solo');
        setVictoryPlayerPoints(earnedPlayerPts);
        battleOutcomeRef.current = 'victory';
        setBattleOutcome('victory');
        setMonsterAction('dying');
        setShipStrikeVisual(null);
        playWaterPlungeSound();
        onSoloVictoryRewardsRef.current({
          monsterLevel: encounterLevelRef.current,
          roundAttackerIds: mergedRoundAttackers,
          isCoopKill,
        });
        scheduleTimer(() => {
          setShowOutcomeModal(true);
        }, 1050);
      }
    },
    [scheduleTimer]
  );

  const handleFireWeapon = useCallback(
    (weapon: MonsterWeaponOption) => {
      if (!shipArrived) {
        showToast('⛵ انتظر لحظة حتى تصل سفينتك إلى موقع القتال في ميناء وحش القبيلة!', 'info');
        return;
      }
      if (battleOutcomeRef.current !== 'active' || monsterHpRef.current <= 0) return;

      if (playerAttackCountRef.current === 0 && canStartOrContinueSoloRef.current && !canStartOrContinueSoloRef.current()) {
        onCloseRef.current?.();
        return;
      }

      if (isShipDestroyed) {
        showToast('💀 سفينتك مدمرة — أصلحها هنا في ساحة المواجهة لمواصلة الإطلاق!', 'error');
        setShowOutcomeModal(true);
        return;
      }

      const now = Date.now();
      if (now - attackLockRef.current < 180) return;
      attackLockRef.current = now;

      const liveWeapons = weaponsRef.current || {};
      const currentQty = getMonsterWeaponQty(liveWeapons, weapon.key, weapon.legacyKey);
      if (currentQty <= 0) {
        showToast(`❌ لا تملك ${weapon.name} في مخزنك! يمكنك شراؤه من المتجر.`, 'error');
        return;
      }

      const nextQty = Math.max(0, currentQty - 1);
      const nextWeapons: Record<string, number> = {
        ...liveWeapons,
        [weapon.key]: nextQty,
        ...(liveWeapons[weapon.legacyKey] !== undefined ? { [weapon.legacyKey]: nextQty } : {}),
      };
      weaponsRef.current = nextWeapons;
      setWeapons(nextWeapons);
      onWeaponConsumedRef.current?.({
        weaponKey: weapon.key,
        legacyKey: weapon.legacyKey,
        nextWeapons,
      });

      holdMoveUntilRef.current = Math.max(holdMoveUntilRef.current, now + weapon.flightMs + 260);

      const curPos = monsterPosRef.current;
      const targetX = `${curPos.x.toFixed(1)}%`;
      const targetY = `${Math.max(22, curPos.y - 3).toFixed(1)}%`;
      const surfaceY = `${Math.max(18, curPos.y - 12).toFixed(1)}%`;
      const effectId = effectSeqRef.current++;

      setWeaponEffects((prev) => [
        ...prev,
        {
          id: effectId,
          weaponKey: weapon.key,
          phase: 'flying',
          targetX,
          targetY,
          surfaceY,
          damage: weapon.damage,
          accent: weapon.accent,
        },
      ]);

      if (weapon.key === 'smallRocket') {
        playSmallRocketIncomingSound();
        scheduleTimer(() => {
          playSmallRocketExplosionSound();
          setWeaponEffects((prev) =>
            prev.map((eff) => (eff.id === effectId ? { ...eff, phase: 'impact' } : eff))
          );
          applyWeaponDamageToMonster(weapon);
        }, weapon.flightMs);
      } else if (weapon.key === 'mediumRocket') {
        playMediumRocketIncomingSound();
        scheduleTimer(() => {
          playMediumRocketExplosionSound();
          setWeaponEffects((prev) =>
            prev.map((eff) => (eff.id === effectId ? { ...eff, phase: 'impact' } : eff))
          );
          applyWeaponDamageToMonster(weapon);
        }, weapon.flightMs);
      } else if (weapon.key === 'largeRocket') {
        playLargeRocketIncomingSound();
        scheduleTimer(() => {
          playLargeRocketExplosionSound();
          setWeaponEffects((prev) =>
            prev.map((eff) => (eff.id === effectId ? { ...eff, phase: 'impact' } : eff))
          );
          applyWeaponDamageToMonster(weapon);
        }, weapon.flightMs);
      } else if (weapon.key === 'atomicBomb') {
        playAtomicBombDropSound();
      }
    },
    [shipArrived, isShipDestroyed, setWeapons, showToast, scheduleTimer, applyWeaponDamageToMonster]
  );

  const handleDetonateWeaponEffect = useCallback(
    (effectId: number, weaponKey: MonsterWeaponKey) => {
      const weapon = MONSTER_WEAPON_OPTIONS.find((w) => w.key === weaponKey);
      if (!weapon) return;
      if (weaponKey === 'adBomb') {
        playMediaBombExplosionSound();
      } else if (weaponKey === 'atomicBomb') {
        playAtomicBombExplosionSound();
      }
      setWeaponEffects((prev) =>
        prev.map((eff) => (eff.id === effectId ? { ...eff, phase: 'impact' } : eff))
      );
      applyWeaponDamageToMonster(weapon);
    },
    [applyWeaponDamageToMonster]
  );

  const handleRemoveWeaponEffect = useCallback((effectId: number) => {
    setWeaponEffects((prev) => prev.filter((eff) => eff.id !== effectId));
  }, []);

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 'var(--bottom-nav-height)',
        zIndex: 85,
        overflow: 'hidden',
        backgroundColor: '#05081c',
        fontFamily: 'Cairo, sans-serif',
      }}
    >
      <style>{`
        @keyframes tm-ship-bob {
          0%, 100% { transform: translateY(0px) rotate(-0.8deg); }
          50% { transform: translateY(-7px) rotate(1.1deg); }
        }
        @keyframes tm-ship-shake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-10px, 4px); }
          45% { transform: translate(10px, -4px); }
          75% { transform: translate(-6px, 3px); }
        }
        @keyframes tm-monster-idle {
          0%, 100% { transform: translateY(0px) rotate(-1deg) scale(1); }
          50% { transform: translateY(-8px) rotate(1.5deg) scale(1.03); }
        }
        @keyframes tm-monster-walk {
          0% { transform: translateY(0px) rotate(-3deg) scale(1.02); }
          50% { transform: translateY(-13px) rotate(3deg) scale(1.06); }
          100% { transform: translateY(0px) rotate(-3deg) scale(1.02); }
        }
        @keyframes tm-monster-windup {
          0% { transform: translate(0, 0) rotate(0deg) scale(1); }
          100% { transform: translate(-8%, -6%) rotate(-10deg) scale(1.08); }
        }
        @keyframes tm-monster-slam {
          0% { transform: translate(-8%, -6%) rotate(-10deg) scale(1.08); }
          45% { transform: translate(14%, 4%) rotate(18deg) scale(1.18); }
          100% { transform: translate(8%, 2%) rotate(11deg) scale(1.11); }
        }
        @keyframes tm-monster-recoil {
          0% { transform: translate(8%, 2%) rotate(11deg) scale(1.11); }
          100% { transform: translate(0, 0) rotate(-2deg) scale(1); }
        }
        @keyframes tm-rig-tentacles-idle {
          0%, 100% { transform: translateY(0px) skewX(-2deg) scaleX(1); }
          50% { transform: translateY(3px) skewX(3deg) scaleX(1.04); }
        }
        @keyframes tm-rig-tentacles-lunge {
          0% { transform: scaleY(0.95) skewX(4deg); }
          50% { transform: scaleY(1.08) skewX(-7deg); }
          100% { transform: scaleY(1) skewX(-2deg); }
        }
        @keyframes tm-rig-torso-idle {
          0%, 100% { transform: translateY(0px) rotate(-1.5deg) scaleY(1); }
          50% { transform: translateY(-4px) rotate(2deg) scaleY(1.03); }
        }
        @keyframes tm-rig-torso-windup {
          0% { transform: translate(0, 0) rotate(0deg) scale(1); }
          100% { transform: translate(-5%, -4%) rotate(-13deg) scale(1.04, 1.07); }
        }
        @keyframes tm-rig-torso-strike {
          0% { transform: translate(-5%, -4%) rotate(-13deg) scale(1.04, 1.07); }
          45% { transform: translate(11%, 5%) rotate(20deg) scale(1.14, 1.05); }
          100% { transform: translate(6%, 3%) rotate(12deg) scale(1.08, 1.03); }
        }
        @keyframes tm-rig-left-arm-idle {
          0%, 100% { transform: rotate(-4deg) translate(0, 0); }
          50% { transform: rotate(9deg) translate(-2%, -3%); }
        }
        @keyframes tm-rig-left-arm-windup {
          0% { transform: rotate(0deg) translate(0, 0); }
          100% { transform: rotate(52deg) translate(-7%, -11%) scale(1.06); }
        }
        @keyframes tm-rig-left-arm-strike {
          0% { transform: rotate(52deg) translate(-7%, -11%) scale(1.06); }
          42% { transform: rotate(-76deg) translate(16%, 9%) scale(1.18); }
          100% { transform: rotate(-48deg) translate(10%, 5%) scale(1.1); }
        }
        @keyframes tm-rig-right-arm-idle {
          0%, 100% { transform: rotate(5deg) translate(0, 0); }
          50% { transform: rotate(-11deg) translate(3%, -3%); }
        }
        @keyframes tm-rig-right-arm-windup {
          0% { transform: rotate(0deg) translate(0, 0); }
          100% { transform: rotate(46deg) translate(-6%, -10%) scale(1.06); }
        }
        @keyframes tm-rig-right-arm-strike {
          0% { transform: rotate(46deg) translate(-6%, -10%) scale(1.06); }
          35% { transform: rotate(-84deg) translate(18%, 7%) scale(1.22); }
          100% { transform: rotate(-56deg) translate(12%, 4%) scale(1.12); }
        }
        @keyframes tm-claw-gleam {
          0% { opacity: 0.35; transform: scale(0.75) rotate(-8deg); }
          50% { opacity: 1; transform: scale(1.22) rotate(6deg); }
          100% { opacity: 0.85; transform: scale(1.05) rotate(0deg); }
        }
        @keyframes tm-hit-shake {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(-11px, 5px) scale(0.94); }
          55% { transform: translate(10px, -5px) scale(0.97); }
        }
        @keyframes tm-dmg-float {
          0% { opacity: 0; transform: translate(-50%, 10px) scale(0.7); }
          20% { opacity: 1; transform: translate(-50%, -12px) scale(1.15); }
          80% { opacity: 1; transform: translate(-50%, -44px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -66px) scale(0.92); }
        }
        @keyframes tm-water-ripple {
          0% { transform: translate(-50%, -50%) scale(0.72); opacity: 0.88; }
          100% { transform: translate(-50%, -50%) scale(1.45); opacity: 0; }
        }
        @keyframes tm-claw-slash {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.45) rotate(-18deg); }
          25% { opacity: 1; transform: translate(-50%, -50%) scale(1.32) rotate(6deg); }
          100% { opacity: 0; transform: translate(-50%, -68%) scale(1.45) rotate(14deg); }
        }
        @keyframes tm-log-dropdown-in {
          0% { opacity: 0; transform: translateY(-10px) scaleY(0.88); }
          100% { opacity: 1; transform: translateY(0) scaleY(1); }
        }
      `}</style>

      {/* Cropped Dusk Twilight Harbor Backdrop */}
      <img
        src={cleanBackdropUrl}
        alt="خلفية ميناء وحش القبيلة"
        draggable={false}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 58%',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      />

      {/* Subtle Dusk Sea Vignette */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(6, 10, 32, 0.25) 0%, rgba(10, 14, 42, 0.05) 48%, rgba(4, 10, 34, 0.38) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Chosen Player Ship Entering & Fighting in Tribe Monster Harbor */}
      {selectedShip && (
        <div
          style={{
            position: 'absolute',
            left: `${shipPos.x}%`,
            top: `${shipPos.y}%`,
            transform: 'translate(-50%, -50%)',
            transition: 'left 1.35s cubic-bezier(0.22, 1, 0.36, 1), top 0.8s ease-in-out',
            zIndex: 18,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          {/* Floating Ship Name & Live HP Bar */}
          <div
            style={{
              marginBottom: '6px',
              background: 'rgba(6, 13, 30, 0.9)',
              border: isShipDestroyed ? '2px solid #ef4444' : '2px solid #38bdf8',
              borderRadius: '12px',
              padding: '4px 10px',
              minWidth: '170px',
              boxShadow: '0 6px 16px rgba(0, 0, 0, 0.82)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '13px',
                fontWeight: '900',
                color: isShipDestroyed ? '#fca5a5' : '#fef08a',
                marginBottom: '3px',
              }}
            >
              <span>⛵ {selectedShip.name || 'سفينتك'}</span>
              <span style={{ color: '#e0f2fe', fontVariantNumeric: 'tabular-nums' }}>
                {shipHpPct}%
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: '8px',
                borderRadius: '999px',
                background: '#090d16',
                border: '1px solid rgba(56, 189, 248, 0.65)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${shipHpPct}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background:
                    shipHpPct > 55
                      ? 'linear-gradient(90deg, #16a34a 0%, #4ade80 100%)'
                      : shipHpPct > 25
                      ? 'linear-gradient(90deg, #d97706 0%, #facc15 100%)'
                      : 'linear-gradient(90deg, #dc2626 0%, #f87171 100%)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
            <div
              style={{
                textAlign: 'center',
                fontSize: '11px',
                fontWeight: '800',
                color: '#e2e8f0',
                marginTop: '2px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              ❤️ {shipCurHeart.toLocaleString('en-US')} / {shipMaxHeart.toLocaleString('en-US')}
            </div>
          </div>

          {/* Ship Hull & Wake */}
          <div
            style={{
              position: 'relative',
              width: 'clamp(165px, 22vw, 240px)',
              height: 'clamp(155px, 21vw, 228px)',
              animation: isShipShaking
                ? 'tm-ship-shake 0.38s ease-in-out'
                : 'tm-ship-bob 2.2s ease-in-out infinite',
              filter: isShipDestroyed
                ? 'brightness(0.88) contrast(1.15) drop-shadow(0 0 18px rgba(239, 68, 68, 0.85))'
                : 'drop-shadow(0 12px 18px rgba(0, 0, 0, 0.78))',
            }}
          >
            {shipMoving && <div className="ship-wake" />}
            <ShipImage
              level={typeof selectedShip.level === 'number' ? selectedShip.level : 1}
              width={240}
              plain={true}
              fill={true}
              customImage={selectedShip.customImage}
            />
            {isShipDestroyed && (
              <>
                <RealisticBurnEffect variant="ship" seed={`tm-solo-${selectedShip.id}`} />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onShipRepairClickRef.current) {
                      onShipRepairClickRef.current(selectedShip);
                    } else {
                      setShowOutcomeModal(true);
                    }
                  }}
                  title="إصلاح السفينة داخل ساحة المواجهة"
                  style={{
                    position: 'absolute',
                    bottom: '-10px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 35,
                    padding: '5px 14px',
                    borderRadius: '16px',
                    border: '2px solid #86efac',
                    background: 'linear-gradient(135deg, #b91c1c, #7f1d1d)',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: '900',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 6px 16px rgba(239, 68, 68, 0.8)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    pointerEvents: 'auto',
                  }}
                >
                  <span>🔥 مدمرة</span>
                  <span style={{ background: '#16a34a', color: '#fff', padding: '1px 8px', borderRadius: '8px', fontSize: '11px' }}>
                    🔧 إصلاح هنا
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Monster Claw Strike & -5,000 Damage Popup on the Ship */}
          {shipStrikeVisual && (
            <div
              key={`tm-ship-strike-${shipStrikeVisual.id}`}
              style={{
                position: 'absolute',
                left: '55%',
                top: '55%',
                transform: 'translate(-50%, -50%)',
                zIndex: 26,
                pointerEvents: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <svg
                viewBox="0 0 140 140"
                width="130"
                height="130"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  animation: 'tm-claw-slash 0.68s ease-out forwards',
                  filter: 'drop-shadow(0 0 14px rgba(239, 68, 68, 0.98))',
                }}
              >
                <path d="M 18,22 Q 66,52 118,98" stroke="#fef08a" strokeWidth="8" strokeLinecap="round" fill="none" />
                <path d="M 32,12 Q 80,44 128,84" stroke="#ef4444" strokeWidth="7" strokeLinecap="round" fill="none" />
                <path d="M 10,44 Q 58,74 106,114" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" fill="none" />
              </svg>
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(185, 28, 28, 0.96), rgba(127, 29, 29, 0.96))',
                  border: '2px solid #fecaca',
                  borderRadius: '14px',
                  padding: '4px 12px',
                  color: '#ffffff',
                  fontSize: '18px',
                  fontWeight: '900',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.85)',
                  animation: 'tm-dmg-float 1.25s ease-out forwards',
                }}
              >
                {shipStrikeVisual.shipDestroyed
                  ? `🔥 تحطمت السفينة! (-${shipStrikeVisual.damage.toLocaleString('en-US')})`
                  : `-${shipStrikeVisual.damage.toLocaleString('en-US')} 💥`}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tribe Monster Character in the Twilight Water */}
      <div
        style={{
          position: 'absolute',
          left: `${monsterPos.x}%`,
          top: `${monsterPos.y}%`,
          transform: isMonsterVanished
            ? 'translate(-50%, 16%) scale(0.35)'
            : `translate(-50%, -56%)`,
          opacity: isMonsterVanished ? 0 : 1,
          transition: isMonsterVanished
            ? 'transform 0.95s ease-in, opacity 0.9s ease-in'
            : monsterAction === 'strike'
            ? 'left 0.24s cubic-bezier(0.16, 1, 0.3, 1), top 0.24s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s ease'
            : 'left 0.52s cubic-bezier(0.22, 1, 0.36, 1), top 0.48s ease-in-out, transform 0.24s ease',
          zIndex: monsterAction === 'strike' ? 24 : 20,
          pointerEvents: 'none',
          width: 'clamp(220px, 28vw, 310px)',
          height: 'clamp(235px, 30vw, 325px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!isMonsterVanished && (
          <>
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: '16px',
                width: '225px',
                height: '62px',
                borderRadius: '50%',
                border: '3px solid rgba(125, 211, 252, 0.78)',
                background: 'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.42) 0%, transparent 72%)',
                animation: 'tm-water-ripple 1.4s ease-out infinite',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: '16px',
                width: '180px',
                height: '46px',
                borderRadius: '50%',
                border: '2.5px solid rgba(255, 255, 255, 0.68)',
                animation: 'tm-water-ripple 1.4s ease-out 0.6s infinite',
              }}
            />

            {/* Floating Boss HP Badge Above Monster */}
            <div
              style={{
                position: 'absolute',
                top: '-22px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '220px',
                background: 'rgba(6, 13, 28, 0.92)',
                border: '2px solid #facc15',
                borderRadius: '12px',
                padding: '4px 10px',
                boxShadow: '0 6px 16px rgba(0, 0, 0, 0.85)',
                zIndex: 5,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12.5px',
                  fontWeight: '900',
                  color: '#fde047',
                  marginBottom: '3px',
                }}
              >
                <span>🔱 وحش القبيلة (م.{encounterLevel})</span>
                <span style={{ color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
                  {monsterHpPct}%
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '8px',
                  borderRadius: '999px',
                  background: '#090d16',
                  border: '1px solid rgba(248, 113, 113, 0.75)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${monsterHpPct}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: 'linear-gradient(90deg, #dc2626 0%, #f97316 55%, #facc15 100%)',
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>
              <div
                style={{
                  textAlign: 'center',
                  fontSize: '11px',
                  fontWeight: '800',
                  color: '#e2e8f0',
                  marginTop: '2px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ❤️ {monsterHp.toLocaleString('en-US')} / {monsterMaxHp.toLocaleString('en-US')}
              </div>
            </div>
          </>
        )}

        <div
          style={{
            width: '100%',
            height: '100%',
            transform: `scaleX(${monsterFacing})`,
            transition: 'transform 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '94%',
              height: '94%',
              animation: isMonsterShaking
                ? 'tm-hit-shake 0.35s ease-in-out'
                : monsterAction === 'walking'
                ? 'tm-monster-walk 0.62s ease-in-out infinite'
                : monsterAction === 'windup'
                ? 'tm-monster-windup 0.38s ease-out forwards'
                : monsterAction === 'strike'
                ? 'tm-monster-slam 0.36s cubic-bezier(0.18, 0.9, 0.3, 1.15) forwards'
                : monsterAction === 'recoil'
                ? 'tm-monster-recoil 0.45s ease-out forwards'
                : 'tm-monster-idle 2s ease-in-out infinite',
              filter: isMonsterShaking
                ? 'brightness(1.6) saturate(1.45) drop-shadow(0 0 24px rgba(249, 115, 22, 0.95))'
                : monsterAction === 'strike' || monsterAction === 'windup'
                ? 'drop-shadow(0 0 26px rgba(239, 68, 68, 0.95)) drop-shadow(0 16px 18px rgba(0, 0, 0, 0.88))'
                : 'drop-shadow(0 0 18px rgba(56, 189, 248, 0.72)) drop-shadow(0 14px 16px rgba(0, 0, 0, 0.75))',
            }}
          >
            {tribeMonsterRig ? (
              <>
                {/* Layer 1: Writhing Lower Tentacles & Sea Foam */}
                <img
                  src={tribeMonsterRig.tentaclesUrl}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    transformOrigin: '50% 82%',
                    animation:
                      monsterAction === 'strike' || monsterAction === 'windup'
                        ? 'tm-rig-tentacles-lunge 0.36s ease-in-out infinite'
                        : 'tm-rig-tentacles-idle 1.8s ease-in-out infinite',
                    userSelect: 'none',
                  }}
                />

                {/* Layer 2: Rear Arm + Razor Energy Claws */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transformOrigin: '36% 32%',
                    animation:
                      monsterAction === 'windup'
                        ? 'tm-rig-left-arm-windup 0.36s ease-out forwards'
                        : monsterAction === 'strike'
                        ? 'tm-rig-left-arm-strike 0.34s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                        : 'tm-rig-left-arm-idle 1.9s ease-in-out infinite',
                  }}
                >
                  <img
                    src={tribeMonsterRig.leftArmUrl}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      userSelect: 'none',
                    }}
                  />
                  {(monsterAction === 'windup' || monsterAction === 'strike') && (
                    <svg
                      viewBox="0 0 80 80"
                      style={{
                        position: 'absolute',
                        left: '14%',
                        top: '44%',
                        width: '28%',
                        height: '28%',
                        overflow: 'visible',
                        animation: 'tm-claw-gleam 0.28s ease-out forwards',
                        filter: 'drop-shadow(0 0 10px #38bdf8) drop-shadow(0 0 16px #ef4444)',
                      }}
                    >
                      <path d="M 48,18 Q 22,30 4,56" stroke="#e0f2fe" strokeWidth="6" strokeLinecap="round" fill="none" />
                      <path d="M 56,28 Q 30,42 12,68" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" fill="none" />
                      <path d="M 62,40 Q 38,54 22,76" stroke="#f87171" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                    </svg>
                  )}
                </div>

                {/* Layer 3: Muscular Torso & Head (Bends back to coil, leans forward on pounce) */}
                <img
                  src={tribeMonsterRig.torsoHeadUrl}
                  alt="وحش القبيلة"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    transformOrigin: '50% 62%',
                    animation:
                      monsterAction === 'windup'
                        ? 'tm-rig-torso-windup 0.36s ease-out forwards'
                        : monsterAction === 'strike'
                        ? 'tm-rig-torso-strike 0.34s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                        : 'tm-rig-torso-idle 2.1s ease-in-out infinite',
                    userSelect: 'none',
                  }}
                />

                {/* Layer 4: Lead Arm + Glowing Pounce Claws */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transformOrigin: '63% 32%',
                    animation:
                      monsterAction === 'windup'
                        ? 'tm-rig-right-arm-windup 0.36s ease-out forwards'
                        : monsterAction === 'strike'
                        ? 'tm-rig-right-arm-strike 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                        : 'tm-rig-right-arm-idle 1.75s ease-in-out infinite',
                  }}
                >
                  <img
                    src={tribeMonsterRig.rightArmUrl}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      userSelect: 'none',
                    }}
                  />
                  {(monsterAction === 'windup' || monsterAction === 'strike') && (
                    <svg
                      viewBox="0 0 80 80"
                      style={{
                        position: 'absolute',
                        left: '58%',
                        top: '44%',
                        width: '30%',
                        height: '30%',
                        overflow: 'visible',
                        animation: 'tm-claw-gleam 0.26s ease-out forwards',
                        filter: 'drop-shadow(0 0 12px #fde047) drop-shadow(0 0 18px #ef4444)',
                      }}
                    >
                      <path d="M 20,16 Q 48,28 72,54" stroke="#fef08a" strokeWidth="6.5" strokeLinecap="round" fill="none" />
                      <path d="M 14,28 Q 42,42 66,68" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" fill="none" />
                      <path d="M 10,42 Q 36,56 56,76" stroke="#ef4444" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                    </svg>
                  )}
                </div>
              </>
            ) : (
              <img
                src={tribeMonsterUrl}
                alt="وحش القبيلة"
                draggable={false}
                referrerPolicy="no-referrer"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: 'block',
                  userSelect: 'none',
                }}
              />
            )}
          </div>
        </div>

        {/* Floating Damage Popups on Tribe Monster */}
        {monsterHitPopups.map((popup) => (
          <div
            key={popup.id}
            style={{
              position: 'absolute',
              left: `calc(50% + ${popup.offsetX}px)`,
              top: '18%',
              zIndex: 25,
              color: popup.accent,
              fontSize: popup.attackerName ? '24px' : '30px',
              fontWeight: '900',
              textShadow: '0 3px 10px rgba(0,0,0,0.95), 0 0 16px rgba(0,0,0,0.9)',
              whiteSpace: 'nowrap',
              animation: 'tm-dmg-float 1.05s ease-out forwards',
              pointerEvents: 'none',
              textAlign: 'center',
            }}
          >
            {popup.attackerName && (
              <div style={{ fontSize: '14px', color: '#bae6fd', marginBottom: '2px' }}>
                ⚡ @{popup.attackerName}
              </div>
            )}
            -{popup.damage.toLocaleString('en-US')} 💥
          </div>
        ))}
      </div>

      {/* Weapon Visual Effects Layer */}
      {weaponEffects.length > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 30,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
        >
          {weaponEffects.map((eff) => {
            if (eff.weaponKey === 'smallRocket') {
              return eff.phase === 'flying' ? (
                <FlyingNavalMissile key={eff.id} tier="small" targetX={eff.targetX} targetY={eff.targetY} />
              ) : (
                <SmallRocketExplosion
                  key={eff.id}
                  x={eff.targetX}
                  y={eff.targetY}
                  damage={eff.damage}
                  onComplete={() => handleRemoveWeaponEffect(eff.id)}
                />
              );
            }
            if (eff.weaponKey === 'mediumRocket') {
              return eff.phase === 'flying' ? (
                <FlyingNavalMissile key={eff.id} tier="medium" targetX={eff.targetX} targetY={eff.targetY} />
              ) : (
                <MediumRocketExplosion
                  key={eff.id}
                  x={eff.targetX}
                  y={eff.targetY}
                  damage={eff.damage}
                  onComplete={() => handleRemoveWeaponEffect(eff.id)}
                />
              );
            }
            if (eff.weaponKey === 'largeRocket') {
              return eff.phase === 'flying' ? (
                <FlyingNavalMissile key={eff.id} tier="large" targetX={eff.targetX} targetY={eff.targetY} />
              ) : (
                <LargeRocketExplosion
                  key={eff.id}
                  x={eff.targetX}
                  y={eff.targetY}
                  damage={eff.damage}
                  onComplete={() => handleRemoveWeaponEffect(eff.id)}
                />
              );
            }
            if (eff.weaponKey === 'adBomb') {
              return (
                <AdBombStrike
                  key={eff.id}
                  x={eff.targetX}
                  y={eff.targetY}
                  onDetonate={() => handleDetonateWeaponEffect(eff.id, 'adBomb')}
                  onComplete={() => handleRemoveWeaponEffect(eff.id)}
                />
              );
            }
            return (
              <AtomicBombExplosion
                key={eff.id}
                x={eff.targetX}
                surfaceY={eff.surfaceY}
                depthY={eff.targetY}
                onDetonate={() => handleDetonateWeaponEffect(eff.id, 'atomicBomb')}
                onComplete={() => handleRemoveWeaponEffect(eff.id)}
              />
            );
          })}
        </div>
      )}

      {/* Backdrop to close Attack Log dropdown on outside click */}
      {showAttackLogDropdown && (
        <div
          aria-hidden="true"
          onClick={() => setShowAttackLogDropdown(false)}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 64,
            background: 'rgba(2, 6, 18, 0.28)',
          }}
        />
      )}

      {/* Top-Right Corner Attack Log Card & Dropdown ("سجل الهجمات") */}
      <div
        style={{
          position: 'absolute',
          top: '12px',
          right: '14px',
          zIndex: 65,
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
        }}
      >
        <button
          type="button"
          onClick={() => setShowAttackLogDropdown((prev) => !prev)}
          aria-expanded={showAttackLogDropdown}
          aria-label="سجل الهجمات"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '11px 18px',
            borderRadius: '16px',
            border: showAttackLogDropdown ? '3px solid #fde047' : '2.5px solid #facc15',
            background: showAttackLogDropdown
              ? 'linear-gradient(180deg, rgba(23, 37, 84, 0.99) 0%, rgba(9, 15, 36, 0.99) 100%)'
              : 'linear-gradient(180deg, rgba(14, 25, 58, 0.96) 0%, rgba(7, 13, 32, 0.98) 100%)',
            boxShadow: showAttackLogDropdown
              ? '0 12px 30px rgba(0, 0, 0, 0.92), 0 0 22px rgba(250, 204, 21, 0.5)'
              : '0 8px 22px rgba(0, 0, 0, 0.88), 0 0 16px rgba(250, 204, 21, 0.3)',
            color: '#fef08a',
            fontFamily: 'inherit',
            cursor: 'pointer',
          }}
        >
          <span
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: 'linear-gradient(180deg, rgba(202, 138, 4, 0.4) 0%, rgba(120, 53, 15, 0.6) 100%)',
              border: '2px solid #facc15',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
              flexShrink: 0,
            }}
          >
            📜
          </span>
          <span style={{ fontSize: '18px', fontWeight: '900', color: '#fde047', whiteSpace: 'nowrap', textShadow: '0 2px 4px rgba(0,0,0,0.8)' }}>
            سجل الهجمات
          </span>
          <span
            style={{
              minWidth: '26px',
              height: '26px',
              padding: '0 8px',
              borderRadius: '999px',
              background: attackLogEntries.length > 0 ? 'rgba(14, 116, 144, 0.85)' : 'rgba(51, 65, 85, 0.8)',
              border: `1.5px solid ${attackLogEntries.length > 0 ? '#38bdf8' : '#94a3b8'}`,
              color: '#e0f2fe',
              fontSize: '14px',
              fontWeight: '900',
              fontVariantNumeric: 'tabular-nums',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {attackLogEntries.length}
          </span>
          <span style={{ fontSize: '13px', color: '#facc15', marginInlineStart: '2px' }}>
            {showAttackLogDropdown ? '▲' : '▼'}
          </span>
        </button>

        {showAttackLogDropdown && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 10px)',
              right: 0,
              width: 'min(410px, calc(100vw - 28px))',
              maxHeight: 'min(65dvh, 460px)',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(180deg, rgba(11, 20, 46, 0.99) 0%, rgba(5, 10, 26, 0.99) 100%)',
              border: '3px solid #facc15',
              borderRadius: '18px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.96), 0 0 28px rgba(250, 204, 21, 0.3)',
              overflow: 'hidden',
              transformOrigin: 'top right',
              animation: 'tm-log-dropdown-in 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '12px 16px',
                borderBottom: '2px solid rgba(250, 204, 21, 0.4)',
                background: 'rgba(15, 32, 68, 0.95)',
              }}
            >
              <span style={{ fontSize: '18px', fontWeight: '900', color: '#fde047' }}>
                📜 سجل هجمات وحش القبيلة
              </span>
              <button
                type="button"
                onClick={() => setShowAttackLogDropdown(false)}
                aria-label="إغلاق سجل الهجمات"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '9px',
                  border: '1.5px solid rgba(248, 113, 113, 0.8)',
                  background: 'rgba(127, 29, 29, 0.85)',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'inherit',
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                overflowY: 'auto',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '9px',
              }}
            >
              {attackLogEntries.length === 0 ? (
                <div
                  style={{
                    padding: '22px 14px',
                    textAlign: 'center',
                    fontSize: '16px',
                    fontWeight: '800',
                    color: '#e2e8f0',
                    lineHeight: 1.6,
                  }}
                >
                  لا توجد هجمات مسجلة حتى الآن. هاجم الوحش بأي سلاح لتُسجل الهجمة هنا فوراً!
                </div>
              ) : (
                attackLogEntries.map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      padding: '10px 13px',
                      borderRadius: '13px',
                      background: entry.isKill
                        ? 'rgba(202, 138, 4, 0.28)'
                        : 'rgba(15, 23, 42, 0.92)',
                      border: entry.isKill
                        ? '2px solid #facc15'
                        : '1.5px solid rgba(56, 189, 248, 0.4)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '16px',
                          fontWeight: '900',
                          color: '#ffffff',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {entry.isKill ? '🏆 ' : '⚔️ '}@{entry.attackerName}
                      </span>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: '800',
                          color: '#cbd5e1',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {entry.time}
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                        fontSize: '15px',
                        fontWeight: '800',
                      }}
                    >
                      <span style={{ color: '#93c5fd' }}>
                        {entry.weaponLabel}
                        {entry.isKill ? ' • ضربة قاضية' : ''}
                      </span>
                      <span style={{ color: '#86efac', fontVariantNumeric: 'tabular-nums', fontWeight: '900' }}>
                        -{entry.damage.toLocaleString('en-US')} 💥
                        {entry.pointsEarned > 0
                          ? ` (+${entry.pointsEarned.toLocaleString('en-US')} قبيلة)`
                          : ''}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Top & Bottom HUD Overlay */}
      <div
        style={{
          position: 'relative',
          zIndex: 40,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '12px 16px',
          paddingTop: 'calc(max(78px, min(24vw, 15.5dvh)) + 8px)',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Boss & Tribe Harbor Bar */}
        <div
          style={{
            pointerEvents: 'auto',
            width: '100%',
            maxWidth: '780px',
            margin: '0 auto',
            background: 'linear-gradient(180deg, rgba(10, 18, 42, 0.92) 0%, rgba(6, 10, 26, 0.95) 100%)',
            border: '2px solid #facc15',
            borderRadius: '16px',
            padding: '8px 14px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.8), 0 0 18px rgba(250, 204, 21, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <img
                src={tribeMonsterIconImg}
                alt="وحش القبيلة"
                width={42}
                height={42}
                referrerPolicy="no-referrer"
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  border: '2px solid #facc15',
                  objectFit: 'cover',
                  flexShrink: 0,
                }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '19px', fontWeight: '900', color: '#fde047', lineHeight: 1.15 }}>
                  ميناء وحش القبيلة • [{tribeName || 'القبيلة'}]
                </div>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: '800',
                    color: shipStrikeVisual ? '#fca5a5' : !shipArrived ? '#bae6fd' : '#7dd3fc',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {battleOutcome === 'victory'
                    ? victoryRewardMode === 'coop'
                      ? '🤝 انتصار جماعي! تم القضاء على وحش القبيلة بمشاركة الأعضاء وحصل كل مشارك على مكافأته!'
                      : '🏆 انتصار ساحق! تم القضاء على وحش القبيلة منفرداً وحصلت على مكافأة العضو!'
                    : battleOutcome === 'defeat'
                    ? '💀 تحطمت سفينتك! أصلح سفينتك هنا في ساحة المواجهة لمواصلة القتال!'
                    : !shipArrived
                    ? `⛵ تتحرك سفينتك [${selectedShip?.name || 'السفينة'}] الآن إلى ميناء وحش القبيلة...`
                    : shipStrikeVisual
                    ? `🔱 يضرب وحش القبيلة سفينتك بضرر (-${TRIBE_MONSTER_SOLO_STRIKE_DAMAGE.toLocaleString('en-US')})!`
                    : `⚔️ ضرر وحش القبيلة: ${TRIBE_MONSTER_SOLO_STRIKE_DAMAGE.toLocaleString('en-US')} • اقصفه بالأسلحة من الأسفل!`}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              {selectedShip && isShipDestroyed && battleOutcome !== 'victory' && (
                <button
                  type="button"
                  onClick={() => onShipRepairClickRef.current?.(selectedShip)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '10px',
                    border: '2px solid #86efac',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontFamily: 'inherit',
                    fontSize: '15px',
                    fontWeight: '900',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  🔧 إصلاح
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '6px 14px',
                  borderRadius: '10px',
                  border: '2px solid #f87171',
                  background: 'linear-gradient(180deg, #b91c1c 0%, #7f1d1d 100%)',
                  color: '#ffffff',
                  fontFamily: 'inherit',
                  fontSize: '16px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {battleOutcome === 'victory' ? 'إغلاق ✕' : 'انسحاب للميناء ✕'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                flex: 1,
                height: '13px',
                borderRadius: '999px',
                background: '#090d16',
                border: '1.5px solid #ef4444',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${monsterHpPct}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, #dc2626 0%, #f97316 55%, #facc15 100%)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '14.5px',
                fontWeight: '900',
                color: '#ffffff',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              ❤️ {monsterHp.toLocaleString('en-US')} / {monsterMaxHp.toLocaleString('en-US')}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(14, 116, 144, 0.24)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              borderRadius: '10px',
              padding: '3px 10px',
              fontSize: '12.5px',
              fontWeight: '900',
              color: '#a5f3fc',
              flexWrap: 'wrap',
              gap: '6px',
            }}
          >
            <span>
              {isCoopRoundActive
                ? `🤝 بمشاركة الأعضاء: توزيع النقاط حسب سلاح كل عضو + ${TRIBE_MONSTER_DEFEAT_TRIBE_BONUS.toLocaleString('en-US')} لقوة القبيلة`
                : `🎁 منفرداً: +${TRIBE_MONSTER_DEFEAT_TRIBE_BONUS.toLocaleString('en-US')} لقوة القبيلة و +${TRIBE_MONSTER_SOLO_PLAYER_POINTS.toLocaleString('en-US')} نقطة لك عند القضاء عليه`}
            </span>
            <span style={{ color: '#fde047', fontVariantNumeric: 'tabular-nums' }}>
              نقاط أسلحتك: +{sessionTribePoints.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        {/* Bottom Weapon Arsenal Bar */}
        {battleOutcome === 'active' && (
          <div
            style={{
              pointerEvents: 'auto',
              width: '100%',
              maxWidth: '780px',
              margin: '0 auto',
              background: 'linear-gradient(180deg, rgba(11, 19, 36, 0.92) 0%, rgba(6, 10, 20, 0.96) 100%)',
              border: '2px solid #ca8a04',
              borderRadius: '16px',
              padding: '8px 10px',
              boxShadow: '0 8px 26px rgba(0, 0, 0, 0.88)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '17px', fontWeight: '900', color: '#fef08a', textAlign: 'center' }}>
              {shipArrived
                ? '🎯 اضغط على السلاح لقصف وحش القبيلة بسفينتك المختارة'
                : '⛵ جاري تحرك السفينة إلى موقع القتال في ميناء وحش القبيلة...'}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                gap: '8px',
              }}
            >
              {MONSTER_WEAPON_OPTIONS.map((w) => {
                const qty = getMonsterWeaponQty(weapons, w.key, w.legacyKey);
                const isDisabled = qty <= 0 || !shipArrived;
                const tribePts = MONSTER_WEAPON_CONTRIBUTION_POINTS[w.key] || 0;
                return (
                  <button
                    key={w.key}
                    type="button"
                    onClick={() => handleFireWeapon(w)}
                    style={{
                      background: w.bgGradient,
                      border: `2.5px solid ${qty > 0 && shipArrived ? w.border : '#475569'}`,
                      borderRadius: '14px',
                      padding: '8px 6px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '4px',
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                      opacity: isDisabled ? 0.52 : 1,
                      boxShadow: qty > 0 && shipArrived ? `0 4px 14px rgba(0,0,0,0.7), 0 0 12px ${w.border}55` : 'none',
                      fontFamily: 'inherit',
                    }}
                  >
                    <img
                      src={w.icon}
                      alt={w.name}
                      width={50}
                      height={50}
                      referrerPolicy="no-referrer"
                      style={{ width: '50px', height: '50px', objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.8))' }}
                    />
                    <div style={{ fontSize: '15px', fontWeight: '900', color: '#ffffff', lineHeight: 1.15 }}>
                      {w.name}
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: w.accent }}>
                      -{w.damage.toLocaleString('en-US')} 💥
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: '900',
                        color: '#bae6fd',
                        background: 'rgba(14, 116, 144, 0.45)',
                        border: '1px solid rgba(56, 189, 248, 0.55)',
                        borderRadius: '7px',
                        padding: '1px 6px',
                      }}
                    >
                      +{tribePts} قبيلة
                    </div>
                    <div
                      style={{
                        fontSize: '14px',
                        fontWeight: '900',
                        color: qty > 0 ? '#dcfce7' : '#fca5a5',
                        background: qty > 0 ? 'rgba(22, 163, 74, 0.4)' : 'rgba(127, 29, 29, 0.5)',
                        border: `1.5px solid ${qty > 0 ? '#4ade80' : '#ef4444'}`,
                        borderRadius: '9px',
                        padding: '2px 8px',
                      }}
                    >
                      {qty.toLocaleString('en-US')}x
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Victory / Defeat Outcome Modal */}
      {showOutcomeModal && battleOutcome !== 'active' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 16, 0.82)',
            backdropFilter: 'blur(5px)',
            WebkitBackdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 115,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '600px',
              background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.99) 0%, rgba(7, 13, 28, 0.99) 100%)',
              border: battleOutcome === 'victory' ? '3.5px solid #facc15' : '3.5px solid #ef4444',
              borderRadius: '24px',
              padding: '26px 22px',
              textAlign: 'center',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.95)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            {battleOutcome === 'victory' ? (
              <>
                <div style={{ fontSize: '36px', fontWeight: '900', color: '#fde047' }}>
                  {victoryRewardMode === 'coop'
                    ? '🤝 تم القضاء على وحش القبيلة بمشاركة الأعضاء!'
                    : '🏆 تم القضاء على وحش القبيلة منفرداً بنجاح!'}
                </div>
                <div
                  style={{
                    width: '100%',
                    padding: '14px 18px',
                    borderRadius: '16px',
                    background: 'rgba(202, 138, 4, 0.2)',
                    border: '2.5px solid rgba(250, 204, 21, 0.8)',
                    color: '#fef08a',
                    fontSize: '22px',
                    fontWeight: '900',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {victoryRewardMode === 'coop'
                    ? `🏅 +${TRIBE_MONSTER_DEFEAT_TRIBE_BONUS.toLocaleString('en-US')} نقطة لقوة القبيلة • حصلت على +${victoryPlayerPoints.toLocaleString('en-US')} نقطة (حسب أسلحتك)`
                    : `🏅 +${TRIBE_MONSTER_DEFEAT_TRIBE_BONUS.toLocaleString('en-US')} نقطة لقوة القبيلة • حصلت على +${victoryPlayerPoints.toLocaleString('en-US')} نقطة`}
                </div>
                <div
                  style={{
                    width: '100%',
                    padding: '18px 20px',
                    borderRadius: '16px',
                    background: 'rgba(15, 35, 68, 0.95)',
                    border: '2.5px solid rgba(56, 189, 248, 0.7)',
                    color: '#bae6fd',
                    fontSize: '22px',
                    fontWeight: '800',
                    lineHeight: 1.6,
                  }}
                >
                  🎁 يمكنك استلام هداياك الآن من بطاقة{' '}
                  <span style={{ color: '#fef08a', fontWeight: '900' }}>«هدايا بعد مهاجمة الوحش»</span> في صفحة بيانات القبيلة!
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    marginTop: '8px',
                    padding: '15px 38px',
                    borderRadius: '16px',
                    border: '3px solid #86efac',
                    background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontFamily: 'inherit',
                    fontSize: '26px',
                    fontWeight: '900',
                    cursor: 'pointer',
                    boxShadow: '0 8px 22px rgba(22, 163, 74, 0.45)',
                  }}
                >
                  ⚓ العودة إلى الميناء
                </button>
              </>
            ) : (
              <>
                <div style={{ fontSize: '28px', fontWeight: '900', color: '#fca5a5' }}>
                  💀 تحطمت سفينتك في ساحة المواجهة!
                </div>
                <div style={{ fontSize: '17px', fontWeight: '800', color: '#e2e8f0', lineHeight: 1.5 }}>
                  تبقى من طاقة وحش القبيلة{' '}
                  <span style={{ color: '#fde047' }}>
                    {monsterHp.toLocaleString('en-US')} / {monsterMaxHp.toLocaleString('en-US')}
                  </span>{' '}
                  — أصلح سفينتك هنا فوراً لمواصلة الهجوم دون مغادرة الساحة!
                </div>

                {/* In-Arena Quick Repair Kits */}
                {selectedShip && (
                  <div
                    style={{
                      width: '100%',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {[
                      {
                        type: 'small' as const,
                        label: 'مصلح صغير',
                        desc: '+25% طاقة',
                        count: Number(crewServices?.repairer_small || 0),
                        icon: FIXER_SMALL_ICON,
                        border: '#38bdf8',
                      },
                      {
                        type: 'medium' as const,
                        label: 'مصلح وسيط',
                        desc: '+50% طاقة',
                        count: Number(crewServices?.repairer_medium || 0),
                        icon: FIXER_MEDIUM_ICON,
                        border: '#0ea5e9',
                      },
                      {
                        type: 'large' as const,
                        label: 'مصلح كبير',
                        desc: '100% للسفينة',
                        count: Number(crewServices?.repairer_large || 0),
                        icon: FIXER_LARGE_ICON,
                        border: '#22c55e',
                      },
                      {
                        type: 'legendary' as const,
                        label: 'مصلح كل السفن',
                        desc: '100% للأسطول',
                        count: Number(crewServices?.repairer_legendary || 0),
                        icon: FIXER_LEGENDARY_ICON,
                        border: '#facc15',
                      },
                    ].map((kit) => {
                      const canUse = kit.count > 0 && Boolean(onRepairShip);
                      return (
                        <button
                          key={kit.type}
                          type="button"
                          disabled={!canUse}
                          onClick={() => {
                            if (canUse && selectedShip) {
                              void onRepairShip?.(selectedShip.id, kit.type);
                            }
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '10px 12px',
                            borderRadius: '14px',
                            border: `2px solid ${canUse ? kit.border : '#475569'}`,
                            background: canUse
                              ? 'linear-gradient(180deg, rgba(16, 46, 82, 0.96) 0%, rgba(8, 22, 42, 0.98) 100%)'
                              : 'rgba(15, 23, 42, 0.72)',
                            color: '#ffffff',
                            cursor: canUse ? 'pointer' : 'not-allowed',
                            opacity: canUse ? 1 : 0.55,
                            fontFamily: 'inherit',
                            textAlign: 'right',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <img
                              src={kit.icon}
                              alt={kit.label}
                              width={38}
                              height={38}
                              referrerPolicy="no-referrer"
                              style={{ width: '38px', height: '38px', objectFit: 'contain', flexShrink: 0 }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '14px', fontWeight: '900', color: '#fde047', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {kit.label}
                              </div>
                              <div style={{ fontSize: '12px', fontWeight: '800', color: '#7dd3fc' }}>
                                {kit.desc}
                              </div>
                            </div>
                          </div>
                          <span
                            style={{
                              fontSize: '13px',
                              fontWeight: '900',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: canUse ? 'rgba(22, 163, 74, 0.35)' : 'rgba(127, 29, 29, 0.45)',
                              border: `1.5px solid ${canUse ? '#4ade80' : '#ef4444'}`,
                              color: canUse ? '#dcfce7' : '#fca5a5',
                              flexShrink: 0,
                            }}
                          >
                            {kit.count}x
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedShip && onRepairShip && (
                  <button
                    type="button"
                    disabled={gold < 500}
                    onClick={() => void onRepairShip(selectedShip.id, 'gold')}
                    style={{
                      width: '100%',
                      padding: '11px 18px',
                      borderRadius: '14px',
                      border: '2px solid #facc15',
                      background: gold >= 500
                        ? 'linear-gradient(180deg, #d97706 0%, #92400e 100%)'
                        : 'rgba(51, 65, 85, 0.65)',
                      color: '#ffffff',
                      fontFamily: 'inherit',
                      fontSize: '17px',
                      fontWeight: '900',
                      cursor: gold >= 500 ? 'pointer' : 'not-allowed',
                      opacity: gold >= 500 ? 1 : 0.6,
                    }}
                  >
                    🪙 إصلاح فوري بالذهب (500 🪙)
                  </button>
                )}

                <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  {selectedShip && onShipRepairClick && (
                    <button
                      type="button"
                      onClick={() => onShipRepairClick(selectedShip)}
                      style={{
                        flex: 1,
                        minWidth: '170px',
                        padding: '11px 20px',
                        borderRadius: '14px',
                        border: '2.5px solid #86efac',
                        background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                        color: '#ffffff',
                        fontFamily: 'inherit',
                        fontSize: '18px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        boxShadow: '0 6px 18px rgba(22, 163, 74, 0.4)',
                      }}
                    >
                      🔧 فتح ورشة الإصلاح
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      flex: 1,
                      minWidth: '150px',
                      padding: '11px 20px',
                      borderRadius: '14px',
                      border: '2.5px solid #fca5a5',
                      background: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
                      color: '#ffffff',
                      fontFamily: 'inherit',
                      fontSize: '18px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      boxShadow: '0 6px 18px rgba(220, 38, 38, 0.4)',
                    }}
                  >
                    ⚓ العودة إلى الميناء
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
