export interface CargoShipBundleSpec {
  slotIndex: number;
  name: string;
  subtitle: string;
  image: string;
  cargo: number;
  durationStr: string;
  fishTypes: string[];
  fishUnitPrice: number;
  power: number;
  armor: number;
  accentColor: string;
}

export interface RechargePackageSpec {
  id: string;
  title: string;
  price: number;
  currency: 'SAR';
  baseGems: number;
  bonusGems: number;
  freePercent: number;
  ribbon?: string;
  artType: string;
  artEmoji: string;
  artSubEmoji: string;
  givesGems: number;
  givesWeapons?: Record<string, number>;
  givesCrew?: Record<string, number>;
  givesCargoShips?: CargoShipBundleSpec[];
}

export const CARGO_SHIP_FISH = {
  name: 'سمكة الوحش العملاق',
  image: '/assets/aistudio/giant_monster_fish_transparent.png',
  unitPrice: 14,
} as const;

export const CARGO_SHIPS_BUNDLE: RechargePackageSpec = {
  id: 'pack_cargo_ships_70',
  title: 'باقة سفن الشحن الأسطورية (3 سفن + 2,000 جوهرة + طواقم)',
  price: 70,
  currency: 'SAR',
  baseGems: 2000,
  bonusGems: 0,
  freePercent: 0,
  ribbon: 'عرض سفن الشحن الأسطوري',
  artType: 'cargo_ships',
  artEmoji: '🚢',
  artSubEmoji: '💎',
  givesGems: 2000,
  givesCrew: {
    golden_hunter: 6,
    sailor: 5,
    guide: 5,
    luck: 6,
    fixer_epic: 5,
  },
  givesCargoShips: [
    {
      slotIndex: 0,
      name: 'سفينة الشحن الجليدية',
      subtitle: 'سفينة الشحن 1',
      image: '/assets/aistudio/ship-1-right_5c558417.png',
      cargo: 30000,
      durationStr: '1س',
      fishTypes: [CARGO_SHIP_FISH.name],
      fishUnitPrice: CARGO_SHIP_FISH.unitPrice,
      power: 1200,
      armor: 1200,
      accentColor: '#38bdf8',
    },
    {
      slotIndex: 1,
      name: 'سفينة الشحن البركانية',
      subtitle: 'سفينة الشحن 2',
      image: '/assets/aistudio/ship-2-right_57b75ccb.png',
      cargo: 30000,
      durationStr: '1س',
      fishTypes: [CARGO_SHIP_FISH.name],
      fishUnitPrice: CARGO_SHIP_FISH.unitPrice,
      power: 1200,
      armor: 1200,
      accentColor: '#fb923c',
    },
    {
      slotIndex: 2,
      name: 'سفينة الشحن الملكية',
      subtitle: 'سفينة الشحن 3',
      image: '/assets/aistudio/ship-3-right_783ecfa5.png',
      cargo: 30000,
      durationStr: '1س',
      fishTypes: [CARGO_SHIP_FISH.name],
      fishUnitPrice: CARGO_SHIP_FISH.unitPrice,
      power: 1200,
      armor: 1200,
      accentColor: '#a855f7',
    },
  ],
};

export const RECHARGE_CATALOG: RechargePackageSpec[] = [
  {
    id: 'pack_1000_gems',
    title: 'عرض 1,000 جوهرة',
    price: 5.99,
    currency: 'SAR',
    baseGems: 1000,
    bonusGems: 100,
    freePercent: 10,
    ribbon: 'الأكثر مبيعاً',
    artType: 'shell',
    artEmoji: '🦪',
    artSubEmoji: '💎',
    givesGems: 1100,
    givesWeapons: { atomicBomb: 6 },
  },
  {
    id: 'pack_4000_gems',
    title: 'عرض 4,000 جوهرة',
    price: 15.99,
    currency: 'SAR',
    baseGems: 4000,
    bonusGems: 450,
    freePercent: 11,
    artType: 'chest1',
    artEmoji: '📦',
    artSubEmoji: '💎',
    givesGems: 4450,
    givesWeapons: { atomicBomb: 26 },
  },
  {
    id: 'pack_15000_gems',
    title: 'عرض 15,000 جوهرة',
    price: 59.99,
    currency: 'SAR',
    baseGems: 15000,
    bonusGems: 1800,
    freePercent: 12,
    artType: 'barrel',
    artEmoji: '🛢️',
    artSubEmoji: '💎',
    givesGems: 16800,
    givesWeapons: { atomicBomb: 100 },
  },
  {
    id: 'pack_35000_gems',
    title: 'عرض 35,000 جوهرة',
    price: 119.99,
    currency: 'SAR',
    baseGems: 35000,
    bonusGems: 4800,
    freePercent: 13,
    artType: 'chest2',
    artEmoji: '🗝️',
    artSubEmoji: '💎',
    givesGems: 39800,
    givesWeapons: { atomicBomb: 233 },
  },
  {
    id: 'pack_75000_gems',
    title: 'عرض 75,000 جوهرة',
    price: 210.99,
    currency: 'SAR',
    baseGems: 75000,
    bonusGems: 11000,
    freePercent: 14,
    artType: 'ship',
    artEmoji: '⛵',
    artSubEmoji: '🏴‍☠️',
    givesGems: 86000,
    givesWeapons: { atomicBomb: 500 },
  },
  {
    id: 'pack_165000_gems',
    title: 'عرض 165,000 جوهرة',
    price: 409.99,
    currency: 'SAR',
    baseGems: 165000,
    bonusGems: 26000,
    freePercent: 15,
    artType: 'royal_chest',
    artEmoji: '👑',
    artSubEmoji: '🧭',
    givesGems: 191000,
    givesWeapons: { atomicBomb: 1100 },
  },
];

export const getRechargePackageById = (id: string): RechargePackageSpec | undefined => {
  if (id === CARGO_SHIPS_BUNDLE.id) {
    return CARGO_SHIPS_BUNDLE;
  }
  return RECHARGE_CATALOG.find((pkg) => pkg.id === id);
};
