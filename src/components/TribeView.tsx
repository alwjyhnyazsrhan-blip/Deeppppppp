import React, { useState, useMemo, useEffect, useRef } from 'react';
import tribeMonsterIconImg from '../assets/images/tribe_monster_icon_1796481600139.jpg';
import { auth } from '../firebase';
import { supabase } from '../supabase';
import {
  tribeNameExists,
  createTribeDoc,
  updateTribeDoc,
  deleteTribeDoc,
  listTribes,
  addTribeMemberInDb,
  removeTribeMemberInDb,
  transferTribeLeadershipInDb,
  upsertUserDoc,
  insertChatMessage,
  insertHarborEvent,
  subscribeToChats,
  isTransientRealtimeError,
  recordTribeMonsterContributionInDb,
  formatSupabaseError,
} from '../services/supabaseDb';
import { runSerializedUserDocOp } from '../services/financialTransaction';
import {
  FIXER_LARGE_ICON,
  FIXER_LEGENDARY_ICON,
  getShipMaxHeart,
  LUCK_PIRATE_ICON,
  normalizeShipEnergyToCargo,
  WEAPON_ATOMIC_BOMB_ICON,
  WEAPON_LARGE_MISSILE_ICON,
  WEAPON_MEDIA_BOMB_ICON,
  WEAPON_MEDIUM_MISSILE_ICON,
  WEAPON_SMALL_MISSILE_ICON,
} from '../data';
import { TribeJoinRequest, TribeInvitation } from '../types';
import { extractEmailUsername, resolveRealUsername } from '../utils/playerIdentity';
import { useMonsterCutoutUrl } from '../utils/transparentSprite';
import ShipImage from './ShipImage';
import {
  MAX_TRIBE_LEVEL,
  TRIBE_LEVEL_RULES,
  TRIBE_POINT_SOURCES,
  getTribeMaxMembers,
  getTribeLevelTarget,
  getTribeLevelFromPower,
  createTribeMonster,
  normalizeTribeMonster,
  TribeMonsterState,
  TribeMonsterAttackLog,
  MONSTER_WEAPON_CONTRIBUTION_POINTS,
  MONSTER_WEAPON_ARABIC_LABELS,
  MonsterAttackWeaponKey,
  applyMonsterAttackToState,
  sumTribeMonsterMemberPoints,
} from '../utils/tribeProgression';

export {
  MAX_TRIBE_LEVEL,
  TRIBE_LEVEL_RULES,
  TRIBE_POINT_SOURCES,
  getTribeMaxMembers,
  getTribeLevelTarget,
  getTribeLevelFromPower,
};

export interface TribeLevelSpec {
  level: number;
  numberAr: string;
  name: string;
  tag: string;
  points: number;
  dailyPoints: number;
  maxMembers: number;
  icon: string;
  accentColor: string;
  bonusDesc: string;
  costToUnlock: number;
}

export const TRIBE_DEPTHS: TribeLevelSpec[] = TRIBE_LEVEL_RULES.map((rule) => ({
  level: rule.level,
  numberAr: rule.numberAr,
  name: rule.title,
  tag: `الأعضاء ${rule.maxMembers}`,
  points: rule.pointsRequired,
  dailyPoints: rule.pointsRequired,
  maxMembers: rule.maxMembers,
  icon: rule.icon,
  accentColor: rule.accentColor,
  bonusDesc: rule.bonusDesc,
  costToUnlock: rule.pointsRequired,
}));

export const toArabicDigits = (val: number | string): string => {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(val).replace(/[0-9]/g, (w) => digits[+w]);
};

// Crisp ornate metallic game icons matching the user's reference screenshot
const GoldenFlagIcon: React.FC = () => (
  <svg width="54" height="54" viewBox="0 0 64 64" fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.7))', flexShrink: 0 }}>
    <path d="M18 10V54" stroke="#e9cb88" strokeWidth="5.5" strokeLinecap="round" />
    <circle cx="18" cy="10" r="4.5" fill="#f7dfa3" stroke="#7c5617" strokeWidth="2" />
    <path
      d="M21 13C30 9 39 19 49 14V35C39 40 30 30 21 34V13Z"
      fill="url(#goldFlagGrad)"
      stroke="#6d480e"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <defs>
      <linearGradient id="goldFlagGrad" x1="21" y1="12" x2="49" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde9b4" />
        <stop offset="55%" stopColor="#d7ac5d" />
        <stop offset="100%" stopColor="#9c7026" />
      </linearGradient>
    </defs>
  </svg>
);

const GoldenGavelIcon: React.FC = () => (
  <svg width="54" height="54" viewBox="0 0 64 64" fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.7))', flexShrink: 0 }}>
    <g transform="rotate(-42 32 32)">
      <rect x="28" y="24" width="8" height="32" rx="4" fill="url(#gavelHandle)" stroke="#62400c" strokeWidth="2" />
      <rect x="14" y="10" width="36" height="17" rx="4.5" fill="url(#gavelHead)" stroke="#62400c" strokeWidth="2.4" />
      <line x1="21" y1="10" x2="21" y2="27" stroke="#62400c" strokeWidth="2" />
      <line x1="43" y1="10" x2="43" y2="27" stroke="#62400c" strokeWidth="2" />
    </g>
    <defs>
      <linearGradient id="gavelHead" x1="14" y1="10" x2="50" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fce8b2" />
        <stop offset="55%" stopColor="#d2a556" />
        <stop offset="100%" stopColor="#8d621c" />
      </linearGradient>
      <linearGradient id="gavelHandle" x1="28" y1="24" x2="36" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ecc883" />
        <stop offset="100%" stopColor="#8e6320" />
      </linearGradient>
    </defs>
  </svg>
);

const EnvelopeInviteIcon: React.FC = () => (
  <svg width="36" height="30" viewBox="0 0 48 42" fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.65))', flexShrink: 0 }}>
    {/* Green letter sticking out */}
    <rect x="9" y="5" width="30" height="20" rx="2" fill="#8ad468" stroke="#366b22" strokeWidth="2" />
    <line x1="15" y1="11" x2="33" y2="11" stroke="#366b22" strokeWidth="2" strokeLinecap="round" />
    <line x1="15" y1="16" x2="29" y2="16" stroke="#366b22" strokeWidth="2" strokeLinecap="round" />
    {/* Parchment envelope body */}
    <path d="M4 15H44V37C44 38.6 42.6 40 41 40H7C5.4 40 4 38.6 4 37V15Z" fill="#d9be92" stroke="#5e4324" strokeWidth="2.2" />
    <path d="M4 16L24 30L44 16" stroke="#5e4324" strokeWidth="2.2" strokeLinejoin="round" fill="#cbb082" />
  </svg>
);

const MonsterGiftChestIcon: React.FC<{ size?: number; unlocked?: boolean }> = ({ size = 46, unlocked = false }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    style={{
      filter: unlocked
        ? 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.85)) drop-shadow(0 3px 6px rgba(0,0,0,0.85))'
        : 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))',
      flexShrink: 0,
    }}
  >
    <defs>
      <linearGradient id="giftChestWood" x1="10" y1="26" x2="54" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#9a5b25" />
        <stop offset="55%" stopColor="#6b3812" />
        <stop offset="100%" stopColor="#3d1e08" />
      </linearGradient>
      <linearGradient id="giftChestLid" x1="10" y1="10" x2="54" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#b8732f" />
        <stop offset="60%" stopColor="#7c4215" />
        <stop offset="100%" stopColor="#4c2509" />
      </linearGradient>
      <linearGradient id="giftChestGold" x1="8" y1="12" x2="56" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="45%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Sparkles */}
    <path d="M51 9L52.4 12.6L56 14L52.4 15.4L51 19L49.6 15.4L46 14L49.6 12.6L51 9Z" fill="#fef08a" />
    <circle cx="13" cy="14" r="2" fill="#fde047" />
    <circle cx="56" cy="24" r="1.6" fill="#7dd3fc" />
    {/* Open Lid */}
    <path d="M10 24C10 15 18 10 32 10C46 10 54 15 54 24L52 27H12L10 24Z" fill="url(#giftChestLid)" stroke="#f59e0b" strokeWidth="2.4" />
    <path d="M21 12V27M43 12V27" stroke="url(#giftChestGold)" strokeWidth="3.5" />
    {/* Treasure Glow Inside */}
    <ellipse cx="32" cy="27" rx="19" ry="5" fill="#fde047" opacity="0.85" />
    <circle cx="24" cy="26" r="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
    <circle cx="32" cy="24.5" r="4.5" fill="#fde047" stroke="#92400e" strokeWidth="1.2" />
    <circle cx="40" cy="26" r="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
    <polygon points="32,18 36,23 32,27 28,23" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" />
    {/* Chest Base */}
    <rect x="9" y="27" width="46" height="26" rx="4.5" fill="url(#giftChestWood)" stroke="url(#giftChestGold)" strokeWidth="2.6" />
    {/* Gold Vertical Straps & Rim */}
    <rect x="9" y="27" width="46" height="5" rx="2" fill="url(#giftChestGold)" />
    <rect x="19" y="27" width="4.5" height="26" fill="url(#giftChestGold)" />
    <rect x="40.5" y="27" width="4.5" height="26" fill="url(#giftChestGold)" />
    {/* Center Gold Lock */}
    <rect x="27" y="29" width="10" height="12" rx="2.5" fill="#fef08a" stroke="#78350f" strokeWidth="2" />
    <circle cx="32" cy="34" r="1.8" fill="#451a03" />
    <path d="M32 35.5V38.5" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
const CREATE_TRIBE_COST = 10_000_000;

const TRIBE_EMBLEM_OPTIONS: Array<{ id: string; label: string }> = [
  { id: '⚔️', label: 'السيوف المتقاطعة' },
  { id: '👑', label: 'التاج الملكي' },
  { id: '⚓', label: 'المرساة الذهبية' },
  { id: '🛡️', label: 'درع الحرس' },
  { id: '🐉', label: 'التنين البحري' },
  { id: '🦈', label: 'القرش الأبيض' },
  { id: '💎', label: 'جوهرة الأعماق' },
  { id: '🧭', label: 'بوصلة القبطان' },
];

const TribeEmblemCrest: React.FC<{
  emblem?: string;
  size?: number;
  fieryGlow?: boolean;
  oceanGold?: boolean;
}> = ({ emblem = '⚔️', size = 152, fieryGlow = false, oceanGold = false }) => {
  const safeEmblem = emblem || '⚔️';
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      style={{
        filter: oceanGold
          ? 'drop-shadow(0 0 16px rgba(251, 191, 36, 0.85)) drop-shadow(0 0 28px rgba(245, 158, 11, 0.45)) drop-shadow(0 6px 14px rgba(0, 0, 0, 0.85))'
          : fieryGlow
          ? 'drop-shadow(0 0 14px rgba(249, 115, 22, 0.85)) drop-shadow(0 0 26px rgba(234, 88, 12, 0.5)) drop-shadow(0 8px 16px rgba(0, 0, 0, 0.9))'
          : 'drop-shadow(0 10px 20px rgba(0, 0, 0, 0.85))',
        flexShrink: 0,
        display: 'block',
      }}
    >
      <defs>
        <radialGradient id={`oceanAura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`starGold-${uid}`} x1="18" y1="18" x2="142" y2="142" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#d99f3c" />
          <stop offset="100%" stopColor="#7a4c12" />
        </linearGradient>
        <linearGradient id={`starInner-${uid}`} x1="30" y1="30" x2="130" y2="130" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4c3823" />
          <stop offset="100%" stopColor="#1e150c" />
        </linearGradient>
        <linearGradient id={`steelBlade-${uid}`} x1="40" y1="26" x2="120" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="48%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id={`shieldFace-${uid}`} x1="48" y1="36" x2="112" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={oceanGold ? '#2a1d11' : '#52463a'} />
          <stop offset="50%" stopColor={oceanGold ? '#171009' : '#2e2720'} />
          <stop offset="100%" stopColor={oceanGold ? '#0c0805' : '#191511'} />
        </linearGradient>
      </defs>

      {oceanGold ? (
        <g>
          {/* Radiant Warm Amber Halo */}
          <circle cx="80" cy="80" r="76" fill={`url(#oceanAura-${uid})`} />
          {/* Left Golden Laurel Branch */}
          <g fill={`url(#starGold-${uid})`} stroke="#5b390c" strokeWidth="1.4">
            <path d="M74 140C42 132 22 108 18 76C23 82 28 88 32 95C29 82 30 68 34 56C38 66 41 75 43 84C42 70 46 54 52 44C54 54 55 64 55 74C58 62 64 52 70 46C68 60 66 74 68 88C61 103 63 122 74 140Z" />
            <ellipse cx="28" cy="108" rx="9" ry="5" transform="rotate(-35 28 108)" />
            <ellipse cx="22" cy="88" rx="9" ry="5" transform="rotate(-12 22 88)" />
            <ellipse cx="24" cy="68" rx="9" ry="5" transform="rotate(14 24 68)" />
            <ellipse cx="34" cy="50" rx="8.5" ry="4.5" transform="rotate(34 34 50)" />
            <ellipse cx="44" cy="124" rx="9" ry="5" transform="rotate(-55 44 124)" />
          </g>
          {/* Right Golden Laurel Branch */}
          <g fill={`url(#starGold-${uid})`} stroke="#5b390c" strokeWidth="1.4">
            <path d="M86 140C118 132 138 108 142 76C137 82 132 88 128 95C131 82 130 68 126 56C122 66 119 75 117 84C118 70 114 54 108 44C106 54 105 64 105 74C102 62 96 52 90 46C92 60 94 74 92 88C99 103 97 122 86 140Z" />
            <ellipse cx="132" cy="108" rx="9" ry="5" transform="rotate(35 132 108)" />
            <ellipse cx="138" cy="88" rx="9" ry="5" transform="rotate(12 138 88)" />
            <ellipse cx="136" cy="68" rx="9" ry="5" transform="rotate(-14 136 68)" />
            <ellipse cx="126" cy="50" rx="8.5" ry="4.5" transform="rotate(-34 126 50)" />
            <ellipse cx="116" cy="124" rx="9" ry="5" transform="rotate(55 116 124)" />
          </g>
          {/* Sculpted Outer Shield Frame */}
          <path
            d="M80 20L124 34V74C124 104 105 126 80 138C55 126 36 104 36 74V34L80 20Z"
            fill={`url(#starGold-${uid})`}
            stroke="#5a3709"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M80 29L115 41V74C115 99 100 117 80 128C60 117 45 99 45 74V41L80 29Z"
            fill={`url(#shieldFace-${uid})`}
            stroke="#fef08a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M80 35L108 45V74C108 95 96 110 80 120C64 110 52 95 52 74V45L80 35Z"
            fill="none"
            stroke="#c59c56"
            strokeWidth="1.4"
            strokeOpacity="0.65"
          />
        </g>
      ) : (
        <>
          {/* 8-Point Ornate Star Crest Backing */}
          <rect
            x="26"
            y="26"
            width="108"
            height="108"
            rx="10"
            fill={`url(#starGold-${uid})`}
            stroke="#4f3513"
            strokeWidth="3"
          />
          <rect
            x="26"
            y="26"
            width="108"
            height="108"
            rx="10"
            transform="rotate(45 80 80)"
            fill={`url(#starGold-${uid})`}
            stroke="#4f3513"
            strokeWidth="3"
          />
          <rect
            x="35"
            y="35"
            width="90"
            height="90"
            rx="8"
            fill={`url(#starInner-${uid})`}
            stroke="#e6c478"
            strokeWidth="2"
          />
          <rect
            x="35"
            y="35"
            width="90"
            height="90"
            rx="8"
            transform="rotate(45 80 80)"
            fill={`url(#starInner-${uid})`}
            stroke="#c5994d"
            strokeWidth="1.6"
          />
          <circle cx="80" cy="80" r="46" fill="#231910" stroke="#b98f49" strokeWidth="2.5" />

          {/* Center Heater Shield */}
          <path
            d="M80 39L111 48V78C111 99 98 113 80 122C62 113 49 99 49 78V48L80 39Z"
            fill={`url(#shieldFace-${uid})`}
            stroke={`url(#starGold-${uid})`}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M80 46L104 53V77C104 94 94 106 80 113C66 106 56 94 56 77V53L80 46Z"
            fill="none"
            stroke="#c59c56"
            strokeWidth="1.6"
            strokeOpacity="0.65"
          />
          <path d="M80 46V113" stroke="#d8b56c" strokeWidth="1.4" strokeOpacity="0.35" />
        </>
      )}

      {/* Emblem Iconography */}
      {safeEmblem === '⚓' ? (
        <g stroke={`url(#starGold-${uid})`} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="80" cy="54" r="6" fill="none" strokeWidth="4" />
          <line x1="80" y1="60" x2="80" y2="104" strokeWidth="5.5" />
          <line x1="65" y1="69" x2="95" y2="69" strokeWidth="4.5" />
          <path d="M58 87C58 101 68 108 80 108C92 108 102 101 102 87" fill="none" strokeWidth="5.5" />
          <path d="M54 91L58 83L64 89" fill={`url(#starGold-${uid})`} strokeWidth="2" />
          <path d="M106 91L102 83L96 89" fill={`url(#starGold-${uid})`} strokeWidth="2" />
        </g>
      ) : safeEmblem === '⚔️' ? (
        <g transform={oceanGold ? 'translate(80 80) scale(0.66) translate(-80 -80)' : undefined}>
          {/* Left-to-Right Crossed Sword */}
          <path d="M40 38L52 42L108 104L101 111L44 49L40 38Z" fill={`url(#steelBlade-${uid})`} stroke="#1e293b" strokeWidth="2" strokeLinejoin="round" />
          <path d="M42 40L104 107" stroke="#ffffff" strokeWidth="1.3" strokeOpacity="0.7" />
          <path d="M96 114L116 94" stroke={`url(#starGold-${uid})`} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M105 106L119 121" stroke="#855814" strokeWidth="6" strokeLinecap="round" />
          <circle cx="121" cy="123" r="4.5" fill={`url(#starGold-${uid})`} stroke="#4b320d" strokeWidth="1.5" />

          {/* Right-to-Left Crossed Sword */}
          <path d="M120 38L108 42L52 104L59 111L116 49L120 38Z" fill={`url(#steelBlade-${uid})`} stroke="#1e293b" strokeWidth="2" strokeLinejoin="round" />
          <path d="M118 40L56 107" stroke="#ffffff" strokeWidth="1.3" strokeOpacity="0.7" />
          <path d="M64 114L44 94" stroke={`url(#starGold-${uid})`} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M55 106L41 121" stroke="#855814" strokeWidth="6" strokeLinecap="round" />
          <circle cx="39" cy="123" r="4.5" fill={`url(#starGold-${uid})`} stroke="#4b320d" strokeWidth="1.5" />
        </g>
      ) : (
        <text
          x="80"
          y="93"
          textAnchor="middle"
          fontSize="44"
          fill="#fef08a"
          style={{ filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.85))' }}
        >
          {safeEmblem}
        </text>
      )}
    </svg>
  );
};

const GoldCoinBadgeIcon: React.FC = () => (
  <svg width="29" height="29" viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.75))' }}>
    <circle cx="16" cy="16" r="13.5" fill="url(#coinOuter)" stroke="#78350f" strokeWidth="2" />
    <circle cx="16" cy="16" r="9.5" fill="url(#coinInner)" stroke="#fef08a" strokeWidth="1.4" />
    <path d="M16 10V22M12.5 13.5C12.5 11.8 14 11 16 11C18 11 19.5 11.8 19.5 13.2C19.5 15 16 15.5 16 17.5C16 19.5 19.5 19.5 19.5 21" stroke="#78350f" strokeWidth="2.1" strokeLinecap="round" />
    <defs>
      <linearGradient id="coinOuter" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="55%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </linearGradient>
      <linearGradient id="coinInner" x1="8" y1="8" x2="24" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde047" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
    </defs>
  </svg>
);

const RoyalLeaderCrownIcon: React.FC = () => (
  <svg
    width="128"
    height="79"
    viewBox="0 0 120 76"
    fill="none"
    aria-hidden="true"
    style={{
      flexShrink: 0,
      filter: 'drop-shadow(0 6px 12px rgba(0, 0, 0, 0.92))',
    }}
  >
    <defs>
      <linearGradient id="crownGoldGrad" x1="12" y1="8" x2="108" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="42%" stopColor="#e3a93c" />
        <stop offset="100%" stopColor="#8f5814" />
      </linearGradient>
      <linearGradient id="crownVelvetGrad" x1="60" y1="16" x2="60" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e11d48" />
        <stop offset="55%" stopColor="#9f1239" />
        <stop offset="100%" stopColor="#4c0519" />
      </linearGradient>
    </defs>
    {/* Velvet dome */}
    <path
      d="M24 54C20 34 32 18 60 18C88 18 100 34 96 54H24Z"
      fill="url(#crownVelvetGrad)"
      stroke="#5c360b"
      strokeWidth="2.5"
    />
    {/* Top orb & cross */}
    <path d="M60 4V17M54 9H66" stroke="url(#crownGoldGrad)" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="60" cy="18" r="5" fill="url(#crownGoldGrad)" stroke="#5c360b" strokeWidth="1.8" />
    {/* Crown spikes & arches */}
    <path
      d="M14 26L28 48L44 20L60 45L76 20L92 48L106 26L99 58H21L14 26Z"
      fill="url(#crownGoldGrad)"
      stroke="#5c360b"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {/* Crown rim */}
    <rect x="20" y="54" width="80" height="14" rx="5" fill="url(#crownGoldGrad)" stroke="#5c360b" strokeWidth="2.4" />
    {/* Tip pearls */}
    <circle cx="13" cy="24" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    <circle cx="44" cy="18" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    <circle cx="76" cy="18" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    <circle cx="107" cy="24" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    {/* Gems along the rim */}
    <ellipse cx="36" cy="61" rx="5.5" ry="4" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.4" />
    <ellipse cx="60" cy="61" rx="6.5" ry="4.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.4" />
    <ellipse cx="84" cy="61" rx="5.5" ry="4" fill="#22c55e" stroke="#14532d" strokeWidth="1.4" />
  </svg>
);

const SpikedMemberAvatarFrame: React.FC<{ avatar?: string; photoURL?: string; name: string }> = ({
  avatar,
  photoURL,
  name,
}) => {
  const isImageAvatar = Boolean(
    photoURL ||
      (typeof avatar === 'string' && (avatar.startsWith('http') || avatar.startsWith('/')))
  );
  const imgSrc = photoURL || (isImageAvatar ? avatar : '');

  return (
    <div
      style={{
        position: 'relative',
        width: '114px',
        height: '114px',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Ornate Spiked Bronze Ring SVG */}
      <svg
        width="114"
        height="114"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.92))',
        }}
      >
        <defs>
          <linearGradient id="spikedBronzeRing" x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f3d494" />
            <stop offset="48%" stopColor="#b98e4c" />
            <stop offset="100%" stopColor="#63451d" />
          </linearGradient>
        </defs>
        {/* Warrior spikes around the ring */}
        <path
          d="M50 3L55 13L69 7L67 18L84 16L78 27L94 33L84 43L97 54L85 62L92 76L79 78L80 91L67 87L61 97L50 90L39 97L33 87L20 91L21 78L8 76L15 62L3 54L16 43L6 33L22 27L16 16L33 18L31 7L45 13Z"
          fill="url(#spikedBronzeRing)"
          stroke="#3b260b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="37" fill="#100d0a" stroke="#e2ba6d" strokeWidth="2.8" />
        <circle cx="50" cy="50" r="33" fill="#090807" stroke="#5d421c" strokeWidth="1.5" />
      </svg>

      {/* Inner Avatar Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '81px',
          height: '81px',
          borderRadius: '9999px',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at 35% 30%, #26211c 0%, #090807 100%)',
        }}
      >
        {isImageAvatar && imgSrc ? (
          <img
            src={imgSrc}
            alt={name}
            referrerPolicy="no-referrer"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span style={{ fontSize: '42px', lineHeight: 1 }}>{avatar || '⚓'}</span>
        )}
      </div>
    </div>
  );
};

// Ocean Tribe Hero Banner (moonlit sky, pirate galleon, cliff fortress & crashing waves)
const OceanTribeHeaderArt: React.FC = () => (
  <svg
    viewBox="0 0 900 215"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    style={{ width: '100%', height: '215px', display: 'block', flexShrink: 0 }}
  >
    <defs>
      <linearGradient id="oceanSkyGrad" x1="0" y1="0" x2="0" y2="215" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#04153c" />
        <stop offset="50%" stopColor="#0f4799" />
        <stop offset="100%" stopColor="#1b74cb" />
      </linearGradient>
      <radialGradient id="moonGlowGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="45%" stopColor="#dbeafe" />
        <stop offset="70%" stopColor="#60a5fa" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#1e40af" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="seaWaveGrad" x1="0" y1="158" x2="0" y2="215" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0c4a8a" />
        <stop offset="55%" stopColor="#062859" />
        <stop offset="100%" stopColor="#031333" />
      </linearGradient>
      <linearGradient id="fortressRock" x1="0" y1="90" x2="0" y2="205" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#857566" />
        <stop offset="55%" stopColor="#4c4239" />
        <stop offset="100%" stopColor="#26201c" />
      </linearGradient>
    </defs>

    {/* Royal Night Sky */}
    <rect width="900" height="215" fill="url(#oceanSkyGrad)" />

    {/* Luminous Full Moon & Halo */}
    <circle cx="470" cy="48" r="82" fill="url(#moonGlowGrad)" />
    <circle cx="470" cy="48" r="39" fill="#eff6ff" opacity="0.96" />
    <circle cx="458" cy="39" r="7" fill="#bfdbfe" opacity="0.5" />
    <circle cx="481" cy="57" r="9" fill="#bfdbfe" opacity="0.45" />

    {/* Soft Moonlit Clouds */}
    <ellipse cx="140" cy="95" rx="130" ry="30" fill="#60a5fa" opacity="0.22" />
    <ellipse cx="320" cy="72" rx="115" ry="25" fill="#93c5fd" opacity="0.18" />
    <ellipse cx="635" cy="88" rx="125" ry="26" fill="#93c5fd" opacity="0.2" />

    {/* Flying White Seagulls */}
    <path d="M135 55C146 47 156 50 163 59C170 50 182 47 192 54C181 54 170 59 163 66C156 59 145 54 135 55Z" fill="#f8fafc" opacity="0.92" />
    <path d="M580 65C588 59 596 62 601 68C606 61 614 59 622 63C613 64 606 67 601 73C596 67 588 64 580 65Z" fill="#f8fafc" opacity="0.9" />

    {/* Right Rocky Island & Medieval Fortress */}
    <path d="M640 190L675 152L720 132L770 112L842 126L898 152V195H640Z" fill="url(#fortressRock)" />
    {/* Castle Walls & Towers */}
    <rect x="708" y="106" width="128" height="36" fill="#4b423c" stroke="#29221e" strokeWidth="1.5" />
    <rect x="702" y="88" width="22" height="54" fill="#574d46" stroke="#29221e" strokeWidth="1.5" />
    <polygon points="699,88 713,70 727,88" fill="#2c3545" />
    <rect x="752" y="74" width="32" height="68" fill="#5f554e" stroke="#29221e" strokeWidth="1.5" />
    <polygon points="748,74 768,52 788,74" fill="#253042" />
    <rect x="810" y="92" width="26" height="50" fill="#524841" stroke="#29221e" strokeWidth="1.5" />
    <polygon points="807,92 823,74 839,92" fill="#2c3545" />
    {/* Warm Window Lights */}
    <rect x="763" y="94" width="6" height="10" rx="2" fill="#fbbf24" />
    <rect x="710" y="108" width="5" height="9" rx="2" fill="#fbbf24" />
    <rect x="819" y="110" width="5" height="9" rx="2" fill="#fbbf24" />
    {/* Pirate Anchor Flag on Fortress */}
    <line x1="768" y1="22" x2="768" y2="54" stroke="#1e293b" strokeWidth="3" />
    <path d="M769 24H826L818 39L826 53H769V24Z" fill="#0b0f17" stroke="#334155" strokeWidth="1.2" />
    <g stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" fill="none">
      <circle cx="797" cy="31" r="2.6" />
      <line x1="797" y1="34" x2="797" y2="46" />
      <line x1="791" y1="38" x2="803" y2="38" />
      <path d="M789 42C789 46 793 48 797 48C801 48 805 46 805 42" />
    </g>

    {/* Pirate Galleon Ship */}
    <g transform="translate(185, 10)">
      {/* Masts & Rigging */}
      <line x1="138" y1="16" x2="132" y2="148" stroke="#1f140d" strokeWidth="4.5" />
      <line x1="205" y1="8" x2="196" y2="152" stroke="#1f140d" strokeWidth="5.5" />
      <line x1="268" y1="26" x2="255" y2="148" stroke="#1f140d" strokeWidth="4" />
      <line x1="65" y1="136" x2="140" y2="145" stroke="#2c1b10" strokeWidth="4" />
      <path d="M138 18L205 12L268 28L322 140" stroke="#60a5fa" strokeOpacity="0.32" strokeWidth="1.2" fill="none" />
      <path d="M72 136L138 22M138 68L205 16M205 64L268 28" stroke="#93c5fd" strokeOpacity="0.28" strokeWidth="1.1" />

      {/* Black Billowing Pirate Sails */}
      <path d="M98 34C118 28 152 28 168 34C162 56 164 70 172 82C146 77 118 77 94 82C102 68 102 52 98 34Z" fill="#0f172a" stroke="#475569" strokeWidth="1.3" />
      <path d="M158 24C186 18 228 18 246 25C238 56 242 78 250 94C218 88 182 88 154 94C162 74 162 48 158 24Z" fill="#090e1a" stroke="#64748b" strokeWidth="1.4" />
      <path d="M152 98C184 92 224 92 246 98C238 122 242 134 248 144C214 139 178 139 150 144C158 130 158 114 152 98Z" fill="#111827" stroke="#475569" strokeWidth="1.3" />
      <path d="M236 44C258 40 282 40 296 46C289 72 292 92 298 106C274 101 250 101 232 106C240 88 240 66 236 44Z" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
      {/* Subtle White Skull Motifs on Main Sails */}
      <circle cx="201" cy="56" r="7" fill="#cbd5e1" opacity="0.72" />
      <rect x="197" y="61" width="8" height="4" rx="1" fill="#cbd5e1" opacity="0.72" />
      <circle cx="132" cy="56" r="5" fill="#cbd5e1" opacity="0.6" />
      <circle cx="264" cy="74" r="5" fill="#cbd5e1" opacity="0.6" />

      {/* Ship Hull + Warm Cannon/Lantern Glow */}
      <path d="M84 138L115 170H286L324 134L282 142L126 144L84 138Z" fill="#1c1109" stroke="#d49d42" strokeWidth="2.2" />
      <path d="M114 152H286" stroke="#b47b27" strokeWidth="2.2" />
      <circle cx="96" cy="144" r="14" fill="#f97316" opacity="0.45" />
      <circle cx="94" cy="144" r="5.5" fill="#fde047" opacity="0.9" />
      <circle cx="152" cy="153" r="3" fill="#fbbf24" />
      <circle cx="176" cy="153" r="3" fill="#fbbf24" />
      <circle cx="200" cy="153" r="3" fill="#fbbf24" />
      <circle cx="224" cy="153" r="3" fill="#fbbf24" />
      <circle cx="248" cy="153" r="3" fill="#fbbf24" />
    </g>

    {/* Crashing Sea Waves & Seafoam */}
    <path d="M0 172C90 156 170 184 260 170C350 155 430 185 530 169C620 154 715 182 810 166C855 159 882 164 900 170V215H0V172Z" fill="url(#seaWaveGrad)" />
    <path d="M0 184C110 172 205 198 310 182C415 166 510 198 625 182C725 168 815 192 900 182" stroke="#bae6fd" strokeWidth="3.5" strokeOpacity="0.65" fill="none" />
    <path d="M35 196C150 184 240 206 365 194C480 183 590 206 720 193C800 185 855 194 900 198" stroke="#e0f2fe" strokeWidth="2.2" strokeOpacity="0.5" fill="none" />
  </svg>
);

const GoldenAnchorBadge: React.FC = () => (
  <svg width="37" height="37" viewBox="0 0 48 48" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.85))' }}>
    <defs>
      <linearGradient id="anchorGoldGrad" x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="48%" stopColor="#f5c451" />
        <stop offset="100%" stopColor="#9c6416" />
      </linearGradient>
    </defs>
    <circle cx="24" cy="11" r="4.5" stroke="url(#anchorGoldGrad)" strokeWidth="3.2" />
    <line x1="24" y1="15.5" x2="24" y2="39" stroke="url(#anchorGoldGrad)" strokeWidth="4.2" strokeLinecap="round" />
    <line x1="14" y1="21" x2="34" y2="21" stroke="url(#anchorGoldGrad)" strokeWidth="3.8" strokeLinecap="round" />
    <path d="M9 28C9 36.5 16 41 24 41C32 41 39 36.5 39 28" stroke="url(#anchorGoldGrad)" strokeWidth="4.2" strokeLinecap="round" />
    <path d="M6 31L9.5 24.5L14 29.5" fill="url(#anchorGoldGrad)" />
    <path d="M42 31L38.5 24.5L34 29.5" fill="url(#anchorGoldGrad)" />
  </svg>
);

const OceanGoldCornerFlourish: React.FC<{
  position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  size?: number;
}> = ({ position, size = 46 }) => {
  const transforms: Record<string, string> = {
    'top-left': 'scale(1, 1)',
    'top-right': 'scale(-1, 1)',
    'bottom-left': 'scale(1, -1)',
    'bottom-right': 'scale(-1, -1)',
  };
  const posStyle: React.CSSProperties = {
    position: 'absolute',
    width: `${size}px`,
    height: `${size}px`,
    pointerEvents: 'none',
    zIndex: 5,
    transform: transforms[position],
    ...(position.includes('top') ? { top: '-6px' } : { bottom: '-6px' }),
    ...(position.includes('left') ? { left: '-2px' } : { right: '-2px' }),
    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))',
  };
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" style={posStyle}>
      <path d="M6 54V16C6 10 10 6 16 6H54" stroke="#f7cb5e" strokeWidth="5" strokeLinecap="round" />
      <path d="M12 42C12 22 22 12 42 12" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10 10L24 24M14 28C22 28 28 22 28 14" stroke="#d99b2e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="14" cy="14" r="5" fill="#fef08a" stroke="#7c4a10" strokeWidth="2" />
    </svg>
  );
};

const ShipHelmWatermark: React.FC = () => (
  <svg
    width="235"
    height="235"
    viewBox="0 0 220 220"
    fill="none"
    aria-hidden="true"
    style={{
      position: 'absolute',
      top: '18px',
      left: '50%',
      transform: 'translateX(-50%)',
      pointerEvents: 'none',
      zIndex: 0,
      opacity: 0.52,
      filter: 'drop-shadow(0 0 18px rgba(56, 189, 248, 0.35))',
    }}
  >
    <defs>
      <radialGradient id="helmBlueGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="55%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#082f49" />
      </radialGradient>
    </defs>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
      <g key={deg} transform={`rotate(${deg} 110 110)`}>
        <rect x="105" y="10" width="10" height="88" rx="4" fill="url(#helmBlueGrad)" stroke="#bae6fd" strokeOpacity="0.6" strokeWidth="1.5" />
        <circle cx="110" cy="12" r="7" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" />
      </g>
    ))}
    <circle cx="110" cy="110" r="66" stroke="url(#helmBlueGrad)" strokeWidth="16" />
    <circle cx="110" cy="110" r="74" stroke="#bae6fd" strokeOpacity="0.55" strokeWidth="2" />
    <circle cx="110" cy="110" r="58" stroke="#082f49" strokeWidth="2.5" />
    <circle cx="110" cy="110" r="22" fill="url(#helmBlueGrad)" stroke="#bae6fd" strokeWidth="2.5" />
    <circle cx="110" cy="110" r="9" fill="#0c4a6e" stroke="#7dd3fc" strokeWidth="2" />
  </svg>
);

const StackedGoldCoinsIcon: React.FC = () => (
  <svg width="48" height="44" viewBox="0 0 52 48" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))' }}>
    <defs>
      <linearGradient id="coinStackRim" x1="6" y1="8" x2="46" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </linearGradient>
    </defs>
    <ellipse cx="26" cy="38" rx="19" ry="7" fill="#92400e" stroke="#78350f" strokeWidth="1.5" />
    <ellipse cx="26" cy="34" rx="19" ry="7" fill="url(#coinStackRim)" stroke="#78350f" strokeWidth="1.6" />
    <ellipse cx="26" cy="27" rx="19" ry="7" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
    <ellipse cx="26" cy="24" rx="19" ry="7" fill="url(#coinStackRim)" stroke="#78350f" strokeWidth="1.6" />
    <ellipse cx="26" cy="17" rx="19" ry="7" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
    <ellipse cx="26" cy="14" rx="19" ry="7" fill="#fef08a" stroke="#a16207" strokeWidth="1.8" />
    <ellipse cx="26" cy="14" rx="13" ry="4.5" fill="none" stroke="#ca8a04" strokeWidth="1.5" />
  </svg>
);

const GoldLeaderCrownBadge: React.FC = () => (
  <svg width="35" height="35" viewBox="0 0 44 44" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 6px rgba(250, 204, 21, 0.5))' }}>
    <circle cx="22" cy="22" r="19" fill="#1b1409" stroke="#f5c451" strokeWidth="2.5" />
    <circle cx="22" cy="22" r="15.5" fill="none" stroke="#fde047" strokeOpacity="0.45" strokeWidth="1" />
    <path d="M11 28L13.5 16.5L18.5 22L22 14L25.5 22L30.5 16.5L33 28H11Z" fill="#facc15" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
    <rect x="11" y="28.5" width="22" height="3.5" rx="1.5" fill="#eab308" stroke="#78350f" strokeWidth="1.2" />
  </svg>
);

const ParchmentShipIllustration: React.FC = () => (
  <svg
    width="240"
    height="150"
    viewBox="0 0 280 175"
    fill="none"
    aria-hidden="true"
    style={{
      position: 'absolute',
      left: '10px',
      bottom: '4px',
      pointerEvents: 'none',
      opacity: 0.88,
      zIndex: 0,
    }}
  >
    {/* Distant seagulls */}
    <path d="M178 96C184 91 190 93 194 98C198 93 204 91 210 95C204 95 198 97 194 102C190 97 184 95 178 96Z" fill="#5b3e1e" opacity="0.7" />
    <path d="M212 114C217 110 222 111 226 116C230 111 236 110 241 113C235 113 230 116 226 120C222 116 217 113 212 114Z" fill="#5b3e1e" opacity="0.65" />

    {/* Masts & Rigging */}
    <line x1="78" y1="30" x2="74" y2="142" stroke="#3c2610" strokeWidth="2.8" />
    <line x1="118" y1="16" x2="112" y2="145" stroke="#3c2610" strokeWidth="3.4" />
    <line x1="158" y1="36" x2="152" y2="142" stroke="#3c2610" strokeWidth="2.6" />
    <line x1="168" y1="126" x2="218" y2="108" stroke="#3c2610" strokeWidth="2.6" />
    <path d="M78 32L118 18L158 38L216 108M40 132L78 34" stroke="#6b4a24" strokeOpacity="0.65" strokeWidth="1" fill="none" />

    {/* Sepia Sails */}
    <path d="M56 44C72 39 94 39 104 44C100 62 102 74 106 84C88 80 68 80 54 84C59 72 59 58 56 44Z" fill="#c79e61" stroke="#472d13" strokeWidth="1.4" />
    <path d="M52 88C70 84 92 84 104 88C100 106 102 118 106 128C86 124 66 124 50 128C55 116 55 102 52 88Z" fill="#b98e50" stroke="#472d13" strokeWidth="1.4" />

    <path d="M92 26C112 20 138 20 150 26C145 48 147 62 152 74C130 69 106 69 90 74C96 58 96 42 92 26Z" fill="#cfa76c" stroke="#472d13" strokeWidth="1.5" />
    <path d="M88 78C110 72 138 72 152 78C146 104 149 118 154 130C130 124 104 124 86 130C92 114 92 94 88 78Z" fill="#be9254" stroke="#472d13" strokeWidth="1.5" />

    <path d="M138 46C154 42 172 42 180 46C176 66 178 80 182 90C166 86 148 86 136 90C141 76 141 60 138 46Z" fill="#c59a5d" stroke="#472d13" strokeWidth="1.4" />
    <path d="M164 94L208 108L162 124Z" fill="#d3ac72" stroke="#472d13" strokeWidth="1.3" />

    {/* Hull */}
    <path d="M38 126L58 148H166L194 122L162 130H64L38 126Z" fill="#3a230e" stroke="#231407" strokeWidth="1.8" />
    <path d="M54 136H168" stroke="#b98a4b" strokeWidth="1.6" />

    {/* Sepia Ocean Ripples */}
    <path d="M10 152C52 146 94 157 136 151C178 145 218 156 264 150" stroke="#472d13" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
    <path d="M26 161C72 156 122 166 172 159C212 154 242 162 272 158" stroke="#6b4823" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
  </svg>
);

const CrimsonLeaveAllianceIcon: React.FC = () => (
  <svg width="31" height="31" viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.75))' }}>
    <rect x="6" y="5" width="16" height="26" rx="2.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.8" />
    <path d="M18 18H31M26 13L31 18L26 23" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="11" cy="18" r="2" fill="#78350f" />
  </svg>
);

interface TribeViewProps {
  onClose: () => void;
  tribeId: string;
  setTribeId: React.Dispatch<React.SetStateAction<string>>;
  tribeName: string;
  setTribeName: React.Dispatch<React.SetStateAction<string>>;
  tribes: any[];
  setTribes?: React.Dispatch<React.SetStateAction<any[]>>;
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  gems: number;
  setGems: React.Dispatch<React.SetStateAction<number>>;
  currentUser: any;
  username: string;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  sendChatMessage?: (sender: string, avatar: string, text: string) => void;
  realPlayers?: any[];
  setRealPlayers?: React.Dispatch<React.SetStateAction<any[]>>;
  joinTribe?: (targetTribe: any) => Promise<boolean | void>;
  donateToTribe?: (targetTribe: any) => Promise<void>;
  incomingTribeJoinRequests?: TribeJoinRequest[];
  outgoingTribeJoinRequests?: TribeJoinRequest[];
  onApproveTribeJoin?: (req: TribeJoinRequest) => Promise<void> | void;
  onRejectTribeJoin?: (req: TribeJoinRequest) => Promise<void> | void;
  onCancelTribeJoin?: (req: TribeJoinRequest) => Promise<void> | void;
  incomingTribeInvitations?: TribeInvitation[];
  onAcceptTribeInvite?: (inv: TribeInvitation) => Promise<void> | void;
  onDeclineTribeInvite?: (inv: TribeInvitation) => Promise<void> | void;
  onSendTribeInvite?: (player: any, tribe: any) => Promise<void> | void;
  ships?: any[];
  weapons?: Record<string, number>;
  setWeapons?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewInventory?: Record<string, number>;
  setCrewInventory?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewServices?: Record<string, any>;
  setCrewServices?: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  onClaimMonsterGifts?: (payload: {
    weapons: Record<string, number>;
    crewInventory: Record<string, number>;
    crewServices: Record<string, any>;
    claimKeys: string[];
  }) => void;
  playerExp?: number;
  initialManageTab?: TribeManageTab;
  onTribeMonsterCounterattack?: (info: {
    monsterLevel: number;
    monsterName: string;
    damage: number;
    attacksCount: number;
  }) => void;
  onStartTribeMonsterSoloHarbor?: (shipId: string) => void;
  tribeMonsterCooldown?: {
    remainingMs: number;
    hours: number;
    mins: number;
    tribeName: string;
    leaderName: string;
    reason?: string;
  } | null;
  onMonsterXpEarned?: (xp: number) => void;
  onTribeCreated?: (createdTribe: any, costPaid: number) => void;
  lastGoldDonateByTribe?: Record<string, number>;
  onRecordGoldDonate?: (tribeId: string, donatedAt: number) => void;
  onVisitMember?: (player: any) => void;
}

type TribeScreenMode = 'menu' | 'create' | 'invitations' | 'manage' | 'donations' | 'levels';
type TribeManageTab = 'info' | 'monster' | 'members' | 'requests' | 'message';

export default function TribeView({
  onClose,
  tribeId,
  setTribeId,
  tribeName,
  setTribeName,
  tribes,
  setTribes,
  gold,
  setGold,
  currentUser,
  username,
  showToast,
  sendChatMessage,
  realPlayers = [],
  setRealPlayers,
  joinTribe,
  incomingTribeJoinRequests = [],
  outgoingTribeJoinRequests = [],
  onApproveTribeJoin,
  onRejectTribeJoin,
  onCancelTribeJoin,
  incomingTribeInvitations = [],
  onAcceptTribeInvite,
  onDeclineTribeInvite,
  onSendTribeInvite,
  ships = [],
  weapons = {},
  setWeapons,
  crewInventory = {},
  setCrewInventory,
  crewServices = {},
  setCrewServices,
  onClaimMonsterGifts,
  playerExp = 0,
  initialManageTab = 'info',
  onTribeMonsterCounterattack,
  onStartTribeMonsterSoloHarbor,
  tribeMonsterCooldown = null,
  onMonsterXpEarned,
  onTribeCreated,
  lastGoldDonateByTribe = {},
  onRecordGoldDonate,
  onVisitMember,
}: TribeViewProps) {
  const tribeMonsterPortraitUrl = useMonsterCutoutUrl('/assets/aistudio/IMG-20261205-WA0016_a3267eb3.jpg');
  const hasJoinedTribe = Boolean(tribeId && tribeId.trim().length > 0);
  const [screenMode, setScreenMode] = useState<TribeScreenMode>(() => (hasJoinedTribe ? 'manage' : 'menu'));
  const [manageTab, setManageTab] = useState<TribeManageTab>(() => initialManageTab);
  const [showSoloMonsterShipModal, setShowSoloMonsterShipModal] = useState<boolean>(false);
  const [selectedSoloMonsterShipId, setSelectedSoloMonsterShipId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteSearchQuery, setInviteSearchQuery] = useState('');
  const [expandedLevels, setExpandedLevels] = useState<Record<number, boolean>>({ 1: true });
  const [newTribeNameInput, setNewTribeNameInput] = useState('');
  const [newTribeDescInput, setNewTribeDescInput] = useState('');
  const [newTribeEmblemInput, setNewTribeEmblemInput] = useState('⚔️');
  const [showEmblemPicker, setShowEmblemPicker] = useState(false);
  const [customDonationAmount, setCustomDonationAmount] = useState<number>(500);
  const [isEditingTribeName, setIsEditingTribeName] = useState(false);
  const [editTribeNameInput, setEditTribeNameInput] = useState('');
  const [showManageEmblemPicker, setShowManageEmblemPicker] = useState(false);
  const [showJoinInvitesPanel, setShowJoinInvitesPanel] = useState(false);
  const [statementDraft, setStatementDraft] = useState('');
  const [myTribeDonations, setMyTribeDonations] = useState<number>(0);
  const [invitedPlayerIds, setInvitedPlayerIds] = useState<string[]>([]);
  const [tribeMessageInput, setTribeMessageInput] = useState('');
  const [isChatInputFocused, setIsChatInputFocused] = useState(false);
  const [tribeAnnouncements, setTribeAnnouncements] = useState<Array<{ id: string; sender: string; text: string; time: string }>>([]);
  const [isMonsterHitAnimating, setIsMonsterHitAnimating] = useState<boolean>(false);
  const [lastMonsterHitText, setLastMonsterHitText] = useState<string>('');
  const [isTribeActionPending, setIsTribeActionPending] = useState<boolean>(false);
  const [showMonsterGiftsModal, setShowMonsterGiftsModal] = useState<boolean>(false);
  const [isClaimingMonsterGift, setIsClaimingMonsterGift] = useState<boolean>(false);
  const [claimedMonsterGiftKeys, setClaimedMonsterGiftKeys] = useState<string[]>([]);
  const [localGoldDonateByTribe, setLocalGoldDonateByTribe] = useState<Record<string, number>>({});
  const [donationClockNow, setDonationClockNow] = useState<number>(() => Date.now());
  const [selectedMemberActionTarget, setSelectedMemberActionTarget] = useState<{
    id: string;
    name: string;
    avatar: string;
    photoURL?: string;
    donations: number;
    isLeader: boolean;
  } | null>(null);
  const [pendingMemberConfirm, setPendingMemberConfirm] = useState<'promote' | 'kick' | null>(null);
  const [isMemberActionSubmitting, setIsMemberActionSubmitting] = useState<boolean>(false);
  const monsterRetaliationHitsRef = useRef<number>(0);

  useEffect(() => {
    if (screenMode !== 'donations') return;
    setDonationClockNow(Date.now());
    const timer = window.setInterval(() => {
      setDonationClockNow(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, [screenMode]);

  useEffect(() => {
    monsterRetaliationHitsRef.current = 0;
    setMyTribeDonations(0);
    setTribeAnnouncements([]);
    setInvitedPlayerIds([]);
    setLastMonsterHitText('');
    setIsMonsterHitAnimating(false);
    setStatementDraft('');
    setEditTribeNameInput('');
    setIsEditingTribeName(false);
    setShowManageEmblemPicker(false);
    setShowJoinInvitesPanel(false);
    setShowSoloMonsterShipModal(false);
    setSelectedSoloMonsterShipId('');
    setTribeMessageInput('');
    setShowMonsterGiftsModal(false);
    setIsClaimingMonsterGift(false);
    setSelectedMemberActionTarget(null);
    setPendingMemberConfirm(null);
    setIsMemberActionSubmitting(false);
  }, [tribeId]);

  useEffect(() => {
    if (!tribeId) {
      setTribeAnnouncements([]);
      return;
    }

    const tribeChannel = `tribe_${tribeId}`;
    let isMounted = true;

    const loadTribeChats = async () => {
      try {
        const { data, error } = await supabase
          .from('chats')
          .select('*')
          .eq('channel', tribeChannel)
          .order('created_at', { ascending: false })
          .limit(50);

        if (error) {
          console.error('[Supabase Tribe Chat Fetch Error]:', error);
          return;
        }
        if (!isMounted) return;
        const mapped = (data || []).map((row: any) => ({
          id: String(row.id),
          sender: String(row.user_name || 'قبطان'),
          text: String(row.message || ''),
          time: row.created_at
            ? new Date(row.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
            : '',
        }));
        setTribeAnnouncements(mapped);
      } catch (err) {
        console.error('[Supabase Tribe Chat Exception]:', err);
      }
    };

    void loadTribeChats();

    const unsubscribe = subscribeToChats(
      `tribe-chat-${tribeId}`,
      (eventType, newRow, oldRow) => {
        if (!isMounted) return;
        if (eventType === 'DELETE') {
          const oldId = oldRow?.id ? String(oldRow.id) : null;
          if (oldId) {
            setTribeAnnouncements((prev) => prev.filter((item) => item.id !== oldId));
          }
          return;
        }
        if (!newRow || newRow.channel !== tribeChannel) return;
        const entry = {
          id: String(newRow.id),
          sender: String(newRow.user_name || 'قبطان'),
          text: String(newRow.message || ''),
          time: newRow.created_at
            ? new Date(newRow.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
            : '',
        };
        setTribeAnnouncements((prev) => {
          const exists = prev.some((item) => item.id === entry.id);
          if (exists) {
            return prev.map((item) => (item.id === entry.id ? entry : item));
          }
          return [entry, ...prev].slice(0, 50);
        });
      },
      (err) => {
        if (isTransientRealtimeError(err)) {
          console.debug('[Supabase Tribe Chat Realtime Info]:', err);
          return;
        }
        console.warn('[Supabase Tribe Chat Realtime Warning]:', err);
      },
      () => {
        void loadTribeChats();
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [tribeId]);

  const tribeRootRef = useRef<HTMLDivElement | null>(null);

  // Sync initial screen if membership state changes externally
  useEffect(() => {
    if (!hasJoinedTribe && (screenMode === 'manage' || screenMode === 'donations' || screenMode === 'levels')) {
      setScreenMode('menu');
    } else if (hasJoinedTribe && screenMode === 'menu') {
      setScreenMode('manage');
    }
  }, [hasJoinedTribe, screenMode]);

  useEffect(() => {
    if (hasJoinedTribe && initialManageTab === 'monster') {
      setScreenMode('manage');
      setManageTab('monster');
    }
  }, [hasJoinedTribe, initialManageTab]);



  const currentTribe = useMemo(() => {
    if (!hasJoinedTribe) return null;
    const found = tribes.find((t) => t.id === tribeId);
    if (found) return found;
    return {
      id: tribeId,
      name: tribeName || 'قبيلتي',
      description: 'كن قائداً، اجمع أصدقاءك، لتغزو العالم',
      statement: '',
      emblem: '⚔️',
      leaderId: currentUser?.uid || '',
      leaderName: resolveRealUsername(username, currentUser?.displayName, extractEmailUsername(currentUser?.email)),
      level: 1,
      power: 0,
      donations: 0,
      membersCount: currentUser?.uid ? 1 : 0,
      maxMembers: getTribeMaxMembers(1),
      members: currentUser?.uid ? [currentUser.uid] : [],
      monster: createTribeMonster(1, 0),
      lastUpdated: new Date().toISOString(),
    };
  }, [hasJoinedTribe, tribeId, tribes, tribeName, currentUser?.uid, username]);

  const isLockedTribeChat = screenMode === 'manage' && Boolean(currentTribe) && manageTab === 'message';

  useEffect(() => {
    if (isLockedTribeChat && tribeRootRef.current) {
      tribeRootRef.current.scrollTop = 0;
    }
  }, [isLockedTribeChat]);

  useEffect(() => {
    if (currentTribe) {
      setStatementDraft(currentTribe.statement || '');
      setEditTribeNameInput(currentTribe.name || '');
    }
  }, [currentTribe?.id, currentTribe?.statement, currentTribe?.name]);

  useEffect(() => {
    const cleanUid = String(currentUser?.uid || '').trim();
    const cleanTid = String(currentTribe?.id || '').trim();
    const cleanCreatedAt = String(currentTribe?.createdAt || '').trim();
    if (!cleanUid || !cleanTid) {
      setClaimedMonsterGiftKeys([]);
      return;
    }
    const storageKey = `tribe_monster_gift_claims_${cleanUid}_${cleanTid}_${cleanCreatedAt}`;
    const expectedPrefix = `${cleanUid}_${cleanTid}_${cleanCreatedAt}_r_`;
    const mergedKeys = new Set<string>();
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const k of parsed) {
            const ks = String(k || '').trim();
            if (ks.startsWith(expectedPrefix)) mergedKeys.add(ks);
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }
    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === cleanUid);
    if (me && Array.isArray(me.claimedMonsterGiftKeys)) {
      for (const k of me.claimedMonsterGiftKeys) {
        const ks = String(k || '').trim();
        if (ks.startsWith(expectedPrefix)) mergedKeys.add(ks);
      }
    }
    setClaimedMonsterGiftKeys(Array.from(mergedKeys));
  }, [currentUser?.uid, currentTribe?.id, currentTribe?.createdAt, realPlayers]);

  const currentTribePower = Math.max(0, Number(currentTribe?.power) || 0);
  const currentTribeLevel = getTribeLevelFromPower(currentTribePower);
  const currentTribeMaxMembers = getTribeMaxMembers(currentTribeLevel);
  const currentTribeMembersCount = Math.max(
    0,
    Number(currentTribe?.membersCount ?? (Array.isArray(currentTribe?.members) ? currentTribe.members.length : 0)) || 0
  );
  const currentTribeTarget = getTribeLevelTarget(currentTribeLevel);
  const currentTribeDonations = Math.max(0, Number(currentTribe?.donations) || 0);
  const currentTribeMonster: TribeMonsterState = useMemo(
    () => normalizeTribeMonster(currentTribe?.monster),
    [currentTribe?.monster]
  );
  const myStoredTribeDonations = useMemo(() => {
    if (!hasJoinedTribe || !currentTribe?.id || !currentUser?.uid) return 0;
    if (currentTribePower === 0 && currentTribeDonations === 0) return 0;
    const cleanTribeId = String(currentTribe.id).trim();
    const cleanUid = String(currentUser.uid).trim();
    const membersIds = Array.isArray(currentTribe.members)
      ? currentTribe.members.map((m: any) => String(m || '').trim())
      : [];
    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === cleanUid);
    const isMeInTribe =
      (me && String(me.tribeId || '').trim() === cleanTribeId) || membersIds.includes(cleanUid);
    if (!isMeInTribe) return 0;
    const storedPts = Math.max(0, Number(me?.tribeDonations ?? me?.donations ?? 0) || 0);
    const monsterPts = Math.max(0, Number(currentTribeMonster.contributions?.[cleanUid]?.points) || 0);
    return Math.max(storedPts, monsterPts);
  }, [hasJoinedTribe, currentTribe?.id, currentTribe?.members, currentTribePower, currentTribeDonations, currentTribeMonster.contributions, realPlayers, currentUser?.uid]);

  useEffect(() => {
    if (!hasJoinedTribe) {
      if (myTribeDonations !== 0) setMyTribeDonations(0);
      return;
    }
    if (currentTribePower === 0 && currentTribeDonations === 0) {
      if (myTribeDonations !== 0) setMyTribeDonations(0);
      return;
    }
    if (myStoredTribeDonations > myTribeDonations) {
      setMyTribeDonations(myStoredTribeDonations);
    }
  }, [hasJoinedTribe, currentTribePower, currentTribeDonations, myStoredTribeDonations, myTribeDonations]);
  const lockedRoundShipId = useMemo(() => {
    const uid = String(currentUser?.uid || '').trim();
    if (!uid) return '';
    const committed = String(currentTribeMonster.currentRoundMemberShips?.[uid] || '').trim();
    if (!committed) return '';
    const exists = (ships || []).some((s) => s && s.exists !== false && s.id === committed);
    return exists ? committed : '';
  }, [currentUser?.uid, currentTribeMonster.currentRoundMemberShips, ships]);
  const activeTribeMonsterLock = useMemo(() => {
    const lockReason = String(currentTribe?.lastTribeMonsterLockReason || '').trim();
    if (lockReason === 'solo_defeat') return null;
    if (tribeMonsterCooldown) return tribeMonsterCooldown;
    const lastAt = Number(currentTribe?.lastTribeMonsterRaidAt || 0) || 0;
    if (!lastAt) return null;
    const elapsed = Date.now() - lastAt;
    const cooldownMs = 24 * 60 * 60 * 1000;
    if (elapsed >= cooldownMs) return null;
    const remainingMs = cooldownMs - elapsed;
    return {
      remainingMs,
      hours: Math.floor(remainingMs / (60 * 60 * 1000)),
      mins: Math.ceil((remainingMs % (60 * 60 * 1000)) / (60 * 1000)),
      tribeName: String(currentTribe?.name || tribeName || 'القبيلة').trim(),
      leaderName: String(currentTribe?.lastTribeMonsterRaidLeader || '').trim(),
      reason: lockReason,
    };
  }, [tribeMonsterCooldown, currentTribe?.lastTribeMonsterRaidAt, currentTribe?.lastTribeMonsterLockReason, currentTribe?.name, currentTribe?.lastTribeMonsterRaidLeader, tribeName]);
  const currentTribeRank = useMemo(() => {
    if (!currentTribe || tribes.length === 0) return 50;
    const sorted = [...tribes].sort((a, b) => (b.power || 0) - (a.power || 0));
    const idx = sorted.findIndex((t) => t.id === currentTribe.id);
    return idx >= 0 ? idx + 1 : 50;
  }, [tribes, currentTribe]);

  const monsterGiftState = useMemo(() => {
    const cleanUid = String(currentUser?.uid || '').trim();
    const cleanTid = String(currentTribe?.id || '').trim();
    const cleanCreatedAt = String(currentTribe?.createdAt || '').trim();
    const currentRound = Math.max(0, Number(currentTribeMonster.defeatsCount) || 0);
    const activeRoundAttackers = currentTribeMonster.currentRoundAttackerIds || [];
    const prevRoundAttackers = currentTribeMonster.lastDefeatParticipants || [];
    const attackedActiveRound = Boolean(cleanUid && activeRoundAttackers.includes(cleanUid));
    const attackedPrevRound = currentRound > 0 && Boolean(cleanUid && prevRoundAttackers.includes(cleanUid));

    const prevRoundMode: 'solo' | 'coop' =
      currentTribeMonster.lastDefeatMode === 'coop' || prevRoundAttackers.length >= 2 ? 'coop' : 'solo';
    const activeRoundMode: 'solo' | 'coop' = activeRoundAttackers.length >= 2 ? 'coop' : 'solo';

    const makeRoundKey = (roundNum: number) =>
      cleanUid && cleanTid ? `${cleanUid}_${cleanTid}_${cleanCreatedAt}_r_${roundNum}` : '';

    const claimedSet = new Set(claimedMonsterGiftKeys);
    const prevKey = currentRound > 0 ? makeRoundKey(currentRound - 1) : '';

    if (attackedPrevRound && prevKey && !claimedSet.has(prevKey)) {
      return {
        status: 'ready' as const,
        rewardMode: prevRoundMode,
        claimKey: prevKey,
        attackedActiveRound,
        attackedPrevRound,
        eligible: true,
      };
    }
    if (attackedActiveRound && currentTribeMonster.hp > 0) {
      return {
        status: 'pending_defeat' as const,
        rewardMode: activeRoundMode,
        claimKey: '',
        attackedActiveRound,
        attackedPrevRound,
        eligible: true,
      };
    }
    if (attackedPrevRound && prevKey && claimedSet.has(prevKey)) {
      return {
        status: 'claimed' as const,
        rewardMode: prevRoundMode,
        claimKey: '',
        attackedActiveRound,
        attackedPrevRound,
        eligible: true,
      };
    }
    return {
      status: 'locked' as const,
      rewardMode: 'solo' as const,
      claimKey: '',
      attackedActiveRound,
      attackedPrevRound,
      eligible: false,
    };
  }, [
    currentUser?.uid,
    currentTribe?.id,
    currentTribe?.createdAt,
    currentTribeMonster.hp,
    currentTribeMonster.defeatsCount,
    currentTribeMonster.currentRoundAttackerIds,
    currentTribeMonster.lastDefeatMode,
    currentTribeMonster.lastDefeatParticipants,
    claimedMonsterGiftKeys,
  ]);

  const invitationsCount = incomingTribeInvitations.filter((i) => i.status === 'PENDING').length;

  const currentTribeJoinRequests = useMemo(() => {
    if (!hasJoinedTribe || !currentTribe?.id) return [];
    const cleanTid = String(currentTribe.id).trim();
    return (incomingTribeJoinRequests || []).filter(
      (req) => String(req?.tribeId || '').trim() === cleanTid
    );
  }, [hasJoinedTribe, currentTribe?.id, incomingTribeJoinRequests]);

  const isCurrentLeader = useMemo(() => {
    if (!currentTribe) return false;
    const currentUid = String(currentUser?.uid || currentUser?.id || '').trim();
    const leaderUid = String(currentTribe.leaderId || '').trim();
    return Boolean(currentUid && leaderUid && leaderUid === currentUid);
  }, [currentTribe, currentUser?.uid, currentUser?.id]);

  const totalBalancePoints = currentTribePower;
  const totalDailyAddition = currentTribeTarget;

  const realTribeDonors = useMemo(() => {
    if (!currentTribe) return [];
    const cleanTribeId = String(currentTribe.id || '').trim();
    const membersIds = Array.isArray(currentTribe.members)
      ? currentTribe.members.map((m: any) => String(m || '').trim()).filter(Boolean)
      : [];
    const matched = realPlayers.filter((p) => {
      const pId = String(p.userId || p.id || '').trim();
      return membersIds.includes(pId) || String(p.tribeId || '').trim() === cleanTribeId;
    });

    if (matched.length === 0 && currentUser) {
      const tribeHasAnyPoints = currentTribePower > 0 || currentTribeDonations > 0;
      const myOwnMonsterPts = tribeHasAnyPoints ? (currentTribeMonster.contributions?.[currentUser.uid]?.points || 0) : 0;
      const myAmount = tribeHasAnyPoints ? Math.max(myTribeDonations, myOwnMonsterPts) : 0;
      return [
        {
          id: currentUser.uid,
          name: resolveRealUsername(username, currentUser.displayName, extractEmailUsername(currentUser.email)),
          avatar: '👑',
          photoURL: currentUser.photoURL || '',
          donations: myAmount,
          points: myAmount,
          isLeader: true,
        },
      ];
    }

    const mapped = matched.map((p) => {
      const pId = String(p.userId || p.id || '').trim();
      const isMe = Boolean(currentUser?.uid && pId === String(currentUser.uid).trim());
      const isMemberOfThisTribe =
        String(p.tribeId || '').trim() === cleanTribeId || membersIds.includes(pId);
      const tribeHasAnyPoints = currentTribePower > 0 || currentTribeDonations > 0;
      const rawDonations = tribeHasAnyPoints && isMemberOfThisTribe ? (Number(p.tribeDonations ?? p.donations ?? 0) || 0) : 0;
      const memberMonsterPts = tribeHasAnyPoints ? (currentTribeMonster.contributions?.[pId]?.points || 0) : 0;
      const memberDonations = !tribeHasAnyPoints
        ? 0
        : isMe
        ? Math.max(rawDonations, myTribeDonations, memberMonsterPts)
        : Math.max(rawDonations, memberMonsterPts);
      const isLeader = Boolean(
        pId === String(currentTribe.leaderId || '').trim() ||
          (currentTribe.leaderName && p.username === currentTribe.leaderName)
      );
      return {
        id: pId,
        name: resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email)),
        avatar: p.avatar || '⚓',
        photoURL: p.photoURL || (isMe ? currentUser?.photoURL || '' : ''),
        donations: memberDonations,
        points: memberDonations,
        isLeader,
      };
    });

    mapped.sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return b.donations - a.donations;
    });
    return mapped;
  }, [currentTribe, realPlayers, currentUser, username, myTribeDonations, currentTribeMonster.contributions, currentTribePower, currentTribeDonations]);

  const tribeMonsterMemberBreakdown = useMemo(() => {
    const contribMap = currentTribeMonster.contributions || {};
    const rowsById = new Map<
      string,
      {
        id: string;
        name: string;
        avatar: string;
        isLeader: boolean;
        points: number;
        totalDamage: number;
        attacksCount: number;
        weapons: {
          smallRocket: number;
          mediumRocket: number;
          largeRocket: number;
          adBomb: number;
          atomicBomb: number;
          fleet: number;
        };
      }
    >();

    const pendingMap = currentTribeMonster.currentRoundWeaponPoints || {};
    realTribeDonors.forEach((member, idx) => {
      const c = contribMap[member.id];
      const settledPts = c ? Math.max(0, Number(c.points) || 0) : 0;
      const pendingPts = Math.max(0, Number(pendingMap[member.id]) || 0);
      rowsById.set(member.id, {
        id: member.id,
        name: member.name,
        avatar: member.avatar || '⚓',
        isLeader: member.isLeader || idx === 0,
        points: Math.max(settledPts, pendingPts),
        totalDamage: c ? Math.max(0, Number(c.totalDamage) || 0) : 0,
        attacksCount: c ? Math.max(0, Number(c.attacksCount) || 0) : 0,
        weapons: c?.weapons || {
          smallRocket: 0,
          mediumRocket: 0,
          largeRocket: 0,
          adBomb: 0,
          atomicBomb: 0,
          fleet: 0,
        },
      });
    });

    Object.values(contribMap).forEach((c) => {
      if (!c?.memberId || rowsById.has(c.memberId)) return;
      const pendingPts = Math.max(0, Number(pendingMap[c.memberId]) || 0);
      rowsById.set(c.memberId, {
        id: c.memberId,
        name: c.memberName || 'قبطان',
        avatar: c.memberAvatar || '⚓',
        isLeader: c.memberId === currentTribe?.leaderId,
        points: Math.max(Math.max(0, Number(c.points) || 0), pendingPts),
        totalDamage: Math.max(0, Number(c.totalDamage) || 0),
        attacksCount: Math.max(0, Number(c.attacksCount) || 0),
        weapons: c.weapons || {
          smallRocket: 0,
          mediumRocket: 0,
          largeRocket: 0,
          adBomb: 0,
          atomicBomb: 0,
          fleet: 0,
        },
      });
    });

    const list = Array.from(rowsById.values());
    list.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return b.totalDamage - a.totalDamage;
    });
    return list;
  }, [realTribeDonors, currentTribeMonster.contributions, currentTribeMonster.currentRoundWeaponPoints, currentTribe?.leaderId]);

  const totalMonsterMembersPoints = useMemo(() => {
    const pendingTotal = Object.values(currentTribeMonster.currentRoundWeaponPoints || {}).reduce(
      (sum, v) => sum + Math.max(0, Number(v) || 0),
      0
    );
    return sumTribeMonsterMemberPoints(currentTribeMonster.contributions) + pendingTotal;
  }, [currentTribeMonster.contributions, currentTribeMonster.currentRoundWeaponPoints]);

  const filteredLevels = useMemo(() => {
    if (!searchQuery.trim()) return TRIBE_DEPTHS;
    const q = searchQuery.trim().toLowerCase();
    return TRIBE_DEPTHS.filter(
      (lvl) =>
        lvl.name.toLowerCase().includes(q) ||
        lvl.tag.toLowerCase().includes(q) ||
        String(lvl.level).includes(q) ||
        lvl.numberAr.includes(q)
    );
  }, [searchQuery]);

  const toggleLevelExpand = (lvl: number) => {
    setExpandedLevels((prev) => ({
      ...prev,
      [lvl]: !prev[lvl],
    }));
  };

  const updateActiveTribeFields = async (patch: Record<string, any>) => {
    if (!currentTribe?.id) return;
    const nowIso = new Date().toISOString();
    const fullPatch = { ...patch, lastUpdated: nowIso };
    if (setTribes) {
      setTribes((prev) =>
        prev.map((t) => (t.id === currentTribe.id ? { ...t, ...fullPatch } : t))
      );
    }
    try {
      await updateTribeDoc(currentTribe.id, fullPatch);
    } catch (err) {
      console.error('[Supabase TribeView Update Error]:', err);
      if (showToast) showToast(`⚠️ تعذر حفظ التعديل: ${formatSupabaseError(err)}`, 'error');
    }
  };

  const handleSaveTribeName = () => {
    const trimmed = editTribeNameInput.trim().slice(0, 50);
    if (!trimmed) {
      if (showToast) showToast('⚠️ يرجى كتابة اسم القبيلة أولاً!', 'error');
      return;
    }
    setTribeName(trimmed);
    setIsEditingTribeName(false);
    if (showToast) showToast(`✅ تم تغيير اسم القبيلة إلى [${trimmed}].`, 'success');
    if (currentUser?.uid) {
      void upsertUserDoc(currentUser.uid, { tribeName: trimmed }).catch((err) => {
        console.error('[Supabase TribeView SaveName User Error]:', err);
      });
    }
    void updateActiveTribeFields({ name: trimmed });
  };

  const handleChangeManageEmblem = (emblemId: string) => {
    setShowManageEmblemPicker(false);
    if (showToast) showToast('✅ تم تحديث شعار القبيلة بنجاح.', 'success');
    void updateActiveTribeFields({ emblem: emblemId });
  };

  const handleSaveStatement = () => {
    const trimmed = statementDraft.trim().slice(0, 500);
    if (showToast) showToast('✅ تم حفظ تصريح القبيلة.', 'success');
    void updateActiveTribeFields({ statement: trimmed });
  };

  const handleInvitePlayer = async (player: any) => {
    const pId = player.userId || player.id;
    if (!pId || !currentTribe) return;
    if (currentTribeMembersCount >= currentTribeMaxMembers) {
      if (showToast) {
        showToast(`⚠️ اكتمل عدد أعضاء القبيلة في المستوى ${currentTribeLevel} (${currentTribeMaxMembers} أعضاء)!`, 'error');
      }
      return;
    }
    if (!invitedPlayerIds.includes(pId)) {
      setInvitedPlayerIds((prev) => [...prev, pId]);
    }
    if (onSendTribeInvite) {
      await onSendTribeInvite(player, currentTribe);
    } else if (showToast) {
      const pDisplay = resolveRealUsername(player.username, player.displayName, extractEmailUsername(player.email));
      showToast(`📩 تم إرسال دعوة انضمام إلى ${pDisplay ? `القبطان @${pDisplay}` : 'اللاعب'}!`, 'success');
    }
  };

  const getMyTribeGoldDonateAt = (overrideTribe?: any): number => {
    const activeUid = String(auth.currentUser?.uid || currentUser?.uid || '').trim();
    const targetTribe = overrideTribe || currentTribe;
    const activeTid = String(targetTribe?.id || '').trim();
    if (!activeUid || !activeTid) return 0;

    let fromStorage = 0;
    try {
      fromStorage = Number(localStorage.getItem(`tribe_donate_time_${activeUid}_${activeTid}`) || 0) || 0;
    } catch {
      fromStorage = 0;
    }

    const fromProp = Number(lastGoldDonateByTribe?.[activeTid] || 0) || 0;
    const fromLocal = Number(localGoldDonateByTribe?.[activeTid] || 0) || 0;
    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === activeUid);
    const fromRealPlayers = Number(me?.lastGoldDonateByTribe?.[activeTid] || 0) || 0;

    const rawAt = Math.max(fromStorage, fromProp, fromLocal, fromRealPlayers);
    if (rawAt <= 0) return 0;

    if (targetTribe?.createdAt) {
      const createdMs = new Date(String(targetTribe.createdAt)).getTime();
      if (Number.isFinite(createdMs) && rawAt < createdMs - 15_000) {
        return 0;
      }
    }
    return rawAt;
  };

  const handleRealDonate = async (amount: number) => {
    if (amount !== 50) {
      if (showToast) showToast('⚠️ التبرع مخصص بمبلغ 50 ذهب (50 نقطة) فقط!', 'error');
      return;
    }

    const activeUid = String(auth.currentUser?.uid || currentUser?.uid || '').trim();
    if (!activeUid) {
      if (showToast) showToast('⚠️ يرجى تسجيل الدخول أولاً لإتمام التبرع!', 'error');
      return;
    }

    if (!currentTribe?.id) {
      if (showToast) showToast('⚠️ يرجى الانضمام إلى قبيلة أولاً!', 'error');
      return;
    }

    const activeTid = String(currentTribe.id).trim();
    const lastDonate = getMyTribeGoldDonateAt(currentTribe);
    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    if (lastDonate > 0 && now - lastDonate < twentyFourHours) {
      const remainingMs = twentyFourHours - (now - lastDonate);
      const totalRemainingMins = Math.max(1, Math.ceil(remainingMs / (1000 * 60)));
      const remainingHours = Math.floor(totalRemainingMins / 60);
      const remainingMinutes = totalRemainingMins % 60;
      const timeLabel =
        remainingHours > 0 && remainingMinutes > 0
          ? `${remainingHours} ساعة و ${remainingMinutes} دقيقة`
          : remainingHours > 0
            ? `${remainingHours} ساعة`
            : `${remainingMinutes} دقيقة`;
      if (showToast) showToast(`⚠️ لقد قمت بالتبرع لهذه القبيلة اليوم! يمكنك التبرع مرة أخرى بعد ${timeLabel}.`, 'error');
      return;
    }

    if (gold < 50) {
      if (showToast) showToast('⚠️ الذهب غير كافٍ لإتمام التبرع (يتطلب 50 ذهب)!', 'error');
      return;
    }

    try {
      localStorage.setItem(`tribe_donate_time_${activeUid}_${activeTid}`, String(now));
    } catch {
      // Ignore storage errors
    }

    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === activeUid);
    const nextGoldDonateByTribe: Record<string, number> = {
      ...(me?.lastGoldDonateByTribe && typeof me.lastGoldDonateByTribe === 'object' ? me.lastGoldDonateByTribe : {}),
      ...(lastGoldDonateByTribe && typeof lastGoldDonateByTribe === 'object' ? lastGoldDonateByTribe : {}),
      ...(localGoldDonateByTribe && typeof localGoldDonateByTribe === 'object' ? localGoldDonateByTribe : {}),
      [activeTid]: now,
    };
    setLocalGoldDonateByTribe(nextGoldDonateByTribe);
    setDonationClockNow(now);
    if (onRecordGoldDonate) {
      onRecordGoldDonate(activeTid, now);
    }

    setGold((prev) => Math.max(0, prev - 50));
    setMyTribeDonations((prev) => prev + 50);

    const prevDonations = Math.max(0, Number(currentTribe.donations) || 0);
    const nextDonations = prevDonations + 50;
    const nowIso = new Date().toISOString();

    if (setTribes) {
      setTribes((prev) =>
        prev.map((t) =>
          t.id === currentTribe.id
            ? {
                ...t,
                donations: nextDonations,
                lastUpdated: nowIso,
              }
            : t
        )
      );
    }

    if (setRealPlayers) {
      setRealPlayers((prev) =>
        prev.map((p) => {
          if ((p.userId || p.id) !== activeUid) return p;
          const cur = Math.max(0, Number(p.tribeDonations ?? p.donations ?? 0) || 0);
          return {
            ...p,
            tribeDonations: cur + 50,
            donations: cur + 50,
            lastGoldDonateByTribe: nextGoldDonateByTribe,
          };
        })
      );
    }

    const syncOps: Promise<any>[] = [];
    syncOps.push(
      runSerializedUserDocOp(activeUid, () =>
        upsertUserDoc(
          activeUid,
          {
            lastGoldDonateByTribe: nextGoldDonateByTribe,
          },
          {
            increments: {
              gold: -50,
              tribeDonations: 50,
              donations: 50,
            },
          }
        )
      ).catch((err) => {
        console.error('[Supabase TribeView Donate User Error]:', err);
      })
    );

    syncOps.push(
      updateTribeDoc(
        currentTribe.id,
        {
          lastUpdated: nowIso,
        },
        {
          donations: 50,
        }
      ).catch((err) => {
        console.error('[Supabase TribeView Donate Tribe Error]:', err);
      })
    );

    void Promise.all(syncOps);

    if (showToast) {
      showToast(
        `🎉 تم التبرع بـ 50 ذهب 🪙 وإضافة +50 نقطة لتبرعات القبيلة!`,
        'success'
      );
    }
  };

  const handleAttackTribeMonster = async (attackMode: Exclude<MonsterAttackWeaponKey, 'fleet'>) => {
    if (!currentTribe?.id) return;

    let damage = 1000;
    const weaponLabel = MONSTER_WEAPON_ARABIC_LABELS[attackMode];
    const pointsEarned = MONSTER_WEAPON_CONTRIBUTION_POINTS[attackMode];
    let weaponField: Exclude<MonsterAttackWeaponKey, 'fleet'> = attackMode;
    let legacyWeaponField = 'small_missile';

    if (attackMode === 'smallRocket') {
      const qty = weapons.smallRocket || weapons.small_missile || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك صاروخاً صغيراً في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 1000;
      weaponField = 'smallRocket';
      legacyWeaponField = 'small_missile';
    } else if (attackMode === 'mediumRocket') {
      const qty = weapons.mediumRocket || weapons.medium_missile || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك صاروخاً متوسطاً في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 5000;
      weaponField = 'mediumRocket';
      legacyWeaponField = 'medium_missile';
    } else if (attackMode === 'largeRocket') {
      const qty = weapons.largeRocket || weapons.large_missile || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك صاروخاً كبيراً في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 10000;
      weaponField = 'largeRocket';
      legacyWeaponField = 'large_missile';
    } else if (attackMode === 'adBomb') {
      const qty = weapons.adBomb || weapons.emp_bomb || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك رسالة تفجير في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 45000;
      weaponField = 'adBomb';
      legacyWeaponField = 'emp_bomb';
    } else if (attackMode === 'atomicBomb') {
      const qty = weapons.atomicBomb || weapons.nuke_bomb || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك قنبلة الموت الأسود (الذرية) في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 70000;
      weaponField = 'atomicBomb';
      legacyWeaponField = 'nuke_bomb';
    }

    let nextWeaponsSnapshot: Record<string, number> | null = null;
    if (weaponField && setWeapons) {
      const curQty = weapons[weaponField] || (legacyWeaponField ? weapons[legacyWeaponField] || 0 : 0);
      const nextQty = Math.max(0, curQty - 1);
      nextWeaponsSnapshot = {
        ...weapons,
        [weaponField]: nextQty,
        ...(legacyWeaponField && weapons[legacyWeaponField] !== undefined ? { [legacyWeaponField]: nextQty } : {}),
      };
      setWeapons(nextWeaponsSnapshot);
    }

    const monster = normalizeTribeMonster(currentTribe.monster);
    const attackerUid = currentUser?.uid || 'captain';
    const attackerDisplay =
      resolveRealUsername(username, currentUser?.displayName, extractEmailUsername(currentUser?.email)) || 'قبطان';

    const {
      nextMonster,
      actualDamage,
      isKill,
      isCoopKill,
      tribeDonationsDelta,
      killerPointsEarned,
    } = applyMonsterAttackToState({
      rawMonster: monster,
      attackerId: attackerUid,
      attackerName: attackerDisplay,
      attackerAvatar: currentUser?.photoURL || undefined,
      weaponKey: attackMode,
      weaponLabel,
      damage,
      pointsEarned,
      applyHpDamage: true,
    });

    const expReward = isKill ? 500 * monster.level : 0;
    const nowIso = new Date().toISOString();
    const prevPower = Math.max(0, Number(currentTribe.power) || 0);
    const prevDonations = Math.max(0, Number(currentTribe.donations) || 0);
    const nextPower = prevPower + tribeDonationsDelta;
    const nextDonations = prevDonations;
    const nextLevel = getTribeLevelFromPower(nextPower);
    const nextMaxMembers = getTribeMaxMembers(nextLevel);

    setIsMonsterHitAnimating(true);
    setLastMonsterHitText(
      isKill
        ? `💀 ضربة قاضية بـ ${weaponLabel}! ضرر -${actualDamage.toLocaleString('en-US')} • +${tribeDonationsDelta.toLocaleString('en-US')} لقوة القبيلة ولك +${killerPointsEarned.toLocaleString('en-US')} نقطة`
        : `💥 ${weaponLabel} • ضرر -${actualDamage.toLocaleString('en-US')} • نقاط السلاح المسجلة للضربة: +${pointsEarned.toLocaleString('en-US')}`
    );
    window.setTimeout(() => setIsMonsterHitAnimating(false), 550);

    if (expReward > 0) {
      onMonsterXpEarned?.(expReward);
    }
    if (killerPointsEarned > 0) {
      setMyTribeDonations((prev) => prev + killerPointsEarned);
    }

    if (setTribes) {
      setTribes((prev) =>
        prev.map((t) =>
          t.id === currentTribe.id
            ? {
                ...t,
                power: nextPower,
                donations: nextDonations,
                level: nextLevel,
                maxMembers: nextMaxMembers,
                monster: nextMonster,
                lastUpdated: nowIso,
              }
            : t
        )
      );
    }

    if (currentUser?.uid) {
      const uid = currentUser.uid;
      const userIncrements: Record<string, number> = {};
      if (killerPointsEarned > 0) {
        userIncrements.tribeDonations = killerPointsEarned;
        userIncrements.donations = killerPointsEarned;
        setRealPlayers?.((prev) =>
          prev.map((p) => {
            if ((p.userId || p.id) !== uid) return p;
            const cur = Math.max(0, Number(p.tribeDonations ?? p.donations ?? 0) || 0);
            return { ...p, tribeDonations: cur + killerPointsEarned, donations: cur + killerPointsEarned };
          })
        );
      }
      if (expReward > 0) {
        userIncrements.exp = expReward;
      }
      const userPatch = nextWeaponsSnapshot ? { weapons: nextWeaponsSnapshot } : {};
      if (Object.keys(userPatch).length > 0 || Object.keys(userIncrements).length > 0) {
        void runSerializedUserDocOp(uid, () =>
          upsertUserDoc(
            uid,
            userPatch,
            Object.keys(userIncrements).length > 0 ? { increments: userIncrements } : undefined
          )
        ).catch((err) => {
          console.error('[Supabase Tribe Monster User Contribution Error]:', err);
        });
      }
    }

    void recordTribeMonsterContributionInDb({
      tribeId: currentTribe.id,
      attackerId: attackerUid,
      attackerName: attackerDisplay,
      attackerAvatar: currentUser?.photoURL || undefined,
      weaponKey: attackMode,
      weaponLabel,
      damage: actualDamage,
      pointsEarned,
      applyHpDamage: true,
      rawMonster: monster,
      tribeDonationsDelta,
    }).catch((err) => {
      console.error('[Supabase Tribe Monster Attack Error]:', err);
    });

    if (showToast) {
      if (isKill) {
        showToast(
          isCoopKill
            ? `🤝 تم القضاء على وحش القبيلة بمشاركة الأعضاء! +${tribeDonationsDelta.toLocaleString('en-US')} لقوة القبيلة ولك +${killerPointsEarned.toLocaleString('en-US')} نقطة حسب أسلحتك!`
            : `🏆 قضيت على وحش القبيلة منفرداً! +${tribeDonationsDelta.toLocaleString('en-US')} لقوة القبيلة وحصلت على +${killerPointsEarned.toLocaleString('en-US')} نقطة!`,
          'success'
        );
      } else {
        showToast(
          `⚔️ هاجمت وحش القبيلة بـ ${weaponLabel} (-${actualDamage.toLocaleString('en-US')}) وسُجلت +${pointsEarned.toLocaleString('en-US')} نقطة سلاح لهذه الجولة!`,
          'success'
        );
      }
    }

    if (isKill) {
      monsterRetaliationHitsRef.current = 0;
    } else {
      monsterRetaliationHitsRef.current += 1;
      if (monsterRetaliationHitsRef.current >= 2 && onTribeMonsterCounterattack) {
        onTribeMonsterCounterattack({
          monsterLevel: monster.level,
          monsterName: 'وحش القبيلة',
          damage: 10_000,
          attacksCount: monsterRetaliationHitsRef.current,
        });
      }
    }
  };

  const handleClaimMonsterGifts = async () => {
    if (isClaimingMonsterGift) return;
    if (monsterGiftState.status === 'locked' || (!monsterGiftState.attackedActiveRound && !monsterGiftState.attackedPrevRound)) {
      if (showToast) {
        showToast('⚠️ يجب مهاجمة وحش القبيلة أولاً — العضو الذي لم يهاجم الوحش لا يحصل على هدايا!', 'error');
      }
      return;
    }
    if (monsterGiftState.status === 'pending_defeat') {
      if (showToast) {
        showToast('⚔️ لقد هاجمت الوحش — ستتوفر الهدايا فور القضاء على الوحش!', 'info');
      }
      return;
    }
    if (monsterGiftState.status === 'claimed' || !monsterGiftState.claimKey || !monsterGiftState.attackedPrevRound) {
      if (showToast) {
        showToast('✓ تم استلام هدايا مهاجمة الوحش لهذه الجولة بالفعل!', 'info');
      }
      return;
    }
    const uid = String(currentUser?.uid || '').trim();
    const tid = String(currentTribe?.id || '').trim();
    if (!uid || !tid) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي لاستلام الهدايا!', 'error');
      return;
    }

    const claimKey = monsterGiftState.claimKey;
    const createdAtKey = String(currentTribe?.createdAt || '').trim();
    const storageKey = `tribe_monster_gift_claims_${uid}_${tid}_${createdAtKey}`;
    const nextClaimKeys = Array.from(new Set([...claimedMonsterGiftKeys, claimKey]));
    const isCoopReward = monsterGiftState.rewardMode === 'coop';
    const counts = isCoopReward
      ? { atomic: 1, ad: 1, epic: 1, large: 1, luck: 1 }
      : { atomic: 2, ad: 2, epic: 3, large: 2, luck: 2 };

    setIsClaimingMonsterGift(true);
    try {
      setClaimedMonsterGiftKeys(nextClaimKeys);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(nextClaimKeys));
      } catch {
        // Ignore storage write errors
      }

      const nextAtomic =
        Math.max(0, Number(weapons.atomicBomb !== undefined ? weapons.atomicBomb : weapons.nuke_bomb || 0) || 0) +
        counts.atomic;
      const nextAd =
        Math.max(0, Number(weapons.adBomb !== undefined ? weapons.adBomb : weapons.emp_bomb || 0) || 0) +
        counts.ad;
      const nextLargeRepair = Math.max(0, Number(weapons.largeRepair) || 0) + counts.large;
      const nextLegendaryRepair = Math.max(0, Number(weapons.legendaryRepair) || 0) + counts.epic;

      const nextWeapons: Record<string, number> = {
        ...weapons,
        atomicBomb: nextAtomic,
        nuke_bomb: nextAtomic,
        adBomb: nextAd,
        emp_bomb: nextAd,
        largeRepair: nextLargeRepair,
        legendaryRepair: nextLegendaryRepair,
      };

      const nextCrewInventory: Record<string, number> = {
        ...crewInventory,
        fixer_epic: Math.max(0, Number(crewInventory.fixer_epic) || 0) + counts.epic,
        fixer_lg: Math.max(0, Number(crewInventory.fixer_lg) || 0) + counts.large,
        luck: Math.max(0, Number(crewInventory.luck) || 0) + counts.luck,
      };

      const nextCrewServices: Record<string, any> = {
        ...crewServices,
        repairer_legendary: Math.max(0, Number(crewServices.repairer_legendary) || 0) + counts.epic,
        repairer_large: Math.max(0, Number(crewServices.repairer_large) || 0) + counts.large,
        fixer_epic: true,
        fixer_lg: true,
      };

      if (onClaimMonsterGifts) {
        onClaimMonsterGifts({
          weapons: nextWeapons,
          crewInventory: nextCrewInventory,
          crewServices: nextCrewServices,
          claimKeys: nextClaimKeys,
        });
      } else {
        setWeapons?.(nextWeapons);
        setCrewInventory?.(nextCrewInventory);
        setCrewServices?.(nextCrewServices);
        void runSerializedUserDocOp(uid, () =>
          upsertUserDoc(
            uid,
            {
              weapons: nextWeapons,
              crewInventory: nextCrewInventory,
              crewServices: nextCrewServices,
              claimedMonsterGiftKeys: nextClaimKeys,
            },
            { mustExist: true }
          )
        ).catch((err) => {
          console.error('[Supabase Tribe Monster Gift Claim Error]:', err);
        });
      }

      setRealPlayers?.((prev) =>
        prev.map((p) => {
          if (String(p.userId || p.id || '').trim() !== uid) return p;
          const existingKeys = Array.isArray(p.claimedMonsterGiftKeys) ? p.claimedMonsterGiftKeys : [];
          return {
            ...p,
            weapons: nextWeapons,
            crewInventory: nextCrewInventory,
            crewServices: nextCrewServices,
            claimedMonsterGiftKeys: Array.from(new Set([...existingKeys, claimKey])),
          };
        })
      );

      if (showToast) {
        showToast(
          isCoopReward
            ? '🎁 تم استلام هدايا المشاركة في القضاء على الوحش: 1 قنبلة الموت الأسود، 1 رسالة التفجير، 1 مصلح يصلح كل السفن، 1 مصلح كبير، 1 حظ!'
            : '🎁 تم استلام هدايا القضاء على الوحش بمفردك: 2 قنبلة الموت الأسود، 2 رسالة التفجير، 3 مصلح يصلح كل السفن، 2 مصلح كبير، 2 حظ!',
          'success'
        );
      }
      setShowMonsterGiftsModal(false);
    } finally {
      setIsClaimingMonsterGift(false);
    }
  };

  const handleCreateNewTribe = async () => {
    if (isTribeActionPending) return;
    const trimmedName = newTribeNameInput.trim();
    if (!trimmedName) {
      if (showToast) showToast('⚠️ يرجى كتابة اسم القبيلة أولاً!', 'error');
      return;
    }

    const realLeaderId = String(currentUser?.uid || currentUser?.id || '').trim();
    if (!realLeaderId) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي قبل إنشاء قبيلة!', 'error');
      return;
    }

    if (gold < CREATE_TRIBE_COST) {
      if (showToast) {
        showToast(
          `⚠️ تحتاج إلى ${CREATE_TRIBE_COST.toLocaleString('en-US')} ذهب (10 مليون ذهب) لإنشاء قبيلة!`,
          'error'
        );
      }
      return;
    }

    const alreadyInState = tribes.some(
      (t) => String(t.name || '').trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (alreadyInState) {
      if (showToast) showToast(`⚠️ يوجد بالفعل قبيلة بنفس الاسم [${trimmedName}]!`, 'error');
      return;
    }

    setIsTribeActionPending(true);
    try {
      const existsInDb = await tribeNameExists(trimmedName);
      if (existsInDb) {
        if (showToast) showToast(`⚠️ يوجد بالفعل قبيلة بنفس الاسم [${trimmedName}]!`, 'error');
        return;
      }

      const realCreatedAt = new Date().toISOString();
      const realLeaderName = resolveRealUsername(
        username,
        currentUser?.displayName,
        extractEmailUsername(currentUser?.email)
      );

      const newTribe = {
        name: trimmedName.slice(0, 50),
        description: newTribeDescInput.trim(),
        emblem: newTribeEmblemInput || '🏴‍☠️',
        leaderId: realLeaderId,
        leaderName: realLeaderName,
        level: 1,
        power: 0,
        maxMembers: getTribeMaxMembers(1),
        createdAt: realCreatedAt,
      };

      const createdTribe = await createTribeDoc(newTribe);
      const resolvedId = String(createdTribe?.id || '');
      const resolvedName = String(createdTribe?.name || newTribe.name);

      if (setTribes && createdTribe) {
        setTribes((prev) => [createdTribe, ...prev.filter((t) => String(t.id) !== resolvedId)]);
      }

      setGold((prev) => Math.max(0, prev - CREATE_TRIBE_COST));
      setTribeId(resolvedId);
      setTribeName(resolvedName);
      setMyTribeDonations(0);
      monsterRetaliationHitsRef.current = 0;
      setTribeAnnouncements([]);
      setInvitedPlayerIds([]);
      setLastMonsterHitText('');
      setIsMonsterHitAnimating(false);
      setStatementDraft('');
      setEditTribeNameInput(resolvedName);
      setIsEditingTribeName(false);
      setShowManageEmblemPicker(false);
      setShowJoinInvitesPanel(false);
      setShowSoloMonsterShipModal(false);
      setSelectedSoloMonsterShipId('');
      setTribeMessageInput('');
      if (setRealPlayers) {
        setRealPlayers((prev) =>
          prev.map((p) =>
            (p.userId || p.id) === realLeaderId
              ? { ...p, tribeId: resolvedId, tribeName: resolvedName, tribeDonations: 0, donations: 0 }
              : p
          )
        );
      }
      onTribeCreated?.(createdTribe, CREATE_TRIBE_COST);
      setNewTribeNameInput('');
      setNewTribeDescInput('');
      setShowEmblemPicker(false);
      setManageTab('info');
      setScreenMode('manage');

      if (showToast) {
        showToast(`🎉 تم تأسيس قبيلة [${resolvedName}] بنجاح مقابل 10,000,000 🪙!`, 'success');
      }

      await Promise.all([
        runSerializedUserDocOp(realLeaderId, () =>
          upsertUserDoc(
            realLeaderId,
            {
              tribeId: resolvedId,
              tribeName: resolvedName,
              tribeDonations: 0,
              donations: 0,
            },
            { increments: { gold: -CREATE_TRIBE_COST } }
          )
        ).catch((userErr) => {
          console.error('[Supabase TribeView Create User Error]:', userErr);
          if (showToast) {
            showToast(`⚠️ تم إنشاء القبيلة لكن تعذر تحديث بيانات اللاعب: ${formatSupabaseError(userErr)}`, 'error');
          }
        }),
        listTribes()
          .then((fresh) => {
            setTribes?.(fresh);
          })
          .catch(() => {}),
      ]);
    } catch (err) {
      console.error('[Supabase TribeView Create Tribe Error]:', err);
      if (showToast) {
        showToast(`❌ فشل إنشاء القبيلة: ${formatSupabaseError(err)}`, 'error');
      }
    } finally {
      setIsTribeActionPending(false);
    }
  };

  const handleDeleteCurrentTribe = async () => {
    if (isTribeActionPending || !currentTribe?.id) return;
    const realUserId = String(currentUser?.uid || currentUser?.id || '').trim();
    if (!realUserId) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي أولاً!', 'error');
      return;
    }
    if (!isCurrentLeader) {
      if (showToast) showToast('⛔ غير مصرح: شيخ القبيلة فقط هو من يستطيع حذف القبيلة!', 'error');
      return;
    }

    const deletedId = String(currentTribe.id);
    const deletedName = currentTribe.name;

    setIsTribeActionPending(true);
    try {
      await deleteTribeDoc(deletedId, realUserId);

      if (setTribes) {
        setTribes((prev) => prev.filter((t) => String(t.id) !== deletedId));
      }
      setTribeId('');
      setTribeName('');
      setMyTribeDonations(0);
      if (setRealPlayers) {
        setRealPlayers((prev) =>
          prev.map((p) =>
            (p.userId || p.id) === realUserId
              ? { ...p, tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 }
              : p
          )
        );
      }
      setScreenMode('menu');

      if (showToast) {
        showToast(`🗑️ تم حذف قبيلة [${deletedName}] نهائياً من قاعدة البيانات.`, 'info');
      }

      await Promise.all([
        runSerializedUserDocOp(realUserId, () =>
          upsertUserDoc(realUserId, {
            tribeId: '',
            tribeName: '',
            tribeDonations: 0,
            donations: 0,
          })
        ).catch((userErr) => {
          console.error('[Supabase TribeView Delete User Sync Error]:', userErr);
        }),
        listTribes()
          .then((fresh) => {
            setTribes?.(fresh);
          })
          .catch(() => {}),
      ]);
    } catch (err) {
      console.error('[Supabase TribeView Delete Tribe Error]:', err);
      if (showToast) {
        showToast(`❌ فشل حذف القبيلة: ${formatSupabaseError(err)}`, 'error');
      }
    } finally {
      setIsTribeActionPending(false);
    }
  };

  const handleToggleJoin = async (targetTribe: any) => {
    if (!targetTribe || isTribeActionPending) return;
    const realUserId = String(currentUser?.uid || currentUser?.id || '').trim();
    if (!realUserId) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي أولاً!', 'error');
      return;
    }

    const isMember =
      (Array.isArray(targetTribe.members) && targetTribe.members.includes(realUserId)) ||
      targetTribe.id === tribeId;

    if (!isMember) {
      const existingPending = outgoingTribeJoinRequests.find(
        (r) => r.tribeId === targetTribe.id && r.status === 'PENDING'
      );
      if (existingPending) {
        if (onCancelTribeJoin) {
          await onCancelTribeJoin(existingPending);
        }
        return;
      }

      if (hasJoinedTribe && tribeId !== targetTribe.id) {
        if (showToast) {
          showToast('⚠️ يجب مغادرة قبيلتك الحالية أولاً قبل طلب الانضمام إلى قبيلة أخرى!', 'error');
        }
        return;
      }

      const targetLevel = getTribeLevelFromPower(targetTribe.power || 0);
      const targetMaxMembers = getTribeMaxMembers(targetLevel);
      const targetMembersCount =
        Number(targetTribe.membersCount ?? (Array.isArray(targetTribe.members) ? targetTribe.members.length : 0)) || 0;
      if (targetMembersCount >= targetMaxMembers) {
        if (showToast) {
          showToast(`⚠️ عذراً، قبيلة [${targetTribe.name}] مكتملة العدد (${targetMembersCount}/${targetMaxMembers})!`, 'error');
        }
        return;
      }
    }

    if (joinTribe) {
      setIsTribeActionPending(true);
      try {
        const changed = await joinTribe(targetTribe);
        if (changed !== false) {
          if (isMember) {
            setScreenMode('menu');
          } else {
            setManageTab('info');
            setScreenMode('manage');
          }
        }
      } catch (err) {
        console.error('[Supabase TribeView Join/Leave Error]:', err);
        if (showToast) {
          showToast(`❌ تعذر تنفيذ العملية: ${formatSupabaseError(err)}`, 'error');
        }
      } finally {
        setIsTribeActionPending(false);
      }
      return;
    }

    setIsTribeActionPending(true);
    try {
      if (isMember) {
        if (String(targetTribe.leaderId || '').trim() === realUserId) {
          if (showToast) showToast('⚠️ أنت شيخ القبيلة! لحذف القبيلة استخدم زر (حذف القبيلة).', 'info');
          return;
        }
        await removeTribeMemberInDb(targetTribe.id, realUserId);
        if (setTribes) {
          setTribes((prev) =>
            prev.map((t) =>
              String(t.id) === String(targetTribe.id)
                ? {
                    ...t,
                    members: (t.members || []).filter((m: string) => m !== realUserId),
                    membersCount: Math.max(0, (t.membersCount || 1) - 1),
                  }
                : t
            )
          );
        }
        setTribeId('');
        setTribeName('');
        setMyTribeDonations(0);
        if (setRealPlayers) {
          setRealPlayers((prev) =>
            prev.map((p) =>
              (p.userId || p.id) === realUserId
                ? { ...p, tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 }
                : p
            )
          );
        }
        setScreenMode('menu');
        if (showToast) showToast(`تمت مغادرة قبيلة [${targetTribe.name}].`, 'info');
        await Promise.all([
          runSerializedUserDocOp(realUserId, () =>
            upsertUserDoc(realUserId, { tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 })
          ).catch(() => {}),
          listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
        ]);
      } else {
        await addTribeMemberInDb(targetTribe.id, realUserId, targetTribe.leaderId === realUserId ? 'leader' : 'member');
        if (setTribes) {
          setTribes((prev) =>
            prev.map((t) =>
              String(t.id) === String(targetTribe.id)
                ? {
                    ...t,
                    members: Array.from(new Set([...(t.members || []), realUserId])),
                    membersCount: (Array.isArray(t.members) ? t.members.length : (t.membersCount || 0)) + (t.members?.includes(realUserId) ? 0 : 1),
                  }
                : t
            )
          );
        }
        setTribeId(targetTribe.id);
        setTribeName(targetTribe.name);
        setMyTribeDonations(0);
        if (setRealPlayers) {
          setRealPlayers((prev) =>
            prev.map((p) =>
              (p.userId || p.id) === realUserId
                ? { ...p, tribeId: targetTribe.id, tribeName: targetTribe.name, tribeDonations: 0, donations: 0 }
                : p
            )
          );
        }
        setManageTab('info');
        setScreenMode('manage');
        if (showToast) showToast(`🎉 تهانينا! انضممت بنجاح إلى قبيلة [${targetTribe.name}].`, 'success');
        await Promise.all([
          runSerializedUserDocOp(realUserId, () =>
            upsertUserDoc(realUserId, { tribeId: targetTribe.id, tribeName: targetTribe.name, tribeDonations: 0, donations: 0 })
          ).catch(() => {}),
          listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
        ]);
      }
    } catch (err) {
      console.error('[Supabase TribeView Direct Join/Leave Error]:', err);
      if (showToast) showToast(`❌ فشلت العملية: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setIsTribeActionPending(false);
    }
  };

  const handleVisitSelectedMember = () => {
    if (!selectedMemberActionTarget) return;
    const targetId = String(selectedMemberActionTarget.id || '').trim();
    const matchedPlayer = realPlayers.find(
      (p) => String(p.userId || p.id || '').trim() === targetId
    );
    const resolvedPlayer = matchedPlayer || {
      id: targetId,
      userId: targetId,
      username: selectedMemberActionTarget.name,
      displayName: selectedMemberActionTarget.name,
      avatar: selectedMemberActionTarget.avatar || '⚓',
      photoURL: selectedMemberActionTarget.photoURL || '',
      tribeId: currentTribe?.id || tribeId || '',
      tribeName: currentTribe?.name || tribeName || '',
    };
    setSelectedMemberActionTarget(null);
    setPendingMemberConfirm(null);
    if (onVisitMember) {
      onVisitMember(resolvedPlayer);
    } else if (showToast) {
      showToast('⚠️ تعذر فتح زيارة الميناء حالياً.', 'info');
    }
  };

  const handlePromoteMemberToLeader = async () => {
    if (!currentTribe?.id || !selectedMemberActionTarget || isMemberActionSubmitting) return;
    const currentUid = String(currentUser?.uid || currentUser?.id || '').trim();
    const targetId = String(selectedMemberActionTarget.id || '').trim();
    const targetName = selectedMemberActionTarget.name || 'العضو';
    const cleanTribeId = String(currentTribe.id).trim();
    const myDisplayName = resolveRealUsername(
      username,
      currentUser?.displayName,
      extractEmailUsername(currentUser?.email)
    );

    if (!currentUid) {
      showToast?.('⚠️ يجب تسجيل الدخول أولاً!', 'error');
      return;
    }
    if (!isCurrentLeader) {
      showToast?.('⛔ غير مصرح: قائد القبيلة فقط يمكنه ترقية عضو إلى قائد!', 'error');
      return;
    }
    if (!targetId || targetId === currentUid) {
      showToast?.('⚠️ أنت قائد القبيلة بالفعل!', 'info');
      return;
    }
    if (selectedMemberActionTarget.isLeader) {
      showToast?.('ℹ️ هذا العضو هو قائد القبيلة بالفعل.', 'info');
      return;
    }

    setIsMemberActionSubmitting(true);
    try {
      await transferTribeLeadershipInDb(cleanTribeId, targetId, targetName, currentUid);

      if (setTribes) {
        setTribes((prev) =>
          prev.map((t) =>
            String(t.id) === cleanTribeId
              ? {
                  ...t,
                  leaderId: targetId,
                  leaderName: targetName,
                }
              : t
          )
        );
      }

      const announceText = `👑 تم ترقية العضو [${targetName}] ليصبح قائد قبيلة [${currentTribe.name}] الجديد بواسطة [${myDisplayName}].`;
      await Promise.all([
        insertHarborEvent({
          type: 'TRIBE_LEADER_PROMOTED',
          attackerId: currentUid,
          attackerName: myDisplayName,
          attackerAvatar: currentUser?.photoURL || '👑',
          defenderId: targetId,
          payload: {
            tribeId: cleanTribeId,
            tribeName: currentTribe.name,
            newLeaderName: targetName,
            oldLeaderName: myDisplayName,
          },
          status: 'PENDING',
        }).catch(() => {}),
        insertChatMessage({
          channel: `tribe_${cleanTribeId}`,
          userId: currentUid,
          userName: 'إدارة القبيلة',
          userAvatar: currentTribe.emblem || '👑',
          message: announceText,
        }).catch(() => {}),
        listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
      ]);

      showToast?.(`👑 تم ترقية [${targetName}] إلى قائد القبيلة بنجاح!`, 'success');
      setSelectedMemberActionTarget(null);
      setPendingMemberConfirm(null);
    } catch (err) {
      console.error('[Supabase TribeView Promote Member Error]:', err);
      showToast?.(`❌ تعذر ترقية العضو: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setIsMemberActionSubmitting(false);
    }
  };

  const handleKickTribeMember = async () => {
    if (!currentTribe?.id || !selectedMemberActionTarget || isMemberActionSubmitting) return;
    const currentUid = String(currentUser?.uid || currentUser?.id || '').trim();
    const targetId = String(selectedMemberActionTarget.id || '').trim();
    const targetName = selectedMemberActionTarget.name || 'العضو';
    const cleanTribeId = String(currentTribe.id).trim();
    const myDisplayName = resolveRealUsername(
      username,
      currentUser?.displayName,
      extractEmailUsername(currentUser?.email)
    );

    if (!currentUid) {
      showToast?.('⚠️ يجب تسجيل الدخول أولاً!', 'error');
      return;
    }
    if (!isCurrentLeader) {
      showToast?.('⛔ غير مصرح: قائد القبيلة فقط يمكنه طرد الأعضاء!', 'error');
      return;
    }
    if (!targetId || targetId === currentUid || selectedMemberActionTarget.isLeader) {
      showToast?.('⚠️ لا يمكن طرد قائد القبيلة!', 'info');
      return;
    }

    setIsMemberActionSubmitting(true);
    try {
      await removeTribeMemberInDb(cleanTribeId, targetId);

      const nowIso = new Date().toISOString();
      if (setTribes) {
        setTribes((prev) =>
          prev.map((t) =>
            String(t.id) === cleanTribeId
              ? {
                  ...t,
                  members: (t.members || []).filter((m: string) => String(m) !== targetId),
                  membersCount: Math.max(0, (Number(t.membersCount) || (t.members?.length || 1)) - 1),
                }
              : t
          )
        );
      }
      if (setRealPlayers) {
        setRealPlayers((prev) =>
          prev.map((p) =>
            String(p.userId || p.id || '').trim() === targetId
              ? { ...p, tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 }
              : p
          )
        );
      }

      const announceText = `🚫 تم طرد [${targetName}] من قبيلة [${currentTribe.name}] بواسطة القائد [${myDisplayName}].`;
      await Promise.all([
        runSerializedUserDocOp(targetId, () =>
          upsertUserDoc(targetId, {
            tribeId: '',
            tribeName: '',
            tribeDonations: 0,
            donations: 0,
            updatedAt: nowIso,
          })
        ).catch(() => {}),
        insertHarborEvent({
          type: 'TRIBE_KICKED',
          attackerId: currentUid,
          attackerName: myDisplayName,
          attackerAvatar: currentUser?.photoURL || '🚫',
          defenderId: targetId,
          payload: {
            tribeId: cleanTribeId,
            tribeName: currentTribe.name,
            leaderName: myDisplayName,
          },
          status: 'PENDING',
        }).catch(() => {}),
        insertChatMessage({
          channel: `tribe_${cleanTribeId}`,
          userId: currentUid,
          userName: 'إدارة القبيلة',
          userAvatar: currentTribe.emblem || '⚔️',
          message: announceText,
        }).catch(() => {}),
        listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
      ]);

      showToast?.(`🚫 تم طرد [${targetName}] من القبيلة بنجاح.`, 'info');
      setSelectedMemberActionTarget(null);
      setPendingMemberConfirm(null);
    } catch (err) {
      console.error('[Supabase TribeView Kick Member Error]:', err);
      showToast?.(`❌ تعذر طرد العضو: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setIsMemberActionSubmitting(false);
    }
  };

  // Back button handler depending on current sub-screen
  const handleBackAction = () => {
    if (screenMode === 'manage' && manageTab !== 'info') {
      setManageTab('info');
      return;
    }
    if (screenMode === 'menu' || (screenMode === 'manage' && hasJoinedTribe)) {
      onClose();
      return;
    }
    if (hasJoinedTribe) {
      setScreenMode('manage');
    } else {
      setScreenMode('menu');
    }
  };

  return (
    <div
      ref={tribeRootRef}
      dir="rtl"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        height: isLockedTribeChat && !isChatInputFocused ? '100dvh' : undefined,
        maxHeight: isLockedTribeChat && !isChatInputFocused ? '100dvh' : undefined,
        background:
          screenMode === 'manage' && currentTribe
            ? 'linear-gradient(180deg, #031230 0%, #072255 50%, #031029 100%)'
            : 'radial-gradient(circle at 50% 0%, #1d2633 0%, #121721 48%, #0a0d13 100%)',
        color: '#f8fafc',
        fontFamily: "'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif",
        WebkitFontSmoothing: 'antialiased',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        overflowY: isLockedTribeChat && !isChatInputFocused ? 'hidden' : 'auto',
        overflowX: 'hidden',
        overscrollBehavior: 'none',
        overscrollBehaviorY: 'none',
        overscrollBehaviorX: 'none',
        touchAction: isLockedTribeChat && !isChatInputFocused ? 'none' : 'pan-y',
        WebkitOverflowScrolling: 'touch',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle stone-crack & warm fire-ember background atmosphere (non-manage modes) */}
      {!(screenMode === 'manage' && currentTribe) && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 0,
            backgroundImage: `
              radial-gradient(circle at 14% 92%, rgba(251, 146, 60, 0.28) 0%, transparent 18%),
              radial-gradient(circle at 86% 88%, rgba(249, 115, 22, 0.24) 0%, transparent 22%),
              radial-gradient(circle at 50% 100%, rgba(234, 88, 12, 0.16) 0%, transparent 45%),
              radial-gradient(2px 2px at 18% 78%, rgba(253, 186, 116, 0.85), transparent),
              radial-gradient(2.5px 2.5px at 82% 72%, rgba(251, 146, 60, 0.8), transparent),
              radial-gradient(2px 2px at 26% 88%, rgba(253, 224, 71, 0.75), transparent),
              radial-gradient(3px 3px at 74% 85%, rgba(249, 115, 22, 0.8), transparent),
              radial-gradient(2px 2px at 42% 94%, rgba(253, 186, 116, 0.7), transparent),
              radial-gradient(2px 2px at 65% 91%, rgba(251, 146, 60, 0.7), transparent),
              radial-gradient(2px 2px at 90% 18%, rgba(253, 186, 116, 0.5), transparent),
              radial-gradient(2px 2px at 8% 36%, rgba(251, 146, 60, 0.45), transparent)
            `,
          }}
        />
      )}

      {/* Warm Stone Archway & Antique Map Atmosphere when in Create Tribe View */}
      {screenMode === 'create' && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 1,
            backgroundImage: `
              radial-gradient(ellipse 46% 52% at 24% 38%, rgba(188, 152, 108, 0.34) 0%, rgba(114, 86, 54, 0.22) 45%, rgba(22, 18, 14, 0.88) 82%),
              radial-gradient(ellipse 48% 54% at 76% 64%, rgba(164, 128, 78, 0.28) 0%, rgba(92, 69, 42, 0.14) 48%, transparent 80%),
              linear-gradient(180deg, rgba(16, 13, 10, 0.82) 0%, rgba(28, 22, 16, 0.35) 38%, rgba(15, 12, 10, 0.88) 100%)
            `,
          }}
        >
          {/* Subtle antique nautical map & stone arch lines */}
          <svg width="100%" height="100%" viewBox="0 0 1000 1200" preserveAspectRatio="xMidYMid slice" style={{ opacity: 0.18 }}>
            <path d="M120 760V360C120 220 340 220 340 360V760" stroke="#d4b37f" strokeWidth="4" fill="none" />
            <path d="M100 460H360M100 560H360M100 660H360M230 250V760" stroke="#b9935a" strokeWidth="1.5" strokeDasharray="8 6" fill="none" />
            <circle cx="760" cy="680" r="145" stroke="#cfa96b" strokeWidth="2" strokeDasharray="6 6" fill="none" />
            <circle cx="760" cy="680" r="110" stroke="#cfa96b" strokeWidth="1.2" fill="none" />
            <path d="M760 515V845M595 680H925" stroke="#cfa96b" strokeWidth="1.4" fill="none" />
            <path d="M560 440C620 490 690 460 740 520C800 590 880 550 930 620" stroke="#c89f61" strokeWidth="2" strokeDasharray="10 8" fill="none" />
          </svg>
        </div>
      )}

      {/* Left & Right Ornate Carved Stone/Bronze Frame Pillars (non-manage modes) */}
      {!(screenMode === 'manage' && currentTribe) && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              top: 0,
              bottom: 0,
              left: 0,
              width: screenMode === 'create' ? '14px' : '28px',
              background: 'linear-gradient(90deg, #2d2016 0%, #4b3826 55%, #1c140d 100%)',
              borderRight: '3px solid #7f613b',
              boxShadow: 'inset 0 0 12px rgba(0,0,0,0.85), 4px 0 18px rgba(0,0,0,0.75)',
              zIndex: 2,
              pointerEvents: 'none',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              top: 0,
              bottom: 0,
              right: 0,
              width: screenMode === 'create' ? '14px' : '28px',
              background: 'linear-gradient(270deg, #2d2016 0%, #4b3826 55%, #1c140d 100%)',
              borderLeft: '3px solid #7f613b',
              boxShadow: 'inset 0 0 12px rgba(0,0,0,0.85), -4px 0 18px rgba(0,0,0,0.75)',
              zIndex: 2,
              pointerEvents: 'none',
            }}
          />
        </>
      )}

      {/* Top Ornate Frame Border + Header */}
      {screenMode === 'create' ? (
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            paddingTop: '24px',
            flexShrink: 0,
          }}
        >
          {/* Thin top bronze border line */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '6px',
              background: 'linear-gradient(90deg, #7c5c34 0%, #d4af68 50%, #7c5c34 100%)',
              boxShadow: '0 2px 10px rgba(0,0,0,0.8)',
            }}
          />
          <h1
            style={{
              margin: '6px 0 10px 0',
              fontSize: '40px',
              fontWeight: '900',
              lineHeight: 1.15,
              color: '#efd08a',
              textShadow: '0 4px 8px rgba(0,0,0,0.95), 0 0 18px rgba(234, 179, 8, 0.25)',
            }}
          >
            إنشاء قبيلة
          </h1>
          {/* Ornate Gold Scroll Divider matching reference */}
          <svg width="360" height="22" viewBox="0 0 360 22" fill="none" aria-hidden="true">
            <path d="M12 10H152" stroke="#c89e55" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M208 10H348" stroke="#c89e55" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M156 10L180 3L204 10L180 18L156 10Z" fill="#e6c375" stroke="#5b3e14" strokeWidth="1.5" />
            <path d="M148 10C156 16 165 19 171 13" stroke="#c89e55" strokeWidth="2" strokeLinecap="round" />
            <path d="M212 10C204 16 195 19 189 13" stroke="#c89e55" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      ) : screenMode === 'manage' && currentTribe && manageTab !== 'message' ? (
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            width: '100%',
            maxWidth: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <OceanTribeHeaderArt />
        </div>
      ) : (
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          {/* Dark bronze top beam */}
          <div
            style={{
              width: '100%',
              height: '32px',
              background: 'linear-gradient(180deg, #4f3a27 0%, #2a1e14 70%, #19110b 100%)',
              borderBottom: '3px solid #9b7847',
              boxShadow: '0 6px 16px rgba(0,0,0,0.7)',
            }}
          />

          {/* Centered Ornate Title Plaque: القبيلة */}
          <div
            style={{
              marginTop: '-28px',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Left diamond ornament */}
            <div
              aria-hidden="true"
              style={{
                width: '26px',
                height: '26px',
                background: 'linear-gradient(135deg, #3c2c1c 0%, #1d140c 100%)',
                border: '3px solid #a8834b',
                transform: 'rotate(45deg)',
                marginLeft: '-14px',
                zIndex: 2,
                boxShadow: '0 3px 10px rgba(0,0,0,0.75)',
              }}
            />

            <div
              style={{
                minWidth: '390px',
                padding: '14px 56px 18px 56px',
                background: 'linear-gradient(180deg, #35302a 0%, #1d1c1b 65%, #141312 100%)',
                border: '3.5px solid #9d7b47',
                borderRadius: '8px',
                clipPath: 'polygon(5% 0%, 95% 0%, 100% 38%, 94% 88%, 50% 100%, 6% 88%, 0% 38%)',
                boxShadow: '0 10px 26px rgba(0,0,0,0.85), inset 0 2px 0 rgba(247, 223, 163, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 3,
              }}
            >
              <h1
                style={{
                  margin: 0,
                  fontSize: '42px',
                  fontWeight: '900',
                  lineHeight: 1.15,
                  color: '#f2d382',
                  textShadow: '0 3px 6px rgba(0,0,0,0.95), 0 0 18px rgba(234, 179, 8, 0.25)',
                  letterSpacing: '0.5px',
                }}
              >
                {screenMode === 'invitations'
                  ? 'رسائل الدعوة'
                  : screenMode === 'donations'
                  ? 'تبرعات القبيلة'
                  : screenMode === 'levels'
                  ? 'مستويات القبيلة'
                  : 'القبيلة'}
              </h1>
            </div>

            {/* Right diamond ornament */}
            <div
              aria-hidden="true"
              style={{
                width: '26px',
                height: '26px',
                background: 'linear-gradient(135deg, #3c2c1c 0%, #1d140c 100%)',
                border: '3px solid #a8834b',
                transform: 'rotate(45deg)',
                marginRight: '-14px',
                zIndex: 2,
                boxShadow: '0 3px 10px rgba(0,0,0,0.75)',
              }}
            />
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div
        style={{
          position: 'relative',
          zIndex: 3,
          width: '100%',
          maxWidth: '100%',
          padding:
            screenMode === 'manage' && currentTribe
              ? '0 0 0 0'
              : '34px 36px 50px 36px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: screenMode === 'manage' && currentTribe ? '0px' : '26px',
          flex: 1,
          minHeight: isLockedTribeChat && !isChatInputFocused ? 0 : undefined,
          overflow: isLockedTribeChat && !isChatInputFocused ? 'hidden' : undefined,
        }}
      >
        {/* ===================== VIEW 1: MAIN NO-TRIBE SCREEN (EXACTLY MATCHING SCREENSHOT) ===================== */}
        {screenMode === 'menu' && (
          <>
            {/* Parchment Scroll Banner */}
            <div
              style={{
                width: '100%',
                position: 'relative',
                padding: '28px 24px',
                background: 'linear-gradient(180deg, #ecd8b4 0%, #e1c696 52%, #cfa971 100%)',
                borderRadius: '4px',
                border: '2.5px solid #967245',
                boxShadow:
                  '0 12px 28px rgba(0,0,0,0.65), inset 0 0 26px rgba(120, 75, 25, 0.35), inset 0 2px 0 rgba(255,255,255,0.55)',
                textAlign: 'center',
                boxSizing: 'border-box',
              }}
            >
              {/* Inner parchment hairline frame */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: '8px',
                  border: '1.5px solid rgba(112, 72, 28, 0.3)',
                  pointerEvents: 'none',
                }}
              />
              <p
                style={{
                  margin: '0 0 8px 0',
                  fontSize: '30px',
                  fontWeight: '800',
                  color: '#2b1c0c',
                  lineHeight: 1.45,
                }}
              >
                لم تنضم إلى أي قبيلة بعد
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: '30px',
                  fontWeight: '800',
                  color: '#2b1c0c',
                  lineHeight: 1.45,
                }}
              >
                كن قائداً، اجمع أصدقاءك، لتغزو العالم
              </p>
            </div>

            {/* Primary Green Button: إنشاء قبيلة */}
            <button
              type="button"
              onClick={() => setScreenMode('create')}
              style={{
                position: 'relative',
                width: '100%',
                height: '104px',
                padding: '0 30px',
                borderRadius: '14px',
                border: '3.5px solid #8a7352',
                background:
                  'radial-gradient(ellipse at 50% 25%, rgba(163, 255, 110, 0.32) 0%, transparent 65%), linear-gradient(180deg, #54bf36 0%, #2d911f 52%, #195f0f 100%)',
                boxShadow:
                  '0 10px 24px rgba(0, 0, 0, 0.72), 0 0 26px rgba(74, 222, 128, 0.28), inset 0 2px 0 rgba(220, 255, 195, 0.65), inset 0 -4px 10px rgba(0, 40, 0, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxSizing: 'border-box',
                transition: 'transform 0.14s ease, filter 0.14s ease',
              }}
            >
              {/* Left & Right Ornamental Silver-Bronze Rivet Brackets */}
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: '-11px',
                  top: '50%',
                  transform: 'translateY(-50%) rotate(45deg)',
                  width: '20px',
                  height: '20px',
                  background: 'linear-gradient(135deg, #4ade80 0%, #15803d 100%)',
                  border: '3px solid #b59a73',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.8)',
                }}
              />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '-11px',
                  top: '50%',
                  transform: 'translateY(-50%) rotate(45deg)',
                  width: '20px',
                  height: '20px',
                  background: 'linear-gradient(135deg, #4ade80 0%, #15803d 100%)',
                  border: '3px solid #b59a73',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.8)',
                }}
              />

              {/* Right side icon in RTL: Flag */}
              <GoldenFlagIcon />

              {/* Center label */}
              <span
                style={{
                  fontFamily: 'inherit',
                  fontSize: '36px',
                  fontWeight: '900',
                  color: '#ffffff',
                  textShadow: '0 3px 6px rgba(0, 0, 0, 0.85)',
                  whiteSpace: 'nowrap',
                }}
              >
                إنشاء قبيلة
              </span>

              {/* Left side icon in RTL: Gavel */}
              <GoldenGavelIcon />
            </button>

            {/* Invitations Row: لديك 0 رسائل دعوة */}
            <button
              type="button"
              onClick={() => setScreenMode('invitations')}
              style={{
                background: 'transparent',
                border: 'none',
                padding: '10px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                cursor: 'pointer',
                color: '#d9c8aa',
                fontFamily: 'inherit',
                fontSize: '26px',
                fontWeight: '800',
                textShadow: '0 2px 4px rgba(0,0,0,0.85)',
              }}
            >
              <EnvelopeInviteIcon />
              <span>لديك {invitationsCount} رسائل دعوة</span>
            </button>

            {/* Bottom Dark-Wood Carved Back Button: عودة ← */}
            <button
              type="button"
              onClick={handleBackAction}
              style={{
                width: '100%',
                height: '88px',
                marginTop: '4px',
                padding: '0 28px',
                borderRadius: '10px',
                border: '3px solid #8c6d45',
                background: 'linear-gradient(180deg, #432e20 0%, #2b1d14 55%, #1d120b 100%)',
                boxShadow:
                  '0 10px 24px rgba(0, 0, 0, 0.78), inset 0 2px 0 rgba(212, 175, 112, 0.28), inset 0 -3px 8px rgba(0,0,0,0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                cursor: 'pointer',
                color: '#f2e0be',
                fontFamily: 'inherit',
                fontSize: '32px',
                fontWeight: '900',
                textShadow: '0 2px 5px rgba(0,0,0,0.9)',
                boxSizing: 'border-box',
              }}
            >
              <span>عودة</span>
              <span style={{ fontSize: '32px', lineHeight: 1 }}>←</span>
            </button>
          </>
        )}

        {/* ===================== VIEW 2: ACTIVE TRIBE DASHBOARD (OCEAN & GOLD PIRATE DESIGN) ===================== */}
        {screenMode === 'manage' && currentTribe && (
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '100%',
              marginTop: isLockedTribeChat ? '0px' : '-6px',
              borderRadius: '0px',
              border: '4px solid #d9a441',
              boxShadow:
                '0 18px 44px rgba(0, 0, 0, 0.9), 0 0 28px rgba(217, 164, 65, 0.25), inset 0 0 0 2px rgba(254, 240, 138, 0.35)',
              background:
                'linear-gradient(180deg, #06214d 0%, #0a3c82 44%, #07295e 85%, #04193d 100%)',
              display: 'flex',
              flexDirection: 'column',
              flex: isLockedTribeChat && !isChatInputFocused ? 1 : undefined,
              minHeight: isLockedTribeChat && !isChatInputFocused ? 0 : undefined,
              boxSizing: 'border-box',
              overflowX: 'clip',
              overflowY: isLockedTribeChat && !isChatInputFocused ? 'hidden' : 'visible',
            }}
          >
            {/* Sculpted Gold Corner Flourishes */}
            <OceanGoldCornerFlourish position="top-right" size={48} />
            <OceanGoldCornerFlourish position="top-left" size={48} />
            <OceanGoldCornerFlourish position="bottom-right" size={48} />
            <OceanGoldCornerFlourish position="bottom-left" size={48} />

            {/* Sunlit Ocean Wave Caustics Background Texture */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                borderRadius: '8px',
                overflow: 'hidden',
                opacity: 0.28,
                backgroundImage: `
                  radial-gradient(ellipse 65% 24% at 80% 24%, rgba(125, 211, 252, 0.45) 0%, transparent 70%),
                  radial-gradient(ellipse 55% 20% at 18% 42%, rgba(56, 189, 248, 0.4) 0%, transparent 72%),
                  radial-gradient(ellipse 70% 22% at 65% 68%, rgba(186, 230, 253, 0.35) 0%, transparent 70%),
                  repeating-radial-gradient(circle at 20% 20%, rgba(186, 230, 253, 0.2) 0, rgba(186, 230, 253, 0.2) 2px, transparent 2px, transparent 18px),
                  repeating-radial-gradient(circle at 80% 58%, rgba(125, 211, 252, 0.18) 0, rgba(125, 211, 252, 0.18) 2px, transparent 2px, transparent 22px)
                `,
              }}
            />

            {/* Carved Oak Wood Title Banner with Left & Right Golden Anchors */}
            <div
              style={{
                position: 'relative',
                zIndex: 3,
                width: '100%',
                minHeight: '76px',
                padding: '10px 32px',
                background:
                  'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 3px, transparent 3px, transparent 16px), linear-gradient(180deg, #653e1d 0%, #41250f 55%, #241307 100%)',
                borderBottom: '3.5px solid #e7b952',
                borderRadius: '8px 8px 0 0',
                boxShadow:
                  '0 8px 18px rgba(0, 0, 0, 0.75), inset 0 2px 0 rgba(254, 240, 138, 0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                boxSizing: 'border-box',
              }}
            >
              <GoldenAnchorBadge />
              <h1
                style={{
                  margin: 0,
                  fontSize: '40px',
                  fontWeight: '900',
                  color: '#f8d367',
                  textShadow: '0 3px 6px rgba(0,0,0,0.95), 0 0 14px rgba(245, 158, 11, 0.35)',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {manageTab === 'members'
                  ? 'تحالف الاعضاء'
                  : manageTab === 'monster'
                  ? 'وحش القبيلة'
                  : manageTab === 'requests'
                  ? 'قبول الأعضاء'
                  : manageTab === 'message'
                  ? 'شات القبيلة'
                  : 'بيانات القبيلة'}
              </h1>
              <GoldenAnchorBadge />
            </div>

            {/* Inner Ocean Content Wrapper */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                width: '100%',
                padding: isLockedTribeChat ? '12px 18px 14px 18px' : '18px 20px 22px 20px',
                display: 'flex',
                flexDirection: 'column',
                flex: isLockedTribeChat && !isChatInputFocused ? 1 : undefined,
                minHeight: isLockedTribeChat && !isChatInputFocused ? 0 : undefined,
                gap: isLockedTribeChat ? '12px' : '16px',
                boxSizing: 'border-box',
              }}
            >
              {/* Glossy Beveled Navy & Gold Navigation Tabs Row */}
              <div
                style={{
                  width: '100%',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                  gap: '7px',
                  boxSizing: 'border-box',
                  flexShrink: 0,
                }}
              >
                {(
                  [
                    { id: 'info', label: 'بيانات القبيلة' },
                    { id: 'monster', label: 'وحش القبيلة' },
                    { id: 'members', label: 'الأعضاء' },
                    { id: 'requests', label: 'قبول الأعضاء', count: currentTribeJoinRequests.length },
                    { id: 'message', label: 'شات القبيلة' },
                  ] as Array<{ id: TribeManageTab; label: string; count?: number }>
                ).map((tab) => {
                  const isActive = manageTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setManageTab(tab.id);
                      }}
                      style={{
                        position: 'relative',
                        height: '72px',
                        padding: '0 4px',
                        borderRadius: '10px',
                        border: isActive ? '2.5px solid #f7c95c' : '2px solid #c99940',
                        background: isActive
                          ? 'linear-gradient(180deg, #986b22 0%, #634210 55%, #3d2607 100%)'
                          : tab.id === 'monster'
                          ? 'linear-gradient(180deg, #4c1d95 0%, #2e1065 55%, #1e0a45 100%)'
                          : 'linear-gradient(180deg, #163766 0%, #0b1e3b 55%, #061226 100%)',
                        boxShadow: isActive
                          ? '0 0 16px rgba(245, 158, 11, 0.5), inset 0 2px 0 rgba(254, 240, 138, 0.45)'
                          : '0 4px 10px rgba(0, 0, 0, 0.7), inset 0 1.5px 0 rgba(147, 197, 253, 0.25)',
                        color: isActive ? '#fef08a' : '#f3ebd8',
                        fontFamily: 'inherit',
                        fontSize: '22px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {tab.id === 'monster' ? (
                        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <img
                            src={tribeMonsterIconImg}
                            alt="وحش القبيلة"
                            width={35}
                            height={35}
                            loading="eager"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            style={{
                              width: '35px',
                              height: '35px',
                              borderRadius: '50%',
                              border: '1.5px solid #facc15',
                              objectFit: 'cover',
                              display: 'block',
                              flexShrink: 0,
                            }}
                          />
                          <span>{tab.label}</span>
                        </div>
                      ) : (
                        tab.label
                      )}
                      {tab.count !== undefined && tab.count > 0 && (
                        <span
                          style={{
                            position: 'absolute',
                            top: '-6px',
                            left: '-2px',
                            background: '#ef4444',
                            color: '#ffffff',
                            border: '1.5px solid #fef08a',
                            borderRadius: '9999px',
                            minWidth: '26px',
                            height: '26px',
                            padding: '0 5px',
                            fontSize: '15px',
                            fontWeight: '900',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 2px 8px rgba(239, 68, 68, 0.9)',
                          }}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>



              {manageTab === 'info' && (
                <div style={{ position: 'relative', width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Ship Steering Wheel Watermark Behind Upper Info Area */}
                  <ShipHelmWatermark />

                  {/* Row 1: Tribe Name (Right-Aligned) + Inline Edit Action */}
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    {isEditingTribeName ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                        <input
                          type="text"
                          maxLength={50}
                          value={editTribeNameInput}
                          onChange={(e) => setEditTribeNameInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveTribeName();
                          }}
                          style={{
                            flex: 1,
                            padding: '10px 14px',
                            borderRadius: '8px',
                            border: '2px solid #e7b952',
                            background: '#081b3d',
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '24px',
                            fontWeight: '800',
                            outline: 'none',
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleSaveTribeName}
                          style={{
                            padding: '10px 18px',
                            borderRadius: '8px',
                            border: '2px solid #86efac',
                            background: 'linear-gradient(180deg, #439b31 0%, #195f0f 100%)',
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '20px',
                            fontWeight: '900',
                            cursor: 'pointer',
                          }}
                        >
                          حفظ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditTribeNameInput(currentTribe.name || '');
                            setIsEditingTribeName(false);
                          }}
                          style={{
                            padding: '10px 16px',
                            borderRadius: '8px',
                            border: '2px solid #64748b',
                            background: '#0f2447',
                            color: '#e2e8f0',
                            fontFamily: 'inherit',
                            fontSize: '20px',
                            fontWeight: '900',
                            cursor: 'pointer',
                          }}
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span
                          style={{
                            fontSize: '37px',
                            fontWeight: '900',
                            color: '#ffffff',
                            textShadow: '0 2px 6px rgba(0,0,0,0.95)',
                          }}
                        >
                          {currentTribe.name}
                        </span>
                        <button
                          type="button"
                          aria-label="تعديل اسم القبيلة"
                          title="تعديل اسم القبيلة"
                          onClick={() => {
                            setEditTribeNameInput(currentTribe.name || '');
                            setIsEditingTribeName(true);
                          }}
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '8px',
                            border: '1.5px solid rgba(231, 185, 82, 0.7)',
                            background: 'rgba(8, 28, 66, 0.75)',
                            color: '#fde047',
                            fontSize: '21px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          ✎
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Row 2: الرمز + Glowing Laurel Shield Emblem + Royal Blue Diamond Button "قبول الأعضاء" */}
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span
                        style={{
                          fontSize: '35px',
                          fontWeight: '900',
                          color: '#ffffff',
                          textShadow: '0 2px 6px rgba(0,0,0,0.95)',
                        }}
                      >
                        الرمز:
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowManageEmblemPicker((prev) => !prev)}
                        title="تغيير شعار القبيلة"
                        aria-label="تغيير شعار القبيلة"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <TribeEmblemCrest emblem={currentTribe.emblem || '⚓'} size={143} oceanGold />
                      </button>
                    </div>

                    {/* Centered Deep Sea Monster Icon */}
                    <button
                      type="button"
                      onClick={() => {
                        setManageTab('monster');
                      }}
                      title="وحش القبيلة"
                      aria-label="وحش القبيلة"
                      className="transition-transform duration-200 hover:scale-105 active:scale-95"
                      style={{
                        width: '172px',
                        height: '172px',
                        padding: 0,
                        borderRadius: '50%',
                        border: '3px solid rgba(250, 204, 21, 0.95)',
                        background: '#061a38',
                        boxShadow: '0 10px 26px rgba(0, 0, 0, 0.85), 0 0 22px rgba(56, 189, 248, 0.45)',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        display: 'block',
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={tribeMonsterIconImg}
                        alt="وحش القبيلة"
                        width={172}
                        height={172}
                        loading="eager"
                        decoding="async"
                        draggable={false}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                          pointerEvents: 'none',
                        }}
                      />
                    </button>

                    {/* Vertical Stack: Gift Card + "قبول الأعضاء" + "مستويات القبيلة" */}
                    <div
                      style={{
                        width: 'clamp(245px, 34%, 305px)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        flexShrink: 0,
                      }}
                    >
                      {/* Ornate Bronze/Gold "هدايا بعد مهاجمة الوحش" Card */}
                      <button
                        type="button"
                        onClick={() => setShowMonsterGiftsModal(true)}
                        className="transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                        style={{
                          position: 'relative',
                          width: '100%',
                          padding: '7px 10px',
                          borderRadius: '10px',
                          border: monsterGiftState.status === 'ready' ? '2px solid #facc15' : '2px solid #d4a64a',
                          background: 'linear-gradient(180deg, #3b2612 0%, #24160a 58%, #150c04 100%)',
                          boxShadow:
                            monsterGiftState.status === 'ready'
                              ? '0 0 18px rgba(250, 204, 21, 0.55), 0 6px 14px rgba(0,0,0,0.85), inset 0 1px 0 rgba(254, 240, 138, 0.45)'
                              : '0 6px 14px rgba(0,0,0,0.85), inset 0 1px 0 rgba(254, 240, 138, 0.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          boxSizing: 'border-box',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flex: 1,
                            minWidth: 0,
                            gap: '2px',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '19px',
                              fontWeight: '900',
                              color: '#fef08a',
                              lineHeight: 1.2,
                              textShadow: '0 2px 4px rgba(0,0,0,0.9)',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            هدايا بعد مهاجمة الوحش
                          </span>
                          <span
                            style={{
                              fontSize: '15px',
                              fontWeight: '800',
                              color:
                                monsterGiftState.status === 'ready'
                                  ? '#86efac'
                                  : monsterGiftState.status === 'pending_defeat'
                                  ? '#fde047'
                                  : monsterGiftState.status === 'claimed'
                                  ? '#93c5fd'
                                  : '#e7c677',
                              textShadow: '0 1px 3px rgba(0,0,0,0.9)',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {monsterGiftState.status === 'ready'
                              ? '★ اضغط لاستلام الهدايا'
                              : monsterGiftState.status === 'pending_defeat'
                              ? '⚔️ هاجمت • تكتمل بالقضاء عليه'
                              : monsterGiftState.status === 'claimed'
                              ? '✓ تم استلام الهدايا'
                              : '★ متاح بعد الهجوم'}
                          </span>
                        </div>
                        <MonsterGiftChestIcon size={46} unlocked={monsterGiftState.status === 'ready'} />
                      </button>

                      {/* Royal Sapphire-Blue Diamond-Studded "قبول الأعضاء" Button */}
                      <button
                        type="button"
                        onClick={() => setManageTab('requests')}
                        style={{
                          position: 'relative',
                          width: '100%',
                          height: '58px',
                          padding: '0 22px',
                          borderRadius: '10px',
                          border: '2.5px solid #93c5fd',
                          background: 'linear-gradient(180deg, #2789ec 0%, #1056b0 52%, #083475 100%)',
                          boxShadow:
                            '0 8px 18px rgba(0,0,0,0.8), 0 0 16px rgba(56, 189, 248, 0.4), inset 0 2px 0 rgba(219, 234, 254, 0.55)',
                          color: '#ffffff',
                          fontFamily: 'inherit',
                          fontSize: '25px',
                          fontWeight: '900',
                          cursor: 'pointer',
                          textShadow: '0 2px 4px rgba(0,0,0,0.75)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            right: '-8px',
                            top: '50%',
                            transform: 'translateY(-50%) rotate(45deg)',
                            width: '14px',
                            height: '14px',
                            background: '#67e8f9',
                            border: '2px solid #e0f2fe',
                            boxShadow: '0 0 8px rgba(103, 232, 249, 0.9)',
                          }}
                        />
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            left: '-8px',
                            top: '50%',
                            transform: 'translateY(-50%) rotate(45deg)',
                            width: '14px',
                            height: '14px',
                            background: '#67e8f9',
                            border: '2px solid #e0f2fe',
                            boxShadow: '0 0 8px rgba(103, 232, 249, 0.9)',
                          }}
                        />
                        قبول الأعضاء
                        {currentTribeJoinRequests.length > 0 && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '-10px',
                              left: '-10px',
                              background: '#ef4444',
                              color: '#ffffff',
                              border: '2px solid #fef08a',
                              borderRadius: '9999px',
                              minWidth: '31px',
                              height: '31px',
                              padding: '0 7px',
                              fontSize: '18px',
                              fontWeight: '900',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 2px 10px rgba(239, 68, 68, 0.8)',
                            }}
                          >
                            {currentTribeJoinRequests.length}
                          </span>
                        )}
                      </button>

                      {/* Bronze-Gold "مستويات القبيلة" Button */}
                      <button
                        type="button"
                        onClick={() => setScreenMode('levels')}
                        style={{
                          width: '100%',
                          height: '50px',
                          padding: '0 16px',
                          borderRadius: '10px',
                          border: '2px solid #facc15',
                          background: 'linear-gradient(180deg, #9a6510 0%, #6b4208 55%, #472a04 100%)',
                          color: '#fef08a',
                          fontFamily: 'inherit',
                          fontSize: '22px',
                          fontWeight: '900',
                          cursor: 'pointer',
                          boxShadow: '0 5px 14px rgba(0,0,0,0.65), inset 0 1px 0 rgba(254, 240, 138, 0.35)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                        }}
                      >
                        <span>📊 مستويات القبيلة</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline Emblem Picker when clicking the emblem */}
                  {showManageEmblemPicker && (
                    <div
                      style={{
                        position: 'relative',
                        zIndex: 2,
                        width: '100%',
                        padding: '14px',
                        borderRadius: '12px',
                        background: 'rgba(6, 26, 66, 0.95)',
                        border: '2.5px solid #d9a441',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                        gap: '10px',
                        boxSizing: 'border-box',
                      }}
                    >
                      {TRIBE_EMBLEM_OPTIONS.map((opt) => {
                        const isSelected = (currentTribe.emblem || '⚓') === opt.id;
                        return (
                          <button
                            type="button"
                            key={opt.id}
                            onClick={() => handleChangeManageEmblem(opt.id)}
                            style={{
                              padding: '10px 6px',
                              borderRadius: '10px',
                              border: isSelected ? '2.5px solid #facc15' : '2px solid #2b548f',
                              background: isSelected ? 'rgba(180, 118, 22, 0.45)' : 'rgba(9, 34, 78, 0.9)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '4px',
                              cursor: 'pointer',
                              color: '#fef08a',
                              fontFamily: 'inherit',
                            }}
                          >
                            <TribeEmblemCrest emblem={opt.id} size={62} oceanGold />
                            <span style={{ fontSize: '17px', fontWeight: '800' }}>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Recruitment / Join Invitations Drawer */}
                  {showJoinInvitesPanel && (
                    <div
                      style={{
                        position: 'relative',
                        zIndex: 2,
                        width: '100%',
                        padding: '16px 18px',
                        borderRadius: '12px',
                        background: 'rgba(6, 26, 66, 0.96)',
                        border: '2.5px solid #60a5fa',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        boxSizing: 'border-box',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '23px', fontWeight: '900', color: '#93c5fd' }}>
                          قبول ودعوة الأعضاء ({currentTribeMembersCount}/{currentTribeMaxMembers})
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowJoinInvitesPanel(false)}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            border: '1.5px solid #93c5fd',
                            background: '#0f2f5f',
                            color: '#e0f2fe',
                            fontFamily: 'inherit',
                            fontSize: '19px',
                            fontWeight: '800',
                            cursor: 'pointer',
                          }}
                        >
                          إغلاق
                        </button>
                      </div>
                      {realPlayers.filter((p) => (p.userId || p.id) !== currentUser?.uid && p.tribeId !== currentTribe.id).length === 0 ? (
                        <div style={{ fontSize: '20px', color: '#dbeafe', fontWeight: '700' }}>
                          لا يوجد قباطنة متاحون للدعوة حالياً.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '240px', overflowY: 'auto', overflowX: 'hidden', overscrollBehaviorX: 'none', touchAction: 'pan-y' }}>
                          {realPlayers
                            .filter((p) => {
                              const pId = p.userId || p.id;
                              const pDisplay = resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email));
                              return pId !== currentUser?.uid && p.tribeId !== currentTribe.id && Boolean(pDisplay);
                            })
                            .slice(0, 12)
                            .map((p) => {
                              const pId = p.userId || p.id;
                              const pDisplay = resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email));
                              const isInvited = invitedPlayerIds.includes(pId);
                              return (
                                <div
                                  key={pId}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '10px 14px',
                                    borderRadius: '10px',
                                    background: 'rgba(13, 47, 102, 0.78)',
                                    border: '1px solid #3b82f6',
                                  }}
                                >
                                  <span style={{ fontSize: '21px', fontWeight: '800', color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                    {p.avatar && (p.avatar.startsWith('data:image') || p.avatar.startsWith('/') || p.avatar.startsWith('http')) ? (
                                      <img src={p.avatar} alt={pDisplay} referrerPolicy="no-referrer" style={{ width: '31px', height: '31px', borderRadius: '50%', objectFit: 'cover' }} />
                                    ) : (
                                      <span style={{ fontSize: '22px' }}>{p.avatar || '⚓'}</span>
                                    )}
                                    <span>@{pDisplay}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleInvitePlayer(p)}
                                    style={{
                                      padding: '8px 16px',
                                      borderRadius: '8px',
                                      border: '1.5px solid #93c5fd',
                                      background: isInvited ? '#1e3a5f' : 'linear-gradient(180deg, #2789ec 0%, #0b3c85 100%)',
                                      color: '#ffffff',
                                      fontFamily: 'inherit',
                                      fontSize: '19px',
                                      fontWeight: '800',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {isInvited ? 'تمت الدعوة ✓' : 'إرسال دعوة'}
                                  </button>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Row 3: المستوى + جدول المستويات | 🏆 الترتيب | ⭐ الأعضاء */}
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      fontSize: '29px',
                      fontWeight: '900',
                      color: '#ffffff',
                      fontVariantNumeric: 'tabular-nums',
                      textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <span>المستوى: {currentTribeLevel}/{MAX_TRIBE_LEVEL}</span>
                      <span aria-hidden="true" style={{ color: 'rgba(255,255,255,0.45)', fontWeight: '400' }}>|</span>
                      <span>🏆 الترتيب: {currentTribeRank}</span>
                      <span aria-hidden="true" style={{ color: 'rgba(255,255,255,0.45)', fontWeight: '400' }}>|</span>
                      <span>
                        ⭐ الأعضاء: {currentTribeMembersCount}/{currentTribeMaxMembers}
                      </span>
                    </div>
                  </div>

                  {/* Row 4: قوة القبيلة + Progress Bar + تبرع & وحش القبيلة */}
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      padding: '14px 18px',
                      borderRadius: '12px',
                      background: 'rgba(5, 22, 54, 0.82)',
                      border: '2px solid rgba(231, 185, 82, 0.65)',
                      boxSizing: 'border-box',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <span
                          style={{
                            fontSize: '31px',
                            fontWeight: '900',
                            color: '#fde047',
                            fontVariantNumeric: 'tabular-nums',
                            textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                          }}
                        >
                          قوة القبيلة: {currentTribePower.toLocaleString('en-US')} / {currentTribeTarget.toLocaleString('en-US')}
                        </span>
                        <span
                          style={{
                            fontSize: '25px',
                            fontWeight: '900',
                            color: '#86efac',
                            fontVariantNumeric: 'tabular-nums',
                            textShadow: '0 2px 4px rgba(0,0,0,0.9)',
                          }}
                        >
                          🪙 تبرعات القبيلة: {currentTribeDonations.toLocaleString('en-US')} نقطة
                        </span>
                        <span style={{ fontSize: '21px', fontWeight: '800', color: '#bae6fd' }}>
                          السعة الحالية: {currentTribeMaxMembers} أعضاء {currentTribeLevel < MAX_TRIBE_LEVEL ? `• المستوى القادم (${currentTribeLevel + 1}) يتيح ${getTribeMaxMembers(currentTribeLevel + 1)} أعضاء` : '• وصلت القبيلة للحد الأقصى للمستوى'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <StackedGoldCoinsIcon />
                        <button
                          type="button"
                          onClick={() => setScreenMode('donations')}
                          style={{
                            position: 'relative',
                            minWidth: '165px',
                            height: '62px',
                            padding: '0 24px',
                            borderRadius: '10px',
                            border: '2.5px solid #93c5fd',
                            background: 'linear-gradient(180deg, #2789ec 0%, #1056b0 52%, #083475 100%)',
                            boxShadow:
                              '0 8px 18px rgba(0,0,0,0.8), 0 0 16px rgba(56, 189, 248, 0.4), inset 0 2px 0 rgba(219, 234, 254, 0.55)',
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '26px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            textShadow: '0 2px 4px rgba(0,0,0,0.75)',
                          }}
                        >
                          تبرع 🪙
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div
                      style={{
                        width: '100%',
                        height: '15px',
                        borderRadius: '999px',
                        background: 'rgba(15, 23, 42, 0.9)',
                        border: '1.5px solid #93c5fd',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(2, (currentTribePower / Math.max(1, currentTribeTarget)) * 100))}%`,
                          height: '100%',
                          borderRadius: '999px',
                          background: 'linear-gradient(90deg, #f59e0b 0%, #fde047 60%, #4ade80 100%)',
                          transition: 'width 0.35s ease',
                        }}
                      />
                    </div>

                    {/* Compact 3 Point Sources Notice */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                        fontSize: '20px',
                        fontWeight: '800',
                        color: '#e2e8f0',
                        paddingTop: '2px',
                      }}
                    >
                      <span style={{ color: '#fcd34d' }}>احتساب النقاط:</span>
                      <span>1- تبرع الذهب 🪙 ← تبرعات القبيلة فقط</span>
                      <span>2- هجوم الوحش واللاعبين حسب سلاح كل لاعب ← قوة القبيلة فقط</span>
                    </div>
                  </div>

                  {/* Row 5: شيخ القبيلة + Gold Crown Badge + Leader Name */}
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      fontSize: '31px',
                      fontWeight: '900',
                      color: '#ffffff',
                      textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                    }}
                  >
                    <span>شيخ القبيلة:</span>
                    <GoldLeaderCrownBadge />
                    <span>{currentTribe.leaderName || username}</span>
                  </div>

                  {/* Row 6: إنجاز التحالف القبيلة + Gold-Framed Cream Parchment Card with Sailing Ship */}
                  <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                      <label
                        htmlFor="tribe-statement-textarea"
                        style={{
                          fontSize: '31px',
                          fontWeight: '900',
                          color: '#ffffff',
                          textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                        }}
                      >
                        إنجاز التحالف القبيلة:
                      </label>
                      {statementDraft.trim() !== (currentTribe.statement || '').trim() && (
                        <button
                          type="button"
                          onClick={handleSaveStatement}
                          style={{
                            padding: '8px 18px',
                            borderRadius: '8px',
                            border: '2px solid #86efac',
                            background: 'linear-gradient(180deg, #439b31 0%, #195f0f 100%)',
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '22px',
                            fontWeight: '900',
                            cursor: 'pointer',
                          }}
                        >
                          حفظ التصريح
                        </button>
                      )}
                    </div>

                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        minHeight: '200px',
                        borderRadius: '8px',
                        border: '3.5px solid #d9a441',
                        background:
                          'radial-gradient(ellipse at 35% 35%, rgba(255, 250, 232, 0.7) 0%, transparent 65%), linear-gradient(135deg, #f8e9c4 0%, #edd29b 55%, #deb973 100%)',
                        boxShadow:
                          '0 12px 26px rgba(0,0,0,0.8), inset 0 0 26px rgba(133, 86, 26, 0.38), inset 0 0 0 1.5px rgba(254, 240, 138, 0.6)',
                        padding: '18px 22px',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                      }}
                    >
                      <OceanGoldCornerFlourish position="top-right" size={36} />
                      <OceanGoldCornerFlourish position="top-left" size={36} />
                      <OceanGoldCornerFlourish position="bottom-right" size={36} />
                      <OceanGoldCornerFlourish position="bottom-left" size={36} />
                      <ParchmentShipIllustration />
                      <textarea
                        id="tribe-statement-textarea"
                        rows={4}
                        maxLength={500}
                        placeholder="اضغط هنا لكتابة تصريح القبيلة"
                        value={statementDraft}
                        onChange={(e) => setStatementDraft(e.target.value)}
                        onBlur={() => {
                          if (statementDraft.trim() !== (currentTribe.statement || '').trim()) {
                            handleSaveStatement();
                          }
                        }}
                        className="placeholder:text-[#6b5438] placeholder:opacity-100"
                        style={{
                          position: 'relative',
                          zIndex: 1,
                          width: '100%',
                          minHeight: '160px',
                          border: 'none',
                          background: 'transparent',
                          color: '#23180c',
                          fontFamily: 'inherit',
                          fontSize: '28px',
                          fontWeight: '800',
                          lineHeight: 1.55,
                          resize: 'none',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

            {/* Sub-Tab: وحش القبيلة */}
            {manageTab === 'monster' && (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Boss Arena Card */}
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    padding: '18px 20px',
                    borderRadius: '12px',
                    border: '2.5px solid #38bdf8',
                    background:
                      'radial-gradient(circle at 50% 25%, rgba(14, 165, 233, 0.24) 0%, rgba(15, 23, 42, 0.94) 72%)',
                    boxShadow: '0 12px 28px rgba(0, 0, 0, 0.78), 0 0 20px rgba(56, 189, 248, 0.22)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTribeMonsterLock) {
                            const reasonNotice =
                              activeTribeMonsterLock.leaderName
                                ? ` (آخر مواجهة: @${activeTribeMonsterLock.leaderName})`
                                : '';
                            showToast?.(
                              `🔒 وحش القبيلة مقفل حالياً على قبيلتك [${activeTribeMonsterLock.tribeName}]${reasonNotice}! المتبقي: ${activeTribeMonsterLock.hours} ساعة و ${activeTribeMonsterLock.mins} دقيقة`,
                              'info'
                            );
                            return;
                          }
                          if (lockedRoundShipId) {
                            setSelectedSoloMonsterShipId(lockedRoundShipId);
                          } else {
                            const living = (ships || []).filter((s) => {
                              if (!s || s.exists === false) return false;
                              const norm = normalizeShipEnergyToCargo(s, false);
                              const maxH = getShipMaxHeart(norm);
                              const curH = typeof norm.heart === 'number' ? Math.min(norm.heart, maxH) : maxH;
                              return curH > 0;
                            });
                            if (living.length > 0) {
                              setSelectedSoloMonsterShipId(living[0].id || 's1');
                            } else {
                              setSelectedSoloMonsterShipId('');
                            }
                          }
                          setShowSoloMonsterShipModal(true);
                        }}
                        title="وحش القبيلة"
                        aria-label="وحش القبيلة"
                        className="transition-transform duration-200 hover:scale-105 active:scale-95"
                        style={{
                          width: '154px',
                          height: '154px',
                          padding: 0,
                          borderRadius: '50%',
                          border: '2.5px solid rgba(250, 204, 21, 0.95)',
                          background: 'radial-gradient(circle at 50% 35%, #0ea5e9 0%, #07224d 65%, #030d24 100%)',
                          boxShadow: isMonsterHitAnimating
                            ? '0 0 24px rgba(239, 68, 68, 0.9)'
                            : '0 8px 22px rgba(0, 0, 0, 0.85), 0 0 18px rgba(56, 189, 248, 0.4)',
                          overflow: 'hidden',
                          transform: isMonsterHitAnimating ? 'scale(0.9) rotate(-6deg)' : undefined,
                          flexShrink: 0,
                          cursor: 'pointer',
                          display: 'block',
                        }}
                      >
                        <img
                          src={tribeMonsterPortraitUrl}
                          alt="وحش القبيلة"
                          width={154}
                          height={154}
                          loading="eager"
                          decoding="async"
                          draggable={false}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            objectPosition: '50% 22%',
                            display: 'block',
                            pointerEvents: 'none',
                          }}
                        />
                      </button>
                      <div>
                        <div style={{ fontSize: '37px', fontWeight: '900', color: '#e0f2fe' }}>
                          وحش القبيلة
                        </div>
                        <div style={{ fontSize: '24px', fontWeight: '800', color: '#bae6fd', marginTop: '4px' }}>
                          وحش المستوى {currentTribeMonster.level} • هُزم {currentTribeMonster.defeatsCount} مرات • ضرر هجومه 5,000
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: '800', color: '#fde047', marginTop: '4px' }}>
                          ⛵ يمكن لكل عضو إرسال سفينة واحدة لمهاجمة وحش القبيلة في ميناء الوحش
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '12px 18px',
                        borderRadius: '12px',
                        background: 'rgba(15, 23, 42, 0.92)',
                        border: '2px solid #facc15',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '20px', fontWeight: '900', color: '#fde047' }}>توزيع النقاط حسب سلاح كل لاعب</div>
                      <div style={{ fontSize: '23px', fontWeight: '900', color: '#86efac', marginTop: '4px' }}>
                        ☢️ +210 • 📡 +135 • 💥 +10 • 🚀 +5 • 🚀 +1
                      </div>
                    </div>
                  </div>

                  {activeTribeMonsterLock && (
                    <div
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        background: 'rgba(127, 29, 29, 0.72)',
                        border: '2px solid rgba(248, 113, 113, 0.95)',
                        color: '#fecaca',
                        fontSize: '21px',
                        fontWeight: '900',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span>
                        🔒 وحش القبيلة مقفل على قبيلتك الآن
                        {activeTribeMonsterLock.leaderName ? ` • آخر مواجهة: @${activeTribeMonsterLock.leaderName}` : ''}
                      </span>
                      <span style={{ color: '#fde047', fontSize: '23px', fontVariantNumeric: 'tabular-nums' }}>
                        ⏳ المتبقي: {activeTribeMonsterLock.hours} ساعة و {activeTribeMonsterLock.mins} دقيقة
                      </span>
                    </div>
                  )}

                  {/* Action Button: Solo 1-Ship Harbor Attack */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (activeTribeMonsterLock) {
                          const reasonNotice =
                            activeTribeMonsterLock.leaderName
                              ? ` (آخر مواجهة: @${activeTribeMonsterLock.leaderName})`
                              : '';
                          showToast?.(
                            `🔒 وحش القبيلة مقفل حالياً على قبيلتك [${activeTribeMonsterLock.tribeName}]${reasonNotice}! المتبقي: ${activeTribeMonsterLock.hours} ساعة و ${activeTribeMonsterLock.mins} دقيقة`,
                            'info'
                          );
                          return;
                        }
                        if (lockedRoundShipId) {
                          setSelectedSoloMonsterShipId(lockedRoundShipId);
                        } else {
                          const living = (ships || []).filter((s) => {
                            if (!s || s.exists === false) return false;
                            const norm = normalizeShipEnergyToCargo(s, false);
                            const maxH = getShipMaxHeart(norm);
                            const curH = typeof norm.heart === 'number' ? Math.min(norm.heart, maxH) : maxH;
                            return curH > 0;
                          });
                          if (living.length > 0) {
                            setSelectedSoloMonsterShipId(living[0].id || 's1');
                          } else {
                            setSelectedSoloMonsterShipId('');
                          }
                        }
                        setShowSoloMonsterShipModal(true);
                      }}
                      style={{
                        width: '100%',
                        padding: '15px 20px',
                        borderRadius: '12px',
                        border: activeTribeMonsterLock ? '2.5px solid #ef4444' : '2.5px solid #4ade80',
                        background: activeTribeMonsterLock
                          ? 'linear-gradient(180deg, #475569 0%, #1e293b 100%)'
                          : 'linear-gradient(180deg, #16a34a 0%, #15803d 58%, #0f5132 100%)',
                        color: activeTribeMonsterLock ? '#fca5a5' : '#ffffff',
                        fontFamily: 'inherit',
                        fontSize: '24px',
                        fontWeight: '900',
                        cursor: activeTribeMonsterLock ? 'not-allowed' : 'pointer',
                        opacity: activeTribeMonsterLock ? 0.85 : 1,
                        boxShadow: activeTribeMonsterLock ? 'none' : '0 6px 18px rgba(22, 163, 74, 0.4)',
                        textShadow: '0 2px 4px rgba(0,0,0,0.65)',
                      }}
                    >
                      {activeTribeMonsterLock
                        ? `🔒 وحش القبيلة مقفل (${activeTribeMonsterLock.hours}س ${activeTribeMonsterLock.mins}د)`
                        : '⛵ مهاجمة وحش القبيلة (اختر سفينة واحدة لميناء الوحش)'}
                    </button>
                  </div>

                  {/* Solo vs Co-op Victory Rewards Preview */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    {/* 1. Solo Member Reward */}
                    <div
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        background: 'rgba(6, 17, 38, 0.92)',
                        border: '1.5px solid rgba(250, 204, 21, 0.6)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{ fontSize: '22px', fontWeight: '900', color: '#fde047' }}>
                        🎁 مكافأة القضاء المنفرد (تنضاف +8,000 لقوة القبيلة وتحصل على +1,300 نقطة):
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                        {[
                          { label: '2 قنبلة الموت الأسود', icon: WEAPON_ATOMIC_BOMB_ICON, color: '#fca5a5' },
                          { label: '2 رسالة التفجير', icon: WEAPON_MEDIA_BOMB_ICON, color: '#86efac' },
                          { label: '3 مصلح يصلح كل السفن', icon: FIXER_LEGENDARY_ICON, color: '#fde047' },
                          { label: '2 مصلح كبير', icon: FIXER_LARGE_ICON, color: '#7dd3fc' },
                          { label: '2 حظ', icon: LUCK_PIRATE_ICON, color: '#a7f3d0' },
                        ].map((rew) => (
                          <div
                            key={rew.label}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              padding: '8px 12px',
                              borderRadius: '10px',
                              background: 'rgba(15, 23, 42, 0.95)',
                              border: '1.5px solid rgba(148, 163, 184, 0.45)',
                              fontSize: '20px',
                              fontWeight: '900',
                              color: rew.color,
                              boxShadow: '0 3px 8px rgba(0,0,0,0.55)',
                            }}
                          >
                            <img
                              src={rew.icon}
                              alt={rew.label}
                              width={31}
                              height={31}
                              referrerPolicy="no-referrer"
                              style={{ width: '31px', height: '31px', objectFit: 'contain', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.85))' }}
                            />
                            <span>{rew.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 2. Co-op Shared Reward */}
                    <div
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        background: 'rgba(6, 26, 40, 0.92)',
                        border: '1.5px solid rgba(74, 222, 128, 0.6)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{ fontSize: '22px', fontWeight: '900', color: '#86efac' }}>
                        🤝 مكافأة المشاركة (توزع النقاط لكل عضو حسب سلاحه + 8,000 لقوة القبيلة):
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                        {[
                          { label: '1 قنبلة الموت الأسود', icon: WEAPON_ATOMIC_BOMB_ICON, color: '#fca5a5' },
                          { label: '1 رسالة التفجير', icon: WEAPON_MEDIA_BOMB_ICON, color: '#86efac' },
                          { label: '1 مصلح يصلح كل السفن', icon: FIXER_LEGENDARY_ICON, color: '#fde047' },
                          { label: '1 مصلح كبير', icon: FIXER_LARGE_ICON, color: '#7dd3fc' },
                          { label: '1 حظ', icon: LUCK_PIRATE_ICON, color: '#a7f3d0' },
                        ].map((rew) => (
                          <div
                            key={rew.label}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              padding: '8px 12px',
                              borderRadius: '10px',
                              background: 'rgba(15, 23, 42, 0.95)',
                              border: '1.5px solid rgba(74, 222, 128, 0.45)',
                              fontSize: '20px',
                              fontWeight: '900',
                              color: rew.color,
                              boxShadow: '0 3px 8px rgba(0,0,0,0.55)',
                            }}
                          >
                            <img
                              src={rew.icon}
                              alt={rew.label}
                              width={31}
                              height={31}
                              referrerPolicy="no-referrer"
                              style={{ width: '31px', height: '31px', objectFit: 'contain', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.85))' }}
                            />
                            <span>{rew.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Single-Ship Selection Modal for Solo Tribe Monster Harbor */}
                {showSoloMonsterShipModal && (
                  <div
                    style={{
                      position: 'fixed',
                      inset: 0,
                      background: 'rgba(2, 6, 18, 0.78)',
                      backdropFilter: 'blur(4px)',
                      WebkitBackdropFilter: 'blur(4px)',
                      zIndex: 120,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '16px',
                    }}
                    onClick={() => setShowSoloMonsterShipModal(false)}
                  >
                    <div
                      dir="rtl"
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        width: '100%',
                        maxWidth: '640px',
                        maxHeight: '86vh',
                        overflowY: 'auto',
                        background: 'linear-gradient(180deg, #0d1f3f 0%, #071126 100%)',
                        border: '2.5px solid #facc15',
                        borderRadius: '16px',
                        padding: '20px',
                        boxShadow: '0 18px 42px rgba(0, 0, 0, 0.9)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                        <div style={{ fontSize: '26px', fontWeight: '900', color: '#fde047' }}>
                          ⛵ اختر سفينة واحدة لمهاجمة وحش القبيلة
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSoloMonsterShipModal(false)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1.5px solid #f87171',
                            background: '#7f1d1d',
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '20px',
                            fontWeight: '900',
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      </div>

                      <div style={{ fontSize: '20px', fontWeight: '800', color: '#bae6fd' }}>
                        ستتحرك السفينة المختارة وحدها إلى ميناء وحش القبيلة (ضرر الوحش: 5,000 لكل ضربة).
                      </div>

                      {lockedRoundShipId && (
                        <div
                          style={{
                            padding: '10px 14px',
                            borderRadius: '10px',
                            background: 'rgba(127, 29, 29, 0.58)',
                            border: '1.5px solid #f87171',
                            color: '#fecaca',
                            fontSize: '19px',
                            fontWeight: '900',
                          }}
                        >
                          🔒 تم تثبيت سفينتك لهذه المواجهة — لا يمكن استبدالها بسفينة أخرى حتى القضاء على وحش القبيلة.
                        </div>
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {(ships || [])
                          .filter((s) => s && s.exists !== false)
                          .map((rawShip) => {
                            const norm = normalizeShipEnergyToCargo(rawShip, false);
                            const maxH = getShipMaxHeart(norm);
                            const curH = typeof norm.heart === 'number' ? Math.max(0, Math.min(norm.heart, maxH)) : maxH;
                            const isAlive = curH > 0;
                            const isLockedOutByChoice = Boolean(lockedRoundShipId && lockedRoundShipId !== norm.id);
                            const canPick = isAlive && !isLockedOutByChoice;
                            const isSelected = lockedRoundShipId ? lockedRoundShipId === norm.id : selectedSoloMonsterShipId === norm.id;
                            const hpPct = maxH > 0 ? Math.round((curH / maxH) * 100) : 0;

                            return (
                              <button
                                key={norm.id}
                                type="button"
                                disabled={!canPick}
                                onClick={() => {
                                  if (!canPick) return;
                                  setSelectedSoloMonsterShipId(norm.id);
                                }}
                                style={{
                                  width: '100%',
                                  padding: '10px 14px',
                                  borderRadius: '12px',
                                  border: isSelected
                                    ? '2.5px solid #4ade80'
                                    : canPick
                                    ? '1.5px solid rgba(56, 189, 248, 0.45)'
                                    : '1.5px solid rgba(239, 68, 68, 0.4)',
                                  background: isSelected
                                    ? 'rgba(22, 163, 74, 0.24)'
                                    : canPick
                                    ? 'rgba(15, 35, 68, 0.85)'
                                    : 'rgba(69, 10, 10, 0.55)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '12px',
                                  cursor: canPick ? 'pointer' : 'not-allowed',
                                  opacity: isLockedOutByChoice ? 0.45 : isAlive ? 1 : 0.72,
                                  fontFamily: 'inherit',
                                  textAlign: 'right',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                                  <div style={{ width: '70px', height: '66px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <ShipImage level={typeof norm.level === 'number' ? norm.level : 1} width={70} plain customImage={norm.customImage} />
                                  </div>
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#ffffff' }}>
                                      {norm.name || 'سفينة'} (م.{norm.level || 1})
                                    </div>
                                    <div style={{ fontSize: '19px', fontWeight: '800', color: isAlive ? '#86efac' : '#fca5a5', fontVariantNumeric: 'tabular-nums' }}>
                                      {isAlive
                                        ? `❤️ الطاقة: ${curH.toLocaleString('en-US')} / ${maxH.toLocaleString('en-US')} (${hpPct}%)`
                                        : isSelected
                                        ? '🔥 مدمرة — أصلحها من الورشة للمواصلة (لا يمكن تبديلها)'
                                        : '🔥 مدمرة — تحتاج إصلاح من الورشة'}
                                    </div>
                                  </div>
                                </div>
                                <div
                                  style={{
                                    padding: '6px 12px',
                                    borderRadius: '8px',
                                    background: isLockedOutByChoice ? 'rgba(127, 29, 29, 0.8)' : isSelected ? '#16a34a' : 'rgba(15, 23, 42, 0.8)',
                                    border: `1.5px solid ${isLockedOutByChoice ? '#f87171' : isSelected ? '#86efac' : '#475569'}`,
                                    color: '#ffffff',
                                    fontSize: '19px',
                                    fontWeight: '900',
                                    flexShrink: 0,
                                  }}
                                >
                                  {isLockedOutByChoice ? '🔒 مقفلة' : isSelected ? '✓ محددة' : isAlive ? 'اختيار' : 'مدمرة'}
                                </div>
                              </button>
                            );
                          })}
                      </div>

                      {(() => {
                        const effectiveShipId = selectedSoloMonsterShipId || lockedRoundShipId;
                        const effectiveRaw = (ships || []).find((s) => s && s.exists !== false && s.id === effectiveShipId);
                        const effectiveNorm = effectiveRaw ? normalizeShipEnergyToCargo(effectiveRaw, false) : null;
                        const effectiveMax = effectiveNorm ? getShipMaxHeart(effectiveNorm) : 0;
                        const effectiveCur = effectiveNorm
                          ? typeof effectiveNorm.heart === 'number'
                            ? Math.max(0, Math.min(effectiveNorm.heart, effectiveMax))
                            : effectiveMax
                          : 0;
                        const canLaunch = Boolean(effectiveShipId);
                        const isShipBroken = Boolean(effectiveShipId && effectiveCur <= 0);
                        return (
                          <button
                            type="button"
                            disabled={!canLaunch}
                            onClick={() => {
                              if (!effectiveShipId) {
                                showToast?.('⚠️ اختر سفينة أولاً للمواجهة!', 'info');
                                return;
                              }
                              setShowSoloMonsterShipModal(false);
                              onStartTribeMonsterSoloHarbor?.(effectiveShipId);
                            }}
                            style={{
                              width: '100%',
                              padding: '13px 18px',
                              borderRadius: '12px',
                              border: canLaunch ? (isShipBroken ? '2px solid #facc15' : '2px solid #86efac') : '2px solid #f87171',
                              background: canLaunch
                                ? isShipBroken
                                  ? 'linear-gradient(180deg, #b45309 0%, #78350f 100%)'
                                  : 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)'
                                : '#334155',
                              color: '#ffffff',
                              fontFamily: 'inherit',
                              fontSize: '22px',
                              fontWeight: '900',
                              cursor: canLaunch ? 'pointer' : 'not-allowed',
                              boxShadow: canLaunch ? '0 6px 16px rgba(0, 0, 0, 0.4)' : 'none',
                            }}
                          >
                            {isShipBroken
                              ? '🔧 دخول ساحة المواجهة لإصلاح السفينة والقتال ⚔️'
                              : '🚀 تحرك بالسفينة إلى ميناء وحش القبيلة'}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Per-Player Monster Weapon Contribution Scoreboard (Strict No-Equal-Split Rule) */}
                <div
                  style={{
                    width: '100%',
                    padding: '16px 18px',
                    borderRadius: '12px',
                    background: 'linear-gradient(180deg, rgba(12, 24, 48, 0.94) 0%, rgba(8, 15, 32, 0.97) 100%)',
                    border: '2px solid #ca8a04',
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ fontSize: '26px', fontWeight: '900', color: '#fde047' }}>
                      📊 مساهمة أعضاء القبيلة الفعلية في الهجوم على الوحش ({tribeMonsterMemberBreakdown.length} أعضاء)
                    </div>
                    <div style={{ fontSize: '19px', fontWeight: '800', color: '#7dd3fc' }}>
                      كل ضربة تُسجَّل لصاحبها حسب السلاح — لا توزيع عشوائي أو متساوٍ
                    </div>
                  </div>

                  {tribeMonsterMemberBreakdown.map((m, idx) => (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        background: m.points > 0 ? 'rgba(15, 35, 68, 0.88)' : 'rgba(15, 23, 42, 0.7)',
                        border: m.points > 0 ? '1.5px solid rgba(250, 204, 21, 0.6)' : '1px solid rgba(148, 163, 184, 0.25)',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                          <span style={{ color: '#facc15' }}>#{idx + 1}</span>
                          <span>{m.isLeader ? '👑 ' : ''}{m.name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '19px', fontWeight: '800', color: '#cbd5e1' }}>
                          {m.weapons.atomicBomb > 0 && <span style={{ color: '#fca5a5' }}>☢️ ذرية ×{m.weapons.atomicBomb} (+{m.weapons.atomicBomb * 210})</span>}
                          {m.weapons.adBomb > 0 && <span style={{ color: '#86efac' }}>📡 تفجير ×{m.weapons.adBomb} (+{m.weapons.adBomb * 135})</span>}
                          {m.weapons.largeRocket > 0 && <span style={{ color: '#7dd3fc' }}>💥 كبير ×{m.weapons.largeRocket} (+{m.weapons.largeRocket * 10})</span>}
                          {m.weapons.mediumRocket > 0 && <span style={{ color: '#fde047' }}>🚀 متوسط ×{m.weapons.mediumRocket} (+{m.weapons.mediumRocket * 5})</span>}
                          {m.weapons.smallRocket > 0 && <span style={{ color: '#fdba74' }}>🚀 صغير ×{m.weapons.smallRocket} (+{m.weapons.smallRocket})</span>}
                          {m.weapons.fleet > 0 && <span style={{ color: '#e2e8f0' }}>⚓ أسطول ×{m.weapons.fleet} (+{m.weapons.fleet})</span>}
                          {m.attacksCount === 0 && <span style={{ color: '#94a3b8' }}>لم يهاجم الوحش بعد (0 ضربات)</span>}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                        <span style={{ fontSize: '26px', fontWeight: '900', color: m.points > 0 ? '#4ade80' : '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                          {m.points.toLocaleString('en-US')} نقطة
                        </span>
                        {m.totalDamage > 0 && (
                          <span style={{ fontSize: '19px', fontWeight: '800', color: '#93c5fd', fontVariantNumeric: 'tabular-nums' }}>
                            إجمالي الضرر: {m.totalDamage.toLocaleString('en-US')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Summed Tribe Total Across All Participating Members */}
                  <div
                    style={{
                      marginTop: '4px',
                      padding: '12px 16px',
                      borderRadius: '10px',
                      background: 'linear-gradient(90deg, rgba(202, 138, 4, 0.3) 0%, rgba(22, 163, 74, 0.28) 100%)',
                      border: '2px solid #facc15',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <span style={{ fontSize: '22px', fontWeight: '900', color: '#fef08a' }}>
                      🏆 إجمالي نقاط القبيلة (مجموع مساهمات الأعضاء):
                    </span>
                    <span style={{ fontSize: '24px', fontWeight: '900', color: '#86efac', fontVariantNumeric: 'tabular-nums' }}>
                      {totalMonsterMembersPoints.toLocaleString('en-US')} نقطة مساهمة • ({currentTribeDonations.toLocaleString('en-US')} إجمالي تبرعات القبيلة)
                    </span>
                  </div>
                </div>

                {/* Recent Monster Attack Log */}
                <div
                  style={{
                    width: '100%',
                    padding: '16px 18px',
                    borderRadius: '12px',
                    background: 'rgba(8, 22, 50, 0.92)',
                    border: '2px solid #7f613b',
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '26px', fontWeight: '900', color: '#fde047' }}>
                    📜 سجل ضربات أعضاء القبيلة على الوحش (كل ضربة بصاحبها)
                  </div>
                  {!currentTribeMonster.attackLog || currentTribeMonster.attackLog.length === 0 ? (
                    <div style={{ fontSize: '20px', color: '#cbd5e1', fontWeight: '700' }}>
                      لم يهاجم أي عضو الوحش بعد. هاجم بسلاحك لتُسجل نقاطك باسمك فوراً!
                    </div>
                  ) : (
                    currentTribeMonster.attackLog.slice(0, 12).map((entry) => (
                      <div
                        key={entry.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          flexWrap: 'wrap',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          background: entry.isKill ? 'rgba(202, 138, 4, 0.25)' : 'rgba(15, 23, 42, 0.8)',
                          border: entry.isKill ? '1.5px solid #facc15' : '1px solid rgba(148, 163, 184, 0.3)',
                          fontSize: '20px',
                          fontWeight: '800',
                        }}
                      >
                        <span style={{ color: '#ffffff' }}>
                          {entry.isKill ? '🏆 ' : ''}@{entry.attackerName} • <span style={{ color: '#93c5fd' }}>{entry.weaponLabel}</span>
                        </span>
                        <span style={{ color: '#86efac' }}>
                          ضرر {entry.damage.toLocaleString('en-US')} (+{entry.pointsEarned.toLocaleString('en-US')} نقطة له) • {entry.time}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Sub-Tab 2: أعضاء */}
            {manageTab === 'members' && (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0px' }}>
                {realTribeDonors.map((member, idx) => {
                  const hasAnyLeaderFlag = realTribeDonors.some((m) => m.isLeader);
                  const isLeaderRow = member.isLeader || (!hasAnyLeaderFlag && idx === 0);
                  const openMemberOptions = () => {
                    setPendingMemberConfirm(null);
                    setSelectedMemberActionTarget({
                      id: member.id,
                      name: member.name,
                      avatar: member.avatar,
                      photoURL: member.photoURL,
                      donations: member.donations,
                      isLeader: isLeaderRow,
                    });
                  };
                  return (
                    <React.Fragment key={member.id || idx}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={openMemberOptions}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openMemberOptions();
                          }
                        }}
                        style={{
                          position: 'relative',
                          width: '100%',
                          minHeight: '124px',
                          padding: '14px 22px',
                          backgroundImage: `
                            radial-gradient(ellipse 34% 75% at 88% 72%, rgba(234, 88, 12, 0.22) 0%, transparent 72%),
                            radial-gradient(ellipse 28% 75% at 12% 35%, rgba(249, 115, 22, 0.2) 0%, transparent 72%),
                            linear-gradient(90deg, rgba(24, 17, 13, 0.94) 0%, rgba(21, 20, 22, 0.96) 50%, rgba(28, 20, 15, 0.94) 100%)
                          `,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '14px',
                          boxSizing: 'border-box',
                          overflow: 'hidden',
                          cursor: 'pointer',
                        }}
                      >
                        {/* Subtle Carved Vertical Stone Chevron Strip (matching reference background) */}
                        <div
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: '31%',
                            width: '38px',
                            borderLeft: '1.5px solid rgba(135, 110, 78, 0.16)',
                            borderRight: '1.5px solid rgba(135, 110, 78, 0.16)',
                            background: 'rgba(12, 10, 9, 0.35)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'space-evenly',
                            pointerEvents: 'none',
                            opacity: 0.45,
                            color: '#7c6548',
                            fontSize: '13px',
                            lineHeight: 1,
                          }}
                        >
                          <span>▲</span>
                          <span>▲</span>
                          <span>▲</span>
                        </div>

                        {/* Right side (RTL start): Member Name + Member Donations Number (no gold medallion on right) */}
                        <div
                          style={{
                            position: 'relative',
                            zIndex: 1,
                            flex: 1,
                            minWidth: 0,
                            paddingRight: '14px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                            justifyContent: 'center',
                            gap: '8px',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '37px',
                              fontWeight: '900',
                              color: '#f3e5c7',
                              textShadow: '0 3px 8px rgba(0, 0, 0, 0.95)',
                              lineHeight: 1.2,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              maxWidth: '100%',
                            }}
                          >
                            {member.name}
                          </div>
                          <div
                            style={{
                              fontSize: '31px',
                              fontWeight: '900',
                              color: '#7dd3fc',
                              fontVariantNumeric: 'tabular-nums',
                              lineHeight: 1.15,
                              textShadow: '0 2px 6px rgba(0, 0, 0, 0.95)',
                            }}
                          >
                            {member.donations.toLocaleString('en-US')}
                          </div>
                        </div>

                        {/* Left side (RTL end): Royal Crown (for Tribe Leader) + Spiked Warrior Avatar Frame */}
                        <div
                          style={{
                            position: 'relative',
                            zIndex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '14px',
                            flexShrink: 0,
                          }}
                        >
                          {isLeaderRow && <RoyalLeaderCrownIcon />}
                          <SpikedMemberAvatarFrame
                            avatar={member.avatar}
                            photoURL={member.photoURL}
                            name={member.name}
                          />
                        </div>
                      </div>

                      {/* Ornate Bronze Divider with Crimson Center Diamond */}
                      <div
                        aria-hidden="true"
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0px',
                          height: '16px',
                          background: '#0d0b0a',
                        }}
                      >
                        <div
                          style={{
                            flex: 1,
                            height: '3.5px',
                            background: 'linear-gradient(90deg, rgba(140, 109, 69, 0.3), #7b664b, #a88b63)',
                          }}
                        />
                        <div
                          style={{
                            width: '14px',
                            height: '14px',
                            background: '#dc2626',
                            border: '2px solid #a88b63',
                            transform: 'rotate(45deg)',
                            boxShadow: '0 0 10px rgba(220, 38, 38, 0.7)',
                            flexShrink: 0,
                          }}
                        />
                        <div
                          style={{
                            flex: 1,
                            height: '3.5px',
                            background: 'linear-gradient(270deg, rgba(140, 109, 69, 0.3), #7b664b, #a88b63)',
                          }}
                        />
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Sub-Tab 3: قبول الأعضاء والدعوات */}
            {manageTab === 'requests' && (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Header Overview Card */}
                <div
                  style={{
                    width: '100%',
                    padding: '16px 20px',
                    borderRadius: '12px',
                    background: 'linear-gradient(180deg, #132a4e 0%, #0c1b35 100%)',
                    border: '2px solid #d9a441',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.55)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '40px', lineHeight: 1 }}>🛡️</span>
                    <div>
                      <div style={{ fontSize: '26px', fontWeight: '900', color: '#fef08a' }}>
                        إدارة وقبول الأعضاء
                      </div>
                      <div style={{ fontSize: '21px', fontWeight: '800', color: '#93c5fd', marginTop: '3px' }}>
                        قبيلة [{currentTribe.name || 'القبيلة'}] • المستوى {currentTribeLevel}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.75)',
                      border: '1.5px solid #60a5fa',
                      borderRadius: '10px',
                      padding: '8px 16px',
                      fontSize: '23px',
                      fontWeight: '900',
                      color: '#ffffff',
                    }}
                  >
                    الأعضاء: <span style={{ color: '#fde047' }}>{currentTribeMembersCount}</span> / {currentTribeMaxMembers}
                  </div>
                </div>

                {/* Section 1: Pending Join Requests */}
                <div
                  style={{
                    width: '100%',
                    padding: '16px 18px',
                    borderRadius: '12px',
                    background: 'linear-gradient(180deg, #0f1c30 0%, #091220 100%)',
                    border: '2px solid #e7b952',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.65)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '24px', fontWeight: '900', color: '#fbbf24' }}>
                      <span style={{ fontSize: '26px' }}>📩</span>
                      <span>طلبات الانضمام بانتظار الموافقة ({currentTribeJoinRequests.length})</span>
                    </div>
                    <span style={{ fontSize: '18px', color: '#94a3b8', fontWeight: '700' }}>
                      موافقة شيخ القبيلة مطلوبة لاعتماد العضوية
                    </span>
                  </div>

                  {currentTribeJoinRequests.length === 0 ? (
                    <div
                      style={{
                        padding: '28px 18px',
                        textAlign: 'center',
                        background: 'rgba(15, 23, 42, 0.6)',
                        borderRadius: '10px',
                        border: '1.5px dashed rgba(217, 164, 65, 0.4)',
                        color: '#cbd5e1',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span style={{ fontSize: '42px' }}>⚓</span>
                      <span style={{ fontSize: '23px', fontWeight: '900', color: '#f8fafc' }}>
                        لا توجد طلبات انضمام جديدة حالياً
                      </span>
                      <span style={{ fontSize: '18px', color: '#94a3b8', lineHeight: 1.5 }}>
                        عندما يطلب أي قبطان الانضمام إلى قبيلتك ستظهر بياناته هنا للموافقة عليه أو رفضه فوراً.
                      </span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {currentTribeJoinRequests.map((req) => {
                        const rawAv = String(req.applicantAvatar || '').trim();
                        const isImg = rawAv.startsWith('http') || rawAv.startsWith('/') || rawAv.startsWith('data:image');
                        return (
                          <div
                            key={req.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '12px',
                              padding: '12px 16px',
                              borderRadius: '12px',
                              background: 'rgba(21, 37, 65, 0.95)',
                              border: '2px solid rgba(251, 191, 36, 0.6)',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.45)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div
                                style={{
                                  width: '62px',
                                  height: '62px',
                                  borderRadius: '50%',
                                  border: '2.5px solid #fbbf24',
                                  overflow: 'hidden',
                                  background: '#0f172a',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {isImg ? (
                                  <img src={rawAv} alt={req.applicantName} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <span style={{ fontSize: '33px' }}>{rawAv || '⚓'}</span>
                                )}
                              </div>
                              <div>
                                <div style={{ fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                                  @{req.applicantName}
                                </div>
                                <div style={{ fontSize: '20px', fontWeight: '800', color: '#fde047', marginTop: '2px' }}>
                                  ليفل {req.applicantLevel || 1} • قوة {req.applicantPower || 0} ⚔️
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => onRejectTribeJoin?.(req)}
                                style={{
                                  padding: '10px 20px',
                                  borderRadius: '10px',
                                  border: '2px solid #fca5a5',
                                  background: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
                                  color: '#ffffff',
                                  fontFamily: 'inherit',
                                  fontSize: '21px',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  boxShadow: '0 4px 10px rgba(220, 38, 38, 0.35)',
                                }}
                              >
                                ❌ رفض الطلب
                              </button>
                              <button
                                type="button"
                                onClick={() => onApproveTribeJoin?.(req)}
                                style={{
                                  padding: '10px 22px',
                                  borderRadius: '10px',
                                  border: '2px solid #86efac',
                                  background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                                  color: '#ffffff',
                                  fontFamily: 'inherit',
                                  fontSize: '21px',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  boxShadow: '0 4px 12px rgba(22, 163, 74, 0.45)',
                                }}
                              >
                                ✅ موافقة على الانضمام
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 2: Invite Available Captains */}
                <div
                  style={{
                    width: '100%',
                    padding: '16px 18px',
                    borderRadius: '12px',
                    background: 'linear-gradient(180deg, #0f1c30 0%, #091220 100%)',
                    border: '2px solid #38bdf8',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.65)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '24px', fontWeight: '900', color: '#7dd3fc' }}>
                      <span style={{ fontSize: '26px' }}>📨</span>
                      <span>دعوة قباطنة جدد للتحالف</span>
                    </div>
                    <span style={{ fontSize: '18px', color: '#bae6fd', fontWeight: '700' }}>
                      أرسل دعوة مباشرة لأي قبطان متاح
                    </span>
                  </div>

                  {/* Search box for captains */}
                  <input
                    type="text"
                    dir="rtl"
                    placeholder="ابحث عن قبطان بالاسم لدعوته..."
                    value={inviteSearchQuery}
                    onChange={(e) => setInviteSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      height: '57px',
                      padding: '0 16px',
                      borderRadius: '10px',
                      border: '2px solid #38bdf8',
                      background: '#071529',
                      color: '#ffffff',
                      fontFamily: 'inherit',
                      fontSize: '21px',
                      fontWeight: '800',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />

                  {/* List of available players */}
                  {(() => {
                    const availablePlayers = realPlayers
                      .filter((p) => {
                        const pId = p.userId || p.id;
                        return pId !== currentUser?.uid && p.tribeId !== currentTribe.id;
                      })
                      .filter((p) => {
                        if (!inviteSearchQuery.trim()) return true;
                        return (p.username || '').toLowerCase().includes(inviteSearchQuery.trim().toLowerCase());
                      });

                    if (availablePlayers.length === 0) {
                      return (
                        <div
                          style={{
                            padding: '20px',
                            textAlign: 'center',
                            background: 'rgba(15, 23, 42, 0.6)',
                            borderRadius: '10px',
                            border: '1.5px dashed rgba(56, 189, 248, 0.4)',
                            color: '#cbd5e1',
                            fontSize: '20px',
                            fontWeight: '700',
                          }}
                        >
                          {inviteSearchQuery.trim()
                            ? `لا يوجد قبطان مطابق للبحث "${inviteSearchQuery}"`
                            : 'لا يوجد قباطنة متاحون للدعوة حالياً.'}
                        </div>
                      );
                    }

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '360px', overflowY: 'auto', overflowX: 'hidden', overscrollBehaviorX: 'none', touchAction: 'pan-y' }}>
                        {availablePlayers.slice(0, 20).map((p) => {
                          const pId = p.userId || p.id;
                          const pDisplay = resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email));
                          if (!pDisplay) return null;
                          const isInvited = invitedPlayerIds.includes(pId);
                          const pAv = String(p.avatar || '').trim();
                          const isImg = pAv.startsWith('data:image') || pAv.startsWith('/') || pAv.startsWith('http');
                          return (
                            <div
                              key={pId}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '10px 16px',
                                borderRadius: '10px',
                                background: 'rgba(13, 47, 102, 0.82)',
                                border: '1.5px solid #3b82f6',
                                gap: '12px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div
                                  style={{
                                    width: '48px',
                                    height: '48px',
                                    borderRadius: '50%',
                                    overflow: 'hidden',
                                    border: '2px solid #60a5fa',
                                    background: '#0f172a',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  {isImg ? (
                                    <img src={pAv} alt={pDisplay} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  ) : (
                                    <span style={{ fontSize: '26px' }}>{pAv || '⚓'}</span>
                                  )}
                                </div>
                                <span style={{ fontSize: '22px', fontWeight: '900', color: '#ffffff' }}>
                                  @{pDisplay}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleInvitePlayer(p)}
                                style={{
                                  padding: '9px 18px',
                                  borderRadius: '10px',
                                  border: '2px solid #93c5fd',
                                  background: isInvited ? '#1e3a5f' : 'linear-gradient(180deg, #2789ec 0%, #0b3c85 100%)',
                                  color: '#ffffff',
                                  fontFamily: 'inherit',
                                  fontSize: '20px',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  boxShadow: '0 4px 10px rgba(0,0,0,0.4)',
                                }}
                              >
                                {isInvited ? 'تمت الدعوة ✓' : 'إرسال دعوة 📩'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Sub-Tab 4: شات القبيلة */}
            {manageTab === 'message' && (() => {
              const handleSendTribeChat = async () => {
                const msg = tribeMessageInput.trim();
                if (!msg || !currentTribe?.id) return;
                const senderName = resolveRealUsername(username, currentUser?.displayName, extractEmailUsername(currentUser?.email));
                setTribeMessageInput('');
                try {
                  const inserted = await insertChatMessage({
                    userId: currentUser?.uid || 'anon',
                    userName: senderName,
                    userAvatar: currentTribe.emblem || '👑',
                    message: msg,
                    channel: `tribe_${currentTribe.id}`,
                  });
                  if (inserted) {
                    const entry = {
                      id: String(inserted.id),
                      sender: senderName,
                      text: msg,
                      time: new Date(inserted.created_at || Date.now()).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                    };
                    setTribeAnnouncements((prev) =>
                      prev.some((p) => p.id === entry.id) ? prev : [entry, ...prev].slice(0, 50)
                    );
                  }
                } catch (err) {
                  console.error('[Supabase Tribe Chat Send Error]:', err);
                  if (showToast) showToast('⚠️ تعذر إرسال رسالة القبيلة إلى الخادم!', 'error');
                  return;
                }
                if (showToast) showToast('📣 تم إرسال رسالة القبيلة بنجاح!', 'success');
              };

              return (
                <div
                  style={
                    isChatInputFocused
                      ? {
                          width: '100%',
                          display: 'flex',
                          justifyContent: 'center',
                        }
                      : {
                          flex: 1,
                          minHeight: 0,
                          width: '100%',
                          containerType: 'size',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }
                  }
                >
                  <div
                    style={{
                      position: 'relative',
                      width: isChatInputFocused ? '100%' : 'min(100cqw, calc(100cqh * 941 / 1460))',
                      height: isChatInputFocused ? undefined : 'min(100cqh, calc(100cqw * 1460 / 941))',
                      aspectRatio: isChatInputFocused ? '941 / 1460' : undefined,
                      borderRadius: '10px',
                      overflow: 'hidden',
                      boxShadow: '0 14px 32px rgba(0, 0, 0, 0.85)',
                      userSelect: 'none',
                    }}
                  >
                  <img
                    src="/assets/aistudio/IMG-20261126-WA0032_a204d19c.jpg"
                    alt="شات القبيلة"
                    draggable={false}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'fill',
                      display: 'block',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* Scrollable Messages Overlay Inside the Parchment Scroll (only shown when messages exist) */}
                  {tribeAnnouncements.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '16.5%',
                        left: '15.5%',
                        right: '18.5%',
                        height: '17.2%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background:
                          'radial-gradient(ellipse at 50% 50%, #f1d399 72%, #e3bc77 92%, rgba(227, 188, 119, 0.96) 100%)',
                        boxShadow: 'inset 0 0 18px rgba(120, 70, 16, 0.25)',
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        overscrollBehaviorX: 'none',
                        touchAction: 'pan-y',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        boxSizing: 'border-box',
                        zIndex: 3,
                      }}
                    >
                      {tribeAnnouncements.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: 'rgba(255, 249, 232, 0.68)',
                            border: '1.5px solid rgba(138, 90, 25, 0.38)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '2px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              fontSize: 'clamp(13px, 2.2vw, 19px)',
                              fontWeight: '900',
                              color: '#6b3f0e',
                            }}
                          >
                            <span>@{item.sender}</span>
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{item.time}</span>
                          </div>
                          <div
                            style={{
                              fontSize: 'clamp(16px, 2.8vw, 24px)',
                              fontWeight: '800',
                              color: '#1e1206',
                              lineHeight: 1.35,
                              wordBreak: 'break-word',
                            }}
                          >
                            {item.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Interactive Message Input Field Aligned Over the Bottom Dark Box */}
                  <input
                    type="text"
                    dir="rtl"
                    aria-label="اكتب رسالة"
                    value={tribeMessageInput}
                    onChange={(e) => setTribeMessageInput(e.target.value)}
                    onFocus={() => setIsChatInputFocused(true)}
                    onBlur={() => setIsChatInputFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendTribeChat();
                      }
                    }}
                    style={{
                      position: 'absolute',
                      left: '28.6%',
                      top: '85.3%',
                      width: '58.4%',
                      height: '8.2%',
                      padding: '0 14px',
                      borderRadius: '10px',
                      border: 'none',
                      background: isChatInputFocused || tribeMessageInput.length > 0 ? '#14181e' : 'transparent',
                      color: '#ffffff',
                      textAlign: 'right',
                      fontFamily: 'inherit',
                      fontSize: 'clamp(17px, 3vw, 26px)',
                      fontWeight: '800',
                      outline: 'none',
                      boxSizing: 'border-box',
                      zIndex: 4,
                    }}
                  />

                  {/* Interactive Send Button Aligned Over the Bottom-Left Gold إرسال Button */}
                  <button
                    type="button"
                    aria-label="إرسال"
                    onClick={handleSendTribeChat}
                    style={{
                      position: 'absolute',
                      left: '3.4%',
                      top: '85.1%',
                      width: '23.4%',
                      height: '8.6%',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      zIndex: 5,
                    }}
                  />
                  </div>
                </div>
              );
            })()}

              {manageTab === 'info' && (
                <>
                  {/* Horizontal Gold Diamond Divider Line */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      marginTop: '4px',
                    }}
                  >
                    <div style={{ flex: 1, height: '2px', background: 'linear-gradient(90deg, transparent, #e7b952)' }} />
                    <div
                      style={{
                        width: '12px',
                        height: '12px',
                        background: '#facc15',
                        border: '1.5px solid #78350f',
                        transform: 'rotate(45deg)',
                        boxShadow: '0 0 8px rgba(250, 204, 21, 0.6)',
                      }}
                    />
                    <div style={{ flex: 1, height: '2px', background: 'linear-gradient(270deg, transparent, #e7b952)' }} />
                  </div>

                  {/* Footer Info Row: تبرعاتي + خروج من التحالف */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '31px',
                        fontWeight: '900',
                        color: '#ffffff',
                        fontVariantNumeric: 'tabular-nums',
                        textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                      }}
                    >
                      <span>تبرعاتي:</span>
                      <GoldCoinBadgeIcon />
                      <span>{myTribeDonations.toLocaleString('en-US')}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      {isCurrentLeader && (
                        <button
                          type="button"
                          disabled={isTribeActionPending}
                          onClick={handleDeleteCurrentTribe}
                          style={{
                            minWidth: '210px',
                            height: '64px',
                            padding: '0 20px',
                            borderRadius: '10px',
                            border: '2px solid #fca5a5',
                            background: 'linear-gradient(180deg, #7f1d1d 0%, #450a0a 100%)',
                            boxShadow: '0 6px 14px rgba(0,0,0,0.85)',
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '22px',
                            fontWeight: '900',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            cursor: isTribeActionPending ? 'wait' : 'pointer',
                            opacity: isTribeActionPending ? 0.7 : 1,
                            textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                          }}
                        >
                          <span>🗑️</span>
                          <span>حذف القبيلة</span>
                        </button>
                      )}

                      {/* Ornate Crimson-Red Gold-Framed Button: خروج من التحالف */}
                      <button
                        type="button"
                        disabled={isTribeActionPending}
                        onClick={() => handleToggleJoin(currentTribe)}
                        style={{
                          minWidth: '252px',
                          height: '64px',
                          padding: '0 24px',
                          borderRadius: '10px',
                          border: '2px solid #e7b952',
                          background: 'linear-gradient(180deg, #b91c1c 0%, #881313 55%, #5c0909 100%)',
                          boxShadow:
                            '0 6px 14px rgba(0,0,0,0.85), inset 0 2px 0 rgba(254, 202, 202, 0.35), inset 0 -3px 8px rgba(69, 10, 10, 0.8)',
                          color: '#ffffff',
                          fontFamily: 'inherit',
                          fontSize: '24px',
                          fontWeight: '900',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '10px',
                          cursor: isTribeActionPending ? 'wait' : 'pointer',
                          opacity: isTribeActionPending ? 0.7 : 1,
                          textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                        }}
                      >
                        <CrimsonLeaveAllianceIcon />
                        <span>خروج من التحالف</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Bottom Wide Carved Wood & Gold Back Button: عودة ← */}
              <button
                type="button"
                onClick={handleBackAction}
                style={{
                  width: '100%',
                  height: '90px',
                  padding: '0 24px',
                  borderRadius: '10px',
                  border: '2.5px solid #e7b952',
                  background:
                    'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 3px, transparent 3px, transparent 18px), linear-gradient(180deg, #8c5a2b 0%, #5c3716 55%, #3a200a 100%)',
                  boxShadow:
                    '0 8px 18px rgba(0,0,0,0.85), inset 0 2px 0 rgba(254, 240, 138, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  color: '#ffffff',
                  fontFamily: 'inherit',
                  fontSize: '33px',
                  fontWeight: '900',
                  textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                  boxSizing: 'border-box',
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: '29px', color: '#facc15', textShadow: '0 2px 4px rgba(0,0,0,0.9)' }}>▶</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span>عودة</span>
                  <span>←</span>
                </span>
                <span style={{ fontSize: '29px', color: '#facc15', textShadow: '0 2px 4px rgba(0,0,0,0.9)' }}>◀</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW 3: CREATE TRIBE (MATCHING REFERENCE SCREENSHOT) ===================== */}
        {screenMode === 'create' && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '18px',
              marginTop: '6px',
            }}
          >
            {/* Tribe Name Label (Right aligned in RTL) */}
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label
                htmlFor="create-tribe-name-input"
                style={{
                  display: 'block',
                  textAlign: 'right',
                  fontSize: '26px',
                  fontWeight: '900',
                  color: '#e6cb93',
                  textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                }}
              >
                اسم القبيلة
              </label>

              {/* Ornate Dark-Stone Input Bar */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '82px',
                  background: 'linear-gradient(180deg, #322f2a 0%, #24211d 55%, #191613 100%)',
                  border: '2.5px solid #8a6c44',
                  borderRadius: '6px',
                  boxShadow:
                    '0 8px 18px rgba(0,0,0,0.75), inset 0 2px 0 rgba(235, 204, 145, 0.25), inset 0 -4px 10px rgba(0,0,0,0.65)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxSizing: 'border-box',
                }}
              >
                {/* Left & Right Ornate Diamond Cap Ornaments */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: '-9px',
                    top: '50%',
                    transform: 'translateY(-50%) rotate(45deg)',
                    width: '16px',
                    height: '16px',
                    background: '#3d2f1e',
                    border: '2px solid #9e7c4d',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-9px',
                    top: '50%',
                    transform: 'translateY(-50%) rotate(45deg)',
                    width: '16px',
                    height: '16px',
                    background: '#3d2f1e',
                    border: '2px solid #9e7c4d',
                  }}
                />
                <input
                  id="create-tribe-name-input"
                  type="text"
                  maxLength={50}
                  placeholder="اكتب اسم القبيلة"
                  value={newTribeNameInput}
                  onChange={(e) => setNewTribeNameInput(e.target.value)}
                  className="placeholder:text-[#a89d8a] placeholder:opacity-100"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleCreateNewTribe();
                    }
                  }}
                  style={{
                    width: '100%',
                    height: '100%',
                    padding: '0 26px',
                    border: 'none',
                    background: 'transparent',
                    color: '#f8ecd2',
                    fontFamily: 'inherit',
                    fontSize: '26px',
                    fontWeight: '800',
                    textAlign: 'center',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Tribe Emblem Section */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
                marginTop: '4px',
              }}
            >
              <div
                style={{
                  width: '100%',
                  textAlign: 'right',
                  fontSize: '26px',
                  fontWeight: '900',
                  color: '#e6cb93',
                  textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                }}
              >
                شعار القبيلة
              </div>

              <TribeEmblemCrest emblem={newTribeEmblemInput} size={140} />

              {/* Blue Metallic Beveled "تغيير" Button */}
              <button
                type="button"
                onClick={() => setShowEmblemPicker((prev) => !prev)}
                style={{
                  position: 'relative',
                  minWidth: '210px',
                  height: '56px',
                  padding: '0 28px',
                  borderRadius: '10px',
                  border: '2.5px solid #9b7a4b',
                  background:
                    'linear-gradient(180deg, #3c6d94 0%, #1e4464 52%, #11293f 100%)',
                  boxShadow:
                    '0 6px 14px rgba(0,0,0,0.75), inset 0 2px 0 rgba(165, 224, 255, 0.45), inset 0 -3px 8px rgba(0,0,0,0.6)',
                  color: '#f3efe4',
                  fontFamily: 'inherit',
                  fontSize: '24px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {/* Left & Right Glowing Cyan Diamond Rivets */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: '-8px',
                    top: '50%',
                    transform: 'translateY(-50%) rotate(45deg)',
                    width: '14px',
                    height: '14px',
                    background: '#38bdf8',
                    border: '2px solid #9b7a4b',
                    boxShadow: '0 0 8px rgba(56, 189, 248, 0.85)',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-8px',
                    top: '50%',
                    transform: 'translateY(-50%) rotate(45deg)',
                    width: '14px',
                    height: '14px',
                    background: '#38bdf8',
                    border: '2px solid #9b7a4b',
                    boxShadow: '0 0 8px rgba(56, 189, 248, 0.85)',
                  }}
                />
                <span>تغيير</span>
              </button>

              {/* Selectable Crest Picker Drawer */}
              {showEmblemPicker && (
                <div
                  style={{
                    width: '100%',
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'rgba(18, 16, 14, 0.94)',
                    border: '2px solid #9b7a4b',
                    boxShadow: '0 12px 26px rgba(0,0,0,0.8)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: '10px',
                    boxSizing: 'border-box',
                  }}
                >
                  {TRIBE_EMBLEM_OPTIONS.map((opt) => {
                    const isSelected = newTribeEmblemInput === opt.id;
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => {
                          setNewTribeEmblemInput(opt.id);
                          setShowEmblemPicker(false);
                        }}
                        style={{
                          padding: '8px 4px',
                          borderRadius: '10px',
                          border: isSelected ? '2px solid #facc15' : '1.5px solid #57452e',
                          background: isSelected
                            ? 'linear-gradient(180deg, rgba(161, 98, 7, 0.45) 0%, rgba(69, 39, 8, 0.7) 100%)'
                            : 'rgba(32, 27, 22, 0.9)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                          color: '#f5e4bd',
                          fontFamily: 'inherit',
                        }}
                      >
                        <TribeEmblemCrest emblem={opt.id} size={64} />
                        <span style={{ fontSize: '16px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Primary Green Button: إنشاء + 10M Gold Cost */}
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={handleCreateNewTribe}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '96px',
                  padding: '0 26px',
                  borderRadius: '12px',
                  border: '3px solid #d0a85b',
                  background:
                    'radial-gradient(ellipse at 50% 25%, rgba(145, 245, 95, 0.28) 0%, transparent 68%), linear-gradient(180deg, #439b31 0%, #246c19 52%, #13440b 100%)',
                  boxShadow:
                    '0 10px 22px rgba(0, 0, 0, 0.75), 0 0 18px rgba(234, 179, 8, 0.22), inset 0 2px 0 rgba(246, 232, 180, 0.75), inset 0 -4px 10px rgba(0, 35, 0, 0.65)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                }}
              >
                {/* Left & Right Ornamental Gold Corner Chevrons */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: '-10px',
                    top: '50%',
                    transform: 'translateY(-50%) rotate(45deg)',
                    width: '18px',
                    height: '18px',
                    background: 'linear-gradient(135deg, #fde68a 0%, #926623 100%)',
                    border: '2.5px solid #6b4914',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.8)',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-10px',
                    top: '50%',
                    transform: 'translateY(-50%) rotate(45deg)',
                    width: '18px',
                    height: '18px',
                    background: 'linear-gradient(135deg, #fde68a 0%, #926623 100%)',
                    border: '2.5px solid #6b4914',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.8)',
                  }}
                />
                <span
                  style={{
                    fontFamily: 'inherit',
                    fontSize: '36px',
                    fontWeight: '900',
                    color: '#f8efd4',
                    textShadow: '0 3px 6px rgba(0, 0, 0, 0.9)',
                  }}
                >
                  {isTribeActionPending ? '⏳ جاري الإنشاء...' : 'إنشاء'}
                </span>
              </button>

              {/* Clean Gold Cost Info Line */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  fontSize: '20px',
                  fontWeight: '800',
                  color: gold >= CREATE_TRIBE_COST ? '#f2d382' : '#fca5a5',
                  textShadow: '0 2px 5px rgba(0,0,0,0.9)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <GoldCoinBadgeIcon />
                <span>تكلفة الإنشاء: 10,000,000 ذهب</span>
                <span style={{ opacity: 0.7 }}>•</span>
                <span style={{ color: gold >= CREATE_TRIBE_COST ? '#86efac' : '#f87171' }}>
                  رصيدك: {gold.toLocaleString('en-US')}
                </span>
              </div>
            </div>

            {/* Bottom Dark-Wood/Stone Back Button: عودة ← */}
            <button
              type="button"
              onClick={() => {
                setShowEmblemPicker(false);
                handleBackAction();
              }}
              style={{
                position: 'relative',
                width: '100%',
                height: '80px',
                marginTop: '4px',
                borderRadius: '10px',
                border: '2.5px solid #7f7467',
                background: 'linear-gradient(180deg, #433b35 0%, #2a2420 55%, #1b1714 100%)',
                boxShadow:
                  '0 8px 18px rgba(0, 0, 0, 0.78), inset 0 2px 0 rgba(235, 224, 205, 0.25), inset 0 -3px 8px rgba(0,0,0,0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                cursor: 'pointer',
                color: '#f2e6cf',
                fontFamily: 'inherit',
                fontSize: '28px',
                fontWeight: '900',
                textShadow: '0 2px 5px rgba(0,0,0,0.9)',
              }}
            >
              <span>عودة</span>
              <span>←</span>
            </button>
          </div>
        )}

        {/* ===================== VIEW 5: TRIBE INVITATIONS ===================== */}
        {screenMode === 'invitations' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
            <div
              style={{
                width: '100%',
                padding: '20px 18px',
                background: 'linear-gradient(180deg, #ecd8b4 0%, #cfa971 100%)',
                borderRadius: '10px',
                border: '2.5px solid #967245',
                textAlign: 'center',
                color: '#2b1c0c',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                <EnvelopeInviteIcon />
              </div>
              <p style={{ margin: '0 0 6px 0', fontSize: '25px', fontWeight: '900' }}>
                لديك {invitationsCount} رسائل دعوة
              </p>
              <p style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: '#4c3217' }}>
                {invitationsCount > 0
                  ? 'يمكنك قبول الدعوة للانضمام أو رفضها مباشرة من هنا:'
                  : 'عندما يدعوك أحد القادة أو الأعضاء للانضمام إلى قبيلته ستظهر الرسائل هنا.'}
              </p>
            </div>

            {incomingTribeInvitations
              .filter((inv) => inv.status === 'PENDING')
              .map((inv) => (
                <div
                  key={inv.id}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '16px 18px',
                    borderRadius: '12px',
                    background: 'linear-gradient(180deg, #1b2d4a 0%, #0d1a2e 100%)',
                    border: '2px solid #38bdf8',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ fontSize: '36px', lineHeight: 1 }}>{inv.tribeEmblem || '🛡️'}</span>
                      <div>
                        <div style={{ fontSize: '22px', fontWeight: '900', color: '#ffffff' }}>
                          قبيلة [{inv.tribeName}] <span style={{ fontSize: '16px', color: '#fbbf24' }}>(مستوى {inv.tribeLevel || 1})</span>
                        </div>
                        <div style={{ fontSize: '18px', fontWeight: '700', color: '#bae6fd', marginTop: '3px' }}>
                          📩 دعوة من القبطان @{inv.inviterName}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => onDeclineTribeInvite?.(inv)}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '10px',
                        border: '2px solid #fca5a5',
                        background: 'linear-gradient(180deg, #b91c1c 0%, #7f1d1d 100%)',
                        color: '#ffffff',
                        fontFamily: 'inherit',
                        fontSize: '19px',
                        fontWeight: '900',
                        cursor: 'pointer',
                      }}
                    >
                      ❌ رفض
                    </button>
                    <button
                      type="button"
                      onClick={() => onAcceptTribeInvite?.(inv)}
                      style={{
                        padding: '10px 22px',
                        borderRadius: '10px',
                        border: '2px solid #86efac',
                        background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                        color: '#ffffff',
                        fontFamily: 'inherit',
                        fontSize: '19px',
                        fontWeight: '900',
                        cursor: 'pointer',
                      }}
                    >
                      ✅ قبول الدعوة
                    </button>
                  </div>
                </div>
              ))}

            <button
              type="button"
              onClick={handleBackAction}
              style={{
                width: '100%',
                height: '80px',
                borderRadius: '10px',
                border: '2.5px solid #8c6d45',
                background: 'linear-gradient(180deg, #432e20 0%, #2b1d14 55%, #1d120b 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                cursor: 'pointer',
                color: '#f2e0be',
                fontFamily: 'inherit',
                fontSize: '28px',
                fontWeight: '900',
              }}
            >
              <span>عودة</span>
              <span>←</span>
            </button>
          </div>
        )}

        {/* ===================== VIEW 6: DONATIONS ===================== */}
        {screenMode === 'donations' && currentTribe && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                background: 'linear-gradient(180deg, #1e2430 0%, #12161f 100%)',
                border: '2.5px solid #967245',
                borderRadius: '14px',
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '22px', fontWeight: '800', color: '#bae6fd' }}>
                  قوة القبيلة الحالية: {currentTribePower.toLocaleString('en-US')} / {currentTribeTarget.toLocaleString('en-US')} (المستوى {currentTribeLevel})
                </span>
                <span style={{ fontSize: '22px', fontWeight: '900', color: '#fde047', fontVariantNumeric: 'tabular-nums' }}>
                  🪙 تبرعات القبيلة: {currentTribeDonations.toLocaleString('en-US')} نقطة
                </span>
                <span style={{ fontSize: '22px', fontWeight: '900', color: '#86efac' }}>
                  كل ١ ذهب = +١ نقطة لتبرعات القبيلة
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '24px', fontWeight: '800', color: '#f2d382' }}>رصيدك من الذهب:</span>
                <span style={{ fontSize: '29px', fontWeight: '900', color: '#ffffff' }}>{gold.toLocaleString('en-US')} 🪙</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center', width: '100%', padding: '8px 0' }}>
                <div style={{ fontSize: '22px', fontWeight: '800', color: '#f2d382', textAlign: 'center', lineHeight: 1.5 }}>
                  كل عضو يمكنه التبرع للقبيلة مرة واحدة كل 24 ساعة بـ 50 نقطة (50 ذهب) فقط
                </div>
                {(() => {
                  const lastDonate = getMyTribeGoldDonateAt(currentTribe);
                  const now = donationClockNow || Date.now();
                  const twentyFourHours = 24 * 60 * 60 * 1000;
                  const inCooldown = lastDonate > 0 && now - lastDonate < twentyFourHours;
                  const remainingMs = Math.max(0, twentyFourHours - (now - lastDonate));
                  const totalRemainingMins = Math.max(1, Math.ceil(remainingMs / (1000 * 60)));
                  const remainingHours = Math.floor(totalRemainingMins / 60);
                  const remainingMinutes = totalRemainingMins % 60;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', maxWidth: '410px', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleRealDonate(50)}
                        disabled={inCooldown}
                        style={{
                          width: '100%',
                          padding: '15px 20px',
                          borderRadius: '12px',
                          border: inCooldown ? '2px solid #64748b' : '2px solid #86efac',
                          background: inCooldown ? 'linear-gradient(180deg, #334155 100%, #1e293b 100%)' : 'linear-gradient(180deg, #54bf36 100%, #195f0f 100%)',
                          color: inCooldown ? '#94a3b8' : '#ffffff',
                          fontFamily: 'inherit',
                          fontSize: '24px',
                          fontWeight: '900',
                          cursor: inCooldown ? 'not-allowed' : 'pointer',
                          boxShadow: inCooldown ? 'none' : '0 4px 12px rgba(84, 191, 54, 0.3)',
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <span>{inCooldown ? '🔒 التبرع مقفل مؤقتاً' : '🪙 تبرع بـ 50 ذهب (+50 نقطة لتبرعات القبيلة)'}</span>
                      </button>
                      {inCooldown && (
                        <div style={{ fontSize: '19px', fontWeight: '800', color: '#f87171', textAlign: 'center' }}>
                          ⏳ متاح التبرع مرة أخرى بعد: {remainingHours > 0 ? `${remainingHours} ساعة` : ''}{remainingHours > 0 && remainingMinutes > 0 ? ' و ' : ''}{remainingMinutes > 0 ? `${remainingMinutes} دقيقة` : ''}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div
              style={{
                background: 'linear-gradient(180deg, #1e2430 0%, #12161f 100%)',
                border: '2px solid #7f613b',
                borderRadius: '14px',
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '24px', fontWeight: '900', color: '#f2d382' }}>
                المتبرعون في القبيلة ({toArabicDigits(realTribeDonors.length)})
              </div>
              {realTribeDonors.slice(0, 10).map((donor, idx) => (
                <div
                  key={donor.id || idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '22px',
                    fontWeight: '700',
                    borderBottom: '1px solid rgba(255,255,255,0.1)',
                    paddingBottom: '8px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span>#{toArabicDigits(idx + 1)}</span>
                    {donor.avatar && (donor.avatar.startsWith('data:image') || donor.avatar.startsWith('/') || donor.avatar.startsWith('http')) ? (
                      <img src={donor.avatar} alt={donor.name} referrerPolicy="no-referrer" style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: '24px' }}>{donor.avatar}</span>
                    )}
                    <span>@{donor.name}</span>
                  </span>
                  <span style={{ color: '#fef08a', fontWeight: '900' }}>
                    {donor.points.toLocaleString('en-US')} نقطة
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleBackAction}
              style={{
                width: '100%',
                height: '88px',
                borderRadius: '10px',
                border: '2.5px solid #8c6d45',
                background: 'linear-gradient(180deg, #432e20 0%, #2b1d14 55%, #1d120b 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                cursor: 'pointer',
                color: '#f2e0be',
                fontFamily: 'inherit',
                fontSize: '31px',
                fontWeight: '900',
              }}
            >
              <span>عودة</span>
              <span>←</span>
            </button>
          </div>
        )}

        {/* ===================== VIEW 7: LEVELS ===================== */}
        {screenMode === 'levels' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Current Tribe Status Summary Banner */}
            <div
              style={{
                background: 'linear-gradient(180deg, #ecd8b4 0%, #cfa971 100%)',
                border: '2.5px solid #967245',
                borderRadius: '12px',
                padding: '14px 18px',
                color: '#2b1c0c',
                fontSize: '23px',
                fontWeight: '900',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div>
                المستوى الحالي: {currentTribeLevel} • قوة القبيلة: {currentTribePower.toLocaleString('en-US')} / {currentTribeTarget.toLocaleString('en-US')}
              </div>
              <div style={{ fontSize: '20px', color: '#4c3217' }}>
                سعة الأعضاء الحالية: {currentTribeMembersCount} / {currentTribeMaxMembers} أعضاء
              </div>
            </div>

            <input
              type="text"
              placeholder="ابحث عن مستوى..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '14px 18px',
                borderRadius: '12px',
                border: '2px solid #8a6b41',
                background: '#0f141e',
                color: '#ffffff',
                fontFamily: 'inherit',
                fontSize: '23px',
                fontWeight: '700',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />

            {/* Exact 5-Level Progression Table Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredLevels.map((lvl) => {
                const isExpanded = !!expandedLevels[lvl.level];
                const isCurrentLevel = currentTribeLevel === lvl.level;
                const isCompleted = currentTribePower >= lvl.points;
                return (
                  <div
                    key={lvl.level}
                    onClick={() => toggleLevelExpand(lvl.level)}
                    style={{
                      background: isCurrentLevel
                        ? 'linear-gradient(180deg, #1d3557 0%, #0f1e36 100%)'
                        : 'linear-gradient(180deg, #1d2430 0%, #11161f 100%)',
                      border: isCurrentLevel
                        ? '2.5px solid #facc15'
                        : isCompleted
                        ? '2px solid #4ade80'
                        : '2px solid #7f613b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '33px' }}>{lvl.icon}</span>
                        <div>
                          <div style={{ fontSize: '25px', fontWeight: '900', color: '#f2d382' }}>
                            {lvl.name} {isCurrentLevel ? '• (المستوى الحالي)' : isCompleted ? '✓' : ''}
                          </div>
                          <div style={{ fontSize: '21px', color: '#7dd3fc', fontWeight: '800' }}>
                            الأعضاء {lvl.maxMembers}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '26px', fontWeight: '900', color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
                          {lvl.points.toLocaleString('en-US')}
                        </div>
                        <div style={{ fontSize: '18px', color: isCompleted ? '#86efac' : '#cbd5e1', fontWeight: '800' }}>
                          نقطة قوة القبيلة
                        </div>
                      </div>
                    </div>
                    {isExpanded && (
                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '8px', fontSize: '20px', color: '#f1f5f9', lineHeight: 1.55 }}>
                        {lvl.bonusDesc}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* How Tribe Points Are Calculated Card */}
            <div
              style={{
                background: 'linear-gradient(180deg, #162238 0%, #0b1322 100%)',
                border: '2px solid #e7b952',
                borderRadius: '12px',
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '26px', fontWeight: '900', color: '#fde047' }}>
                يتم احتساب نقاط القبيلة
              </div>
              {TRIBE_POINT_SOURCES.map((src) => (
                <div
                  key={src.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.78)',
                    border: '1.5px solid rgba(231, 185, 82, 0.45)',
                  }}
                >
                  <span style={{ fontSize: '26px', lineHeight: 1.2 }}>{src.icon}</span>
                  <div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#ffffff' }}>
                      {src.order} {src.title}
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: '#cbd5e1', marginTop: '3px' }}>
                      {src.subtitle}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleBackAction}
              style={{
                width: '100%',
                height: '88px',
                borderRadius: '10px',
                border: '2.5px solid #8c6d45',
                background: 'linear-gradient(180deg, #432e20 0%, #2b1d14 55%, #1d120b 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                cursor: 'pointer',
                color: '#f2e0be',
                fontFamily: 'inherit',
                fontSize: '31px',
                fontWeight: '900',
              }}
            >
              <span>عودة</span>
              <span>←</span>
            </button>
          </div>
        )}
      </div>

      {showMonsterGiftsModal && (() => {
        const soloGiftItems = [
          { key: 'atomicBomb', label: 'قنبلة الموت الأسود', qty: 2, icon: WEAPON_ATOMIC_BOMB_ICON, accent: '#f87171' },
          { key: 'adBomb', label: 'رسالة التفجير', qty: 2, icon: WEAPON_MEDIA_BOMB_ICON, accent: '#4ade80' },
          { key: 'fixer_epic', label: 'مصلح يصلح كل السفن', qty: 3, icon: FIXER_LEGENDARY_ICON, accent: '#facc15' },
          { key: 'fixer_lg', label: 'مصلح كبير', qty: 2, icon: FIXER_LARGE_ICON, accent: '#38bdf8' },
          { key: 'luck', label: 'حظ', qty: 2, icon: LUCK_PIRATE_ICON, accent: '#a7f3d0' },
        ];
        const coopGiftItems = [
          { key: 'atomicBomb', label: 'قنبلة الموت الأسود', qty: 1, icon: WEAPON_ATOMIC_BOMB_ICON, accent: '#f87171' },
          { key: 'adBomb', label: 'رسالة التفجير', qty: 1, icon: WEAPON_MEDIA_BOMB_ICON, accent: '#4ade80' },
          { key: 'fixer_epic', label: 'مصلح يصلح كل السفن', qty: 1, icon: FIXER_LEGENDARY_ICON, accent: '#facc15' },
          { key: 'fixer_lg', label: 'مصلح كبير', qty: 1, icon: FIXER_LARGE_ICON, accent: '#38bdf8' },
          { key: 'luck', label: 'حظ', qty: 1, icon: LUCK_PIRATE_ICON, accent: '#a7f3d0' },
        ];
        const renderGiftCards = (items: typeof soloGiftItems) => (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '10px',
            }}
          >
            {items.map((item) => (
              <div
                key={item.key}
                style={{
                  padding: '12px 8px',
                  borderRadius: '14px',
                  background: 'rgba(15, 35, 68, 0.96)',
                  border: `2.5px solid ${item.accent}`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '7px',
                  boxShadow: '0 8px 18px rgba(0,0,0,0.65)',
                  textAlign: 'center',
                }}
              >
                <img
                  src={item.icon}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  style={{
                    width: '54px',
                    height: '54px',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.85))',
                  }}
                />
                <div
                  style={{
                    fontSize: '15px',
                    fontWeight: '900',
                    color: '#ffffff',
                    lineHeight: 1.25,
                    textShadow: '0 2px 4px rgba(0,0,0,0.9)',
                  }}
                >
                  {item.label}
                </div>
                <div
                  style={{
                    fontSize: '17px',
                    fontWeight: '900',
                    color: item.accent,
                    background: 'rgba(0, 0, 0, 0.65)',
                    borderRadius: '999px',
                    padding: '2px 14px',
                    border: `1.5px solid ${item.accent}66`,
                    direction: 'ltr',
                  }}
                >
                  {item.qty}×
                </div>
              </div>
            ))}
          </div>
        );

        const isSingleTierView = monsterGiftState.status === 'ready' || monsterGiftState.status === 'claimed';
        const activeItems = monsterGiftState.rewardMode === 'coop' ? coopGiftItems : soloGiftItems;

        return (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setShowMonsterGiftsModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10050,
              background: 'rgba(2, 8, 23, 0.86)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '14px',
              overflowY: 'auto',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '580px',
                maxHeight: '92dvh',
                overflowY: 'auto',
                borderRadius: '16px',
                border: '3px solid #eab308',
                background: 'linear-gradient(180deg, #0b234d 0%, #061533 60%, #030b1d 100%)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.9), 0 0 28px rgba(234, 179, 8, 0.35)',
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                color: '#f8fafc',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <MonsterGiftChestIcon size={52} unlocked={monsterGiftState.status === 'ready'} />
                  <div>
                    <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '900', color: '#fef08a' }}>
                      هدايا بعد مهاجمة الوحش
                    </h2>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: '#cbd5e1', marginTop: '2px' }}>
                      لا يُضاف أي ذهب أو جواهر • المكافآت أسلحة وطاقم صيانة وحظ فقط
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setShowMonsterGiftsModal(false)}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    border: '1.5px solid #64748b',
                    background: '#0f2447',
                    color: '#f8fafc',
                    fontSize: '20px',
                    fontWeight: '900',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border:
                    monsterGiftState.status === 'ready'
                      ? '1.5px solid #22c55e'
                      : monsterGiftState.status === 'pending_defeat'
                      ? '1.5px solid #eab308'
                      : monsterGiftState.status === 'claimed'
                      ? '1.5px solid #38bdf8'
                      : '1.5px solid #f59e0b',
                  background:
                    monsterGiftState.status === 'ready'
                      ? 'rgba(20, 83, 45, 0.45)'
                      : monsterGiftState.status === 'pending_defeat'
                      ? 'rgba(113, 63, 18, 0.45)'
                      : monsterGiftState.status === 'claimed'
                      ? 'rgba(12, 74, 110, 0.45)'
                      : 'rgba(120, 53, 15, 0.45)',
                  fontSize: '17px',
                  fontWeight: '800',
                  color:
                    monsterGiftState.status === 'ready'
                      ? '#86efac'
                      : monsterGiftState.status === 'pending_defeat'
                      ? '#fef08a'
                      : monsterGiftState.status === 'claimed'
                      ? '#bae6fd'
                      : '#fde68a',
                  textAlign: 'center',
                }}
              >
                {monsterGiftState.status === 'ready'
                  ? monsterGiftState.rewardMode === 'coop'
                    ? '🤝 تم القضاء على الوحش بمشاركة الأعضاء! يمكنك الآن استلام هداياك.'
                    : '🏆 قضيت على الوحش بمفردك! يمكنك الآن استلام هداياك.'
                  : monsterGiftState.status === 'pending_defeat'
                  ? '⚔️ لقد هاجمت الوحش في هذه الجولة! ستُفتح الهدايا فور القضاء على الوحش (بمفردك أو بمشاركة الأعضاء).'
                  : monsterGiftState.status === 'claimed'
                  ? monsterGiftState.rewardMode === 'coop'
                    ? '✓ تم استلام هدايا المشاركة لهذه الجولة بنجاح.'
                    : '✓ تم استلام هدايا القضاء المنفرد لهذه الجولة بنجاح.'
                  : '🔒 متاح فقط للأعضاء الذين هاجموا وحش القبيلة (العضو الذي لم يهاجم الوحش لا يحصل على هدايا).'}
              </div>

              {isSingleTierView ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: '18px', fontWeight: '900', color: monsterGiftState.rewardMode === 'coop' ? '#86efac' : '#fde047' }}>
                    {monsterGiftState.rewardMode === 'coop'
                      ? '🤝 الهدايا عند القضاء عليه بمشاركة الأعضاء:'
                      : '🏆 الهدايا عند القضاء على الوحش بمفردي:'}
                  </div>
                  {renderGiftCards(activeItems)}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '18px', fontWeight: '900', color: '#fde047' }}>
                      🏆 الهدايا عند القضاء على الوحش بمفردي:
                    </div>
                    {renderGiftCards(soloGiftItems)}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '18px', fontWeight: '900', color: '#86efac' }}>
                      🤝 الهدايا عند القضاء عليه بمشاركة الأعضاء:
                    </div>
                    {renderGiftCards(coopGiftItems)}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '2px' }}>
                {monsterGiftState.status === 'ready' ? (
                  <button
                    type="button"
                    disabled={isClaimingMonsterGift}
                    onClick={handleClaimMonsterGifts}
                    style={{
                      flex: 1,
                      height: '54px',
                      borderRadius: '10px',
                      border: '2px solid #fde047',
                      background: 'linear-gradient(180deg, #16a34a 0%, #15803d 55%, #14532d 100%)',
                      color: '#ffffff',
                      fontFamily: 'inherit',
                      fontSize: '22px',
                      fontWeight: '900',
                      cursor: isClaimingMonsterGift ? 'wait' : 'pointer',
                      boxShadow: '0 6px 16px rgba(22, 163, 74, 0.45)',
                    }}
                  >
                    {isClaimingMonsterGift ? 'جاري الاستلام...' : '🎁 استلام الهدايا الآن'}
                  </button>
                ) : monsterGiftState.status === 'locked' || monsterGiftState.status === 'pending_defeat' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMonsterGiftsModal(false);
                      setManageTab('monster');
                    }}
                    style={{
                      flex: 1,
                      height: '54px',
                      borderRadius: '10px',
                      border: '2px solid #facc15',
                      background: 'linear-gradient(180deg, #9a6510 0%, #6b4208 55%, #472a04 100%)',
                      color: '#fef08a',
                      fontFamily: 'inherit',
                      fontSize: '21px',
                      fontWeight: '900',
                      cursor: 'pointer',
                    }}
                  >
                    ⚔️ الذهاب لمهاجمة وحش القبيلة
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMonsterGiftsModal(false)}
                    style={{
                      flex: 1,
                      height: '52px',
                      borderRadius: '10px',
                      border: '2px solid #60a5fa',
                      background: 'linear-gradient(180deg, #1e3a8a 0%, #172554 100%)',
                      color: '#e0f2fe',
                      fontFamily: 'inherit',
                      fontSize: '21px',
                      fontWeight: '900',
                      cursor: 'pointer',
                    }}
                  >
                    حسناً
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Member Click Options Modal (زيارة الميناء / ترقية إلى قائد / طرد العضو) */}
      {selectedMemberActionTarget && (() => {
        const myUid = String(currentUser?.uid || currentUser?.id || '').trim();
        const isSelfTarget = Boolean(myUid && String(selectedMemberActionTarget.id).trim() === myUid);
        const canPromote = isCurrentLeader && !isSelfTarget && !selectedMemberActionTarget.isLeader;
        const canKick = isCurrentLeader && !isSelfTarget && !selectedMemberActionTarget.isLeader;

        return (
          <div
            dir="rtl"
            onClick={() => {
              if (isMemberActionSubmitting) return;
              setSelectedMemberActionTarget(null);
              setPendingMemberConfirm(null);
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10050,
              background: 'rgba(0, 0, 0, 0.85)',
              backdropFilter: 'blur(5px)',
              WebkitBackdropFilter: 'blur(5px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '18px',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 'min(540px, 95vw)',
                maxHeight: '90vh',
                overflowY: 'auto',
                borderRadius: '24px',
                border: '3px solid #facc15',
                background: 'linear-gradient(180deg, #2d1f12 0%, #160f08 100%)',
                boxShadow:
                  '0 28px 65px rgba(0, 0, 0, 0.94), 0 0 38px rgba(250, 204, 21, 0.25), inset 0 1px 0 rgba(254, 240, 138, 0.35)',
                padding: '26px 24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
                color: '#fef3c7',
              }}
            >
              {/* Header with avatar and member details */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  padding: '14px 16px',
                  borderRadius: '16px',
                  background: 'rgba(0, 0, 0, 0.38)',
                  border: '1.5px solid rgba(250, 204, 21, 0.45)',
                }}
              >
                <SpikedMemberAvatarFrame
                  avatar={selectedMemberActionTarget.avatar}
                  photoURL={selectedMemberActionTarget.photoURL}
                  name={selectedMemberActionTarget.name}
                />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '28px',
                        fontWeight: '900',
                        color: '#fef08a',
                        textShadow: '0 2px 6px rgba(0, 0, 0, 0.9)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {selectedMemberActionTarget.name}
                    </span>
                    {selectedMemberActionTarget.isLeader && <RoyalLeaderCrownIcon />}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: '#f1f5f9' }}>
                    {selectedMemberActionTarget.isLeader ? '👑 قائد القبيلة' : '⚔️ عضو في القبيلة'}
                    {isSelfTarget ? ' (أنت)' : ''}
                  </div>
                  <div style={{ fontSize: '19px', fontWeight: '900', color: '#7dd3fc', fontVariantNumeric: 'tabular-nums' }}>
                    🪙 التبرعات والنقاط: {selectedMemberActionTarget.donations.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button
                  type="button"
                  disabled={isMemberActionSubmitting}
                  onClick={handleVisitSelectedMember}
                  style={{
                    width: '100%',
                    height: '62px',
                    borderRadius: '14px',
                    border: '2.5px solid #38bdf8',
                    background: 'linear-gradient(180deg, #0284c7 0%, #0369a1 60%, #0c4a6e 100%)',
                    color: '#ffffff',
                    fontFamily: 'inherit',
                    fontSize: '22px',
                    fontWeight: '900',
                    cursor: isMemberActionSubmitting ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '12px',
                    boxShadow: '0 6px 16px rgba(2, 132, 199, 0.42)',
                  }}
                >
                  <span>⚓</span>
                  <span>زيارة الميناء</span>
                </button>

                <button
                  type="button"
                  disabled={isMemberActionSubmitting}
                  onClick={() => {
                    if (!isCurrentLeader) {
                      showToast?.('⛔ قائد القبيلة فقط يمكنه ترقية عضو إلى قائد!', 'error');
                      return;
                    }
                    if (isSelfTarget || selectedMemberActionTarget.isLeader) {
                      showToast?.('ℹ️ هذا العضو هو قائد القبيلة بالفعل.', 'info');
                      return;
                    }
                    setPendingMemberConfirm((prev) => (prev === 'promote' ? null : 'promote'));
                  }}
                  style={{
                    width: '100%',
                    height: '62px',
                    borderRadius: '14px',
                    border: `2.5px solid ${canPromote ? '#facc15' : 'rgba(212, 175, 55, 0.45)'}`,
                    background: canPromote
                      ? 'linear-gradient(180deg, #d97706 0%, #b45309 60%, #78350f 100%)'
                      : 'rgba(68, 53, 35, 0.6)',
                    color: canPromote ? '#ffffff' : '#e7e5e4',
                    fontFamily: 'inherit',
                    fontSize: '22px',
                    fontWeight: '900',
                    cursor: isMemberActionSubmitting ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '12px',
                    opacity: canPromote ? 1 : 0.85,
                    boxShadow: canPromote ? '0 6px 16px rgba(217, 119, 6, 0.38)' : 'none',
                  }}
                >
                  <span>👑</span>
                  <span>ترقية إلى قائد</span>
                </button>

                {pendingMemberConfirm === 'promote' && canPromote && (
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '14px',
                      border: '2px solid #facc15',
                      background: 'rgba(120, 53, 15, 0.55)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ fontSize: '18px', fontWeight: '900', color: '#fef08a', textAlign: 'center', lineHeight: 1.5 }}>
                      هل أنت متأكد من ترقية ({selectedMemberActionTarget.name}) إلى قائد القبيلة؟ ستنتقل القيادة إليه.
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={handlePromoteMemberToLeader}
                        style={{
                          flex: 1,
                          height: '50px',
                          borderRadius: '10px',
                          border: '2px solid #fde047',
                          background: 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)',
                          color: '#ffffff',
                          fontFamily: 'inherit',
                          fontSize: '19px',
                          fontWeight: '900',
                          cursor: isMemberActionSubmitting ? 'wait' : 'pointer',
                        }}
                      >
                        {isMemberActionSubmitting ? 'جاري التنفيذ...' : 'تأكيد الترقية'}
                      </button>
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={() => setPendingMemberConfirm(null)}
                        style={{
                          flex: 1,
                          height: '50px',
                          borderRadius: '10px',
                          border: '2px solid #94a3b8',
                          background: 'rgba(30, 41, 59, 0.9)',
                          color: '#f1f5f9',
                          fontFamily: 'inherit',
                          fontSize: '19px',
                          fontWeight: '900',
                          cursor: 'pointer',
                        }}
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isMemberActionSubmitting}
                  onClick={() => {
                    if (!isCurrentLeader) {
                      showToast?.('⛔ قائد القبيلة فقط يمكنه طرد الأعضاء!', 'error');
                      return;
                    }
                    if (isSelfTarget || selectedMemberActionTarget.isLeader) {
                      showToast?.('⚠️ لا يمكن طرد قائد القبيلة!', 'info');
                      return;
                    }
                    setPendingMemberConfirm((prev) => (prev === 'kick' ? null : 'kick'));
                  }}
                  style={{
                    width: '100%',
                    height: '62px',
                    borderRadius: '14px',
                    border: `2.5px solid ${canKick ? '#f87171' : 'rgba(239, 68, 68, 0.45)'}`,
                    background: canKick
                      ? 'linear-gradient(180deg, #dc2626 0%, #b91c1c 60%, #7f1d1d 100%)'
                      : 'rgba(69, 26, 26, 0.58)',
                    color: canKick ? '#ffffff' : '#e7e5e4',
                    fontFamily: 'inherit',
                    fontSize: '22px',
                    fontWeight: '900',
                    cursor: isMemberActionSubmitting ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '12px',
                    opacity: canKick ? 1 : 0.85,
                    boxShadow: canKick ? '0 6px 16px rgba(220, 38, 38, 0.4)' : 'none',
                  }}
                >
                  <span>🚫</span>
                  <span>طرد العضو</span>
                </button>

                {pendingMemberConfirm === 'kick' && canKick && (
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '14px',
                      border: '2px solid #f87171',
                      background: 'rgba(127, 29, 29, 0.58)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ fontSize: '18px', fontWeight: '900', color: '#fee2e2', textAlign: 'center', lineHeight: 1.5 }}>
                      هل أنت متأكد من طرد ({selectedMemberActionTarget.name}) من القبيلة؟
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={handleKickTribeMember}
                        style={{
                          flex: 1,
                          height: '50px',
                          borderRadius: '10px',
                          border: '2px solid #fca5a5',
                          background: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
                          color: '#ffffff',
                          fontFamily: 'inherit',
                          fontSize: '19px',
                          fontWeight: '900',
                          cursor: isMemberActionSubmitting ? 'wait' : 'pointer',
                        }}
                      >
                        {isMemberActionSubmitting ? 'جاري الطرد...' : 'تأكيد الطرد'}
                      </button>
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={() => setPendingMemberConfirm(null)}
                        style={{
                          flex: 1,
                          height: '50px',
                          borderRadius: '10px',
                          border: '2px solid #94a3b8',
                          background: 'rgba(30, 41, 59, 0.9)',
                          color: '#f1f5f9',
                          fontFamily: 'inherit',
                          fontSize: '19px',
                          fontWeight: '900',
                          cursor: 'pointer',
                        }}
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={isMemberActionSubmitting}
                onClick={() => {
                  setSelectedMemberActionTarget(null);
                  setPendingMemberConfirm(null);
                }}
                style={{
                  width: '100%',
                  height: '54px',
                  borderRadius: '14px',
                  border: '2px solid rgba(226, 232, 240, 0.5)',
                  background: 'rgba(30, 27, 24, 0.92)',
                  color: '#f8fafc',
                  fontFamily: 'inherit',
                  fontSize: '20px',
                  fontWeight: '900',
                  cursor: 'pointer',
                }}
              >
                إغلاق
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
