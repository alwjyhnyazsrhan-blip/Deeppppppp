import React, { useState, useEffect, useCallback } from 'react';
import { GOLD_COIN_ICON, GEM_ICON, PIRATE_SHOP_BG, WEAPON_SMALL_MISSILE_ICON, WEAPON_MEDIUM_MISSILE_ICON, WEAPON_LARGE_MISSILE_ICON, WEAPON_MEDIA_BOMB_ICON, WEAPON_ATOMIC_BOMB_ICON, SHIP_GUARDIAN_ICON, SHIP_GUARDIAN_BG, FIXER_SMALL_ICON, FIXER_SMALL_BG, FIXER_MEDIUM_ICON, FIXER_MEDIUM_BG, FIXER_LARGE_ICON, FIXER_LARGE_BG, FIXER_LEGENDARY_ICON, FIXER_LEGENDARY_BG, SAILOR_ICON, SAILOR_BG, GOLDEN_HUNTER_ICON, GOLDEN_HUNTER_BG, MARKET_EXPERT_ICON, MARKET_EXPERT_BG, LUCK_PIRATE_ICON, LUCK_PIRATE_BG, SHIP_PILOT_ICON, SHIP_PILOT_BG, SHIP_THIEF_ICON, SHIP_THIEF_BG, CREW_SHOP_ITEMS, WEAPONS_DATA, HARBOR_BACKGROUNDS, HarborBackgroundOption } from '../data';
import { RECHARGE_CATALOG, CARGO_SHIPS_BUNDLE, CARGO_SHIP_FISH, RechargePackageSpec } from '../data/rechargeCatalog';
import { auth } from '../firebase';
import {
  executeFinancialTransaction,
  dispatchOptimisticFinancialTransaction,
  emitToast,
  isNetworkOnline,
  notifyOfflineBlocked,
} from '../services/financialTransaction';
import { preloadImageBatch } from '../utils/imagePreloader';
import { formatCrewRemainingTime, getCrewExpiryTimestamp, getCrewInventoryQty, getShipCrewExpiryTimestamp, isTimedCrewKey } from '../utils/crewDuration';
import { getStoreDisplayName, getStoreProductId, isNativeStoreApp } from '../utils/storePlatform';
import { apiUrl } from '../utils/apiUrl';

import rechargeShellGems from '../assets/images/recharge_shell_gems_1787165355968.jpg';
import rechargeChestGems from '../assets/images/recharge_chest_gems_1787165366961.jpg';
import rechargeBarrelGems from '../assets/images/recharge_barrel_gems_1787165379786.jpg';
import rechargeIronChest from '../assets/images/recharge_iron_chest_1787165390766.jpg';
import rechargePirateShip from '../assets/images/recharge_pirate_ship_1787165401248.jpg';
import rechargeRoyalChest from '../assets/images/recharge_royal_chest_1787165414511.jpg';

interface PirateShopProps {
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  gems: number;
  setGems: React.Dispatch<React.SetStateAction<number>>;
  redGems: number;
  setRedGems: React.Dispatch<React.SetStateAction<number>>;
  weapons: Record<string, number>;
  setWeapons: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewServices: Record<string, boolean>;
  setCrewServices: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  ships: any[];
  setShips: React.Dispatch<React.SetStateAction<any[]>>;
  bgTheme: string;
  setBgTheme: (theme: string) => void;
  profileTheme: string;
  setProfileTheme: (theme: string) => void;
  setActiveTab: (tab: any) => void;
  playerLevel: number;
  exp?: number;
  buyShipLevel: (spec: any) => void;
  buyWeaponItem?: (itemId: string, costType: 'gold' | 'blueGems', costValue: number, quantity?: number) => void;
  buyCrewService: (key: string, name: string, price: number, incrementCount?: number, costType?: 'gold' | 'gems', targetShipId?: string, quantity?: number) => void;
  buyShopItem: (type: 'ship' | 'net' | 'engine' | 'gold_pack', costGold: number, costGems: number) => void;
  crewInventory?: Record<string, number>;
  setCrewInventory?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewExpirations?: Record<string, number>;
  timerNow?: number;
  shieldInventory?: Record<string, number>;
  setShieldInventory?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  handlePurchase?: (params: {
    category: 'weapon' | 'crew' | 'shield' | 'ship' | 'service' | 'item';
    itemId: string;
    itemName: string;
    costType: 'gold' | 'gems' | 'blueGems';
    price: number;
    quantity?: number;
    targetShipId?: string;
  }) => Promise<boolean>;
  buyItem?: (params: {
    category: 'weapon' | 'crew' | 'shield' | 'ship' | 'service' | 'item';
    itemId: string;
    itemName: string;
    costType: 'gold' | 'gems' | 'blueGems';
    price: number;
    quantity?: number;
    targetShipId?: string;
  }) => Promise<boolean>;
  confirmUpgradeShip?: (shipId: string, spec: any) => void;
  upgradeTargetSpec?: any;
  setUpgradeTargetSpec?: (spec: any) => void;
}

interface RechargePackage extends RechargePackageSpec {
  image: string;
  theme: {
    btnGrad: string;
    btnBorder: string;
    btnShadow: string;
    tagBg: string;
    tagBorder: string;
    tagText: string;
    cardBorder: string;
    innerGlow: string;
  };
}

type PaymentProviderId = 'moyasar' | 'stripe';

interface PaymentProviderStatus {
  id: PaymentProviderId;
  label: string;
  enabled: boolean;
  testKeyRejected?: boolean;
}

interface PaymentConfigState {
  loading: boolean;
  configured: boolean;
  testKeyRejected: boolean;
  providers: PaymentProviderStatus[];
}

interface PendingCheckoutOrder {
  provider: PaymentProviderId;
  orderId: string;
  gatewayId: string;
  checkoutUrl: string;
  packageId: string;
  title: string;
  price: number;
}

const RECHARGE_VISUALS: Record<string, { image: string; theme: RechargePackage['theme'] }> = {
  pack_1000_gems: {
    image: rechargeShellGems,
    theme: {
      btnGrad: 'linear-gradient(180deg, #9333ea 0%, #581c87 100%)',
      btnBorder: '#c084fc',
      btnShadow: '0 0 14px rgba(168, 85, 247, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(147, 51, 234, 0.25)',
      tagBorder: '#a855f7',
      tagText: '#e9d5ff',
      cardBorder: 'rgba(168, 85, 247, 0.45)',
      innerGlow: 'rgba(168, 85, 247, 0.15)',
    },
  },
  pack_4000_gems: {
    image: rechargeChestGems,
    theme: {
      btnGrad: 'linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%)',
      btnBorder: '#60a5fa',
      btnShadow: '0 0 14px rgba(59, 130, 246, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(37, 99, 235, 0.25)',
      tagBorder: '#3b82f6',
      tagText: '#bfdbfe',
      cardBorder: 'rgba(59, 130, 246, 0.45)',
      innerGlow: 'rgba(59, 130, 246, 0.15)',
    },
  },
  pack_15000_gems: {
    image: rechargeBarrelGems,
    theme: {
      btnGrad: 'linear-gradient(180deg, #0284c7 0%, #075985 100%)',
      btnBorder: '#38bdf8',
      btnShadow: '0 0 14px rgba(56, 189, 248, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(2, 132, 199, 0.25)',
      tagBorder: '#0ea5e9',
      tagText: '#bae6fd',
      cardBorder: 'rgba(56, 189, 248, 0.45)',
      innerGlow: 'rgba(56, 189, 248, 0.15)',
    },
  },
  pack_35000_gems: {
    image: rechargeIronChest,
    theme: {
      btnGrad: 'linear-gradient(180deg, #059669 0%, #064e3b 100%)',
      btnBorder: '#34d399',
      btnShadow: '0 0 14px rgba(16, 185, 129, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(5, 150, 105, 0.25)',
      tagBorder: '#10b981',
      tagText: '#a7f3d0',
      cardBorder: 'rgba(16, 185, 129, 0.45)',
      innerGlow: 'rgba(16, 185, 129, 0.15)',
    },
  },
  pack_75000_gems: {
    image: rechargePirateShip,
    theme: {
      btnGrad: 'linear-gradient(180deg, #ca8a04 0%, #713f12 100%)',
      btnBorder: '#facc15',
      btnShadow: '0 0 14px rgba(234, 179, 8, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(202, 138, 4, 0.25)',
      tagBorder: '#eab308',
      tagText: '#fef08a',
      cardBorder: 'rgba(234, 179, 8, 0.45)',
      innerGlow: 'rgba(234, 179, 8, 0.15)',
    },
  },
  pack_165000_gems: {
    image: rechargeRoyalChest,
    theme: {
      btnGrad: 'linear-gradient(180deg, #dc2626 0%, #7f1d1d 100%)',
      btnBorder: '#f87171',
      btnShadow: '0 0 14px rgba(239, 68, 68, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(220, 38, 38, 0.25)',
      tagBorder: '#ef4444',
      tagText: '#fecaca',
      cardBorder: 'rgba(239, 68, 68, 0.45)',
      innerGlow: 'rgba(239, 68, 68, 0.15)',
    },
  },
};

const RECHARGE_PACKAGES: RechargePackage[] = RECHARGE_CATALOG.map((pkg) => ({
  ...pkg,
  ...RECHARGE_VISUALS[pkg.id],
}));

const CARGO_SHIPS_PACKAGE: RechargePackage = {
  ...CARGO_SHIPS_BUNDLE,
  image: '/assets/aistudio/ship-1-right_5c558417.png',
  theme: {
    btnGrad: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
    btnBorder: '#fde68a',
    btnShadow: '0 0 22px rgba(245, 158, 11, 0.72), inset 0 1px 0 rgba(255,255,255,0.45)',
    tagBg: 'rgba(168, 85, 247, 0.25)',
    tagBorder: '#c084fc',
    tagText: '#f3e8ff',
    cardBorder: '#eab308',
    innerGlow: 'rgba(234, 179, 8, 0.35)',
  },
};

const ALL_REAL_MONEY_PACKAGES: RechargePackage[] = [
  ...RECHARGE_PACKAGES,
  CARGO_SHIPS_PACKAGE,
];

export default function PirateShop({
  gold,
  setGold,
  gems,
  setGems,
  redGems,
  setRedGems,
  weapons,
  setWeapons,
  crewServices,
  setCrewServices,
  ships,
  setShips,
  bgTheme,
  setBgTheme,
  profileTheme,
  setProfileTheme,
  setActiveTab,
  playerLevel,
  buyShipLevel,
  buyWeaponItem,
  buyCrewService,
  buyShopItem,
  crewInventory,
  setCrewInventory,
  crewExpirations = {},
  timerNow,
  shieldInventory,
  setShieldInventory,
  handlePurchase,
  buyItem,
}: PirateShopProps) {
  const [shopSubTab, setShopSubTab] = useState<
    'defense' | 'hamour' | 'crew_services' | 'backgrounds' | 'recharge'
  >('defense');
  const isMobileStore = isNativeStoreApp();
  const mobileStoreName = getStoreDisplayName();
  const [hideCards, setHideCards] = useState(false);
  const [payingItem, setPayingItem] = useState<RechargePackage | null>(null);
  const [paymentStep, setPaymentStep] = useState<'select' | 'native_iap' | 'loading' | 'checkout' | 'verifying' | 'success' | 'error' | 'unavailable'>('select');
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigState>({
    loading: true,
    configured: false,
    testKeyRejected: false,
    providers: [],
  });
  const [selectedProvider, setSelectedProvider] = useState<PaymentProviderId | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<PendingCheckoutOrder | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccessInfo, setPaymentSuccessInfo] = useState<{
    title: string;
    addedGems: number;
    addedCargoShips?: number;
    addedCargoShipsList?: any[];
    addedCrew?: Record<string, number>;
    addedCrewSummary?: string;
  } | null>(null);
  const [restoreBanner, setRestoreBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [isRestoringOrder, setIsRestoringOrder] = useState(false);
  const [weaponBuyMultipliers, setWeaponBuyMultipliers] = useState<Record<string, number>>({});
  const [globalWeaponMultiplier, setGlobalWeaponMultiplier] = useState<number>(1);
  const [crewBuyMultipliers, setCrewBuyMultipliers] = useState<Record<string, number>>({});
  const [globalCrewMultiplier, setGlobalCrewMultiplier] = useState<number>(1);

  const filteredRecharge = RECHARGE_PACKAGES;

  const loadPaymentConfig = useCallback(async (): Promise<PaymentConfigState> => {
    if (isNativeStoreApp()) {
      const mobileState: PaymentConfigState = {
        loading: false,
        configured: false,
        testKeyRejected: false,
        providers: [],
      };
      setPaymentConfig(mobileState);
      setSelectedProvider(null);
      return mobileState;
    }
    try {
      const resp = await fetch(apiUrl('/api/payments/config'));
      const data = await resp.json().catch(() => ({}));
      const providers: PaymentProviderStatus[] = Array.isArray(data?.providers) ? data.providers : [];
      const nextState: PaymentConfigState = {
        loading: false,
        configured: Boolean(data?.configured),
        testKeyRejected: Boolean(data?.testKeyRejected),
        providers,
      };
      setPaymentConfig(nextState);
      const firstEnabled = providers.find((p) => p.enabled);
      if (firstEnabled) {
        setSelectedProvider((prev) => (prev && providers.some((p) => p.id === prev && p.enabled) ? prev : firstEnabled.id));
      } else {
        setSelectedProvider(null);
      }
      return nextState;
    } catch {
      const fallback: PaymentConfigState = {
        loading: false,
        configured: false,
        testKeyRejected: false,
        providers: [],
      };
      setPaymentConfig(fallback);
      return fallback;
    }
  }, []);

  const applyPackageRewards = useCallback(
    async (
      rewardData: {
        title?: string;
        givesGems?: number;
        givesWeapons?: Record<string, number>;
        givesCrew?: Record<string, number>;
        givesCargoShips?: any[];
        paymentRef?: string;
      },
      reason: string
    ) => {
      const addedGems = Number(rewardData.givesGems) || 0;
      let nextWeapons = weapons;
      if (rewardData.givesWeapons && typeof rewardData.givesWeapons === 'object') {
        nextWeapons = { ...weapons };
        Object.entries(rewardData.givesWeapons).forEach(([k, v]) => {
          nextWeapons[k] = (nextWeapons[k] || 0) + Number(v || 0);
        });
      }

      let nextCrewInventory: Record<string, number> | undefined;
      let nextCrewServices: Record<string, any> | undefined;
      if (rewardData.givesCrew && typeof rewardData.givesCrew === 'object') {
        nextCrewInventory = { ...(crewInventory || {}) };
        nextCrewServices = { ...(crewServices || {}) };
        Object.entries(rewardData.givesCrew).forEach(([k, v]) => {
          const qty = Math.max(0, Math.round(Number(v) || 0));
          if (qty <= 0) return;
          nextCrewInventory![k] = (nextCrewInventory![k] || 0) + qty;
          if (k === 'sailor') {
            nextCrewInventory!.sailors = nextCrewInventory!.sailor;
          }
          if (k === 'fixer_epic') {
            nextCrewServices!.repairer_legendary =
              (Number(nextCrewServices!.repairer_legendary) || 0) + qty;
          }
        });
      }

      let nextShips: any[] | undefined;
      let addedCargoShipsCount = 0;
      if (Array.isArray(rewardData.givesCargoShips) && rewardData.givesCargoShips.length > 0) {
        const defaultSlots = [
          { id: 's1', left: '27%', top: '41%' },
          { id: 's2', left: '26%', top: '53%' },
          { id: 's3', left: '29%', top: '65%' },
        ];
        const baseShips = Array.isArray(ships) && ships.length > 0 ? [...ships] : [];
        rewardData.givesCargoShips.forEach((cargoSpec: any, idx: number) => {
          const slotIdx = typeof cargoSpec.slotIndex === 'number' ? cargoSpec.slotIndex : idx;
          const slotDefaults = defaultSlots[slotIdx] || { id: `s${slotIdx + 1}`, left: '27%', top: '55%' };
          const existing = baseShips[slotIdx] || {};
          const cargoCap = Number(cargoSpec.cargo) || 30000;
          baseShips[slotIdx] = {
            ...existing,
            id: existing.id || slotDefaults.id,
            name: cargoSpec.name || `سفينة الشحن ${slotIdx + 1}`,
            status: 'docked',
            left: existing.left || slotDefaults.left,
            top: existing.top || slotDefaults.top,
            scaleX: existing.scaleX ?? 1,
            moving: false,
            exists: true,
            crewPower: existing.crewPower || 0,
            hasNetUpgrade: Boolean(existing.hasNetUpgrade),
            hasEngineUpgrade: Boolean(existing.hasEngineUpgrade),
            level: Math.min(30, Math.max(Number(existing.level) || 1, 1)),
            hook: Math.max(Number(existing.hook) || 50, 500),
            cargo: cargoCap,
            heart: cargoCap,
            maxHeart: cargoCap,
            energySyncedToCargo: true,
            durationStr: cargoSpec.durationStr || '1س',
            power: Number(cargoSpec.power) || 1200,
            armor: Number(cargoSpec.armor) || 1200,
            fishTypes: Array.isArray(cargoSpec.fishTypes) && cargoSpec.fishTypes.length > 0
              ? cargoSpec.fishTypes
              : [CARGO_SHIP_FISH.name],
            expectedFish: CARGO_SHIP_FISH.name,
            fishingStartTime: undefined,
            fishingEndTime: undefined,
            fishingDurationMs: undefined,
            imgEmoji: '🚢',
            isCargoShip: true,
            customImage: cargoSpec.image,
          };
        });
        nextShips = baseShips;
        addedCargoShipsCount = rewardData.givesCargoShips.length;
      }

      const txRes = await executeFinancialTransaction({
        goldDelta: 0,
        gemsDelta: addedGems,
        weapons: rewardData.givesWeapons ? nextWeapons : undefined,
        crewInventory: nextCrewInventory,
        crewServices: nextCrewServices,
        ships: nextShips,
        paymentOrderId: rewardData.paymentRef,
        reason,
        onLocalApply: () => {
          if (addedGems) setGems((prev) => prev + addedGems);
          if (rewardData.givesWeapons) setWeapons(nextWeapons);
          if (nextCrewInventory && setCrewInventory) setCrewInventory(nextCrewInventory);
          if (nextCrewServices) setCrewServices(nextCrewServices as any);
          if (nextShips) setShips(nextShips);
        },
      });

      if (!txRes.success) {
        setPaymentError(txRes.error || 'تعذر قيد محتويات الباقة في حسابك.');
        setPaymentStep('error');
        return false;
      }

      if (typeof txRes.newGems === 'number') setGems(txRes.newGems);
      if (rewardData.givesWeapons) setWeapons(nextWeapons);
      if (nextCrewInventory && setCrewInventory) setCrewInventory(nextCrewInventory);
      if (nextCrewServices) setCrewServices(nextCrewServices as any);
      if (nextShips) setShips(nextShips);

      setCheckoutOrder(null);
      setPaymentSuccessInfo({
        title: rewardData.title || 'باقة الشحن',
        addedGems,
        addedCargoShips: addedCargoShipsCount || undefined,
        addedCargoShipsList: Array.isArray(rewardData.givesCargoShips) && rewardData.givesCargoShips.length > 0
          ? rewardData.givesCargoShips
          : undefined,
        addedCrew: rewardData.givesCrew && typeof rewardData.givesCrew === 'object'
          ? { ...rewardData.givesCrew }
          : undefined,
        addedCrewSummary: rewardData.givesCrew
          ? '6 صياد ذهبي + 5 بحار + 5 مرشد + 6 حظ + 5 مصلح يصلح كل السفن'
          : undefined,
      });
      setPaymentStep('success');
      return true;
    },
    [crewInventory, crewServices, setCrewInventory, setCrewServices, setGems, setShips, setWeapons, ships, weapons]
  );

  const verifyAndCreditOrder = useCallback(
    async (order: { provider: PaymentProviderId; gatewayId: string; packageId: string; orderId?: string; title?: string }) => {
      if (!isNetworkOnline()) {
        notifyOfflineBlocked('التحقق من الدفع الحقيقي');
        setPaymentError('⚠️ لا يوجد اتصال بالإنترنت للتحقق من بوابة الدفع.');
        setPaymentStep('error');
        return false;
      }
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setPaymentError('⚠️ يجب تسجيل الدخول بحساب فعلي مرتبط بالسحابة للتحقق من عملية الشحن.');
        setPaymentStep('error');
        return false;
      }

      setPaymentStep('verifying');
      setPaymentError(null);

      try {
        const idToken = await currentUser.getIdToken();
        const verifyResp = await fetch(apiUrl('/api/payments/verify'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            provider: order.provider,
            gatewayId: order.gatewayId,
            packageId: order.packageId,
          }),
        });

        const verifyData: any = await verifyResp.json().catch(() => ({}));
        if (!verifyResp.ok || !verifyData?.verified || !verifyData?.paymentRef) {
          setPaymentError(verifyData?.error || '❌ لم يتم تأكيد الدفع الحقيقي لدى بوابة الدفع بعد.');
          setPaymentStep('error');
          return false;
        }

        return await applyPackageRewards(
          {
            title: verifyData.title || order.title || 'باقة الشحن',
            givesGems: verifyData.givesGems,
            givesWeapons: verifyData.givesWeapons,
            givesCrew: verifyData.givesCrew,
            givesCargoShips: verifyData.givesCargoShips,
            paymentRef: verifyData.paymentRef,
          },
          `شحن حقيقي موثق (${verifyData.title || order.title || 'باقة شحن'})`
        );
      } catch {
        setPaymentError('❌ تعذر الاتصال بخادم التحقق من الدفع. يرجى المحاولة مجدداً.');
        setPaymentStep('error');
        return false;
      }
    },
    [applyPackageRewards]
  );

  useEffect(() => {
    void loadPaymentConfig();
  }, [loadPaymentConfig]);

  useEffect(() => {
    const urls = [
      PIRATE_SHOP_BG,
      GOLD_COIN_ICON,
      ...WEAPONS_DATA.flatMap((w) => [w.image, w.bgImage]),
      ...CREW_SHOP_ITEMS.flatMap((c) => [c.image, c.bgImage]),
      ...RECHARGE_PACKAGES.map((p) => p.image),
      ...(CARGO_SHIPS_BUNDLE.givesCargoShips || []).map((s) => s.image),
      CARGO_SHIP_FISH.image,
    ].filter((u): u is string => Boolean(u));
    preloadImageBatch(urls, 6, 'high');
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const providerParam = params.get('recharge_provider');
    const sessionParam = params.get('session_id');
    const packageParam = params.get('package_id');
    const cancelledParam = params.get('recharge_cancelled');

    if (cancelledParam === '1') {
      setShopSubTab(packageParam === CARGO_SHIPS_BUNDLE.id ? 'defense' : 'recharge');
      setRestoreBanner({
        type: 'info',
        message: 'تم إلغاء عملية الدفع قبل السداد. لم يتم خصم أي مبلغ أو إضافة أي عناصر.',
      });
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, '', cleanUrl);
      return;
    }

    if ((providerParam === 'stripe' || providerParam === 'moyasar') && auth.currentUser) {
      const gatewayId = sessionParam || checkoutOrder?.gatewayId || '';
      const pkgId = packageParam || checkoutOrder?.packageId || '';
      const matchedPkg = ALL_REAL_MONEY_PACKAGES.find((p) => p.id === pkgId) || RECHARGE_PACKAGES[0];
      if (gatewayId && matchedPkg) {
        setShopSubTab(matchedPkg.id === CARGO_SHIPS_BUNDLE.id ? 'defense' : 'recharge');
        setPayingItem(matchedPkg);
        void verifyAndCreditOrder({
          provider: providerParam,
          gatewayId,
          packageId: matchedPkg.id,
          title: matchedPkg.title,
        });
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [checkoutOrder?.gatewayId, checkoutOrder?.packageId, verifyAndCreditOrder]);

  const handlePay = async (pkg: RechargePackage) => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked(pkg.price <= 0 ? `استلام باقة ${pkg.title}` : `شحن باقة ${pkg.title || 'الجواهر'}`);
      return;
    }
    setPayingItem(pkg);
    setPaymentError(null);
    setPaymentSuccessInfo(null);
    setCheckoutOrder(null);

    if (pkg.price <= 0) {
      setPaymentStep('loading');
      await applyPackageRewards(
        {
          title: pkg.title,
          givesGems: pkg.givesGems,
          givesWeapons: pkg.givesWeapons,
          givesCrew: pkg.givesCrew,
          givesCargoShips: pkg.givesCargoShips,
        },
        `استلام باقة مجانية (${pkg.title})`
      );
      return;
    }

    if (!auth.currentUser) {
      setPaymentError('⚠️ لا يمكن إجراء عملية دفع حقيقية كزائر. يرجى تسجيل الدخول بحسابك أولاً لضمان تسليم الجواهر لحسابك.');
      setPaymentStep('error');
      return;
    }

    if (isMobileStore) {
      setPaymentStep('native_iap');
      return;
    }

    setPaymentStep('loading');
    const cfg = await loadPaymentConfig();
    if (!cfg.configured) {
      setPaymentStep('unavailable');
      return;
    }
    setPaymentStep('select');
  };

  const handleStartNativeIapPurchase = async () => {
    if (!payingItem) return;
    if (!isNetworkOnline()) {
      notifyOfflineBlocked(`شراء باقة ${payingItem.title}`);
      return;
    }
    if (!auth.currentUser) {
      setPaymentError('⚠️ يجب تسجيل الدخول بحسابك أولاً لإتمام الشراء واستلام العناصر.');
      setPaymentStep('error');
      return;
    }

    const storeName = getStoreDisplayName();
    const productId = getStoreProductId(payingItem.id);
    if (!window.NativeStoreBilling?.purchase) {
      setPaymentError(
        `بوابة الشراء الرسمي داخل التطبيق جاهزة للربط مع ${storeName} (معرّف المنتج: ${productId}). أضف إضافة الفوترة الأصلية لتفعيل الشراء المباشر.`
      );
      setPaymentStep('unavailable');
      return;
    }

    setPaymentStep('loading');
    setPaymentError(null);
    try {
      const result = await window.NativeStoreBilling.purchase(productId, payingItem.id);
      if (result?.cancelled) {
        setPaymentStep('native_iap');
        return;
      }
      if (!result?.success) {
        setPaymentError(result?.error || `تعذر إتمام عملية الشراء عبر ${storeName}.`);
        setPaymentStep('error');
        return;
      }
      await applyPackageRewards(
        {
          title: payingItem.title,
          givesGems: payingItem.givesGems,
          givesWeapons: payingItem.givesWeapons,
          givesCrew: payingItem.givesCrew,
          givesCargoShips: payingItem.givesCargoShips,
        },
        `شراء داخل التطبيق عبر ${storeName} (${productId})`
      );
    } catch {
      setPaymentError(`تعذر الاتصال بنظام الشراء داخل التطبيق في ${storeName}.`);
      setPaymentStep('error');
    }
  };

  const handleStartRealCheckout = async () => {
    if (isMobileStore) {
      setPaymentStep('native_iap');
      return;
    }
    if (!payingItem) return;
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('بدء جلسة الدفع الحقيقية');
      return;
    }
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setPaymentError('⚠️ يجب تسجيل الدخول بحساب فعلي أولاً.');
      setPaymentStep('error');
      return;
    }
    if (!selectedProvider) {
      setPaymentStep('unavailable');
      return;
    }

    setPaymentStep('loading');
    setPaymentError(null);

    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch(apiUrl('/api/payments/create-checkout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          packageId: payingItem.id,
          provider: selectedProvider,
        }),
      });
      const data: any = await resp.json().catch(() => ({}));

      if (!resp.ok || !data?.success || !data?.checkoutUrl || !data?.gatewayId) {
        if (resp.status === 503 || resp.status === 403) {
          setPaymentError(data?.error || 'بوابة الدفع الحقيقية غير مفعلة على السيرفر.');
          setPaymentStep('unavailable');
          return;
        }
        setPaymentError(data?.error || 'تعذر إنشاء جلسة الدفع الحقيقية.');
        setPaymentStep('error');
        return;
      }

      const pending: PendingCheckoutOrder = {
        provider: data.provider,
        orderId: data.orderId,
        gatewayId: data.gatewayId,
        checkoutUrl: data.checkoutUrl,
        packageId: payingItem.id,
        title: payingItem.title,
        price: payingItem.price,
      };
      setCheckoutOrder(pending);
      setPaymentStep('checkout');
    } catch {
      setPaymentError('❌ تعذر الاتصال بخادم الدفع. يرجى المحاولة مرة أخرى.');
      setPaymentStep('error');
    }
  };

  const handleRestorePurchases = async () => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('استرجاع المشتريات');
      return;
    }
    if (!auth.currentUser) {
      setRestoreBanner({
        type: 'error',
        message: '⚠️ يجب تسجيل الدخول بحسابك أولاً لفحص المشتريات المعلقة.',
      });
      return;
    }
    if (isNativeStoreApp() && window.NativeStoreBilling?.restorePurchases) {
      try {
        setIsRestoringOrder(true);
        const res = await window.NativeStoreBilling.restorePurchases();
        setRestoreBanner({
          type: res?.success ? 'success' : 'info',
          message:
            res?.message ||
            (res?.restoredCount
              ? `✅ تمت استعادة ${res.restoredCount} من المشتريات السابقة بنجاح.`
              : `تم فحص مشترياتك في ${getStoreDisplayName()} ولا توجد مشتريات معلقة.`),
        });
      } finally {
        setIsRestoringOrder(false);
      }
      return;
    }
    if (!checkoutOrder?.gatewayId || !checkoutOrder?.provider || !checkoutOrder?.packageId) {
      setRestoreBanner({
        type: 'info',
        message: 'لا توجد أي فواتير دفع معلقة بانتظار التأكيد على هذا الحساب.',
      });
      return;
    }
    try {
      setIsRestoringOrder(true);
      const pkg = ALL_REAL_MONEY_PACKAGES.find((p) => p.id === checkoutOrder.packageId) || RECHARGE_PACKAGES[0];
      setPayingItem(pkg);
      const ok = await verifyAndCreditOrder(checkoutOrder);
      if (ok) {
        setRestoreBanner({
          type: 'success',
          message: `✅ تم التحقق من الفاتورة الحقيقية وتسليم جواهر [${pkg.title}] إلى حسابك بنجاح!`,
        });
      }
    } finally {
      setIsRestoringOrder(false);
    }
  };


  const buyBackground = (bg: HarborBackgroundOption) => {
    const activeBgId = HARBOR_BACKGROUNDS.some((item) => item.id === bgTheme) ? bgTheme : 'classic';
    if (activeBgId === bg.id) {
      emitToast(`ℹ️ خلفية [${bg.title}] مجهزة حالياً بالفعل.`, 'info');
      return;
    }
    if (bg.isFree || bg.priceGold === 0) {
      setBgTheme(bg.id);
      emitToast(`✨ تم تبديل خلفية الميناء إلى [${bg.title}] بنجاح!`, 'success');
      return;
    }
    if (!isNetworkOnline()) {
      notifyOfflineBlocked(`شراء وتجهيز خلفية [${bg.title}]`);
      return;
    }
    if (gold < bg.priceGold) {
      emitToast(`⚠️ الذهب غير كافٍ! تحتاج إلى ${bg.priceGold.toLocaleString()} 🪙 ذهب.`, 'error');
      return;
    }

    dispatchOptimisticFinancialTransaction({
      goldDelta: -bg.priceGold,
      reason: `شراء وتجهيز خلفية ${bg.title}`,
      onOptimisticApply: () => {
        setGold((prev) => Math.max(0, prev - bg.priceGold));
        setBgTheme(bg.id);
        emitToast(`🎉 تم شراء وتجهيز خلفية [${bg.title}] بنجاح!`, 'success');
      },
    });
  };

  const getRewardChipStyle = (label: string) => {
    let borderColor = '#0ea5e9';
    let bgColor = 'rgba(14, 165, 233, 0.1)';
    let textColor = '#38bdf8';

    if (label.includes('جوهرة') || label.includes('💎')) {
      borderColor = '#06b6d4';
      bgColor = 'rgba(6, 182, 212, 0.1)';
      textColor = '#22d3ee';
    } else if (label.includes('إطار') || label.includes('لوحة') || label.includes('فقاعة') || label.includes('بطاقة')) {
      borderColor = '#ec4899';
      bgColor = 'rgba(236, 72, 153, 0.12)';
      textColor = '#f472b6';
    } else if (label.includes('نووية') || label.includes('قنبلة') || label.includes('صاروخ')) {
      borderColor = '#f97316';
      bgColor = 'rgba(249, 115, 22, 0.1)';
      textColor = '#fb923c';
    } else if (label.includes('درع') || label.includes('مضاد')) {
      borderColor = '#a855f7';
      bgColor = 'rgba(168, 85, 247, 0.1)';
      textColor = '#c084fc';
    } else if (label.includes('حظ') || label.includes('سارق') || label.includes('شرطي') || label.includes('تاجر')) {
      borderColor = '#10b981';
      bgColor = 'rgba(16, 185, 129, 0.1)';
      textColor = '#34d399';
    }

    return {
      border: `1.5px solid ${borderColor}`,
      background: bgColor,
      color: textColor,
      borderRadius: '6px',
      padding: '4px 8px',
      fontSize: '11px',
      fontWeight: 'bold' as const,
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
      whiteSpace: 'nowrap' as const,
    };
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        backgroundColor: '#0a101d',
        color: '#fff',
        fontFamily: 'Cairo, sans-serif',
        direction: 'rtl',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* High-definition Clear Shop Background Image Layer */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `url(${PIRATE_SHOP_BG})`,
          backgroundPosition: 'center top',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          opacity: 1,
          filter: 'brightness(1.15) contrast(1.06)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Top Panoramic Store Header Banner (Translucent & Compact to Reveal Monster Face & Crown) */}
      <div
        style={{
          position: 'relative',
          zIndex: 20,
          width: '100%',
          background: 'linear-gradient(180deg, rgba(2, 6, 18, 0.88) 0%, rgba(2, 6, 18, 0.45) 85%, transparent 100%)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          borderBottom: '1.5px solid rgba(212, 175, 55, 0.4)',
          boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '6px 12px',
          direction: 'ltr',
          flexShrink: 0,
        }}
      >
        {/* Left Side: Circular Golden Close Button + Toggle Eye Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => setActiveTab('harbor')}
            title="إغلاق المتجر"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, #2a1a0a 0%, #0d0603 100%)',
              border: '2px solid #eab308',
              boxShadow: '0 0 10px rgba(234, 179, 8, 0.5), inset 0 0 6px rgba(234, 179, 8, 0.4), 0 4px 10px rgba(0,0,0,0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fde047',
              fontSize: '16px',
              fontWeight: '900',
              cursor: 'pointer',
              flexShrink: 0,
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'scale(1.08)';
              e.currentTarget.style.boxShadow = '0 0 16px rgba(250, 204, 21, 0.7)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = '0 0 10px rgba(234, 179, 8, 0.5), inset 0 0 6px rgba(234, 179, 8, 0.4), 0 4px 10px rgba(0,0,0,0.85)';
            }}
          >
            ✕
          </button>

          {/* Toggle Eye Button to Hide/Show Cards & View Full Monster Art */}
          <button
            onClick={() => setHideCards(prev => !prev)}
            title={hideCards ? "إظهار البطاقات والقوائم" : "إخفاء البطاقات لرؤية المشهد بالكامل"}
            style={{
              height: '38px',
              padding: '0 14px',
              borderRadius: '20px',
              background: hideCards
                ? 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)'
                : 'rgba(15, 23, 42, 0.85)',
              border: hideCards ? '2px solid #38bdf8' : '2px solid rgba(234, 179, 8, 0.75)',
              boxShadow: hideCards ? '0 0 14px rgba(56, 189, 248, 0.85)' : '0 2px 10px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: hideCards ? '#ffffff' : '#fde047',
              fontSize: '13px',
              fontWeight: '900',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              backdropFilter: 'blur(4px)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{hideCards ? '👁️ إظهار البطاقات' : '👁️ إخفاء البطاقات'}</span>
          </button>
        </div>

        {/* Center: Majestic 3D Title "متجر الأعماق" */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            pointerEvents: 'none',
            userSelect: 'none',
            flex: 1,
            padding: '0 6px',
            direction: 'rtl',
          }}
        >
          {/* Crown with Trident Tips */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              fontSize: '16px',
              filter: 'drop-shadow(0 2px 8px rgba(250, 204, 21, 0.9))',
              marginBottom: '-4px',
            }}
          >
            <span style={{ fontSize: '11px', color: '#fde047' }}>🔱</span>
            <span>👑</span>
            <span style={{ fontSize: '11px', color: '#fde047' }}>🔱</span>
          </div>

          {/* 3D Metallic Title Text */}
          <h1
            style={{
              margin: 0,
              fontSize: 'clamp(18px, 3.6vw, 24px)',
              fontWeight: '900',
              fontFamily: 'Cairo, sans-serif',
              background: 'linear-gradient(180deg, #ffffff 0%, #e0f2fe 30%, #7dd3fc 65%, #0369a1 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 2px 0px #022044) drop-shadow(0 4px 8px rgba(0,0,0,0.95)) drop-shadow(0 0 18px rgba(56, 189, 248, 0.85))',
              letterSpacing: '0.5px',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
            }}
          >
            متجر الأعماق
          </h1>

          {/* Slogan Subtitle */}
          <div
            style={{
              fontSize: 'clamp(8.5px, 2vw, 10.5px)',
              fontWeight: 'bold',
              color: '#bae6fd',
              textShadow: '0 1px 4px rgba(0,0,0,0.95), 0 0 8px rgba(56, 189, 248, 0.7)',
              whiteSpace: 'nowrap',
              fontFamily: 'Cairo, sans-serif',
            }}
          >
            ادعم مغامرتك واحصل على أفضل العوائد
          </div>
        </div>

        {/* Right Side: Currency Badges (Gems and Gold) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            alignItems: 'flex-end',
            flexShrink: 0,
            direction: 'ltr',
          }}
        >
          {/* Gems Pill */}
          <div
            style={{
              background: 'linear-gradient(180deg, rgba(6, 18, 36, 0.94) 0%, rgba(2, 8, 18, 0.98) 100%)',
              border: '1.5px solid #d4af37',
              borderRadius: '8px',
              padding: '3px 9px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.9), 0 2px 8px rgba(0,0,0,0.7)',
            }}
          >
            <span style={{ fontSize: '15px', filter: 'drop-shadow(0 0 4px rgba(56, 189, 248, 0.8))' }}>💎</span>
            <span style={{ color: '#ffffff', fontSize: '13px', fontWeight: 'bold', letterSpacing: '0.3px', fontFamily: 'Cairo, sans-serif' }}>
              {gems.toLocaleString()}
            </span>
          </div>

          {/* Gold Pill with '+' recharge button */}
          <div
            style={{
              background: 'linear-gradient(180deg, rgba(6, 18, 36, 0.94) 0%, rgba(2, 8, 18, 0.98) 100%)',
              border: '1.5px solid #d4af37',
              borderRadius: '8px',
              padding: '3px 6px 3px 9px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.9), 0 2px 8px rgba(0,0,0,0.7)',
            }}
          >
            <img
              src={GOLD_COIN_ICON}
              alt="ذهب"
              width={18}
              height={18}
              loading="eager"
              decoding="async"
              style={{ width: '18px', height: '18px', objectFit: 'contain', filter: 'drop-shadow(0 0 4px rgba(250, 204, 21, 0.6))' }}
            />
            <span style={{ color: '#ffffff', fontSize: '13px', fontWeight: 'bold', letterSpacing: '0.3px', fontFamily: 'Cairo, sans-serif' }}>
              {gold.toLocaleString()}
            </span>
            <button
              onClick={() => setShopSubTab('recharge')}
              title="شحن العملات"
              style={{
                background: 'linear-gradient(180deg, #ca8a04 0%, #854d0e 100%)',
                border: '1px solid #fde047',
                borderRadius: '5px',
                width: '20px',
                height: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '900',
                cursor: 'pointer',
                boxShadow: '0 1px 4px rgba(0,0,0,0.5)',
              }}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Main Top Horizontal Tabs (سفن الشحن | أسلحة | طواقم | خلفيات | شحن) */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          background: 'rgba(12, 10, 18, 0.88)',
          borderBottom: '2px solid rgba(212, 175, 55, 0.45)',
          padding: '10px 12px',
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          whiteSpace: 'nowrap',
          justifyContent: 'flex-start',
          alignItems: 'center',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      >
        {[
          { key: 'defense', label: 'سفن الشحن', activeColor: '#a855f7' },
          { key: 'hamour', label: 'أسلحة', activeColor: '#f97316' },
          { key: 'crew_services', label: 'طواقم', activeColor: '#10b981' },
          { key: 'backgrounds', label: 'خلفيات', activeColor: '#0ea5e9' },
          { key: 'recharge', label: 'شحن', activeColor: '#ef4444' },
        ].map(tab => {
          const isActive = shopSubTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => {
                setShopSubTab(tab.key as any);
                if (hideCards) setHideCards(false);
              }}
              style={{
                flex: '1 0 auto',
                background: isActive
                  ? `linear-gradient(180deg, ${tab.activeColor} 0%, #581024 100%)`
                  : 'rgba(30, 22, 42, 0.92)',
                color: '#ffffff',
                border: isActive ? '2px solid #ffffff' : '1.5px solid rgba(255, 255, 255, 0.28)',
                borderRadius: '14px',
                padding: '12px 20px',
                fontSize: '26px',
                fontWeight: '900',
                fontFamily: 'Cairo, sans-serif',
                letterSpacing: '0.2px',
                textShadow: '0 2px 4px rgba(0, 0, 0, 0.9)',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: isActive
                  ? `0 0 16px ${tab.activeColor}e0, inset 0 1px 0 rgba(255,255,255,0.35)`
                  : '0 2px 8px rgba(0, 0, 0, 0.45)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Container View Area */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          overscrollBehaviorX: 'none',
          touchAction: 'pan-y',
          padding: '12px 16px',
          paddingBottom: '110px',
          background: 'transparent',
        }}
      >
        {/* Full View Mode Notification (When user clicks Hide Cards) */}
        {hideCards ? (
          <div
            style={{
              height: '80vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingBottom: '40px',
              textAlign: 'center',
              pointerEvents: 'auto',
            }}
          >
            <div
              style={{
                background: 'rgba(3, 10, 24, 0.82)',
                border: '1.5px solid rgba(56, 189, 248, 0.5)',
                borderRadius: '16px',
                padding: '14px 22px',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                boxShadow: '0 8px 30px rgba(0,0,0,0.8), 0 0 20px rgba(56, 189, 248, 0.3)',
                maxWidth: '380px',
              }}
            >
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>🔱 👑 🔱</div>
              <div style={{ fontSize: '15px', fontWeight: '900', color: '#e0f2fe', marginBottom: '4px' }}>
                وحش وسيد الأعماق الأسطوري
              </div>
              <div style={{ fontSize: '11.5px', color: '#93c5fd', marginBottom: '12px' }}>
                تم إخفاء جميع البطاقات لتستمتع برؤية الخلفية والوحش بكامل تفاصيلها.
              </div>
              <button
                onClick={() => setHideCards(false)}
                style={{
                  background: 'linear-gradient(180deg, #eab308 0%, #ca8a04 100%)',
                  color: '#000',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '8px 18px',
                  fontSize: '12px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(234, 179, 8, 0.5)',
                }}
              >
                👁️ إظهار البطاقات والمتجر الآن
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Monster, Crown, and 'ملوك الأعماق' Title Clearance Window (100% completely unobstructed) */}
            <div
              style={{
                height: 'clamp(490px, 59vh, 660px)',
                width: '100%',
                pointerEvents: 'none',
              }}
            />
        {/* ==================== 1. TAB: سفن الشحن (Cargo Ships Bundle - 70 SAR) ==================== */}
        {shopSubTab === 'defense' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {/* Top Banner & Price Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(24, 14, 52, 0.94) 0%, rgba(44, 16, 68, 0.94) 55%, rgba(62, 28, 12, 0.94) 100%)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '2.5px solid #eab308',
                borderRadius: '22px',
                padding: '22px 24px',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.78), 0 0 28px rgba(234, 179, 8, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  fontSize: '34px',
                  fontWeight: '900',
                  color: '#fef08a',
                  textShadow: '0 3px 10px rgba(0,0,0,0.9)',
                  lineHeight: 1.25,
                }}
              >
                🚢 أسطول سفن الشحن الأسطوري (3 سفن + هدايا)
              </div>
              <div
                style={{
                  fontSize: '23px',
                  fontWeight: '800',
                  color: '#e9d5ff',
                  lineHeight: 1.45,
                }}
              >
                امتلك السفن الثلاث دفعة واحدة مع 2,000 مجوهرة وطاقم كامل لرفع الصيد والأرباح إلى أقصى حد
              </div>
              <button
                type="button"
                onClick={() => handlePay(CARGO_SHIPS_PACKAGE)}
                style={{
                  marginTop: '6px',
                  width: '100%',
                  maxWidth: '520px',
                  background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
                  color: '#ffffff',
                  border: '2.5px solid #fde68a',
                  borderRadius: '16px',
                  padding: '16px 28px',
                  fontSize: '30px',
                  fontWeight: '900',
                  fontFamily: 'Cairo, sans-serif',
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(245, 158, 11, 0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  transition: 'transform 0.15s ease',
                  textShadow: '0 2px 6px rgba(0,0,0,0.45)',
                }}
              >
                <span>💳 شراء الباقة الكاملة</span>
                <span>—</span>
                <span style={{ color: '#fef08a' }}>{CARGO_SHIPS_PACKAGE.price} ر.س</span>
              </button>
            </div>

            {/* 3 Cargo Ships Showcase */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '18px' }}>
              {(CARGO_SHIPS_BUNDLE.givesCargoShips || []).map((shipSpec, idx) => (
                <div
                  key={shipSpec.image}
                  style={{
                    background: 'linear-gradient(180deg, rgba(16, 12, 34, 0.94) 0%, rgba(8, 6, 20, 0.98) 100%)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                    border: `2.5px solid ${shipSpec.accentColor}`,
                    borderRadius: '22px',
                    padding: '18px 14px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    boxShadow: `0 10px 26px rgba(0, 0, 0, 0.78), 0 0 20px ${shipSpec.accentColor}40`,
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: '900',
                      color: shipSpec.accentColor,
                      marginBottom: '8px',
                    }}
                  >
                    سفينة الشحن {idx + 1}
                  </div>

                  <div
                    style={{
                      width: '100%',
                      height: '230px',
                      borderRadius: '16px',
                      background: `radial-gradient(circle at 50% 55%, ${shipSpec.accentColor}30 0%, rgba(7, 10, 22, 0.72) 72%)`,
                      border: `1.5px solid ${shipSpec.accentColor}55`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '10px',
                      marginBottom: '14px',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={shipSpec.image}
                      alt={shipSpec.name}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        filter: `drop-shadow(0 8px 18px ${shipSpec.accentColor}75)`,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      fontSize: '25px',
                      fontWeight: '900',
                      color: '#ffffff',
                      marginBottom: '8px',
                      textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                    }}
                  >
                    {shipSpec.name}
                  </div>

                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      fontSize: '20px',
                      fontWeight: '900',
                    }}
                  >
                    <div
                      style={{
                        background: 'rgba(15, 23, 42, 0.85)',
                        border: '1.5px solid rgba(56, 189, 248, 0.45)',
                        borderRadius: '10px',
                        padding: '7px 10px',
                        color: '#bae6fd',
                      }}
                    >
                      السعة: 30,000 سمكة
                    </div>
                    <div
                      style={{
                        background: 'rgba(6, 78, 59, 0.55)',
                        border: '1.5px solid rgba(52, 211, 153, 0.5)',
                        borderRadius: '10px',
                        padding: '7px 10px',
                        color: '#a7f3d0',
                      }}
                    >
                      مع الحظ: 60,000 سمكة
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Included Gifts Section */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(19, 13, 40, 0.94) 0%, rgba(10, 7, 24, 0.97) 100%)',
                border: '2.5px solid rgba(234, 179, 8, 0.78)',
                borderRadius: '22px',
                padding: '22px 24px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.72)',
              }}
            >
              <div
                style={{
                  fontSize: '30px',
                  fontWeight: '900',
                  color: '#fde047',
                  textAlign: 'center',
                  marginBottom: '18px',
                  textShadow: '0 2px 8px rgba(0,0,0,0.85)',
                }}
              >
                🎁 محتويات وهدايا الباقة الكاملة
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                {[
                  { icon: '🚢', title: 'ثلاث سفن شحن أسطورية', count: '×3 سفن', color: '#38bdf8' },
                  { icon: '💎', title: 'مجوهرات فورية للرصيد', count: '+ 2,000 مجوهرة', color: '#22d3ee' },
                  { icon: '🔱', title: 'صياد ذهبي', count: '+ 6 صياد ذهبي', image: GOLDEN_HUNTER_ICON, color: '#facc15' },
                  { icon: '⚓', title: 'بحار', count: '+ 5 بحار', image: SAILOR_ICON, color: '#60a5fa' },
                  { icon: '🧭', title: 'مرشد', count: '+ 5 مرشد', image: SHIP_PILOT_ICON, color: '#c084fc' },
                  { icon: '🍀', title: 'حظ سعيد (مضاعفة الصيد)', count: '+ 6 حظ', image: LUCK_PIRATE_ICON, color: '#4ade80' },
                  { icon: '👑', title: 'مصلح يصلح كل السفن', count: '+ 5 مصلح', image: FIXER_LEGENDARY_ICON, color: '#fb923c', fullSpan: true },
                ].map((gift) => (
                  <div
                    key={gift.title}
                    style={{
                      gridColumn: gift.fullSpan ? '1 / -1' : undefined,
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: `2px solid ${gift.color}70`,
                      borderRadius: '16px',
                      padding: '14px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '62px',
                          height: '62px',
                          borderRadius: '14px',
                          background: `radial-gradient(circle, ${gift.color}35 0%, rgba(15, 23, 42, 0.95) 100%)`,
                          border: `2px solid ${gift.color}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          overflow: 'hidden',
                        }}
                      >
                        {gift.image ? (
                          <img
                            src={gift.image}
                            alt={gift.title}
                            referrerPolicy="no-referrer"
                            style={{ width: '54px', height: '54px', objectFit: 'contain' }}
                          />
                        ) : (
                          <span style={{ fontSize: '34px' }}>{gift.icon}</span>
                        )}
                      </div>
                      <span style={{ fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                        {gift.title}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: '25px',
                        fontWeight: '900',
                        color: gift.color,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {gift.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Cargo Ship Fish Showcase: سمكة الوحش العملاق */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(18, 16, 28, 0.96) 0%, rgba(28, 22, 40, 0.96) 55%, rgba(15, 14, 24, 0.98) 100%)',
                border: '2.5px solid #facc15',
                borderRadius: '22px',
                padding: '22px 24px',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.78), 0 0 24px rgba(250, 204, 21, 0.24)',
                display: 'flex',
                alignItems: 'center',
                gap: '24px',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: '210px',
                  height: '175px',
                  borderRadius: '20px',
                  background: 'radial-gradient(circle at 50% 50%, rgba(250, 204, 21, 0.22) 0%, rgba(15, 23, 42, 0.85) 75%)',
                  border: '2.5px solid rgba(250, 204, 21, 0.85)',
                  boxShadow: '0 8px 22px rgba(0, 0, 0, 0.65), 0 0 18px rgba(250, 204, 21, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px',
                  flexShrink: 0,
                  overflow: 'hidden',
                }}
              >
                <img
                  src={CARGO_SHIP_FISH.image}
                  alt={CARGO_SHIP_FISH.name}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 10px rgba(250, 204, 21, 0.35))',
                  }}
                />
              </div>

              <div style={{ flex: 1, minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'right' }}>
                <div style={{ fontSize: '21px', fontWeight: '900', color: '#c4b5fd' }}>
                  🐟 نوع السمك الحصري الذي تصطاده سفن الشحن
                </div>
                <div
                  style={{
                    fontSize: '34px',
                    fontWeight: '900',
                    color: '#fef08a',
                    textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                    lineHeight: 1.2,
                  }}
                >
                  {CARGO_SHIP_FISH.name}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '4px' }}>
                  <div
                    style={{
                      background: 'rgba(234, 179, 8, 0.18)',
                      border: '2px solid rgba(250, 204, 21, 0.7)',
                      borderRadius: '12px',
                      padding: '8px 16px',
                      fontSize: '23px',
                      fontWeight: '900',
                      color: '#fde047',
                    }}
                  >
                    سعر السمكة: {CARGO_SHIP_FISH.unitPrice} ريال
                  </div>
                  <div
                    style={{
                      background: 'rgba(56, 189, 248, 0.16)',
                      border: '2px solid rgba(56, 189, 248, 0.6)',
                      borderRadius: '12px',
                      padding: '8px 16px',
                      fontSize: '23px',
                      fontWeight: '900',
                      color: '#bae6fd',
                    }}
                  >
                    السعة: 30,000 • مع الحظ: 60,000
                  </div>
                </div>
              </div>
            </div>

            {/* 24-Hour Capacity & Profit Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '18px' }}>
              {/* Card 1: بدون الحظ */}
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(12, 24, 48, 0.95) 0%, rgba(7, 14, 30, 0.98) 100%)',
                  border: '2.5px solid #38bdf8',
                  borderRadius: '22px',
                  padding: '22px 22px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.72), 0 0 18px rgba(56, 189, 248, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div
                  style={{
                    fontSize: '28px',
                    fontWeight: '900',
                    color: '#7dd3fc',
                    textAlign: 'center',
                    borderBottom: '2px solid rgba(56, 189, 248, 0.35)',
                    paddingBottom: '12px',
                  }}
                >
                  🐟 سعة سفن الشحن (بدون الحظ)
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '23px', fontWeight: '900' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>السعة الأساسية:</span>
                    <span style={{ color: '#38bdf8', fontSize: '26px' }}>30,000 ألف سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>في 24 ساعة تجمع لك:</span>
                    <span style={{ color: '#bae6fd', fontSize: '26px' }}>720,000 سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>سعر السمكة الواحدة:</span>
                    <span style={{ color: '#fde047', fontSize: '26px' }}>14 ريال</span>
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      background: 'rgba(14, 165, 233, 0.18)',
                      border: '2px solid rgba(56, 189, 248, 0.65)',
                      borderRadius: '14px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ color: '#ffffff', fontSize: '24px' }}>مبلغ البيع:</span>
                    <span style={{ color: '#fde047', fontSize: '29px', fontWeight: '900' }}>
                      10,080,000 مليون
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: مع الحظ */}
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(8, 38, 28, 0.95) 0%, rgba(4, 22, 16, 0.98) 100%)',
                  border: '2.5px solid #22c55e',
                  borderRadius: '22px',
                  padding: '22px 22px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.72), 0 0 20px rgba(34, 197, 94, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div
                  style={{
                    fontSize: '28px',
                    fontWeight: '900',
                    color: '#86efac',
                    textAlign: 'center',
                    borderBottom: '2px solid rgba(34, 197, 94, 0.4)',
                    paddingBottom: '12px',
                  }}
                >
                  🍀 السعة مع الحظ (2x)
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '23px', fontWeight: '900' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>السعة مع الحظ:</span>
                    <span style={{ color: '#4ade80', fontSize: '26px' }}>60,000 ألف سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>تصيد لك في 24 ساعة:</span>
                    <span style={{ color: '#bbf7d0', fontSize: '26px' }}>1,440,000 سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>سعر السمكة الواحدة:</span>
                    <span style={{ color: '#fde047', fontSize: '26px' }}>14 ريال</span>
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      background: 'rgba(34, 197, 94, 0.2)',
                      border: '2px solid rgba(74, 222, 128, 0.72)',
                      borderRadius: '14px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ color: '#ffffff', fontSize: '24px' }}>مبلغ البيع:</span>
                    <span style={{ color: '#fde047', fontSize: '29px', fontWeight: '900' }}>
                      20,160,000
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Full-Width Paid Purchase CTA */}
            <button
              type="button"
              onClick={() => handlePay(CARGO_SHIPS_PACKAGE)}
              style={{
                width: '100%',
                background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
                color: '#ffffff',
                border: '3px solid #fde68a',
                borderRadius: '18px',
                padding: '20px 28px',
                fontSize: '32px',
                fontWeight: '900',
                fontFamily: 'Cairo, sans-serif',
                cursor: 'pointer',
                boxShadow: '0 10px 28px rgba(245, 158, 11, 0.52), inset 0 2px 0 rgba(255,255,255,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '14px',
                textShadow: '0 2px 6px rgba(0,0,0,0.45)',
              }}
            >
              <span>💳 اشترِ سفن الشحن الثلاث مع جميع الهدايا الآن</span>
              <span>•</span>
              <span style={{ color: '#fef08a' }}>{CARGO_SHIPS_PACKAGE.price} ر.س</span>
            </button>
          </div>
        )}

        {/* ==================== 2. TAB: أسلحه (Weapons) ==================== */}
        {shopSubTab === 'hamour' && (
          <div>
            <div
              style={{
                background: 'linear-gradient(90deg, #451a03, #78350f, #451a03)',
                border: '2px solid #f97316',
                borderRadius: '18px',
                padding: '20px 24px',
                marginBottom: '22px',
                color: '#ffedd5',
                textAlign: 'center',
                boxShadow: '0 4px 18px rgba(249, 115, 22, 0.38)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                alignItems: 'center'
              }}
            >
              <div style={{ fontSize: '28px', fontWeight: '900', color: '#ffedd5', letterSpacing: '0.2px', lineHeight: 1.35 }}>
                🚀 ترسانة الأسلحة والقنابل المدمرة (تكبير العدد وخانة الكمية حسب رغبتك)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ fontSize: '23px', color: '#fde047', fontWeight: '900' }}>⚡ كمية الشراء لكافة الأسلحة:</span>
                {[1, 3, 4, 5, 10, 50, 100].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setGlobalWeaponMultiplier(m);
                      const updated: Record<string, number> = {};
                      WEAPONS_DATA.forEach(w => { updated[w.key] = m; });
                      setWeaponBuyMultipliers(updated);
                    }}
                    style={{
                      padding: '10px 18px',
                      borderRadius: '11px',
                      fontSize: '22px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      border: globalWeaponMultiplier === m ? '2.5px solid #fde047' : '1.5px solid rgba(255,255,255,0.3)',
                      background: globalWeaponMultiplier === m ? 'linear-gradient(to bottom, #d97706, #92400e)' : 'rgba(0,0,0,0.55)',
                      color: globalWeaponMultiplier === m ? '#ffffff' : '#e2e8f0',
                      boxShadow: globalWeaponMultiplier === m ? '0 0 14px rgba(250, 204, 21, 0.65)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {m}x
                  </button>
                ))}

                {/* خانة كتابة أي كمية تريدها للكل */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.62)', padding: '8px 14px', borderRadius: '12px', border: '2px solid #f97316' }}>
                  <span style={{ fontSize: '22px', color: '#fdba74', fontWeight: '900' }}>✏️ خانة كمية مخصصة:</span>
                  <input
                    type="number"
                    min="1"
                    max="99999"
                    value={globalWeaponMultiplier}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      const next = isNaN(val) || val < 1 ? 1 : val;
                      setGlobalWeaponMultiplier(next);
                      const updated: Record<string, number> = {};
                      WEAPONS_DATA.forEach(w => { updated[w.key] = next; });
                      setWeaponBuyMultipliers(updated);
                    }}
                    style={{ width: '104px', height: '46px', background: '#1c0a03', color: '#facc15', border: '2px solid #f97316', borderRadius: '8px', textAlign: 'center', fontWeight: '900', fontSize: '25px' }}
                    title="اكتب أي كمية تريدها هنا"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '20px' }}>
              {WEAPONS_DATA.map(item => {
                const currentQty = weapons[item.key] || weapons[item.id] || (item.key === 'adBomb' ? weapons.emp_bomb : 0) || (item.key === 'atomicBomb' ? weapons.nuke_bomb : 0) || (item.key === 'smallRocket' ? weapons.small_missile : 0) || (item.key === 'mediumRocket' ? weapons.medium_missile : 0) || (item.key === 'largeRocket' ? weapons.large_missile : 0) || 0;
                const selectedQty = weaponBuyMultipliers[item.key] || globalWeaponMultiplier || 1;
                const totalCost = item.price * selectedQty;

                return (
                  <div
                    key={item.id}
                    style={{
                      background: 'linear-gradient(to bottom, rgba(42, 15, 5, 0.92), rgba(20, 6, 2, 0.97))',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                      border: '2px solid rgba(249, 115, 22, 0.78)',
                      borderRadius: '18px',
                      padding: '20px 20px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.7)',
                      position: 'relative',
                    }}
                  >
                    {/* ENLARGED QUANTITY BADGE (تكبير عدد الأسلحة المملوكة) */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '12px',
                        left: '12px',
                        background: currentQty > 0 ? 'linear-gradient(135deg, #15803d, #166534)' : 'rgba(239, 68, 68, 0.35)',
                        color: currentQty > 0 ? '#ffffff' : '#fca5a5',
                        border: currentQty > 0 ? '2px solid #4ade80' : '1.5px solid #ef4444',
                        borderRadius: '11px',
                        fontSize: '23px',
                        fontWeight: '900',
                        padding: '6px 15px',
                        boxShadow: currentQty > 0 ? '0 0 14px rgba(74, 222, 128, 0.75)' : 'none',
                        zIndex: 10,
                        letterSpacing: '0.5px'
                      }}
                    >
                      {currentQty > 0 ? `${currentQty.toLocaleString()}x` : '0x'}
                    </div>

                    <div
                      style={{
                        width: '100%',
                        height: '146px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '4px 0 14px 0',
                        background: item.bgImage
                          ? `url(${item.bgImage}) center/cover no-repeat`
                          : 'radial-gradient(circle, rgba(249, 115, 22, 0.2) 0%, rgba(20, 6, 2, 0.5) 100%)',
                        borderRadius: '16px',
                        border: '1.5px solid rgba(249, 115, 22, 0.4)',
                        overflow: 'hidden',
                        position: 'relative',
                      }}
                    >
                      {item.image ? (
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          referrerPolicy="no-referrer" 
                          style={{ 
                            position: 'relative', 
                            zIndex: 2, 
                            maxHeight: '126px', 
                            maxWidth: '126px', 
                            objectFit: 'contain', 
                            filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.85))' 
                          }} 
                        />
                      ) : (
                        <span style={{ position: 'relative', zIndex: 2, fontSize: '64px' }}>{item.icon}</span>
                      )}
                    </div>

                    <div style={{ fontSize: '30px', fontWeight: '900', color: '#fdba74', marginBottom: '10px', textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}>
                      {item.name}
                    </div>

                    {/* ENLARGED PROMINENT COUNTER BAR */}
                    <div 
                      style={{
                        width: '100%',
                        fontSize: '22px',
                        fontWeight: '900',
                        color: currentQty > 0 ? '#86efac' : '#cbd5e1',
                        background: currentQty > 0 ? 'rgba(22, 101, 52, 0.52)' : 'rgba(0,0,0,0.48)',
                        border: currentQty > 0 ? '2px solid rgba(74, 222, 128, 0.6)' : '1.5px solid rgba(148, 163, 184, 0.3)',
                        borderRadius: '12px',
                        padding: '9px 14px',
                        marginBottom: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px',
                        boxShadow: currentQty > 0 ? '0 0 10px rgba(74, 222, 128, 0.28)' : 'none'
                      }}
                    >
                      <span>لديك حالياً:</span>
                      <strong style={{ fontSize: '25px', color: currentQty > 0 ? '#4ade80' : '#f87171' }}>
                        {currentQty.toLocaleString()} قذيفة
                      </strong>
                    </div>

                    {/* Damage Badge */}
                    <div 
                      style={{
                        width: '100%',
                        fontSize: '22px',
                        color: '#fef08a',
                        fontWeight: '900',
                        background: 'rgba(234, 179, 8, 0.2)',
                        border: '1.5px solid rgba(234, 179, 8, 0.5)',
                        borderRadius: '11px',
                        padding: '8px 14px',
                        marginBottom: '14px'
                      }}
                    >
                      ⚔️ الضرر: {item.damage.toLocaleString()} نقطة
                    </div>

                    {/* QUANTITY BOX & CONTROLS (خانة إضافة الكمية حسب رغبتك) */}
                    <div style={{ width: '100%', marginBottom: '14px', background: 'rgba(0,0,0,0.52)', padding: '14px 14px', borderRadius: '14px', border: '2px solid rgba(249, 115, 22, 0.45)' }}>
                      <div style={{ fontSize: '21px', color: '#fed7aa', marginBottom: '10px', fontWeight: '900', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>🔢 خانة الكمية:</span>
                        <span style={{ color: '#facc15', fontWeight: '900', fontSize: '23px' }}>{selectedQty}x</span>
                      </div>

                      {/* Stepper + Direct Input Field */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '12px' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = Math.max(1, selectedQty - 1);
                            setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(239, 68, 68, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          -
                        </button>

                        <input
                          type="number"
                          min="1"
                          max="99999"
                          value={selectedQty}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            const next = isNaN(val) || val < 1 ? 1 : val;
                            setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: next }));
                          }}
                          style={{
                            width: '115px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '2px solid #facc15',
                            background: '#0d0401',
                            color: '#facc15',
                            textAlign: 'center',
                            fontSize: '25px',
                            fontWeight: '900',
                            padding: '0 6px'
                          }}
                          title="أدخل أي كمية تريد شراءها"
                        />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = selectedQty + 1;
                            setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(34, 197, 94, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          +
                        </button>
                      </div>

                      {/* Quick Presets: 1, 3, 4, 5, 10, 50 */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {[1, 3, 4, 5, 10, 50].map(multiplier => {
                          const isSelected = selectedQty === multiplier;
                          return (
                            <button
                              key={multiplier}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: multiplier }));
                              }}
                              style={{
                                fontSize: '19px',
                                fontWeight: '900',
                                padding: '7px 14px',
                                borderRadius: '8px',
                                border: isSelected ? '2px solid #facc15' : '1.5px solid rgba(255, 255, 255, 0.25)',
                                background: isSelected ? 'linear-gradient(to bottom, #d97706, #92400e)' : 'rgba(0, 0, 0, 0.55)',
                                color: isSelected ? '#ffffff' : '#e2e8f0',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {multiplier}x
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        if (handlePurchase) {
                          handlePurchase({
                            category: 'weapon',
                            itemId: item.key,
                            itemName: item.name,
                            costType: item.costType === 'gold' ? 'gold' : 'blueGems',
                            price: totalCost,
                            quantity: selectedQty
                          });
                        } else if (buyWeaponItem) {
                          buyWeaponItem(item.key, item.costType === 'gold' ? 'gold' : 'blueGems', item.price, selectedQty);
                        }
                      }}
                      style={{
                        width: '100%',
                        marginTop: 'auto',
                        background: item.costType === 'gold' 
                          ? 'linear-gradient(to bottom, #d97706, #b45309)'
                          : 'linear-gradient(to bottom, #2563eb, #1d4ed8)',
                        color: '#fff',
                        border: item.costType === 'gold' ? '2px solid #fef08a' : '2px solid #93c5fd',
                        borderRadius: '14px',
                        padding: '15px 14px',
                        fontSize: '23px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
                      }}
                    >
                      {item.costType === 'gold' 
                        ? `🪙 شراء (${selectedQty}x) بـ ${totalCost.toLocaleString()} ذهب` 
                        : `💎 شراء (${selectedQty}x) بـ ${totalCost.toLocaleString()} جوهرة`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 3. TAB: طواقم (Ship Crew) ==================== */}
        {shopSubTab === 'crew_services' && (
          <div>
            {/* GLOBAL CREW MULTIPLIER & CUSTOM INPUT BANNER */}
            <div
              style={{
                background: 'linear-gradient(90deg, #1e1b4b, #312e81, #1e1b4b)',
                border: '2px solid #818cf8',
                borderRadius: '18px',
                padding: '20px 24px',
                marginBottom: '24px',
                boxShadow: '0 6px 18px rgba(0,0,0,0.6)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                alignItems: 'center'
              }}
            >
              <div style={{ fontSize: '27px', fontWeight: '900', color: '#e0e7ff', letterSpacing: '0.2px', textAlign: 'center', lineHeight: 1.35 }}>
                👥 طاقم السفينة والخبراء البحريين (شراء بالكمية وتوظيف أكثر من فرد 3 أو 4 أو أي عدد)
              </div>
              <div style={{ fontSize: '20px', fontWeight: '800', color: '#fde047', textAlign: 'center', background: 'rgba(0,0,0,0.45)', padding: '6px 16px', borderRadius: '10px', border: '1px solid rgba(250, 204, 21, 0.45)' }}>
                ⏳ عند تعيين أي شخصية طاقم على سفينة يستمر التعيين 24 ساعة فقط ثم ينتهي من على السفينة
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ fontSize: '23px', color: '#c7d2fe', fontWeight: '900' }}>⚡ كمية الشراء لأفراد الطاقم:</span>
                {[1, 3, 4, 5, 10].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setGlobalCrewMultiplier(m);
                      const updated: Record<string, number> = {};
                      CREW_SHOP_ITEMS.forEach(c => { updated[c.id] = m; });
                      setCrewBuyMultipliers(updated);
                    }}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '11px',
                      fontSize: '22px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      border: globalCrewMultiplier === m ? '2.5px solid #fde047' : '1.5px solid rgba(255,255,255,0.3)',
                      background: globalCrewMultiplier === m ? 'linear-gradient(to bottom, #4f46e5, #3730a3)' : 'rgba(0,0,0,0.55)',
                      color: globalCrewMultiplier === m ? '#ffffff' : '#c7d2fe',
                      boxShadow: globalCrewMultiplier === m ? '0 0 14px rgba(129, 140, 248, 0.7)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {m}x
                  </button>
                ))}

                {/* خانة كمية مخصصة لأفراد الطاقم */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.62)', padding: '8px 14px', borderRadius: '12px', border: '2px solid #818cf8' }}>
                  <span style={{ fontSize: '22px', color: '#c7d2fe', fontWeight: '900' }}>✏️ كمية مخصصة:</span>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={globalCrewMultiplier}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      const next = isNaN(val) || val < 1 ? 1 : val;
                      setGlobalCrewMultiplier(next);
                      const updated: Record<string, number> = {};
                      CREW_SHOP_ITEMS.forEach(c => { updated[c.id] = next; });
                      setCrewBuyMultipliers(updated);
                    }}
                    style={{ width: '104px', height: '46px', background: '#0f172a', color: '#facc15', border: '2px solid #818cf8', borderRadius: '8px', textAlign: 'center', fontWeight: '900', fontSize: '25px' }}
                    title="اكتب أي كمية تريد شراءها لأفراد الطاقم"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '20px', padding: '6px 0' }}>
              {CREW_SHOP_ITEMS.map(item => {
                const normId = item.id === 'police' ? 'cop' 
                  : item.id === 'sailors' ? 'sailor' 
                  : item.id === 'gold_fisher' ? 'golden_hunter' 
                  : (item.id === 'repairer_small' || item.id === 'smallRepair') ? 'fixer_sm'
                  : (item.id === 'repairer_medium' || item.id === 'mediumRepair') ? 'fixer_md'
                  : (item.id === 'repairer_large' || item.id === 'largeRepair') ? 'fixer_lg'
                  : (item.id === 'repairer_legendary' || item.id === 'legendaryRepair') ? 'fixer_epic'
                  : item.id;
                const assignedShip = ships.find(s => (s.assignedCrew || []).includes(normId) || (s.assignedCrew || []).includes(item.id));
                const isAssigned = !!assignedShip;
                const ownedCrewQty = getCrewInventoryQty(crewInventory, item.id);
                const selectedCrewQty = crewBuyMultipliers[item.id] || globalCrewMultiplier || 1;
                const totalCrewCost = item.price * selectedCrewQty;
                const isTimed = isTimedCrewKey(normId);
                const nowTs = timerNow || Date.now();
                const expiryTs = isTimed
                  ? (assignedShip
                      ? getShipCrewExpiryTimestamp(assignedShip, crewExpirations, normId)
                      : getCrewExpiryTimestamp(crewExpirations, normId))
                  : 0;
                const isTimedActive = isTimed && isAssigned && expiryTs > nowTs;

                return (
                <div
                  key={item.id}
                  style={{
                    width: '100%',
                    minHeight: '690px',
                    borderRadius: '20px',
                    border: isAssigned ? '3px solid #22c55e' : '2.5px solid rgba(234, 179, 8, 0.85)',
                    boxShadow: isAssigned ? '0 0 20px rgba(34, 197, 94, 0.45)' : '0 12px 30px rgba(0,0,0,0.68), 0 0 18px rgba(234, 179, 8, 0.28)',
                    position: 'relative',
                    overflow: 'hidden',
                    background: '#0a1020',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                  }}
                >
                  {/* Card Background Layer */}
                  {(item as any).bgImage ? (
                    <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
                      <img
                        src={(item as any).bgImage}
                        alt="خلفية"
                        width={480}
                        height={690}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'center',
                          filter: 'brightness(0.9) contrast(1.06)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(180deg, rgba(10, 16, 32, 0.2) 0%, rgba(10, 16, 32, 0.65) 55%, rgba(6, 10, 22, 0.96) 100%)',
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'radial-gradient(ellipse at 50% 35%, rgba(37, 99, 235, 0.55) 0%, rgba(17, 43, 105, 0.75) 50%, rgba(10, 22, 52, 0.95) 90%)',
                        zIndex: 1,
                      }}
                    />
                  )}

                  {/* Top Badges (ENLARGED QUANTITY BADGE + PRICE) */}
                  <div
                    style={{
                      position: 'relative',
                      padding: '14px 16px 0 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      zIndex: 10,
                    }}
                  >
                    {/* ENLARGED OWNED QUANTITY BADGE */}
                    <div
                      style={{
                        background: ownedCrewQty > 0 ? 'linear-gradient(135deg, #15803d, #166534)' : 'rgba(239, 68, 68, 0.45)',
                        color: ownedCrewQty > 0 ? '#ffffff' : '#fca5a5',
                        border: ownedCrewQty > 0 ? '2px solid #4ade80' : '1.5px solid #ef4444',
                        borderRadius: '11px',
                        fontSize: '21px',
                        fontWeight: '900',
                        padding: '6px 14px',
                        boxShadow: ownedCrewQty > 0 ? '0 0 12px rgba(74, 222, 128, 0.65)' : 'none',
                        letterSpacing: '0.4px'
                      }}
                    >
                      {ownedCrewQty > 0 ? `${ownedCrewQty}x متوفر` : '0x غير متوفر'}
                    </div>

                    <div
                      style={{
                        background: item.costType === 'gold'
                          ? 'rgba(234, 179, 8, 0.96)'
                          : 'rgba(56, 189, 248, 0.96)',
                        color: item.costType === 'gold' ? '#000000' : '#ffffff',
                        border: item.costType === 'gold'
                          ? '2px solid #fef08a'
                          : '2px solid #7dd3fc',
                        borderRadius: '11px',
                        fontSize: '21px',
                        fontWeight: '900',
                        padding: '6px 14px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
                        backdropFilter: 'blur(4px)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span style={{ fontSize: '22px' }}>{item.costType === 'gold' ? '🪙' : '💎'}</span>
                      <span>{item.costType === 'gold' ? item.price.toLocaleString() : item.price}</span>
                    </div>
                  </div>

                  {/* Character Person Cutout Layer (Flow Layout so enlarged bottom controls never overlap character) */}
                  {item.image ? (
                    <div
                      style={{
                        position: 'relative',
                        height: '225px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 3,
                        padding: '10px 12px 4px 12px',
                        pointerEvents: 'none',
                      }}
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        width={245}
                        height={210}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        style={{
                          maxHeight: '210px',
                          maxWidth: '245px',
                          objectFit: 'contain',
                          filter: 'drop-shadow(0 14px 22px rgba(0,0,0,0.9)) drop-shadow(0 0 12px rgba(250, 204, 21, 0.45)) contrast(1.08) brightness(1.06)',
                          transition: 'transform 0.3s ease',
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        position: 'relative',
                        height: '225px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '104px',
                        filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.85))',
                        zIndex: 3,
                      }}
                    >
                      {item.icon}
                    </div>
                  )}

                  {/* Bottom Panel (Flow Layout with Enlarged, Clear Controls) */}
                  <div
                    style={{
                      position: 'relative',
                      marginTop: 'auto',
                      background: 'linear-gradient(to top, rgba(6, 10, 22, 0.98) 0%, rgba(6, 10, 22, 0.95) 84%, rgba(6, 10, 22, 0.74) 100%)',
                      backdropFilter: 'blur(8px)',
                      padding: '18px 18px 18px 18px',
                      borderTop: '2px solid rgba(250, 204, 21, 0.38)',
                      display: 'flex',
                      flexDirection: 'column',
                      textAlign: 'right',
                      direction: 'rtl',
                      zIndex: 10,
                    }}
                  >
                    {/* Title */}
                    <div
                      style={{
                        fontSize: '28px',
                        fontWeight: '900',
                        color: '#facc15',
                        marginBottom: '8px',
                        textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <span>{item.title}</span>
                      <span style={{ fontSize: '30px', flexShrink: 0 }}>{item.icon}</span>
                    </div>

                    {/* Description */}
                    <div
                      style={{
                        fontSize: '21px',
                        color: '#f1f5f9',
                        lineHeight: '1.5',
                        marginBottom: '12px',
                        textShadow: '0 1px 3px rgba(0,0,0,0.85)',
                        minHeight: '64px',
                        fontWeight: '700'
                      }}
                    >
                      {item.desc}
                    </div>

                    {/* Stars, Status, Rarity & 24h Timer */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                        padding: '8px 12px',
                        marginBottom: '12px',
                        background: 'rgba(0, 0, 0, 0.72)',
                        border: isTimedActive ? '1.5px solid rgba(56, 189, 248, 0.7)' : '1.5px solid rgba(234, 179, 8, 0.45)',
                        borderRadius: '11px',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '3px', color: '#fbbf24', fontSize: '20px' }}>
                        <span>⭐</span>
                        <span>⭐</span>
                        <span>⭐</span>
                        <span>⭐</span>
                        <span>⭐</span>
                      </div>

                      {isAssigned ? (
                        <div style={{ color: '#4ade80', fontSize: '19.5px', fontWeight: '900' }}>
                          ✔️ مُعيّن على {assignedShip?.name || 'السفينة'}
                        </div>
                      ) : (
                        <div style={{ color: '#38bdf8', fontSize: '19.5px', fontWeight: '900' }}>
                          ⚓ جاهز للتوظيف
                        </div>
                      )}

                      {isTimed && (
                        <div
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '5px 10px',
                            borderRadius: '8px',
                            background: isTimedActive ? 'rgba(14, 116, 144, 0.45)' : 'rgba(180, 83, 9, 0.35)',
                            border: isTimedActive ? '1px solid #38bdf8' : '1px solid rgba(250, 204, 21, 0.45)',
                            color: isTimedActive ? '#e0f2fe' : '#fde047',
                            fontSize: '18.5px',
                            fontWeight: '900',
                          }}
                        >
                          {isTimedActive
                            ? `⏳ متبقي على ${assignedShip?.name || 'السفينة'}: ${formatCrewRemainingTime(expiryTs, nowTs)}`
                            : '⏳ التعيين على السفينة لمدة 24 ساعة فقط'}
                        </div>
                      )}
                    </div>

                    {/* QUANTITY BOX & CONTROLS */}
                    <div style={{ width: '100%', marginBottom: '14px', background: 'rgba(0,0,0,0.56)', padding: '12px 14px', borderRadius: '14px', border: '2px solid rgba(129, 140, 248, 0.5)' }}>
                      <div style={{ fontSize: '20px', color: '#c7d2fe', marginBottom: '10px', fontWeight: '900', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span>🔢 خانة تحديد الكمية:</span>
                        <span style={{ color: '#facc15', fontWeight: '900', fontSize: '22px' }}>{selectedCrewQty}x فرد</span>
                      </div>

                      {/* Stepper + Direct Input Field */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '10px' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = Math.max(1, selectedCrewQty - 1);
                            setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(239, 68, 68, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          -
                        </button>

                        <input
                          type="number"
                          min="1"
                          max="999"
                          value={selectedCrewQty}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            const next = isNaN(val) || val < 1 ? 1 : val;
                            setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: next }));
                          }}
                          style={{
                            width: '112px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '2px solid #818cf8',
                            background: '#090d16',
                            color: '#facc15',
                            textAlign: 'center',
                            fontSize: '25px',
                            fontWeight: '900',
                            padding: '0 6px'
                          }}
                          title="أدخل أي كمية من أفراد الطاقم تريد شراءها"
                        />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = selectedCrewQty + 1;
                            setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(34, 197, 94, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          +
                        </button>
                      </div>

                      {/* Quick Presets: 1, 3, 4, 5, 10 */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {[1, 3, 4, 5, 10].map(multiplier => {
                          const isSelected = selectedCrewQty === multiplier;
                          return (
                            <button
                              key={multiplier}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: multiplier }));
                              }}
                              style={{
                                fontSize: '20px',
                                fontWeight: '900',
                                padding: '7px 14px',
                                borderRadius: '8px',
                                border: isSelected ? '2px solid #facc15' : '1.5px solid rgba(255, 255, 255, 0.25)',
                                background: isSelected ? 'linear-gradient(to bottom, #4f46e5, #3730a3)' : 'rgba(0, 0, 0, 0.55)',
                                color: isSelected ? '#ffffff' : '#c7d2fe',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {multiplier}x
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Multi-Crew Buy Button */}
                    <button
                      onClick={() => {
                        if (handlePurchase) {
                          handlePurchase({
                            category: 'crew',
                            itemId: item.id,
                            itemName: item.title,
                            costType: item.costType === 'gold' ? 'gold' : 'gems',
                            price: totalCrewCost,
                            quantity: selectedCrewQty
                          });
                        } else if (buyCrewService) {
                          buyCrewService(item.id, item.title, totalCrewCost, 0, item.costType, undefined, selectedCrewQty);
                        }
                      }}
                      style={{
                        width: '100%',
                        background: item.costType === 'gold' 
                          ? 'linear-gradient(to bottom, #f59e0b, #d97706)' 
                          : 'linear-gradient(to bottom, #0284c7, #0369a1)',
                        color: '#fff',
                        border: item.costType === 'gold' ? '2px solid #fde68a' : '2px solid #bae6fd',
                        borderRadius: '14px',
                        padding: '15px 12px',
                        fontSize: '22px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        boxShadow: item.costType === 'gold' ? '0 4px 14px rgba(245, 158, 11, 0.45)' : '0 4px 14px rgba(2, 132, 199, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <span style={{ fontSize: '24px' }}>🛒</span>
                      <span>
                        {item.costType === 'gold' 
                          ? `شراء وتوظيف (${selectedCrewQty}x) بـ ${totalCrewCost.toLocaleString()} ذهب` 
                          : `شراء وتوظيف (${selectedCrewQty}x) بـ ${totalCrewCost.toLocaleString()} جوهرة`}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* دروع الحماية والمضادات الساحلية (منقولة إلى أسفل تبويب الطواقم) */}
          <div style={{ marginTop: '32px' }}>
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(30, 27, 75, 0.9), rgba(49, 16, 63, 0.9))',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                border: '2px solid rgba(168, 85, 247, 0.75)',
                borderRadius: '14px',
                padding: '14px 20px',
                marginBottom: '20px',
                color: '#f3e8ff',
                fontSize: '17px',
                fontWeight: '900',
                textAlign: 'center',
                boxShadow: '0 4px 18px rgba(168, 85, 247, 0.4)',
              }}
            >
              🛡️ Protection – دروع الحماية والمضادات الساحلية
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 gap-5 md:gap-6">
              {[
                { key: 'shield_4h', title: 'درع لمدة 4 ساعات', price: 60, costType: 'gems', desc: 'حماية كاملة لمدة 4 ساعات', icon: '🛡️' },
                { key: 'shield_1d', title: 'درع لمدة يوم', price: 280, costType: 'gems', desc: 'حماية كاملة لمدة 24 ساعة', icon: '🛡️' },
                { key: 'shield_2d', title: 'درع لمدة يومين', price: 550, costType: 'gems', desc: 'حماية كاملة لمدة 48 ساعة', icon: '🛡️' },
              ].map(item => (
                <div
                  key={item.key}
                  style={{
                    background: 'linear-gradient(to bottom, rgba(24, 9, 43, 0.88), rgba(12, 4, 23, 0.95))',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                    border: '2px solid rgba(168, 85, 247, 0.7)',
                    borderRadius: '16px',
                    padding: '22px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.7)',
                  }}
                >
                  <div
                    style={{
                      width: '92px',
                      height: '92px',
                      borderRadius: '50%',
                      background: 'radial-gradient(circle, rgba(168, 85, 247, 0.35) 0%, rgba(24, 9, 43, 0.8) 100%)',
                      border: '2px solid #c084fc',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '52px',
                      margin: '6px 0 14px 0',
                      boxShadow: '0 0 20px rgba(168, 85, 247, 0.45)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '900', color: '#f3e8ff', marginBottom: '6px' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '15px', color: '#d8b4fe', marginBottom: '16px', flex: 1, fontWeight: 'bold' }}>{item.desc}</div>

                  <button
                    onClick={() => {
                      if (handlePurchase) {
                        handlePurchase({
                          category: 'shield',
                          itemId: item.key,
                          itemName: item.title,
                          costType: 'gems',
                          price: item.price
                        });
                      } else if (buyItem) {
                        buyItem({
                          category: 'shield',
                          itemId: item.key,
                          itemName: item.title,
                          costType: 'gems',
                          price: item.price
                        });
                      } else {
                        if (gems >= item.price) {
                          setGems(prev => prev - item.price);
                          if (setShieldInventory) {
                            setShieldInventory(prev => ({ ...prev, [item.key]: (prev[item.key] || 0) + 1 }));
                          }
                          emitToast(`🛡️ تم شراء [${item.title}] وإضافته للمخزن بنجاح!`, 'success');
                        } else {
                          emitToast(`❌ الجواهر غير كافية! تحتاج إلى ${item.price} 💎 جوهرة.`, 'error');
                        }
                      }
                    }}
                    style={{
                      width: '100%',
                      background: 'linear-gradient(to bottom, #a855f7, #7e22ce)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '12px',
                      padding: '12px 0',
                      fontSize: '16px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(168, 85, 247, 0.45)',
                    }}
                  >
                    💎 {item.price} جوهرة
                  </button>
                </div>
              ))}
            </div>
          </div>
          </div>
        )}


        {/* ==================== 6. TAB: خلفيات (Backgrounds) ==================== */}
        {shopSubTab === 'backgrounds' && (
          <div>
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(6, 78, 59, 0.9), rgba(2, 44, 34, 0.9))',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                border: '2px solid rgba(16, 185, 129, 0.75)',
                borderRadius: '14px',
                padding: '14px 20px',
                marginBottom: '20px',
                color: '#a7f3d0',
                fontSize: '16px',
                fontWeight: '900',
                textAlign: 'center',
                boxShadow: '0 4px 18px rgba(16, 185, 129, 0.35)',
              }}
            >
              🖼️ خلفيات الميناء – بدّل بين الخلفية الحالية والخلفية الجديدة مجاناً في أي وقت
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
                gap: '16px',
              }}
            >
              {HARBOR_BACKGROUNDS.map((bg) => {
                const isEquipped =
                  bgTheme === bg.id || (!HARBOR_BACKGROUNDS.some((item) => item.id === bgTheme) && bg.id === 'classic');
                return (
                  <div
                    key={bg.id}
                    style={{
                      background: 'linear-gradient(to bottom, rgba(6, 35, 28, 0.92), rgba(3, 20, 16, 0.96))',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                      border: isEquipped ? '2.5px solid #facc15' : '2px solid rgba(16, 185, 129, 0.65)',
                      borderRadius: '16px',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      position: 'relative',
                      boxShadow: isEquipped ? '0 0 22px rgba(250, 204, 21, 0.4)' : '0 6px 18px rgba(0,0,0,0.6)',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 10',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        position: 'relative',
                        marginBottom: '12px',
                        border: isEquipped ? '1.5px solid rgba(250, 204, 21, 0.7)' : '1px solid rgba(16, 185, 129, 0.45)',
                        background: '#041410',
                      }}
                    >
                      <img
                        src={bg.image}
                        alt={bg.title}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: '8px',
                          right: '8px',
                          background: isEquipped ? 'rgba(234, 179, 8, 0.95)' : 'rgba(6, 78, 59, 0.9)',
                          color: isEquipped ? '#000' : '#a7f3d0',
                          fontSize: '11px',
                          fontWeight: '900',
                          padding: '3px 9px',
                          borderRadius: '8px',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                        }}
                      >
                        {isEquipped ? 'مجهزة الآن ✓' : bg.rarity}
                      </span>
                    </div>

                    <div style={{ fontSize: '16px', fontWeight: '900', color: '#ecfdf5', marginBottom: '4px' }}>
                      {bg.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '12px', lineHeight: 1.5, minHeight: '36px' }}>
                      {bg.subtitle}
                    </div>

                    <button
                      onClick={() => buyBackground(bg)}
                      disabled={isEquipped}
                      style={{
                        width: '100%',
                        background: isEquipped
                          ? 'linear-gradient(to bottom, #eab308, #ca8a04)'
                          : 'linear-gradient(to bottom, #10b981, #047857)',
                        color: isEquipped ? '#000' : '#fff',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '11px 0',
                        fontSize: '15px',
                        fontWeight: '900',
                        cursor: isEquipped ? 'default' : 'pointer',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                        opacity: isEquipped ? 0.95 : 1,
                      }}
                    >
                      {isEquipped ? 'مجهزة الآن ✓' : bg.isFree ? 'تبديل لهذه الخلفية 🔄' : `🪙 ${bg.priceGold.toLocaleString()}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 6. TAB: شحن (Recharge) ==================== */}
        {shopSubTab === 'recharge' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Top Ocean Notice Header Banner */}
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(8, 26, 48, 0.95) 0%, rgba(3, 12, 24, 0.98) 50%, rgba(8, 26, 48, 0.95) 100%)',
                border: '1.5px solid rgba(56, 189, 248, 0.5)',
                borderRadius: '14px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                boxShadow: '0 4px 15px rgba(0,0,0,0.8), inset 0 0 10px rgba(56, 189, 248, 0.15)',
              }}
            >
              <span style={{ fontSize: '26px', color: '#38bdf8' }}>⚓</span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '21px',
                  fontWeight: '900',
                  color: '#f0f9ff',
                  textAlign: 'center',
                  flex: 1,
                  justifyContent: 'center',
                  lineHeight: '1.5',
                }}
              >
                <span style={{ color: '#facc15', fontSize: '24px' }}>⚠️</span>
                <span>جميع المبالغ بالريال السعودي، يتم إضافة الجواهر إلى حسابك مباشرة بعد إتمام الدفع.</span>
              </div>
              <span style={{ fontSize: '26px', color: '#38bdf8' }}>⚓</span>
            </div>

            {/* Gateway Status Banner (Web only; Native Mobile uses official Store IAP) */}
            {isMobileStore ? (
              <div
                style={{
                  background: 'rgba(14, 116, 144, 0.28)',
                  border: '2px solid rgba(56, 189, 248, 0.65)',
                  borderRadius: '14px',
                  padding: '14px 18px',
                  color: '#e0f2fe',
                  fontSize: '20px',
                  fontWeight: 'bold',
                  lineHeight: '1.6',
                  textAlign: 'center',
                }}
              >
                🛡️ تتم جميع عمليات الشراء داخل التطبيق رسمياً وبأمان عبر نظام الفوترة المعتمد في {mobileStoreName}.
              </div>
            ) : (
              !paymentConfig.loading && !paymentConfig.configured && (
                <div
                  style={{
                    background: 'rgba(127, 29, 29, 0.42)',
                    border: '2px solid rgba(248, 113, 113, 0.75)',
                    borderRadius: '14px',
                    padding: '14px 18px',
                    color: '#fee2e2',
                    fontSize: '20px',
                    fontWeight: 'bold',
                    lineHeight: '1.6',
                    textAlign: 'center',
                  }}
                >
                  {paymentConfig.testKeyRejected
                    ? '⛔ تم رفض مفتاح الدفع التجريبي (Test Mode). هذا النظام يعمل بالدفع الحي الحقيقي الصارم فقط ولا يقبل المفاتيح التجريبية.'
                    : '🔒 بوابة الدفع الحقيقية غير مفعلة حالياً على السيرفر — لن يتم قبول أي دفع وهمي أو منح أي جواهر قبل ربط مفتاح الإنتاج الحقيقي (Moyasar / Stripe).'}
                </div>
              )
            )}

            {/* Quick Restore & Warning Bar */}
            <div
              style={{
                display: 'flex',
                gap: '12px',
                alignItems: 'stretch',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                disabled={isRestoringOrder}
                onClick={handleRestorePurchases}
                style={{
                  flex: '0 0 auto',
                  background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
                  border: '2px solid rgba(56, 189, 248, 0.6)',
                  borderRadius: '12px',
                  padding: '12px 22px',
                  color: '#7dd3fc',
                  fontSize: '20px',
                  fontWeight: '900',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: isRestoringOrder ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                  opacity: isRestoringOrder ? 0.7 : 1,
                }}
              >
                <span>{isRestoringOrder ? '⏳ جاري التحقق...' : '🔄 استرجاع المشتريات'}</span>
              </button>

              <div
                style={{
                  flex: 1,
                  minWidth: '280px',
                  background: 'rgba(239, 68, 68, 0.16)',
                  border: '2px solid rgba(239, 68, 68, 0.45)',
                  borderRadius: '12px',
                  padding: '12px 18px',
                  color: '#fecaca',
                  fontSize: '19px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  lineHeight: '1.45',
                }}
              >
                ⚠️ الدفع يتم عبر بوابة دفع حقيقية مرخصة فقط — لا يتم تسليم الجواهر إلا بعد التأكيد البنكي الفعلي.
              </div>
            </div>

            {restoreBanner && (
              <div
                style={{
                  background:
                    restoreBanner.type === 'success'
                      ? 'rgba(6, 78, 59, 0.5)'
                      : restoreBanner.type === 'error'
                        ? 'rgba(127, 29, 29, 0.5)'
                        : 'rgba(30, 41, 59, 0.75)',
                  border: `2px solid ${
                    restoreBanner.type === 'success'
                      ? '#34d399'
                      : restoreBanner.type === 'error'
                        ? '#f87171'
                        : '#38bdf8'
                  }`,
                  borderRadius: '12px',
                  padding: '14px 18px',
                  color: '#fff',
                  fontSize: '20px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span>{restoreBanner.message}</span>
                <button
                  type="button"
                  onClick={() => setRestoreBanner(null)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#f1f5f9',
                    cursor: 'pointer',
                    fontSize: '22px',
                    fontWeight: 'bold',
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            {/* Packages Vertical List - Enlarged for 1024px mobile viewport clarity */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '6px' }}>
              {filteredRecharge.map(pkg => (
                <div
                  key={pkg.id}
                  style={{
                    position: 'relative',
                    direction: 'ltr',
                    background: 'linear-gradient(90deg, rgba(8, 22, 38, 0.96) 0%, rgba(3, 10, 20, 0.98) 50%, rgba(8, 22, 38, 0.96) 100%)',
                    border: `2px solid ${pkg.theme.cardBorder}`,
                    borderRadius: '18px',
                    padding: '16px 22px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    boxShadow: `0 4px 18px rgba(0,0,0,0.85), inset 0 0 14px ${pkg.theme.innerGlow}`,
                    overflow: 'hidden',
                  }}
                >
                  {/* Diagonal Ribbon for Top Seller if present */}
                  {pkg.ribbon && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '16px',
                        left: '-36px',
                        transform: 'rotate(-45deg)',
                        background: 'linear-gradient(90deg, #9333ea, #7e22ce)',
                        color: '#fff',
                        fontSize: '14px',
                        fontWeight: '900',
                        padding: '3px 40px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.7)',
                        border: '1px solid #c084fc',
                        zIndex: 5,
                        letterSpacing: '0.3px',
                      }}
                    >
                      {pkg.ribbon}
                    </div>
                  )}

                  {/* Far Left Column: 3D Artwork Image Container */}
                  <div
                    style={{
                      position: 'relative',
                      width: '108px',
                      height: '90px',
                      borderRadius: '14px',
                      background: 'radial-gradient(circle, rgba(14, 38, 66, 0.95) 0%, rgba(3, 12, 24, 0.98) 100%)',
                      border: '2px solid rgba(56, 189, 248, 0.65)',
                      boxShadow: 'inset 0 0 10px rgba(0,0,0,0.9), 0 0 12px rgba(56, 189, 248, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={pkg.image}
                      alt={pkg.title}
                      width={108}
                      height={90}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        filter: 'brightness(1.05) contrast(1.1)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, transparent 65%)',
                        pointerEvents: 'none',
                      }}
                    />
                  </div>

                  {/* Mid-Left Column: Base Amount */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '145px',
                      direction: 'rtl',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '36px',
                        fontWeight: '900',
                        color: '#ffffff',
                        fontFamily: 'Cairo, sans-serif',
                        lineHeight: 1.1,
                        letterSpacing: '0.5px',
                        textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 12px rgba(255,255,255,0.45)',
                      }}
                    >
                      {pkg.baseGems.toLocaleString()}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '20px',
                        color: '#7dd3fc',
                        fontWeight: '900',
                        marginTop: '3px',
                      }}
                    >
                      <span>جوهرة</span>
                      <span style={{ fontSize: '20px' }}>💎</span>
                    </div>
                  </div>

                  {/* Filigree Divider */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: 0.45,
                      color: '#d4af37',
                      fontSize: '16px',
                    }}
                  >
                    <span>◆</span>
                  </div>

                  {/* Center Column: Bonus Gifts */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '190px',
                      direction: 'rtl',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '25px',
                        fontWeight: '900',
                        color: '#fde047',
                        fontFamily: 'Cairo, sans-serif',
                        lineHeight: 1.2,
                        textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 10px rgba(250, 204, 21, 0.5)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      + {pkg.bonusGems.toLocaleString()} جوهرة
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '19px',
                        color: '#fef9c3',
                        fontWeight: '900',
                        marginTop: '3px',
                      }}
                    >
                      <span>هدية مجانية</span>
                      <span style={{ fontSize: '19px' }}>🎁</span>
                    </div>
                  </div>

                  {/* Filigree Divider */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: 0.45,
                      color: '#d4af37',
                      fontSize: '16px',
                    }}
                  >
                    <span>◆</span>
                  </div>

                  {/* Far Right Column: Price Box with % Free Pill Tag & Gradient Button */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                      minWidth: '165px',
                      flexShrink: 0,
                      direction: 'rtl',
                    }}
                  >
                    {/* Free Percentage Pill Tag */}
                    <div
                      style={{
                        background: pkg.theme.tagBg,
                        border: `1.5px solid ${pkg.theme.tagBorder}`,
                        borderRadius: '14px',
                        padding: '4px 14px',
                        fontSize: '17px',
                        fontWeight: '900',
                        color: pkg.theme.tagText,
                        boxShadow: `0 0 10px ${pkg.theme.innerGlow}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span>+{pkg.freePercent}% مجاناً</span>
                    </div>

                    {/* Price Action Button */}
                    <button
                      onClick={() => handlePay(pkg)}
                      style={{
                        width: '100%',
                        background: pkg.theme.btnGrad,
                        border: `2px solid ${pkg.theme.btnBorder}`,
                        borderRadius: '12px',
                        padding: '11px 20px',
                        color: '#ffffff',
                        fontSize: '24px',
                        fontWeight: '900',
                        fontFamily: 'Cairo, sans-serif',
                        cursor: 'pointer',
                        boxShadow: pkg.theme.btnShadow,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                      onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
                    >
                      <span>{pkg.price} ر.س</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Trust & Feature Bar - enlarged for crisp visibility */}
            <div
              style={{
                marginTop: '14px',
                direction: 'ltr',
                background: 'linear-gradient(90deg, rgba(8, 26, 48, 0.95) 0%, rgba(3, 12, 24, 0.98) 50%, rgba(8, 26, 48, 0.95) 100%)',
                border: '2px solid rgba(56, 189, 248, 0.45)',
                borderRadius: '16px',
                padding: '16px 20px',
                display: 'flex',
                justifyContent: 'space-around',
                alignItems: 'center',
                gap: '14px',
                boxShadow: '0 4px 15px rgba(0,0,0,0.8), inset 0 0 10px rgba(56, 189, 248, 0.12)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '20px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '22px' }}>🛡️</span>
                  <span>دفع آمن</span>
                </div>
                <span style={{ fontSize: '18px', color: '#7dd3fc', fontWeight: '900' }}>100%</span>
              </div>

              <div style={{ width: '1.5px', height: '36px', background: 'rgba(56, 189, 248, 0.35)' }} />

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '20px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '22px' }}>⚡</span>
                  <span>إضافة فورية</span>
                </div>
                <span style={{ fontSize: '18px', color: '#7dd3fc', fontWeight: '900' }}>للجواهر</span>
              </div>

              <div style={{ width: '1.5px', height: '36px', background: 'rgba(56, 189, 248, 0.35)' }} />

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '20px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '22px' }}>📦</span>
                  <span>أفضل العروض</span>
                </div>
                <span style={{ fontSize: '18px', color: '#7dd3fc', fontWeight: '900' }}>والباقات</span>
              </div>

              <div style={{ width: '1.5px', height: '36px', background: 'rgba(56, 189, 248, 0.35)' }} />

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '20px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '22px' }}>🎧</span>
                  <span>دعم فني</span>
                </div>
                <span style={{ fontSize: '18px', color: '#7dd3fc', fontWeight: '900' }}>24/7</span>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* Payment & Received Gifts Modal */}
      {payingItem && (() => {
        const isCargoGiftPopup =
          paymentStep === 'success' &&
          (payingItem.id === CARGO_SHIPS_BUNDLE.id || Boolean(paymentSuccessInfo?.addedCargoShips));
        const receivedShipsList =
          paymentSuccessInfo?.addedCargoShipsList && paymentSuccessInfo.addedCargoShipsList.length > 0
            ? paymentSuccessInfo.addedCargoShipsList
            : CARGO_SHIPS_BUNDLE.givesCargoShips || [];
        const receivedCrew = paymentSuccessInfo?.addedCrew || CARGO_SHIPS_BUNDLE.givesCrew || {};

        return (
        <div
          onClick={() => {
            if (paymentStep === 'success' || paymentStep === 'error' || paymentStep === 'unavailable') {
              setPayingItem(null);
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 18, 0.88)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            direction: 'rtl',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: isCargoGiftPopup
                ? 'linear-gradient(180deg, #121b3a 0%, #090f24 55%, #060a18 100%)'
                : 'linear-gradient(180deg, #0f172a 0%, #070d1a 100%)',
              border: isCargoGiftPopup ? '3px solid #facc15' : '2px solid #ca8a04',
              borderRadius: isCargoGiftPopup ? '24px' : '18px',
              maxWidth: isCargoGiftPopup ? '840px' : '430px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: isCargoGiftPopup ? '26px 28px' : '22px',
              color: '#fff',
              boxShadow: isCargoGiftPopup
                ? '0 24px 65px rgba(0, 0, 0, 0.92), 0 0 38px rgba(250, 204, 21, 0.35)'
                : '0 20px 50px rgba(0,0,0,0.9)',
              position: 'relative',
              fontFamily: 'Cairo, sans-serif',
            }}
          >
            {/* Package Summary Header (shown for standard payment / loading / error states) */}
            {!isCargoGiftPopup && (
            <div
              style={{
                background: 'rgba(30, 41, 59, 0.85)',
                border: '1px solid rgba(250, 204, 21, 0.35)',
                borderRadius: '12px',
                padding: '12px 14px',
                marginBottom: '16px',
              }}
            >
              <div style={{ fontSize: '15px', fontWeight: '900', color: '#fde047' }}>{payingItem.title}</div>
              <div style={{ fontSize: '12.5px', color: '#bae6fd', marginTop: '4px' }}>
                {payingItem.id === CARGO_SHIPS_BUNDLE.id
                  ? `تشمل 3 سفن شحن + ${payingItem.givesGems.toLocaleString()} جوهرة 💎 وكامل طواقم الهدايا بعد تأكيد الدفع البنكي`
                  : `ستحصل على: ${payingItem.givesGems.toLocaleString()} جوهرة 💎 بعد تأكيد الدفع البنكي`}
              </div>
              <strong style={{ color: '#34d399', display: 'block', marginTop: '6px', fontSize: '16px' }}>
                {`المبلغ المطلوب: ${payingItem.price} ر.س`}
              </strong>
            </div>
            )}

            {paymentStep === 'native_iap' && (
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 10px 0', color: '#38bdf8', fontSize: '16px' }}>
                  🛡️ الشراء الرسمي داخل التطبيق ({mobileStoreName})
                </h3>
                <p style={{ fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.7', marginBottom: '12px' }}>
                  تتم معالجة هذه الباقة بشكل آمن ومباشر عبر حسابك في <strong>{mobileStoreName}</strong> دون مغادرة التطبيق.
                </p>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    borderRadius: '10px',
                    padding: '8px 10px',
                    fontSize: '11.5px',
                    color: '#93c5fd',
                    fontFamily: 'monospace',
                    direction: 'ltr',
                    marginBottom: '14px',
                  }}
                >
                  SKU: {getStoreProductId(payingItem.id)}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  <button
                    type="button"
                    onClick={handleStartNativeIapPurchase}
                    style={{
                      width: '100%',
                      background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '12px',
                      fontWeight: '900',
                      fontSize: '14px',
                      cursor: 'pointer',
                    }}
                  >
                    إتمام الشراء عبر {mobileStoreName} 🔒
                  </button>
                  <button
                    type="button"
                    disabled={isRestoringOrder}
                    onClick={() => {
                      setPayingItem(null);
                      void handleRestorePurchases();
                    }}
                    style={{
                      width: '100%',
                      background: 'rgba(14, 116, 144, 0.35)',
                      color: '#bae6fd',
                      border: '1px solid rgba(56, 189, 248, 0.5)',
                      borderRadius: '10px',
                      padding: '10px',
                      fontWeight: '800',
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    استعادة المشتريات السابقة 🔄
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayingItem(null)}
                    style={{
                      width: '100%',
                      background: '#334155',
                      color: '#cbd5e1',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '9px',
                      fontWeight: 'bold',
                      fontSize: '12.5px',
                      cursor: 'pointer',
                    }}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {!isMobileStore && paymentStep === 'select' && (
              <div>
                <h3 style={{ margin: '0 0 12px 0', color: '#fbbf24', fontSize: '15.5px', textAlign: 'center' }}>
                  🔒 اختر بوابة الدفع الحقيقية الآمنة
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
                  {paymentConfig.providers
                    .filter((p) => p.enabled)
                    .map((provider) => {
                      const active = selectedProvider === provider.id;
                      return (
                        <button
                          key={provider.id}
                          type="button"
                          onClick={() => setSelectedProvider(provider.id)}
                          style={{
                            width: '100%',
                            textAlign: 'right',
                            padding: '11px 14px',
                            borderRadius: '10px',
                            background: active ? 'rgba(16, 185, 129, 0.2)' : 'rgba(15, 23, 42, 0.9)',
                            border: `1.5px solid ${active ? '#34d399' : '#334155'}`,
                            color: '#fff',
                            fontWeight: '800',
                            fontSize: '13px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <span>{provider.label}</span>
                          <span>{active ? '✅' : '○'}</span>
                        </button>
                      );
                    })}
                </div>

                <p style={{ fontSize: '11.5px', color: '#94a3b8', lineHeight: '1.6', marginBottom: '16px' }}>
                  سيتم تحويلك إلى صفحة الدفع المشفرة الرسمية لبوابة الدفع لإتمام العملية ببطاقة مدى أو فيزا أو Apple Pay بشكل حقيقي وصارم.
                </p>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={handleStartRealCheckout}
                    style={{
                      flex: 1,
                      background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '11px',
                      fontWeight: '900',
                      fontSize: '13.5px',
                      cursor: 'pointer',
                    }}
                  >
                    المتابعة للدفع الحقيقي 🔒
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayingItem(null)}
                    style={{
                      background: '#334155',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '11px 16px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {paymentStep === 'checkout' && checkoutOrder && (
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 10px 0', color: '#38bdf8', fontSize: '16px' }}>
                  💳 فاتورة الدفع الحقيقية جاهزة
                </h3>
                <p style={{ fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.7', marginBottom: '14px' }}>
                  افتح صفحة الدفع الرسمية لإتمام السداد الفعلي بمبلغ <strong>{checkoutOrder.price} ر.س</strong>، ثم اضغط على زر التحقق لاستلام الجواهر.
                </p>

                <a
                  href={checkoutOrder.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'block',
                    width: '100%',
                    background: 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)',
                    color: '#fff',
                    textDecoration: 'none',
                    borderRadius: '10px',
                    padding: '12px',
                    fontWeight: '900',
                    fontSize: '14px',
                    marginBottom: '10px',
                    border: '1px solid #38bdf8',
                  }}
                >
                  فتح صفحة الدفع الآمنة الرسمية 💳
                </a>

                <button
                  type="button"
                  onClick={() => verifyAndCreditOrder(checkoutOrder)}
                  style={{
                    width: '100%',
                    background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '11px',
                    fontWeight: '900',
                    fontSize: '13.5px',
                    cursor: 'pointer',
                    marginBottom: '10px',
                  }}
                >
                  تأكيد إتمام الدفع واستلام الجواهر 🔄
                </button>

                <button
                  type="button"
                  onClick={() => setPayingItem(null)}
                  style={{
                    width: '100%',
                    background: '#334155',
                    color: '#cbd5e1',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '9px',
                    fontWeight: 'bold',
                    fontSize: '12.5px',
                    cursor: 'pointer',
                  }}
                >
                  إغلاق
                </button>
              </div>
            )}

            {(paymentStep === 'loading' || paymentStep === 'verifying') && (
              <div style={{ textAlign: 'center', padding: '22px 0' }}>
                <strong style={{ fontSize: '14.5px', color: '#fbbf24' }}>
                  {paymentStep === 'verifying'
                    ? '⏳ جاري التحقق الصارم من السداد لدى بوابة الدفع...'
                    : payingItem.price <= 0
                      ? '⏳ جاري تسليم الباقة والهدايا إلى حسابك...'
                      : '⏳ جاري تجهيز فاتورة الدفع الحقيقية الآمنة...'}
                </strong>
              </div>
            )}

            {paymentStep === 'unavailable' && (
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '38px', display: 'block', marginBottom: '8px' }}>🔒</span>
                <strong style={{ fontSize: '15px', color: '#f87171', display: 'block', marginBottom: '8px' }}>
                  خدمة الشحن غير متاحة حالياً
                </strong>
                <p style={{ fontSize: '12.5px', color: '#e2e8f0', lineHeight: '1.7', marginBottom: '16px' }}>
                  {paymentError ||
                    'باقات الشحن قيد التفعيل حالياً في المتجر. يمكنك الاستمرار باللعب وجمع الذهب والجواهر داخل اللعبة أو المحاولة لاحقاً.'}
                </p>
                <button
                  type="button"
                  onClick={() => setPayingItem(null)}
                  style={{
                    width: '100%',
                    background: '#475569',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '10px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  إغلاق
                </button>
              </div>
            )}

            {paymentStep === 'error' && (
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '38px', display: 'block', marginBottom: '8px' }}>⚠️</span>
                <strong style={{ fontSize: '15px', color: '#f87171', display: 'block', marginBottom: '8px' }}>
                  لم يتم اعتماد الدفع
                </strong>
                <p style={{ fontSize: '12.5px', color: '#fecaca', lineHeight: '1.7', marginBottom: '16px' }}>
                  {paymentError || 'تعذر التحقق من سداد هذه الفاتورة.'}
                </p>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {checkoutOrder && (
                    <button
                      type="button"
                      onClick={() => setPaymentStep('checkout')}
                      style={{
                        flex: 1,
                        background: '#0284c7',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '10px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                      }}
                    >
                      العودة لصفحة الفاتورة
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPayingItem(null)}
                    style={{
                      flex: 1,
                      background: '#475569',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '10px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            )}

            {paymentStep === 'success' && isCargoGiftPopup && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Close button */}
                <button
                  type="button"
                  onClick={() => setPayingItem(null)}
                  aria-label="إغلاق"
                  style={{
                    position: 'absolute',
                    top: '16px',
                    left: '16px',
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '2px solid rgba(250, 204, 21, 0.6)',
                    color: '#fef08a',
                    fontSize: '20px',
                    fontWeight: '900',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  ✕
                </button>

                {/* Celebratory Header */}
                <div style={{ textAlign: 'center', paddingTop: '4px' }}>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '10px',
                      background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.22), rgba(250, 204, 21, 0.24), rgba(16, 185, 129, 0.22))',
                      border: '2px solid #4ade80',
                      borderRadius: '999px',
                      padding: '6px 22px',
                      fontSize: '20px',
                      fontWeight: '900',
                      color: '#86efac',
                      marginBottom: '10px',
                    }}
                  >
                    <span>✅</span>
                    <span>تم الاستلام بنجاح</span>
                  </div>
                  <div
                    style={{
                      fontSize: '32px',
                      fontWeight: '900',
                      color: '#fef08a',
                      textShadow: '0 3px 12px rgba(0, 0, 0, 0.9)',
                      lineHeight: 1.25,
                    }}
                  >
                    🎁 الهدايا المستلمة من باقة سفن الشحن
                  </div>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: '800',
                      color: '#cbd5e1',
                      marginTop: '6px',
                    }}
                  >
                    تمت إضافة السفن الثلاث وجميع الهدايا التالية إلى حسابك فوراً
                  </div>
                </div>

                {/* Received 3 Cargo Ships */}
                <div
                  style={{
                    background: 'rgba(10, 16, 36, 0.85)',
                    border: '2px solid rgba(56, 189, 248, 0.55)',
                    borderRadius: '18px',
                    padding: '16px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '22px',
                      fontWeight: '900',
                      color: '#7dd3fc',
                      marginBottom: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>🚢 السفن المستلمة (أُضيفت إلى أسطولك النشط)</span>
                    <span style={{ color: '#4ade80' }}>×{receivedShipsList.length} سفن</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
                    {receivedShipsList.map((shipSpec: any, idx: number) => (
                      <div
                        key={shipSpec.image || idx}
                        style={{
                          background: 'linear-gradient(180deg, rgba(20, 26, 52, 0.96) 0%, rgba(9, 13, 28, 0.98) 100%)',
                          border: `2px solid ${shipSpec.accentColor || '#38bdf8'}`,
                          borderRadius: '16px',
                          padding: '12px 10px',
                          textAlign: 'center',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px',
                          boxShadow: `0 6px 18px rgba(0, 0, 0, 0.6), 0 0 14px ${(shipSpec.accentColor || '#38bdf8')}35`,
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: '125px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: `radial-gradient(circle, ${(shipSpec.accentColor || '#38bdf8')}28 0%, rgba(15,23,42,0.45) 75%)`,
                            borderRadius: '12px',
                            padding: '6px',
                          }}
                        >
                          <img
                            src={shipSpec.image}
                            alt={shipSpec.name}
                            referrerPolicy="no-referrer"
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'contain',
                              filter: `drop-shadow(0 6px 12px ${(shipSpec.accentColor || '#38bdf8')}75)`,
                            }}
                          />
                        </div>
                        <div style={{ fontSize: '19px', fontWeight: '900', color: '#ffffff', lineHeight: 1.2 }}>
                          {shipSpec.name}
                        </div>
                        <div
                          style={{
                            fontSize: '15px',
                            fontWeight: '900',
                            color: '#86efac',
                            background: 'rgba(16, 185, 129, 0.18)',
                            border: '1.5px solid rgba(74, 222, 128, 0.55)',
                            borderRadius: '999px',
                            padding: '3px 12px',
                          }}
                        >
                          ✅ سعة {(Number(shipSpec.cargo) || 30000).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Received Gems & Crew Gifts List */}
                <div
                  style={{
                    background: 'rgba(15, 20, 42, 0.88)',
                    border: '2px solid rgba(250, 204, 21, 0.65)',
                    borderRadius: '18px',
                    padding: '16px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '22px',
                      fontWeight: '900',
                      color: '#fde047',
                      marginBottom: '12px',
                    }}
                  >
                    ✨ المجوهرات والطواقم المستلمة
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                    {[
                      {
                        key: 'gems',
                        title: 'مجوهرات فورية للرصيد',
                        count: `+ ${(paymentSuccessInfo?.addedGems || payingItem.givesGems || 2000).toLocaleString()} مجوهرة`,
                        image: GEM_ICON,
                        emoji: '💎',
                        color: '#22d3ee',
                      },
                      {
                        key: 'golden_hunter',
                        title: 'صياد ذهبي',
                        count: `+ ${receivedCrew.golden_hunter ?? 6} صياد ذهبي`,
                        image: GOLDEN_HUNTER_ICON,
                        emoji: '🔱',
                        color: '#facc15',
                      },
                      {
                        key: 'sailor',
                        title: 'بحار',
                        count: `+ ${receivedCrew.sailor ?? 5} بحار`,
                        image: SAILOR_ICON,
                        emoji: '⚓',
                        color: '#60a5fa',
                      },
                      {
                        key: 'guide',
                        title: 'مرشد',
                        count: `+ ${receivedCrew.guide ?? 5} مرشد`,
                        image: SHIP_PILOT_ICON,
                        emoji: '🧭',
                        color: '#c084fc',
                      },
                      {
                        key: 'luck',
                        title: 'حظ سعيد (مضاعفة الصيد)',
                        count: `+ ${receivedCrew.luck ?? 6} حظ`,
                        image: LUCK_PIRATE_ICON,
                        emoji: '🍀',
                        color: '#4ade80',
                      },
                      {
                        key: 'fixer_epic',
                        title: 'مصلح يصلح كل السفن',
                        count: `+ ${receivedCrew.fixer_epic ?? 5} مصلح`,
                        image: FIXER_LEGENDARY_ICON,
                        emoji: '👑',
                        color: '#fb923c',
                      },
                    ].map((gift) => (
                      <div
                        key={gift.key}
                        style={{
                          background: 'rgba(15, 23, 42, 0.92)',
                          border: `2px solid ${gift.color}75`,
                          borderRadius: '14px',
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <div
                            style={{
                              width: '50px',
                              height: '50px',
                              borderRadius: '12px',
                              background: `radial-gradient(circle, ${gift.color}38 0%, rgba(15, 23, 42, 0.95) 100%)`,
                              border: `1.5px solid ${gift.color}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              overflow: 'hidden',
                            }}
                          >
                            {gift.image ? (
                              <img
                                src={gift.image}
                                alt={gift.title}
                                referrerPolicy="no-referrer"
                                style={{ width: '42px', height: '42px', objectFit: 'contain' }}
                              />
                            ) : (
                              <span style={{ fontSize: '26px' }}>{gift.emoji}</span>
                            )}
                          </div>
                          <span style={{ fontSize: '19px', fontWeight: '900', color: '#ffffff' }}>
                            {gift.title}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '20px',
                            fontWeight: '900',
                            color: gift.color,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {gift.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Exclusive Fish Strip */}
                <div
                  style={{
                    background: 'linear-gradient(90deg, rgba(20, 18, 36, 0.95), rgba(34, 26, 48, 0.95))',
                    border: '2px solid rgba(250, 204, 21, 0.55)',
                    borderRadius: '14px',
                    padding: '10px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <img
                      src={CARGO_SHIP_FISH.image}
                      alt={CARGO_SHIP_FISH.name}
                      referrerPolicy="no-referrer"
                      style={{
                        width: '66px',
                        height: '52px',
                        objectFit: 'contain',
                        filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.85))',
                      }}
                    />
                    <div>
                      <div style={{ fontSize: '16px', fontWeight: '800', color: '#c4b5fd' }}>
                        السمك الحصري لسفن الشحن
                      </div>
                      <div style={{ fontSize: '21px', fontWeight: '900', color: '#fef08a' }}>
                        {CARGO_SHIP_FISH.name}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: '19px',
                      fontWeight: '900',
                      color: '#86efac',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    سعر السمكة: {CARGO_SHIP_FISH.unitPrice} ريال
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setPayingItem(null);
                      setActiveTab('harbor');
                    }}
                    style={{
                      flex: 1.4,
                      background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                      color: '#ffffff',
                      border: '2.5px solid #bbf7d0',
                      borderRadius: '14px',
                      padding: '15px 22px',
                      fontSize: '24px',
                      fontWeight: '900',
                      fontFamily: 'Cairo, sans-serif',
                      cursor: 'pointer',
                      boxShadow: '0 8px 22px rgba(34, 197, 94, 0.45)',
                      textShadow: '0 2px 4px rgba(0,0,0,0.4)',
                    }}
                  >
                    ⚓ الذهاب إلى الميناء ومشاهدة السفن
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayingItem(null)}
                    style={{
                      flex: 0.7,
                      background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
                      color: '#1a0e02',
                      border: '2.5px solid #fde68a',
                      borderRadius: '14px',
                      padding: '15px 20px',
                      fontSize: '22px',
                      fontWeight: '900',
                      fontFamily: 'Cairo, sans-serif',
                      cursor: 'pointer',
                    }}
                  >
                    حسناً ✓
                  </button>
                </div>
              </div>
            )}

            {paymentStep === 'success' && !isCargoGiftPopup && (
              <div style={{ textAlign: 'center', padding: '10px 0' }}>
                <span style={{ fontSize: '46px', display: 'block', marginBottom: '10px' }}>🎉</span>
                <strong style={{ fontSize: '16px', color: '#10b981', display: 'block', marginBottom: '6px' }}>
                  تم تأكيد الدفع الحقيقي وتسليم الباقة بنجاح!
                </strong>
                {paymentSuccessInfo && (
                  <div style={{ fontSize: '13.5px', color: '#fde047', marginBottom: '12px', lineHeight: 1.7 }}>
                    <div>تمت إضافة {paymentSuccessInfo.addedGems.toLocaleString()} جوهرة إلى رصيدك.</div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPayingItem(null)}
                  style={{
                    background: '#f59e0b',
                    color: '#000',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '9px 22px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    marginTop: '8px',
                  }}
                >
                  استلام الرصيد والعودة 🚢
                </button>
              </div>
            )}
          </div>
        </div>
        );
      })()}
    </div>
  );
}
