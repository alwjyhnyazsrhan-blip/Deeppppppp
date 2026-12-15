import React, { useEffect, useState, useRef } from 'react';
import { ShipState, ShipTowerUpgradeState } from '../types';
import ShipImage, { getAllShipImageUrls } from './ShipImage';
import ShipCrewMember, { CREW_VISUAL_MAP, sanitizeShipCrew } from './ShipCrewMember';
import { SHOP_SHIPS, GOLD_COIN_ICON, getShipDataByLevel, ShipData, SHIP_BACKGROUND_IMAGE, FISH_REWARD_DATA, getSubmarineDisplayTier, getSubmarineTag, getSubmarineUpgradeRule, getSubmarineFishInfo, getFishImageUrl, getFishUnitPrice, normalizeShipEnergyToCargo, getShipHouseUpgradeCost, getShipHouseUpgradeDurationMs, formatShipHouseUpgradeDuration, getShipHouseSkipGemCost } from '../data';
import { dispatchOptimisticFinancialTransaction, emitToast, isNetworkOnline, notifyOfflineBlocked } from '../services/financialTransaction';
import { SubmarineUpgradeModal } from './SubmarineUpgradeModal';
import { preloadImageBatch } from '../utils/imagePreloader';
import {
  getShipFishingDurationMs,
  getShipFishingTimerState,
  formatFishingCountdown,
} from '../utils/fishingTimer';

interface ShipWarehouseProps {
  shipTowerLevel: number;
  setShipTowerLevel: React.Dispatch<React.SetStateAction<number>>;
  shipTowerUpgrade: ShipTowerUpgradeState | null;
  setShipTowerUpgrade: React.Dispatch<React.SetStateAction<ShipTowerUpgradeState | null>>;
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  gems: number;
  setGems: React.Dispatch<React.SetStateAction<number>>;
  ships: ShipState[];
  setShips: React.Dispatch<React.SetStateAction<ShipState[]>>;
  buyShipLevel: (spec: any) => void;
  crewServices?: Record<string, any>;
  setCrewServices?: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  onClose?: () => void;
}

const getFishEmoji = (fish: string): string => {
  if (FISH_REWARD_DATA[fish]?.emoji) {
    return FISH_REWARD_DATA[fish].emoji;
  }
  const clean = fish.replace(/^ال/, '').trim();
  if (FISH_REWARD_DATA[clean]?.emoji) {
    return FISH_REWARD_DATA[clean].emoji;
  }
  return '🐟';
};

export default function ShipWarehouse({
  shipTowerLevel,
  setShipTowerLevel,
  shipTowerUpgrade,
  setShipTowerUpgrade,
  gold,
  setGold,
  gems,
  setGems,
  ships,
  setShips,
  buyShipLevel,
  crewServices,
  setCrewServices,
  onClose,
}: ShipWarehouseProps) {
  const activeShips = ships.filter((s) => s.exists);
  const [timerNow, setTimerNow] = useState<number>(() => Date.now());
  const [showSubmarineUpgradeModal, setShowSubmarineUpgradeModal] = useState(false);
  const [upgradeSubmarineShipId, setUpgradeSubmarineShipId] = useState<string | undefined>(undefined);
  const [pendingSellConfirm, setPendingSellConfirm] = useState<{ shipId: string; name: string; refund: number } | null>(null);
  const hasAnyFishingShip = activeShips.some((s) => s.status === 'fishing');
  const hasActiveTowerUpgrade = Boolean(shipTowerUpgrade);

  const goldRef = useRef(gold);
  const gemsRef = useRef(gems);
  const shipsRef = useRef(ships);
  const shipTowerLevelRef = useRef(shipTowerLevel);
  const shipTowerUpgradeRef = useRef(shipTowerUpgrade);
  const crewServicesRef = useRef(crewServices);

  useEffect(() => {
    goldRef.current = gold;
  }, [gold]);
  useEffect(() => {
    gemsRef.current = gems;
  }, [gems]);
  useEffect(() => {
    shipsRef.current = ships;
  }, [ships]);
  useEffect(() => {
    shipTowerLevelRef.current = shipTowerLevel;
  }, [shipTowerLevel]);
  useEffect(() => {
    shipTowerUpgradeRef.current = shipTowerUpgrade;
  }, [shipTowerUpgrade]);
  useEffect(() => {
    crewServicesRef.current = crewServices;
  }, [crewServices]);

  useEffect(() => {
    if (!hasAnyFishingShip && !hasActiveTowerUpgrade) return;
    setTimerNow(Date.now());
    const interval = setInterval(() => {
      setTimerNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasAnyFishingShip, hasActiveTowerUpgrade]);

  useEffect(() => {
    const fishUrls = Object.values(FISH_REWARD_DATA)
      .map((entry: any) => entry?.image)
      .filter((u): u is string => Boolean(u));
    preloadImageBatch(
      [SHIP_BACKGROUND_IMAGE, ...getAllShipImageUrls(), ...fishUrls],
      6,
      'high'
    );
  }, []);

  const upgradeStat = (shipId: string, stat: 'speed' | 'capacity' | 'defense') => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('ترقية صفات القارب');
      return;
    }

    const liveShips = shipsRef.current;
    const liveGold = goldRef.current;
    const ship = liveShips.find((s) => s.id === shipId);
    if (!ship) return;

    const currentLvl =
      stat === 'speed'
        ? ship.speedLevel || 1
        : stat === 'capacity'
          ? ship.capacityLevel || 1
          : ship.defenseLevel || 1;

    if (currentLvl >= 10) {
      emitToast('⚠️ هذا التطوير وصل للحد الأقصى (مستوى 10)!', 'warning');
      return;
    }

    const cost = currentLvl * 250;
    if (liveGold < cost) {
      emitToast(`⚠️ الذهب غير كافٍ! تحتاج إلى ${cost.toLocaleString('en-US')} عملة ذهبية لتطوير هذه الصفة.`, 'error');
      return;
    }

    const newShips = liveShips.map((s) => {
      if (s.id === shipId) {
        const upgraded = {
          ...s,
          speedLevel: stat === 'speed' ? currentLvl + 1 : s.speedLevel || 1,
          capacityLevel: stat === 'capacity' ? currentLvl + 1 : s.capacityLevel || 1,
          defenseLevel: stat === 'defense' ? currentLvl + 1 : s.defenseLevel || 1,
        };
        return stat === 'capacity' ? normalizeShipEnergyToCargo(upgraded) : upgraded;
      }
      return s;
    });

    const statName = stat === 'speed' ? 'السرعة' : stat === 'capacity' ? 'السعة' : 'الدفاع الفولاذي';
    const nextGold = Math.max(0, liveGold - cost);

    dispatchOptimisticFinancialTransaction({
      goldDelta: -cost,
      ships: newShips,
      reason: `ترقية صفة ${statName} للقارب`,
      onOptimisticApply: () => {
        goldRef.current = nextGold;
        shipsRef.current = newShips;
        setGold(nextGold);
        setShips(newShips);
        emitToast(`🎉 تم ترقية صفة ${statName} إلى المستوى ${currentLvl + 1}!`, 'success');
      },
    });
  };

  const sellShip = (shipId: string) => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('بيع وتفكيك القارب');
      return;
    }

    const ship = shipsRef.current.find((s) => s.id === shipId);
    if (!ship) return;

    if ((ship.level ?? 1) <= 1) {
      emitToast(`⚠️ لا يمكن تفكيك هذا القارب لأنه في المستوى الأدنى بالفعل (المستوى 1)!`, 'warning');
      return;
    }

    const spec = SHOP_SHIPS.find((s) => s.level === ship.level) || SHOP_SHIPS[0];
    const refund = Math.floor(spec.price * 0.5);
    setPendingSellConfirm({ shipId, name: ship.name, refund });
  };

  const executeDismantleShip = (shipId: string, refund: number, shipName: string) => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('بيع وتفكيك القارب');
      return;
    }

    const liveShips = shipsRef.current;
    const liveGold = goldRef.current;
    const liveCrewServices = crewServicesRef.current;

    const newShips = liveShips.map((s) => {
      if (s.id === shipId) {
        return {
          ...s,
          name: 'قارب',
          level: 1,
          hook: 50,
          cargo: 500,
          heart: 500,
          maxHeart: 500,
          energySyncedToCargo: true,
          durationStr: '4د',
          power: 10,
          armor: 10,
          fishTypes: ['هامور'],
          imgEmoji: '🛶',
          speedLevel: 1,
          capacityLevel: 1,
          defenseLevel: 1,
          assignedCrew: [],
          crewPower: 0,
          autoFishingPaused: false,
        };
      }
      return s;
    });

    const remainingAssigned = newShips.filter(s => s.exists).flatMap(s => s.assignedCrew || []);
    const updatedCrewServices = liveCrewServices ? {
      ...liveCrewServices,
      golden_hunter: remainingAssigned.includes('golden_hunter') || remainingAssigned.includes('gold_fisher'),
      gold_fisher: remainingAssigned.includes('golden_hunter') || remainingAssigned.includes('gold_fisher'),
      luck: remainingAssigned.includes('luck'),
      sailor: remainingAssigned.includes('sailor') || remainingAssigned.includes('sailors'),
      sailors: remainingAssigned.includes('sailor') || remainingAssigned.includes('sailors'),
      guide: remainingAssigned.includes('guide'),
      cop: remainingAssigned.includes('cop') || remainingAssigned.includes('police'),
      police: remainingAssigned.includes('cop') || remainingAssigned.includes('police'),
      thief: remainingAssigned.includes('thief'),
      market_expert: remainingAssigned.includes('market_expert'),
      fixer_sm: remainingAssigned.includes('fixer_sm') || remainingAssigned.includes('repairer_small'),
      fixer_md: remainingAssigned.includes('fixer_md') || remainingAssigned.includes('repairer_medium'),
      fixer_lg: remainingAssigned.includes('fixer_lg') || remainingAssigned.includes('repairer_large'),
      fixer_epic: remainingAssigned.includes('fixer_epic') || remainingAssigned.includes('repairer_legendary'),
    } : undefined;

    const nextGold = liveGold + refund;
    setPendingSellConfirm(null);

    dispatchOptimisticFinancialTransaction({
      goldDelta: refund,
      ships: newShips,
      crewServices: updatedCrewServices,
      reason: `بيع وتفكيك قارب واسترداد الذهب (${shipName}) وإخلاء طواقمها`,
      onOptimisticApply: () => {
        goldRef.current = nextGold;
        shipsRef.current = newShips;
        if (updatedCrewServices) crewServicesRef.current = updatedCrewServices;
        setGold(nextGold);
        setShips(newShips);
        if (updatedCrewServices && setCrewServices) {
          setCrewServices(updatedCrewServices);
        }
        emitToast(`💵 تم تفكيك السفينة إلى المستوى 1 وإضافة 🪙 ${refund.toLocaleString('en-US')} ذهب!`, 'success');
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', fontFamily: 'Cairo, sans-serif', padding: '16px' }} dir="rtl">
      
      {/* Top Header Bar if modal mode */}
      {onClose && (
        <div style={{
          background: 'linear-gradient(to bottom, #0f172a, #090e1a)',
          borderBottom: '2px solid rgba(234, 179, 8, 0.4)',
          borderRadius: '12px',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 4px 20px rgba(0,0,0,0.6)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #ca8a04, #854d0e)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              border: '2px solid #fef08a'
            }}>
              ⚓
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '32px', fontWeight: '900', color: '#facc15', textShadow: '0 2px 6px rgba(0,0,0,0.8)' }}>
                مستودع الأسطول
              </h2>
              <div style={{ fontSize: '18px', color: '#e2e8f0', marginTop: '4px', fontWeight: '700' }}>
                إدارة سفن الأسطول وتطوير الخصائص والشراء حسب مستوى بيت السفن
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(239, 68, 68, 0.28)',
              border: '2px solid #ef4444',
              color: '#fecaca',
              borderRadius: '12px',
              padding: '10px 24px',
              fontWeight: '900',
              fontSize: '20px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            إغلاق ✖
          </button>
        </div>
      )}

      {/* Ship House Level & Upgrade Card */}
      <div style={{
        background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)',
        border: '2px solid #6366f1',
        borderRadius: '16px',
        padding: '18px 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '14px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.5)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #4f46e5, #312e81)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '28px',
            border: '2px solid #818cf8'
          }}>
            🏰
          </div>
          <div>
            <div style={{ color: '#facc15', fontSize: '26px', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span>بيت السفن</span>
              <span style={{
                background: 'rgba(56, 189, 248, 0.2)',
                border: '2px solid #38bdf8',
                color: '#bae6fd',
                fontSize: '19px',
                fontWeight: '900',
                padding: '4px 14px',
                borderRadius: '10px'
              }}>
                مستوى {shipTowerLevel}
              </span>
            </div>
            <div style={{ color: '#f1f5f9', fontSize: '18.5px', marginTop: '6px', lineHeight: '1.6', fontWeight: '700' }}>
              {shipTowerLevel >= 31
                ? '⭐ بيت السفن في أقصى مستوى (31)، كافة سفن الأسطول والغواصة الأسطورية متاحة للشراء!'
                : shipTowerLevel === 30
                ? '⭐ وصلت للمستوى 30 والغواصة الأسطورية متاحة للشراء! يمكنك الترقية إلى المستوى الأقصى (31).'
                : `يمكنك شراء واستخدام السفن حتى المستوى ${shipTowerLevel}. قم بترقية بيت السفن إلى المستوى 30 لفتح الغواصة الأسطورية للشراء (أقصى مستوى 31).`}
            </div>
          </div>
        </div>

        {shipTowerUpgrade ? (
          (() => {
            const remainingMs = Math.max(0, shipTowerUpgrade.endTime - timerNow);
            const totalMs = shipTowerUpgrade.durationMs > 0 ? shipTowerUpgrade.durationMs : 1;
            const progressPct = Math.min(100, Math.max(0, Math.round(((totalMs - remainingMs) / totalMs) * 100)));
            const skipGemCost = getShipHouseSkipGemCost(shipTowerUpgrade.targetLevel);
            return (
              <div style={{
                background: 'linear-gradient(to bottom, #1e293b, #0f172a)',
                border: '2px solid #facc15',
                borderRadius: '14px',
                padding: '14px 22px',
                minWidth: '310px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                boxShadow: '0 4px 16px rgba(250, 204, 21, 0.25)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#fde047', fontSize: '17px', fontWeight: '900' }}>
                    🔨 جاري الترقية لمستوى {shipTowerUpgrade.targetLevel}
                  </span>
                  <span style={{
                    background: 'rgba(250, 204, 21, 0.16)',
                    border: '1px solid rgba(250, 204, 21, 0.5)',
                    color: '#fef08a',
                    padding: '3px 10px',
                    borderRadius: '8px',
                    fontSize: '16px',
                    fontWeight: '900',
                    direction: 'ltr'
                  }}>
                    ⏳ {remainingMs <= 0 ? 'تكتمل الآن...' : formatFishingCountdown(remainingMs)}
                  </span>
                </div>
                <div style={{ width: '100%', height: '10px', background: '#020617', borderRadius: '999px', overflow: 'hidden', border: '1px solid #334155' }}>
                  <div style={{
                    width: `${progressPct}%`,
                    height: '100%',
                    background: 'linear-gradient(to right, #eab308, #22c55e)',
                    transition: 'width 0.5s ease'
                  }} />
                </div>
                {remainingMs > 0 && (
                  <button
                    onClick={() => {
                      if (!isNetworkOnline()) {
                        notifyOfflineBlocked('تخطي وقت ترقية بيت السفن');
                        return;
                      }
                      const activeUpgrade = shipTowerUpgradeRef.current;
                      if (!activeUpgrade) return;

                      const targetLvl = Math.max(shipTowerLevelRef.current, Math.min(31, activeUpgrade.targetLevel));
                      const costGems = getShipHouseSkipGemCost(targetLvl);
                      const liveGems = gemsRef.current;

                      if (liveGems < costGems) {
                        emitToast(`⚠️ الجواهر غير كافية! تحتاج إلى 💎 ${costGems.toLocaleString('en-US')} جوهرة لتخطي وقت الترقية.`, 'error');
                        return;
                      }

                      const nextGems = Math.max(0, liveGems - costGems);
                      dispatchOptimisticFinancialTransaction({
                        gemsDelta: -costGems,
                        shipTowerLevel: targetLvl,
                        shipTowerUpgrade: null,
                        reason: `تخطي وقت ترقية بيت السفن إلى المستوى ${targetLvl}`,
                        onOptimisticApply: () => {
                          gemsRef.current = nextGems;
                          shipTowerLevelRef.current = targetLvl;
                          shipTowerUpgradeRef.current = null;
                          setGems(nextGems);
                          setShipTowerLevel(targetLvl);
                          setShipTowerUpgrade(null);
                          if (targetLvl === 30) {
                            emitToast(`⚡💎 تم تخطي الوقت وترقية بيت السفن إلى المستوى 30! الغواصة الأسطورية متاحة الآن للشراء!`, 'success');
                          } else if (targetLvl >= 31) {
                            emitToast(`⚡💎 تم تخطي الوقت وترقية بيت السفن إلى أقصى مستوى (31)!`, 'success');
                          } else {
                            emitToast(`⚡💎 تم تخطي الوقت وترقية بيت السفن بنجاح إلى المستوى ${targetLvl}!`, 'success');
                          }
                        },
                      });
                    }}
                    style={{
                      background: 'linear-gradient(to bottom, #3b82f6, #1d4ed8)',
                      color: '#fff',
                      border: '2px solid #60a5fa',
                      borderRadius: '10px',
                      padding: '8px 14px',
                      fontSize: '16px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '10px',
                      boxShadow: '0 4px 12px rgba(59, 130, 246, 0.4)'
                    }}
                  >
                    <span>⚡ تخطي الوقت فوراً</span>
                    <span style={{ background: 'rgba(0,0,0,0.35)', padding: '2px 10px', borderRadius: '8px', color: '#bae6fd' }}>
                      💎 {skipGemCost.toLocaleString('en-US')}
                    </span>
                  </button>
                )}
              </div>
            );
          })()
        ) : shipTowerLevel < 31 && (
          <button
            onClick={() => {
              if (!isNetworkOnline()) {
                notifyOfflineBlocked('ترقية بيت السفن');
                return;
              }

              const currentTowerLvl = shipTowerLevelRef.current;
              if (currentTowerLvl >= 31) return;
              if (shipTowerUpgradeRef.current) return;

              const liveGold = goldRef.current;
              const nextLvl = currentTowerLvl + 1;
              const upgradeCost = getShipHouseUpgradeCost(nextLvl);

              if (liveGold < upgradeCost) {
                emitToast(`⚠️ الذهب غير كافٍ! تحتاج إلى 🪙 ${upgradeCost.toLocaleString('en-US')} ذهب لترقية بيت السفن إلى المستوى ${nextLvl}.`, 'error');
                return;
              }

              const nextGold = Math.max(0, liveGold - upgradeCost);
              const durationMs = getShipHouseUpgradeDurationMs(nextLvl);
              const now = Date.now();
              const nextUpgrade: ShipTowerUpgradeState = {
                targetLevel: nextLvl,
                startTime: now,
                endTime: now + durationMs,
                durationMs,
              };

              dispatchOptimisticFinancialTransaction({
                goldDelta: -upgradeCost,
                shipTowerUpgrade: nextUpgrade,
                reason: `بدء ترقية بيت السفن إلى المستوى ${nextLvl}`,
                onOptimisticApply: () => {
                  goldRef.current = nextGold;
                  shipTowerUpgradeRef.current = nextUpgrade;
                  setGold(nextGold);
                  setShipTowerUpgrade(nextUpgrade);
                  emitToast(
                    `🔨 بدأت ترقية بيت السفن إلى المستوى ${nextLvl}! الوقت المستغرق: ${formatShipHouseUpgradeDuration(nextLvl)}`,
                    'success'
                  );
                },
              });
            }}
            style={{
              background: 'linear-gradient(to bottom, #10b981, #059669)',
              color: '#fff',
              border: '2px solid #34d399',
              borderRadius: '12px',
              padding: '14px 24px',
              fontSize: '20px',
              fontWeight: '900',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.45)'
            }}
          >
            <span>⚡ ترقية بيت السفن لـ ليفل {shipTowerLevel + 1}</span>
            <span style={{ color: '#fef08a', background: 'rgba(0,0,0,0.4)', padding: '4px 12px', borderRadius: '8px', fontSize: '18.5px' }}>
              🪙 {getShipHouseUpgradeCost(shipTowerLevel + 1).toLocaleString('en-US')}
            </span>
            <span style={{ color: '#e0f2fe', background: 'rgba(0,0,0,0.4)', padding: '4px 12px', borderRadius: '8px', fontSize: '17px' }}>
              ⏳ {formatShipHouseUpgradeDuration(shipTowerLevel + 1)}
            </span>
          </button>
        )}
      </div>
      
      {/* ----------------- ACTIVE SHIPS UPGRADES SECTION ----------------- */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h3 style={{
          color: '#facc15',
          fontSize: '24px',
          fontWeight: '900',
          borderBottom: '2.5px solid #ca8a04',
          paddingBottom: '10px',
          margin: '12px 0 4px 0',
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}>
          <span>🚢</span> ترقيات سفن الأسطول النشطة ({activeShips.length}/3)
        </h3>

        {activeShips.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', background: '#120b05', border: '1.5px dashed #3a200e', borderRadius: '16px', color: '#e2e8f0', fontSize: '18px', fontWeight: '700' }}>
            ⚠️ لا توجد سفن نشطة في الميناء حالياً! يرجى شراء سفينة من الأسطول بالأسفل.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {activeShips.map((ship) => {
              const isCargo = Boolean(ship.isCargoShip) || (typeof ship.customImage === 'string' && ship.customImage.includes('/assets/aistudio/ship-'));
              const speedL = ship.speedLevel || 1;
              const capL = ship.capacityLevel || 1;
              const defL = ship.defenseLevel || 1;
              const spec = SHOP_SHIPS.find((s) => s.level === ship.level) || SHOP_SHIPS[0];
              const shipData = isCargo ? null : getShipDataByLevel(ship.level || 1);

              const baseCargo = isCargo ? (typeof ship.cargo === 'number' && ship.cargo > 0 ? ship.cargo : 30000) : (shipData?.storageCapacity || spec.cargo);
              const totalCargo = isCargo ? baseCargo : Math.round(baseCargo * (1 + (capL - 1) * 0.15));
              const luckyCargo = totalCargo * 2;
              const displayDurabilityBase = isCargo ? (ship.maxHeart || baseCargo) : spec.heart;
              const displayDurabilityTotal = isCargo ? displayDurabilityBase : (spec.heart + (defL - 1) * 100);
              const displayPower = isCargo ? (ship.power || 1200) : (spec.power + (defL - 1) * 4);
              const displayFishTypes = isCargo
                ? (ship.fishTypes && ship.fishTypes.length > 0 ? ship.fishTypes : ['سمكة الوحش العملاق'])
                : (spec.fishTypes || []);

              return (
                <div
                  key={ship.id}
                  style={{
                    background: '#150d06',
                    border: isCargo ? '2px solid #a855f7' : '2px solid #ca8a04',
                    borderRadius: '16px',
                    padding: '18px',
                    boxShadow: isCargo ? '0 12px 28px rgba(0,0,0,0.85), 0 0 18px rgba(168,85,247,0.32)' : '0 12px 28px rgba(0,0,0,0.8)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    position: 'relative'
                  }}
                >
                  {/* Card Title */}
                  <div style={{ borderBottom: '1px solid #3a200e', paddingBottom: '12px' }}>
                    <h4 style={{ color: '#facc15', fontSize: '24px', fontWeight: '900', margin: '0', textShadow: '0 2px 4px rgba(0,0,0,0.7)' }}>
                      {isCargo ? '🚢' : '⚓'} {isCargo ? (ship.name || 'سفينة الشحن') : (shipData?.name || ship.name)}
                    </h4>
                    {isCargo ? (
                      <p style={{ color: '#e9d5ff', fontSize: '16.5px', fontWeight: '700', lineHeight: '1.6', margin: '6px 0 0 0' }}>
                        سفينة شحن أسطورية تصطاد سمكة الوحش العملاق بسعة 30,000 سمكة (60,000 مع الحظ) وتجمع 720,000 سمكة في 24 ساعة.
                      </p>
                    ) : shipData?.description && (
                      <p style={{ color: '#f1f5f9', fontSize: '16.5px', fontWeight: '600', lineHeight: '1.6', margin: '6px 0 0 0' }}>
                        {shipData.description}
                      </p>
                    )}
                  </div>

                  {/* Horizontal Framed Image Box */}
                  <div style={{
                    position: 'relative',
                    border: '1.5px solid #3e2b1d',
                    borderRadius: '12px',
                    padding: '0px',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    width: '100%',
                    height: '270px',
                    minHeight: '270px',
                    overflow: 'hidden',
                    backgroundColor: '#0a0d14',
                    backgroundImage: `url(${SHIP_BACKGROUND_IMAGE})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}>
                    <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ShipImage level={typeof ship.level === 'number' && ship.level > 0 ? ship.level : 1} width={280} plain={true} fill={true} customImage={ship.customImage} />
                      {ship.assignedCrew && ship.assignedCrew.length > 0 && (
                        <ShipCrewMember assignedCrew={ship.assignedCrew} shipLevel={typeof ship.level === 'number' && ship.level > 0 ? ship.level : 1} />
                      )}
                    </div>
                  </div>

                  {/* Current Level Badge, Fishing Timer & Assigned Crew below image */}
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{
                      background: isCargo ? 'rgba(168, 85, 247, 0.25)' : 'rgba(202, 138, 4, 0.22)',
                      border: isCargo ? '1.5px solid #c084fc' : '1.5px solid #ca8a04',
                      color: isCargo ? '#f3e8ff' : '#facc15',
                      borderRadius: '10px',
                      padding: '6px 18px',
                      fontSize: '16.5px',
                      fontWeight: '900',
                    }}>
                      {isCargo ? '🚢 سفينة شحن أسطورية' : `المستوى الحالي: ${ship.level}`}
                    </span>

                    {(() => {
                      const timerState = getShipFishingTimerState(ship, timerNow);
                      if (timerState.isFishing && timerState.isAutoFishing) {
                        return (
                          <span style={{
                            background: 'rgba(245, 158, 11, 0.2)',
                            border: '1.5px solid #f59e0b',
                            color: '#fde68a',
                            borderRadius: '10px',
                            padding: '6px 16px',
                            fontSize: '16px',
                            fontWeight: '800',
                          }}>
                            🔄 صيد تلقائي نشط
                          </span>
                        );
                      }
                      if (timerState.isFishing && timerState.remainingMs > 0) {
                        return (
                          <span style={{
                            background: 'rgba(14, 165, 233, 0.2)',
                            border: '1.5px solid #38bdf8',
                            color: '#e0f2fe',
                            borderRadius: '10px',
                            padding: '6px 16px',
                            fontSize: '16px',
                            fontWeight: '800',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                          }}>
                            <span>⏳ مؤقت الصيد:</span>
                            <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr', color: '#7dd3fc', fontWeight: '900' }}>
                              {formatFishingCountdown(timerState.remainingMs)}
                            </span>
                            <span style={{ color: '#bae6fd' }}>({timerState.progressPct}%)</span>
                          </span>
                        );
                      }
                      if (timerState.isReady) {
                        return (
                          <span style={{
                            background: 'rgba(16, 185, 129, 0.22)',
                            border: '1.5px solid #34d399',
                            color: '#6ee7b7',
                            borderRadius: '10px',
                            padding: '6px 16px',
                            fontSize: '16px',
                            fontWeight: '800',
                          }}>
                            ✅ اكتمل الصيد · جاهزة للجمع!
                          </span>
                        );
                      }
                      return (
                        <span style={{
                          background: 'rgba(30, 41, 59, 0.85)',
                          border: '1.5px solid #64748b',
                          color: '#f1f5f9',
                          borderRadius: '10px',
                          padding: '6px 16px',
                          fontSize: '16px',
                          fontWeight: '800',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                        }}>
                          <span>⏱️ مدة الصيد:</span>
                          <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr', color: '#facc15', fontWeight: '900' }}>
                            {formatFishingCountdown(getShipFishingDurationMs(ship))}
                          </span>
                        </span>
                      );
                    })()}

                    {sanitizeShipCrew(ship.assignedCrew).length > 0 && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: 'rgba(16, 185, 129, 0.22)',
                        border: '1.5px solid #10b981',
                        borderRadius: '10px',
                        padding: '5px 14px',
                      }}>
                        <span style={{ fontSize: '15.5px', color: '#6ee7b7', fontWeight: '800' }}>الطاقم:</span>
                        {sanitizeShipCrew(ship.assignedCrew).map(cId => {
                          const info = CREW_VISUAL_MAP[cId];
                          if (!info) return null;
                          return (
                            <span
                              key={cId}
                              title={info.name}
                              style={{
                                background: info.badgeBg,
                                border: `1px solid ${info.badgeBorder}`,
                                borderRadius: '50%',
                                width: '28px',
                                height: '28px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '16px'
                              }}
                            >
                              {info.badgeIcon}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 📋 Technical Specifications Grid */}
                  <div style={{
                    background: 'rgba(0,0,0,0.35)',
                    border: '1.5px solid #4a2a12',
                    borderRadius: '14px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px'
                  }}>
                    <h5 style={{ color: '#facc15', fontSize: '19px', fontWeight: '900', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>📋</span> المواصفات الفنية وبيانات الهيكل
                    </h5>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: '12px'
                    }}>
                      {/* Stat 1: Durability */}
                      <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '26px' }}>🛡️</span>
                        <div>
                          <div style={{ color: '#f1f5f9', fontSize: '15.5px', fontWeight: '700' }}>قوة التحمل</div>
                          <div style={{ color: '#34d399', fontWeight: '900', fontSize: '18.5px', marginTop: '2px' }}>
                            {displayDurabilityTotal.toLocaleString('en-US')}{' '}
                            <span style={{ color: '#e2e8f0', fontSize: '14.5px', fontWeight: '600' }}>(أساسي: {displayDurabilityBase.toLocaleString('en-US')})</span>
                          </div>
                        </div>
                      </div>

                      {/* Stat 2: Storage / Gold Capacity */}
                      <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '26px' }}>📦</span>
                        <div>
                          <div style={{ color: '#f1f5f9', fontSize: '15.5px', fontWeight: '700' }}>سعة التخزين (الذهب/الأسماك)</div>
                          <div style={{ color: '#facc15', fontWeight: '900', fontSize: '18.5px', marginTop: '2px' }}>
                            {totalCargo.toLocaleString('en-US')}{' '}
                            <span style={{ color: '#e2e8f0', fontSize: '14.5px', fontWeight: '600' }}>
                              (مع الحظ: {luckyCargo.toLocaleString('en-US')})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Stat 3: Fishing hook volume */}
                      <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '26px' }}>🎣</span>
                        <div>
                          <div style={{ color: '#f1f5f9', fontSize: '15.5px', fontWeight: '700' }}>معدل الصيد</div>
                          <div style={{ color: '#38bdf8', fontWeight: '900', fontSize: '17.5px', marginTop: '2px' }}>
                            {isCargo
                              ? '30,000 / ساعة (60,000 مع الحظ)'
                              : shipData ? `${shipData.withoutCrewFill} (بدون طاقم) / ${shipData.sailor} (بحار)` : `${spec.hook.toLocaleString('en-US')} سمكة`}
                          </div>
                        </div>
                      </div>

                      {/* Stat 4: Attack Power */}
                      <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '26px' }}>⚔️</span>
                        <div>
                          <div style={{ color: '#f1f5f9', fontSize: '15.5px', fontWeight: '700' }}>قوة تدمير السفن</div>
                          <div style={{ color: '#f87171', fontWeight: '900', fontSize: '18.5px', marginTop: '2px' }}>{displayPower.toLocaleString('en-US')}</div>
                        </div>
                      </div>

                      {/* Stat 5: Fill timings breakdown */}
                      {isCargo ? (
                        <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', gridColumn: '1 / -1' }}>
                          <div style={{ color: '#facc15', fontSize: '17px', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>⏱️</span> عائد الصيد خلال 24 ساعة:
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                            <div style={{ background: 'rgba(0,0,0,0.4)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.25)' }}>
                              <div style={{ fontSize: '15px', color: '#f1f5f9', fontWeight: '600' }}>بدون الحظ (24 ساعة):</div>
                              <div style={{ fontSize: '17.5px', color: '#7dd3fc', fontWeight: '900', marginTop: '2px' }}>720,000 سمكة (10,080,000 🪙)</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.4)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(52,211,153,0.3)' }}>
                              <div style={{ fontSize: '15px', color: '#f1f5f9', fontWeight: '600' }}>مع الحظ (24 ساعة):</div>
                              <div style={{ fontSize: '17.5px', color: '#6ee7b7', fontWeight: '900', marginTop: '2px' }}>1,440,000 سمكة (20,160,000 🪙)</div>
                            </div>
                          </div>
                        </div>
                      ) : shipData && (
                        <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', gridColumn: '1 / -1' }}>
                          <div style={{ color: '#facc15', fontSize: '17px', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>⏱️</span> توقيتات رحلة الصيد والامتلاء:
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                            <div style={{ background: 'rgba(0,0,0,0.4)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.2)' }}>
                              <div style={{ fontSize: '15px', color: '#f1f5f9', fontWeight: '600' }}>بدون طاقم:</div>
                              <div style={{ fontSize: '17.5px', color: '#7dd3fc', fontWeight: '900', marginTop: '2px' }}>{shipData.withoutCrewFill}</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.4)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(52,211,153,0.2)' }}>
                              <div style={{ fontSize: '15px', color: '#f1f5f9', fontWeight: '600' }}>بدون طاقم + الحظ:</div>
                              <div style={{ fontSize: '17.5px', color: '#6ee7b7', fontWeight: '900', marginTop: '2px' }}>{shipData.withoutCrewPlusLucky}</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.4)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(167,139,250,0.2)' }}>
                              <div style={{ fontSize: '15px', color: '#f1f5f9', fontWeight: '600' }}>مع البحار:</div>
                              <div style={{ fontSize: '17.5px', color: '#c4b5fd', fontWeight: '900', marginTop: '2px' }}>{shipData.sailor}</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.4)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.2)' }}>
                              <div style={{ fontSize: '15px', color: '#f1f5f9', fontWeight: '600' }}>البحار + الحظ:</div>
                              <div style={{ fontSize: '17.5px', color: '#fde047', fontWeight: '900', marginTop: '2px' }}>{shipData.sailorPlusLucky}</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Stat 6: Rare fish catches */}
                      <div style={{ background: '#1c1007', border: '1px solid #4a2a12', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px', gridColumn: '1 / -1' }}>
                        <div style={{ color: '#facc15', fontSize: '17.5px', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '22px' }}>🐟</span>
                          <span>أنواع السمك وأسعارها</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px', width: '100%' }}>
                          {displayFishTypes.map((fishName: string, fIdx: number) => {
                            const subFishInfo = isCargo ? null : getSubmarineFishInfo(spec.level);
                            const fPriceLabel = subFishInfo
                              ? subFishInfo.priceLabel
                              : getFishUnitPrice(fishName, isCargo ? undefined : spec.level);
                            const fEmoji = subFishInfo?.emoji || getFishEmoji(fishName);
                            const fImg = subFishInfo?.image || getFishImageUrl(fishName, isCargo ? undefined : spec.level);
                            const isGiantMonsterFish = fishName.includes('الوحش العملاق');
                            return (
                              <div
                                key={fIdx}
                                style={{
                                  background: 'linear-gradient(180deg, rgba(14, 116, 144, 0.25) 0%, rgba(15, 23, 42, 0.96) 100%)',
                                  border: isGiantMonsterFish ? '1.5px solid #facc15' : '1.5px solid rgba(56, 189, 248, 0.45)',
                                  borderRadius: '12px',
                                  padding: '12px 10px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  gap: '8px',
                                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 12px rgba(0,0,0,0.4)'
                                }}
                              >
                                <div
                                  style={{
                                    width: '100%',
                                    height: '86px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    background: isGiantMonsterFish
                                      ? 'radial-gradient(circle, rgba(250,204,21,0.22) 0%, rgba(2,6,23,0.55) 78%)'
                                      : 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(2,6,23,0.45) 78%)',
                                    borderRadius: '8px',
                                    padding: '4px'
                                  }}
                                >
                                  {fImg ? (
                                    <img
                                      src={fImg}
                                      alt={fishName}
                                      width={132}
                                      height={78}
                                      loading="eager"
                                      decoding="async"
                                      style={{
                                        width: '132px',
                                        height: '78px',
                                        objectFit: 'contain',
                                        filter: isGiantMonsterFish
                                          ? 'drop-shadow(0 4px 10px rgba(0,0,0,0.92)) drop-shadow(0 0 8px rgba(250,204,21,0.38))'
                                          : 'drop-shadow(0 4px 10px rgba(0,0,0,0.92)) drop-shadow(0 0 6px rgba(186,230,253,0.35)) contrast(1.08) saturate(1.1)'
                                      }}
                                    />
                                  ) : (
                                    <span style={{ fontSize: '36px' }}>{fEmoji}</span>
                                  )}
                                </div>
                                <div style={{ color: '#ffffff', fontWeight: '900', fontSize: '17.5px', textAlign: 'center' }}>{fishName}</div>
                                {fPriceLabel !== undefined && (
                                  <div style={{ color: '#fde047', fontSize: '16px', fontWeight: '800', background: 'rgba(0,0,0,0.5)', padding: '4px 12px', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.35)' }}>
                                    {fPriceLabel} 🪙
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>



                   {/* Action / Sell Row */}
                  {!isCargo && (ship.level ?? 1) > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid #3a200e', paddingTop: '10px' }}>
                      {!isCargo && (ship.level ?? 0) >= 32 && (ship.level ?? 0) < 37 ? (
                        <button
                          onClick={() => {
                            setUpgradeSubmarineShipId(ship.id);
                            setShowSubmarineUpgradeModal(true);
                          }}
                          style={{
                            background: 'linear-gradient(to bottom, #10b981, #059669)',
                            border: '1.5px solid #34d399',
                            color: '#fff',
                            borderRadius: '10px',
                            padding: '10px 18px',
                            fontSize: '16px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            boxShadow: '0 0 12px rgba(16, 185, 129, 0.4)'
                          }}
                        >
                          ⚡ ترقية الغواصة ({getSubmarineUpgradeRule(ship.level || 32)?.title})
                        </button>
                      ) : <div />}

                      <button
                        onClick={() => sellShip(ship.id)}
                        style={{
                          background: '#7f1d1d',
                          border: '1.5px solid #ef4444',
                          color: '#fff',
                          borderRadius: '10px',
                          padding: '10px 18px',
                          fontSize: '16px',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        تفكيك السفينة مقابل 🪙 {Math.floor((SHOP_SHIPS.find((s) => s.level === ship.level)?.price || 0) * 0.5).toLocaleString('en-US')} ذهب
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ----------------- IMPERIAL PURCHASE FLEET SECTION (أسطول الشراء) ----------------- */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', borderTop: '2.5px solid #ca8a04', paddingTop: '24px', marginTop: '12px' }}>
        
        {/* Section Header Description */}
        <div style={{
          background: '#150d06',
          border: '2px solid #ca8a04',
          borderRadius: '16px',
          padding: '20px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.8)'
        }}>
          <h3 style={{ color: '#facc15', fontSize: '30px', fontWeight: '900', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '32px' }}>🛒</span>
            <span>أسطول الشراء</span>
          </h3>
          <p style={{ color: '#f8fafc', fontSize: '19px', fontWeight: '700', margin: '0 0 18px 0', lineHeight: '1.6' }}>
            يظهر حسب مستوى السحر والطلب مع تقدم اللعبة الكبرى وتحصيل فخامة وخيالية لكل سفينة.
          </p>

          {/* Badges Row */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{
              background: '#2e1c0c',
              border: '2px solid #ca8a04',
              color: '#facc15',
              borderRadius: '20px',
              padding: '10px 20px',
              fontSize: '18.5px',
              fontWeight: '900'
            }}>
              مخزن السفن ({activeShips.length}/3)
            </div>
            <div style={{
              background: '#042f1a',
              border: '2px solid #10b981',
              color: '#6ee7b7',
              borderRadius: '20px',
              padding: '10px 20px',
              fontSize: '18.5px',
              fontWeight: '900'
            }}>
              النشطة: {activeShips.length} / 3
            </div>
            <div style={{
              background: '#1e293b',
              border: '2px solid #64748b',
              color: '#ffffff',
              borderRadius: '20px',
              padding: '10px 20px',
              fontSize: '18.5px',
              fontWeight: '900'
            }}>
              السعة: {activeShips.reduce((acc, s) => acc + (s.cargo || 0), 0).toLocaleString('en-US')} / 380,000
            </div>
          </div>
        </div>

        {/* Purchase Cards List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {SHOP_SHIPS.filter(spec => spec.level < 33).map((spec) => {
            const isSubmarineCard = spec.level === 32;
            const ownedSubmarine = isSubmarineCard 
              ? (ships.find((s) => s.exists && !s.isCargoShip && s.level !== undefined && s.level >= 32 && s.level < 37) ||
                 ships.find((s) => s.exists && !s.isCargoShip && s.level !== undefined && s.level >= 32 && s.level <= 37))
              : null;

            const currentLevel = ownedSubmarine ? (ownedSubmarine.level || 32) : spec.level;
            const currentSpec = isSubmarineCard && ownedSubmarine
              ? (SHOP_SHIPS.find((s) => s.level === currentLevel) || spec)
              : spec;

            // When ship house reaches max level (30), the submarine becomes available for purchase!
            const isLocked = isSubmarineCard
              ? shipTowerLevel < 30
              : (spec.level > 1 && spec.level > shipTowerLevel);
            const ownedCount = isSubmarineCard
              ? ships.filter((s) => s.exists && !s.isCargoShip && s.level !== undefined && s.level >= 32 && s.level <= 37).length
              : ships.filter((s) => s.exists && !s.isCargoShip && s.level === spec.level).length;
            const isOwned = ownedCount > 0;
            const isMaxOwned = ownedCount >= 3;

            const submarineRule = isSubmarineCard ? getSubmarineUpgradeRule(currentLevel) : null;
            const submarineFailStreak = ownedSubmarine ? Math.max(0, Math.min(2, ownedSubmarine.upgradeFailStreak || 0)) : 0;
            const submarineSuccessPct = submarineRule ? (submarineFailStreak >= 2 ? 100 : submarineRule.successRate) : 100;

            const handleOpenSubmarineUpgrade = () => {
              if (!ownedSubmarine) return;
              setUpgradeSubmarineShipId(ownedSubmarine.id);
              setShowSubmarineUpgradeModal(true);
            };

            const ownedShip = isSubmarineCard 
              ? ownedSubmarine 
              : ships.find((s) => s.exists && s.level === spec.level);

            const nextLevelForUpgrade = currentLevel + 1;
            const nextSpecForUpgrade = SHOP_SHIPS.find(s => s.level === nextLevelForUpgrade);
            const shipData = getShipDataByLevel(spec.level);

            return (
              <div
                key={spec.level}
                style={{
                  background: isSubmarineCard ? 'linear-gradient(to bottom, #111827, #1e1b4b)' : '#120a05',
                  border: isSubmarineCard ? '3px solid #818cf8' : '2.5px solid #4a2a12',
                  borderRadius: '18px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.8)',
                  position: 'relative'
                }}
              >
                {/* Card Top Bar (Owned tag / Lvl Tag + Action Button) */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid #3a200e', paddingBottom: '14px', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
                    {isOwned && (
                      <span style={{
                        background: isMaxOwned ? '#b45309' : '#15803d',
                        color: '#fff',
                        fontSize: '18px',
                        fontWeight: '900',
                        padding: '6px 14px',
                        borderRadius: '8px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        {isSubmarineCard
                          ? (isMaxOwned ? 'مملوكة بالكامل (3/3) ⭐' : `مملوكة (${ownedCount}/3)`)
                          : (isMaxOwned ? 'مملوكة بالكامل (3/3 أسطول كامل) ⭐' : `مملوكة (${ownedCount}/3)`)}
                      </span>
                    )}
                    <span style={{
                      color: isSubmarineCard ? '#facc15' : '#bae6fd',
                      fontWeight: '900',
                      fontSize: '20px',
                      background: isSubmarineCard ? 'rgba(250, 204, 21, 0.18)' : 'rgba(56, 189, 248, 0.16)',
                      border: isSubmarineCard ? '2px solid #facc15' : '2px solid #38bdf8',
                      borderRadius: '10px',
                      padding: '6px 16px'
                    }}>
                      {isSubmarineCard ? getSubmarineTag(currentLevel) : `Lvl ${currentLevel}`}
                    </span>
                  </div>

                  {isLocked ? (
                    <button
                      disabled
                      style={{
                        background: '#291c12',
                        color: '#fde68a',
                        border: '2px solid #92400e',
                        borderRadius: '14px',
                        padding: '13px 24px',
                        fontSize: '20px',
                        fontWeight: '900',
                        cursor: 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <span style={{ fontSize: '22px' }}>🔒</span>
                      <span>{isSubmarineCard ? 'يتطلب ترقية بيت السفن لأقصى مستوى (30)' : `يتطلب بيت السفن ليفل ${spec.level}`}</span>
                    </button>
                  ) : isSubmarineCard ? (
                    ownedSubmarine ? (
                      nextSpecForUpgrade ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <button
                            onClick={handleOpenSubmarineUpgrade}
                            style={{
                              background: 'linear-gradient(to bottom, #10b981, #059669)',
                              color: '#fff',
                              border: '2px solid #34d399',
                              borderRadius: '14px',
                              padding: '14px 22px',
                              fontSize: '20px',
                              fontWeight: '900',
                              cursor: 'pointer',
                              boxShadow: '0 0 16px rgba(16, 185, 129, 0.6)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '8px',
                              animation: 'pulse 2s infinite'
                            }}
                          >
                            <span style={{ fontSize: '23px' }}>⚡</span>
                            <span>ترقية إلى {getSubmarineDisplayTier(nextLevelForUpgrade)} ({submarineSuccessPct}% نجاح) بـ {(submarineRule?.cost || nextSpecForUpgrade.price).toLocaleString('en-US')} 🪙</span>
                          </button>
                          {ownedCount < 3 && (
                            <button
                              onClick={() => buyShipLevel(spec)}
                              style={{
                                background: 'linear-gradient(to bottom, #4f46e5, #3730a3)',
                                color: '#fff',
                                border: '2px solid #a5b4fc',
                                borderRadius: '14px',
                                padding: '14px 24px',
                                fontSize: '21px',
                                fontWeight: '900',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 6px 16px rgba(79, 70, 229, 0.5)'
                              }}
                            >
                              <span style={{ fontSize: '24px' }}>🤿</span>
                              <span>شراء غواصة أخرى ({ownedCount}/3) بـ {spec.price.toLocaleString('en-US')} 🪙</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <button
                            disabled
                            style={{
                              background: 'linear-gradient(to bottom, #b45309, #78350f)',
                              color: '#fef08a',
                              border: '2px solid #facc15',
                              borderRadius: '14px',
                              padding: '14px 22px',
                              fontSize: '20px',
                              fontWeight: '900',
                              cursor: 'default',
                              boxShadow: '0 0 15px rgba(234, 179, 8, 0.45)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px'
                            }}
                          >
                            <span style={{ fontSize: '23px' }}>👑</span>
                            <span>الغواصة في أقصى مستوى (المستوى Max ⭐)</span>
                          </button>
                          {ownedCount < 3 && (
                            <button
                              onClick={() => buyShipLevel(spec)}
                              style={{
                                background: 'linear-gradient(to bottom, #4f46e5, #3730a3)',
                                color: '#fff',
                                border: '2px solid #a5b4fc',
                                borderRadius: '14px',
                                padding: '14px 24px',
                                fontSize: '21px',
                                fontWeight: '900',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 6px 16px rgba(79, 70, 229, 0.5)'
                              }}
                            >
                              <span style={{ fontSize: '24px' }}>🤿</span>
                              <span>شراء غواصة أخرى ({ownedCount}/3) بـ {spec.price.toLocaleString('en-US')} 🪙</span>
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <button
                        onClick={() => buyShipLevel(spec)}
                        style={{
                          background: 'linear-gradient(to bottom, #4f46e5, #3730a3)',
                          color: '#fff',
                          border: '2px solid #a5b4fc',
                          borderRadius: '14px',
                          padding: '14px 26px',
                          fontSize: '22px',
                          fontWeight: '900',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          boxShadow: '0 6px 18px rgba(79, 70, 229, 0.55)'
                        }}
                      >
                        <span style={{ fontSize: '25px' }}>🤿</span>
                        <span>
                          {ownedCount > 0 ? `شراء غواصة أخرى (${ownedCount}/3) بـ ` : 'شراء الغواصة (المستوى الأساسي 0) بـ '}
                          {spec.price.toLocaleString('en-US')} 🪙
                        </span>
                      </button>
                    )
                  ) : isMaxOwned ? (
                    <button
                      disabled
                      style={{
                        background: 'rgba(202, 138, 4, 0.22)',
                        color: '#fef08a',
                        border: '2px solid #eab308',
                        borderRadius: '14px',
                        padding: '13px 24px',
                        fontSize: '20px',
                        fontWeight: '900',
                        cursor: 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <span style={{ fontSize: '22px' }}>⭐</span>
                      <span>أقصى حد مملوك (3/3 سفن)</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => buyShipLevel(spec)}
                      style={{
                        background: 'linear-gradient(to bottom, #0ea5e9, #0369a1)',
                        color: '#ffffff',
                        border: '2.5px solid #7dd3fc',
                        borderRadius: '14px',
                        padding: '14px 28px',
                        fontSize: '23px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        textShadow: '0 2px 4px rgba(0,0,0,0.6)',
                        boxShadow: '0 6px 20px rgba(2, 132, 199, 0.6)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <span style={{ fontSize: '26px' }}>{ownedCount > 0 ? '⚓' : '🛒'}</span>
                      <span>
                        {ownedCount > 0 ? `شراء سفينة أخرى (${ownedCount}/3) بـ ` : 'شراء بـ '}
                        <span style={{ color: '#fef08a' }}>{spec.price.toLocaleString('en-US')}</span> 🪙
                      </span>
                    </button>
                  )}
                </div>

                {/* Centered Ship Image box with custom ship background image */}
                <div style={{
                  position: 'relative',
                  border: '1.5px solid #2d1a0e',
                  borderRadius: '12px',
                  padding: '0px',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  width: '100%',
                  height: '250px',
                  minHeight: '250px',
                  overflow: 'hidden',
                  backgroundColor: '#0a0d14',
                  backgroundImage: `url(${SHIP_BACKGROUND_IMAGE})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}>
                  <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ShipImage level={currentLevel} width={260} plain={true} fill={true} />
                    {ownedShip && ownedShip.assignedCrew && ownedShip.assignedCrew.length > 0 && (
                      <ShipCrewMember assignedCrew={ownedShip.assignedCrew} shipLevel={currentLevel} />
                    )}
                  </div>
                </div>

                {/* Ship Name & Subtitle description */}
                <div style={{ textAlign: 'center', padding: '4px 6px' }}>
                  <h4 style={{ color: '#facc15', margin: '0 0 6px 0', fontSize: '28px', fontWeight: '900', textShadow: '0 2px 4px rgba(0,0,0,0.75)' }}>
                    {isSubmarineCard && ownedSubmarine
                      ? `غواصة الأعماق الأسطورية (${getSubmarineDisplayTier(currentLevel)} 🤿)`
                      : (shipData?.name || currentSpec.name)
                    }
                  </h4>
                  <p style={{ color: '#f8fafc', margin: '0', fontSize: '19.5px', fontWeight: '600', lineHeight: '1.6' }}>
                    {shipData?.description || currentSpec.subName}
                  </p>
                </div>

                {/* Four-Column Stats Row with vertical dividers (⏱️ Clock, ⚔️ Sword, 📦 Box, 🎣 Hook) */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  background: '#090502',
                  border: '1.5px solid #3a200e',
                  borderRadius: '12px',
                  padding: '16px 8px',
                  marginTop: '6px'
                }}>
                  {/* Col 1: Duration/Speed */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', borderLeft: '1px solid rgba(255,255,255,0.12)', gap: '6px', padding: '0 6px' }}>
                    <span style={{ fontSize: '30px' }}>⏱️</span>
                    <span style={{ fontSize: '16.5px', color: '#cbd5e1', fontWeight: '800' }}>مدة الامتلاء</span>
                    <span style={{ fontSize: '19.5px', color: '#ffffff', fontWeight: '900', textAlign: 'center' }}>
                      {shipData?.withoutCrewFill || currentSpec.durationStr}
                    </span>
                  </div>

                  {/* Col 2: Power */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', borderLeft: '1px solid rgba(255,255,255,0.12)', gap: '6px', padding: '0 6px' }}>
                    <span style={{ fontSize: '30px' }}>⚔️</span>
                    <span style={{ fontSize: '16.5px', color: '#cbd5e1', fontWeight: '800' }}>قوة الهجوم</span>
                    <span style={{ fontSize: '19.5px', color: '#f87171', fontWeight: '900' }}>{currentSpec.power.toLocaleString('en-US')}</span>
                  </div>

                  {/* Col 3: Cargo */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', borderLeft: '1px solid rgba(255,255,255,0.12)', gap: '6px', padding: '0 6px' }}>
                    <span style={{ fontSize: '30px' }}>📦</span>
                    <span style={{ fontSize: '16.5px', color: '#cbd5e1', fontWeight: '800' }}>سعة التخزين</span>
                    <span style={{ fontSize: '19.5px', color: '#facc15', fontWeight: '900' }}>
                      {(shipData?.storageCapacity || currentSpec.cargo).toLocaleString('en-US')}
                    </span>
                  </div>

                  {/* Col 4: Hook/Fishing */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '0 6px' }}>
                    <span style={{ fontSize: '30px' }}>🎣</span>
                    <span style={{ fontSize: '16.5px', color: '#cbd5e1', fontWeight: '800' }}>معدل الصيد</span>
                    <span style={{ fontSize: '19px', color: '#7dd3fc', fontWeight: '900', textAlign: 'center' }}>
                      {shipData ? `${shipData.withoutCrewFill} / ${shipData.sailor}` : currentSpec.hook.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>

                {/* Fill Timings Breakdown */}
                {shipData && (
                  <div style={{
                    background: 'rgba(0,0,0,0.45)',
                    border: '1.5px solid #3a200e',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}>
                    <div style={{ color: '#facc15', fontSize: '19px', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '22px' }}>⏱️</span> توقيتات الامتلاء وسعة الحظ:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', fontSize: '18px' }}>
                      <div style={{ background: '#1c1007', padding: '12px 14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(56,189,248,0.25)' }}>
                        <span style={{ color: '#f1f5f9', fontWeight: '700' }}>بدون طاقم:</span>
                        <span style={{ color: '#7dd3fc', fontWeight: '900', fontSize: '18.5px' }}>{shipData.withoutCrewFill}</span>
                      </div>
                      <div style={{ background: '#1c1007', padding: '12px 14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(52,211,153,0.25)' }}>
                        <span style={{ color: '#f1f5f9', fontWeight: '700' }}>مع الحظ:</span>
                        <span style={{ color: '#6ee7b7', fontWeight: '900', fontSize: '18.5px' }}>{shipData.withoutCrewPlusLucky}</span>
                      </div>
                      <div style={{ background: '#1c1007', padding: '12px 14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(167,139,250,0.25)' }}>
                        <span style={{ color: '#f1f5f9', fontWeight: '700' }}>مع البحار:</span>
                        <span style={{ color: '#c4b5fd', fontWeight: '900', fontSize: '18.5px' }}>{shipData.sailor}</span>
                      </div>
                      <div style={{ background: '#1c1007', padding: '12px 14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(251,191,36,0.25)' }}>
                        <span style={{ color: '#f1f5f9', fontWeight: '700' }}>البحار + الحظ:</span>
                        <span style={{ color: '#fde047', fontWeight: '900', fontSize: '18.5px' }}>{shipData.sailorPlusLucky}</span>
                      </div>
                    </div>
                    <div style={{ fontSize: '18.5px', color: '#f8fafc', fontWeight: '800', textAlign: 'center', marginTop: '4px' }}>
                      ✨ السعة مع الحظ السعيد: <span style={{ color: '#facc15', fontWeight: '900', fontSize: '20px' }}>{shipData.storageWithLucky.toLocaleString('en-US')}</span> سمكة/ذهب
                    </div>
                  </div>
                )}

                {/* Prominent Fish Showcase underneath stats */}
                <div style={{
                  marginTop: '6px',
                  direction: 'rtl',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  <div style={{ textAlign: 'center', fontSize: '19px', color: '#bae6fd', fontWeight: '900' }}>
                    🐟 نوع السمك المتوفر في هذه السفينة:
                  </div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'stretch',
                    justifyContent: 'center',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}>
                    {currentSpec.fishTypes && currentSpec.fishTypes.map((fish: string, idx: number) => {
                      const subFishInfo = getSubmarineFishInfo(currentLevel);
                      const emoji = subFishInfo?.emoji || getFishEmoji(fish);
                      const fImg = subFishInfo?.image || getFishImageUrl(fish, currentLevel);
                      const fPriceLabel = subFishInfo
                        ? subFishInfo.priceLabel
                        : getFishUnitPrice(fish, currentLevel);
                      return (
                        <div
                          key={idx}
                          style={{
                            flex: '1 1 180px',
                            maxWidth: '250px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '8px',
                            color: '#ffffff',
                            background: 'linear-gradient(180deg, rgba(14, 116, 144, 0.25) 0%, rgba(15, 23, 42, 0.96) 100%)',
                            padding: '14px 12px',
                            borderRadius: '12px',
                            border: '1.5px solid rgba(56, 189, 248, 0.45)',
                            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 10px rgba(0,0,0,0.45)'
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              height: '86px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(2,6,23,0.4) 80%)',
                              borderRadius: '8px',
                              padding: '4px'
                            }}
                          >
                            {fImg ? (
                              <img
                                src={fImg}
                                alt={fish}
                                width={132}
                                height={78}
                                loading="eager"
                                decoding="async"
                                style={{
                                  width: '132px',
                                  height: '78px',
                                  objectFit: 'contain',
                                  filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.92)) drop-shadow(0 0 6px rgba(186,230,253,0.35)) contrast(1.08) saturate(1.1)'
                                }}
                              />
                            ) : (
                              <span style={{ fontSize: '38px' }}>{emoji}</span>
                            )}
                          </div>
                          <span style={{ fontWeight: '900', fontSize: '20px', color: '#ffffff', textAlign: 'center' }}>{fish}</span>
                          {fPriceLabel !== undefined && (
                            <span style={{ color: '#fde047', fontSize: '18.5px', fontWeight: '900', background: 'rgba(0,0,0,0.55)', padding: '5px 14px', borderRadius: '8px', border: '1.5px solid rgba(251,191,36,0.4)' }}>
                              {fPriceLabel} 🪙
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showSubmarineUpgradeModal && (
        <SubmarineUpgradeModal
          ships={ships}
          setShips={setShips}
          gold={gold}
          setGold={setGold}
          initialShipId={upgradeSubmarineShipId}
          onClose={() => setShowSubmarineUpgradeModal(false)}
        />
      )}

      {pendingSellConfirm && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99998,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            fontFamily: 'Cairo, sans-serif',
          }}
          dir="rtl"
          onClick={() => setPendingSellConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'linear-gradient(180deg, #1e1b2e 0%, #0f172a 100%)',
              border: '2px solid #f59e0b',
              borderRadius: '18px',
              padding: '24px',
              maxWidth: '460px',
              width: '100%',
              textAlign: 'center',
              color: '#f8fafc',
              boxShadow: '0 20px 50px rgba(0,0,0,0.85)',
            }}
          >
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#facc15', marginBottom: '12px' }}>
              ⚠️ تأكيد تفكيك السفينة
            </div>
            <p style={{ fontSize: '16px', lineHeight: '1.6', color: '#e2e8f0', marginBottom: '20px' }}>
              هل أنت متأكد من تفكيك وتنزيل <strong style={{ color: '#fde047' }}>{pendingSellConfirm.name}</strong> وإعادتها إلى قارب (المستوى 1) مقابل استرداد{' '}
              <strong style={{ color: '#4ade80' }}>🪙 {pendingSellConfirm.refund.toLocaleString('en-US')} ذهب</strong>؟
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() =>
                  executeDismantleShip(pendingSellConfirm.shipId, pendingSellConfirm.refund, pendingSellConfirm.name)
                }
                style={{
                  flex: 1,
                  background: 'linear-gradient(to bottom, #dc2626, #991b1b)',
                  border: '1.5px solid #f87171',
                  color: '#fff',
                  borderRadius: '12px',
                  padding: '12px',
                  fontSize: '16px',
                  fontWeight: '900',
                  cursor: 'pointer',
                }}
              >
                نعم، تفكيك واسترداد 🪙
              </button>
              <button
                type="button"
                onClick={() => setPendingSellConfirm(null)}
                style={{
                  flex: 1,
                  background: '#334155',
                  border: '1.5px solid #64748b',
                  color: '#f1f5f9',
                  borderRadius: '12px',
                  padding: '12px',
                  fontSize: '16px',
                  fontWeight: '800',
                  cursor: 'pointer',
                }}
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
