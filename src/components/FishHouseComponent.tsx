import React, { useState, useMemo, useEffect } from 'react';
import { FISH_REWARD_DATA, getFishHouseImageUrl, getFishHouseCapacity, getFishHouseUpgradeCost, getFishImageUrl, formatFishHouseUpgradeDuration, getFishHouseSkipGemCost } from '../data';
import { FishStorageUpgradeState } from '../types';
import { formatFishingCountdown } from '../utils/fishingTimer';
import { preloadImageBatch } from '../utils/imagePreloader';

interface FishHouseComponentProps {
  userLevel: number;
  fishStorageUpgrade?: FishStorageUpgradeState | null;
  gold: number;
  gems?: number;
  redGems?: number;
  fishInventory: Record<string, number>;
  onUpgrade: () => void;
  onSkipUpgrade?: () => void;
  onSellFish: (fishName: string, amount: number, totalGold: number) => void;
  onSellAllFish?: (totalGold: number) => void;
  onClose: () => void;
}

export const getFishHouseData = (level: number) => {
  const currentLevel = Math.max(1, Math.min(Number(level) || 1, 31));
  const capacity = getFishHouseCapacity(currentLevel);
  const imageUrl = getFishHouseImageUrl(currentLevel);
  const isMaxLevel = currentLevel >= 31;
  const cost = isMaxLevel ? 0 : getFishHouseUpgradeCost(currentLevel + 1);

  return {
    level: currentLevel,
    capacity,
    cost,
    imageUrl,
    isMaxLevel,
    nextCapacity: isMaxLevel ? capacity : getFishHouseCapacity(currentLevel + 1),
    durationText: isMaxLevel ? '' : formatFishHouseUpgradeDuration(currentLevel + 1),
  };
};

// Visual characteristics for each fish card matching the royal warehouse aesthetic
const getFishVisualSpec = (name: string) => {
  const n = name.trim();
  if (n.includes('برق')) {
    return {
      symbol: '⚡🐟',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(147, 51, 234, 0.35) 0%, rgba(10, 15, 35, 0.95) 75%)',
    };
  }
  if (n.includes('نار')) {
    return {
      symbol: '🔥🐟',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(220, 38, 38, 0.35) 0%, rgba(20, 10, 25, 0.95) 75%)',
    };
  }
  if (n.includes('ذهبي') || n.includes('تنين')) {
    return {
      symbol: '👑🐉',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(234, 179, 8, 0.35) 0%, rgba(20, 15, 30, 0.95) 75%)',
    };
  }
  if (n.includes('جليدي')) {
    return {
      symbol: '❄️🐉',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(6, 182, 212, 0.35) 0%, rgba(10, 20, 40, 0.95) 75%)',
    };
  }
  if (n.includes('أزرق') && n.includes('حوت') || n.includes('حوت') || n.includes('أسطوري')) {
    return {
      symbol: '🐋',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(59, 130, 246, 0.35) 0%, rgba(10, 15, 35, 0.95) 75%)',
    };
  }
  if (n.includes('سمكة الأعماق') || n.includes('شيطان البحر') || n.includes('الشيطان البحري')) {
    return {
      symbol: n.includes('شيطان') ? '🦈' : '🐡',
      rarity: 'ملحمي' as const,
      rarityStyle: 'bg-indigo-900/90 border border-indigo-400 text-indigo-200 shadow-[0_0_10px_rgba(99,102,241,0.7)]',
      cardBorder: 'border-2 border-indigo-500 shadow-[0_0_18px_rgba(99,102,241,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(99, 102, 241, 0.32) 0%, rgba(10, 15, 35, 0.95) 75%)',
    };
  }
  if (n.includes('قمر') || n.includes('أحمر')) {
    return {
      symbol: '🐠',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(239, 68, 68, 0.25) 0%, rgba(5, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('قرش') || n.includes('مارلن') || n.includes('براكودا')) {
    return {
      symbol: '🦈',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(14, 165, 233, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('سيف')) {
    return {
      symbol: '🗡️🦈',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(14, 165, 233, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('شفنين')) {
    return {
      symbol: '🌊🐡',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(6, 182, 212, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('صفراء') || n.includes('ذهب')) {
    return {
      symbol: '🐟',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(234, 179, 8, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('هامور')) {
    return {
      symbol: '🐠',
      rarity: 'عادي' as const,
      rarityStyle: 'bg-slate-800/90 border border-slate-500 text-slate-200',
      cardBorder: 'border border-sky-500/40 hover:border-sky-400 shadow-[0_4px_12px_rgba(0,0,0,0.6)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(51, 65, 85, 0.3) 0%, rgba(4, 15, 30, 0.95) 75%)',
    };
  }
  return {
    symbol: '🐟',
    rarity: 'عادي' as const,
    rarityStyle: 'bg-slate-800/90 border border-slate-500 text-slate-200',
    cardBorder: 'border border-sky-500/40 hover:border-sky-400 shadow-[0_4px_12px_rgba(0,0,0,0.6)]',
    bgGlow: 'radial-gradient(circle at 50% 30%, rgba(14, 165, 233, 0.15) 0%, rgba(4, 15, 30, 0.95) 75%)',
  };
};

const FishHouseComponent: React.FC<FishHouseComponentProps> = ({ 
  userLevel, 
  fishStorageUpgrade = null,
  gold = 0,
  fishInventory = {},
  onUpgrade,
  onSkipUpgrade,
  onSellFish,
  onSellAllFish,
  onClose
}) => {
  const building = getFishHouseData(userLevel);
  const [timerNow, setTimerNow] = useState<number>(() => Date.now());
  const [selectedFish, setSelectedFish] = useState<string | null>(null);
  const [sellAmount, setSellAmount] = useState<number>(0);
  const [isFrozen, setIsFrozen] = useState<boolean>(false);
  const [freezeTimer] = useState<string>('23:56:34');
  const [showConfirmUpgrade, setShowConfirmUpgrade] = useState<boolean>(false);
  const [showConfirmSellAll, setShowConfirmSellAll] = useState<boolean>(false);
  const [showReceipt, setShowReceipt] = useState<boolean>(false);

  useEffect(() => {
    if (!fishStorageUpgrade) return;
    setTimerNow(Date.now());
    const interval = setInterval(() => {
      setTimerNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [fishStorageUpgrade]);
  const [receiptData, setReceiptData] = useState<{
    fishName: string;
    amount: number;
    basePrice: number;
    freshnessPenalty: number;
    finalIncome: number;
    stars: number;
  } | null>(null);

  // Filter available fish strictly from actual inventory. If empty, it remains empty!
  const displayInventory = useMemo(() => {
    const validItems: Record<string, number> = {};
    if (fishInventory && typeof fishInventory === 'object') {
      Object.entries(fishInventory).forEach(([name, count]) => {
        if (typeof count === 'number' && count > 0) {
          validItems[name] = count;
        }
      });
    }
    return validItems;
  }, [fishInventory]);

  const totalFishCount = useMemo(() => {
    return Object.values(displayInventory).reduce((sum: number, val: number) => sum + val, 0);
  }, [displayInventory]);

  useEffect(() => {
    const urls: string[] = [
      '/backgrounds/warehouse_bg.webp',
      building.imageUrl,
      ...Object.keys(displayInventory).map((name) => getFishImageUrl(name)),
    ].filter((u): u is string => Boolean(u));
    preloadImageBatch(urls, 6, 'high');
  }, [building.imageUrl, displayInventory]);

  // Base value calculation (supports full price tiers including 31-36 gold)
  const getFishUnitVal = (name: string) => {
    const trimmed = name.trim();
    const inlinePriceMatch = trimmed.match(/\((\d+)\s*🪙?\)/);
    if (inlinePriceMatch) {
      const parsedPrice = Number(inlinePriceMatch[1]);
      if (!Number.isNaN(parsedPrice) && parsedPrice > 0) {
        return parsedPrice;
      }
    }
    if (FISH_REWARD_DATA[trimmed]) return FISH_REWARD_DATA[trimmed].valPerFish;
    const stripped = trimmed
      .replace(/\([^)]*\)/g, '')
      .replace(/⭐+/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (FISH_REWARD_DATA[stripped]) return FISH_REWARD_DATA[stripped].valPerFish;
    const noAl = stripped.replace(/^ال/, '').trim();
    if (FISH_REWARD_DATA[noAl]) return FISH_REWARD_DATA[noAl].valPerFish;
    const withAl = `ال${noAl}`;
    if (FISH_REWARD_DATA[withAl]) return FISH_REWARD_DATA[withAl].valPerFish;
    return 1;
  };

  // Total value for selling all fish in storage
  const totalSellAllValue = useMemo(() => {
    return Object.entries(displayInventory).reduce((sum: number, [name, count]) => {
      return sum + Math.round((Number(count) || 0) * getFishUnitVal(name));
    }, 0);
  }, [displayInventory]);

  // Handle clicking on a fish card to open Market Detail view
  const handleSelectFish = (fishName: string) => {
    const count = displayInventory[fishName] || 0;
    setSelectedFish(fishName);
    setSellAmount(count);
    setIsFrozen(false);
  };

  // Trigger sell process -> opens receipt modal
  const handleInitiateSell = () => {
    if (!selectedFish || sellAmount <= 0) return;
    const currentPricePerUnit = getFishUnitVal(selectedFish);
    const basePrice = Math.round(sellAmount * currentPricePerUnit);
    const freshnessPenalty = isFrozen ? 0 : 0;
    const finalIncome = basePrice;

    setReceiptData({
      fishName: selectedFish,
      amount: sellAmount,
      basePrice,
      freshnessPenalty,
      finalIncome,
      stars: 3,
    });
    setShowReceipt(true);
  };

  // Finalize sale after reviewing receipt
  const handleFinalizeSell = () => {
    if (receiptData && receiptData.fishName !== 'جميع أسماك المخزن') {
      onSellFish(receiptData.fishName, receiptData.amount, receiptData.finalIncome);
    }
    setShowReceipt(false);
    setReceiptData(null);
    setSelectedFish(null);
  };

  return (
    <div 
      className="fixed inset-0 z-[120] bg-slate-950 flex flex-col justify-between text-white font-['Cairo',_sans-serif] overflow-hidden select-none" 
      dir="rtl"
      style={{
        backgroundImage: 'linear-gradient(rgba(2, 6, 23, 0.75), rgba(2, 6, 23, 0.88)), url("/backgrounds/warehouse_bg.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Dynamic Water Caustic Overlay */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-25 z-0"
        style={{
          background: 'radial-gradient(circle at 50% 20%, rgba(56, 189, 248, 0.18) 0%, transparent 70%)',
        }}
      />

      {/* ------------------ TOP NAVIGATION HUD BAR ------------------ */}
      <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-5 pt-4 pb-2 flex items-center justify-between gap-3 z-20 relative">
        {/* Storage Level & Capacity Card */}
        <div 
          className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border-2 border-sky-400/80 flex flex-col items-start justify-center shadow-xl"
          style={{
            background: 'linear-gradient(180deg, rgba(10, 62, 112, 0.95) 0%, rgba(4, 24, 54, 0.98) 100%)',
            boxShadow: '0 0 20px rgba(56, 189, 248, 0.4)'
          }}
        >
          <span className="text-sky-200 font-black text-base sm:text-lg leading-tight drop-shadow">
            مخزن السمك {building.level}
          </span>
          <span
            className="text-sm sm:text-base text-amber-300 font-black tabular-nums mt-0.5 drop-shadow"
            dir="ltr"
          >
            {totalFishCount.toLocaleString()} / {building.capacity.toLocaleString()}
          </span>
        </div>

        {/* Exit Button */}
        <button 
          onClick={onClose} 
          className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border-2 border-amber-300 text-amber-100 hover:text-white flex items-center gap-2 text-base sm:text-lg font-black transition-all active:scale-95 shadow-xl cursor-pointer shrink-0"
          style={{
            background: 'linear-gradient(180deg, #b45309 0%, #78350f 100%)',
            boxShadow: '0 0 18px rgba(245, 158, 11, 0.45)'
          }}
          title="الرجوع إلى الميناء"
        >
          <span>خروج</span>
          <span className="text-lg sm:text-xl leading-none">➔</span>
        </button>
      </div>

      {/* ------------------ MAIN FISH STORAGE CONTENT (SCREEN 1) ------------------ */}
      {!selectedFish && (
        <div className="flex-1 overflow-y-auto px-3 sm:px-5 pb-2 flex flex-col justify-between max-w-4xl mx-auto w-full relative z-10 no-scrollbar">
          
          {/* 1. GRAND 3D ROYAL EMBLEM ("مخزن السمك - ملوك الأعماق") */}
          <div className="relative w-full flex flex-col items-center mb-3">
            <div className="relative flex flex-col items-center justify-center">
              {/* Glowing Crown on Top */}
              <div className="relative z-10 -mb-2 filter drop-shadow-[0_0_14px_rgba(250,204,21,0.9)]">
                <span className="text-3xl sm:text-4xl">👑</span>
              </div>

              {/* Ornate Royal Shield Frame */}
              <div 
                className="relative px-8 sm:px-14 py-2 sm:py-2.5 rounded-2xl flex flex-col items-center justify-center border-2 border-amber-400 shadow-[0_8px_32px_rgba(0,0,0,0.95)]"
                style={{
                  background: 'radial-gradient(circle at center, #0284c7 0%, #0369a1 40%, #082847 75%, #03101f 100%)',
                  boxShadow: '0 0 25px rgba(56, 189, 248, 0.7), inset 0 0 18px rgba(250, 204, 21, 0.35)'
                }}
              >
                {/* 3D Fish Silhouette Icon */}
                <div className="text-2xl sm:text-3xl filter drop-shadow-[0_0_8px_rgba(250,204,21,0.8)] -mt-1 mb-0.5">
                  🐟
                </div>

                {/* Main Title: مخزن السمك */}
                <h1 
                  className="text-2xl sm:text-3xl font-black text-amber-300 tracking-wide"
                  style={{
                    textShadow: '0 3px 8px rgba(0,0,0,0.95), 0 0 15px rgba(250, 204, 21, 0.6)',
                  }}
                >
                  مخزن السمك
                </h1>

                {/* Subtitle: •— ملوك الأعماق —• */}
                <div 
                  className="text-xs sm:text-sm font-bold text-sky-300 tracking-wider flex items-center gap-1 -mt-0.5"
                  style={{
                    textShadow: '0 0 10px rgba(56, 189, 248, 0.8)'
                  }}
                >
                  <span>•—</span>
                  <span>ملوك الأعماق</span>
                  <span>—•</span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. FISH INVENTORY GRID */}
          <div className="w-full flex-1 mb-2">
            {Object.keys(displayInventory).length === 0 ? (
              <div className="w-full py-16 px-4 flex flex-col items-center justify-center text-center">
                <div 
                  className="w-20 h-20 rounded-full border-2 border-sky-400/40 flex items-center justify-center text-4xl mb-3 shadow-lg"
                  style={{
                    background: 'radial-gradient(circle, rgba(14, 116, 144, 0.3) 0%, rgba(2, 6, 23, 0.8) 100%)',
                    boxShadow: '0 0 25px rgba(56, 189, 248, 0.25)'
                  }}
                >
                  <span>🐟</span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-sky-200 mb-1.5 drop-shadow">
                  مخزن الأسماك فارغ حالياً
                </h3>
                <p className="text-xs sm:text-sm text-sky-300/70 max-w-xs leading-relaxed">
                  لا توجد أسماك في المخزن الآن. أرسل سفنك في رحلات صيد في الميناء لجلب الأسماك وملء المخزن!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                {Object.entries(displayInventory).map(([name, count]) => {
                  const spec = getFishVisualSpec(name);
                  return (
                    <div 
                      key={name}
                      onClick={() => handleSelectFish(name)}
                      className={`relative rounded-xl p-2.5 sm:p-3 flex flex-col items-center justify-between cursor-pointer transition-all duration-200 hover:scale-[1.03] active:scale-95 ${spec.cardBorder}`}
                      style={{
                        background: spec.bgGlow,
                        minHeight: '184px',
                      }}
                    >
                      {/* Top Rarity Badge */}
                      <div className={`px-2.5 py-0.5 rounded-full text-xs font-black ${spec.rarityStyle}`}>
                        {spec.rarity}
                      </div>

                      {/* Fish Graphic / Image / Emoji Illustration */}
                      <div
                        className="my-2 w-full flex items-center justify-center h-24 rounded-xl border border-sky-300/20 px-2 py-1 text-4xl sm:text-5xl"
                        style={{
                          background: 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(2,6,23,0.48) 82%)'
                        }}
                      >
                        {getFishImageUrl(name) ? (
                          <img
                            src={getFishImageUrl(name)}
                            alt={name}
                            width={144}
                            height={80}
                            loading="eager"
                            decoding="async"
                            className="w-36 h-20 object-contain pointer-events-none select-none"
                            style={{
                              width: '144px',
                              height: '80px',
                              filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.92)) drop-shadow(0 0 6px rgba(186,230,253,0.32)) contrast(1.08) saturate(1.1)'
                            }}
                          />
                        ) : (
                          <span>{spec.symbol}</span>
                        )}
                      </div>

                      {/* Fish Name */}
                      <div className="text-white text-center text-sm sm:text-base font-black mb-1.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate w-full">
                        {name}
                      </div>

                      {/* Bottom Quantity & Unit Price Bar */}
                      <div 
                        className="w-full py-1.5 px-2 rounded-lg flex items-center justify-between gap-1.5 border border-sky-400/30"
                        style={{
                          background: 'rgba(2, 6, 23, 0.75)',
                          backdropFilter: 'blur(4px)',
                        }}
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-sm">🐟</span>
                          <span className="text-xs sm:text-sm font-black text-sky-200">
                            x {count.toLocaleString()}
                          </span>
                        </div>
                        <span className="text-[11px] font-black text-amber-300 bg-amber-950/70 px-1.5 py-0.5 rounded border border-amber-500/40">
                          {getFishUnitVal(name)} 🪙
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. BOTTOM CAPACITY & ACTIONS CONTROL BAR */}
          <div className="w-full mt-auto pt-2 pb-3 flex flex-col gap-3">
            {/* Capacity Progress Subsection */}
            <div 
              className="w-full px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl border-2 border-sky-400/75 flex items-center justify-between gap-3.5 shadow-xl"
              style={{
                background: 'linear-gradient(90deg, rgba(12, 74, 130, 0.94) 0%, rgba(5, 28, 60, 0.98) 100%)',
                boxShadow: '0 6px 24px rgba(14, 165, 233, 0.28)'
              }}
            >
              {/* Chest Icon in Blue Frame */}
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-sky-950 border-2 border-sky-300/80 flex items-center justify-center text-2xl sm:text-3xl shadow-[0_0_14px_rgba(56,189,248,0.45)] shrink-0">
                📦
              </div>

              {/* Capacity Labels & Progress Bar */}
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex justify-between items-center gap-2 text-base sm:text-lg font-black">
                  <span className="text-white drop-shadow">سعة المخزن</span>
                  <span className="text-amber-300 tabular-nums drop-shadow" dir="ltr">
                    {totalFishCount.toLocaleString()} / {building.capacity.toLocaleString()}
                  </span>
                </div>
                <div className="w-full h-3.5 sm:h-4 bg-slate-950 rounded-full overflow-hidden border border-sky-400/50 p-0.5">
                  <div 
                    className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(56,189,248,0.9)]"
                    style={{ width: `${Math.min(100, Math.max(0, (totalFishCount / building.capacity) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Upgrade Capacity Button / Active Upgrade Status */}
              {fishStorageUpgrade ? (
                <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl font-black text-sm sm:text-base text-amber-100 bg-amber-900/85 border-2 border-amber-400 flex items-center gap-1.5 shrink-0 shadow-[0_0_14px_rgba(245,158,11,0.35)]">
                  <span>🔨</span>
                  <span>قيد الترقية</span>
                </div>
              ) : building.isMaxLevel ? (
                <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl font-black text-sm sm:text-base text-amber-200 bg-amber-900/80 border-2 border-amber-400/75 flex items-center gap-1.5 shrink-0">
                  <span>⭐</span>
                  <span>أقصى مستوى</span>
                </div>
              ) : (
                <button 
                  onClick={() => setShowConfirmUpgrade(true)}
                  className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl font-black text-sm sm:text-base text-slate-950 flex items-center gap-1.5 border-2 border-amber-200 shadow-lg transition-all active:scale-95 shrink-0 cursor-pointer"
                  style={{
                    background: 'linear-gradient(180deg, #fbbf24 0%, #d97706 100%)',
                    boxShadow: '0 0 18px rgba(245, 158, 11, 0.55)'
                  }}
                >
                  <span>⬆️</span>
                  <span>زيادة السعة</span>
                </button>
              )}
            </div>

            {/* Active Upgrade Timer & Skip Time Card */}
            {fishStorageUpgrade && (() => {
              const remainingMs = Math.max(0, fishStorageUpgrade.endTime - timerNow);
              const totalMs = fishStorageUpgrade.durationMs > 0 ? fishStorageUpgrade.durationMs : 1;
              const progressPct = Math.min(100, Math.max(0, Math.round(((totalMs - remainingMs) / totalMs) * 100)));
              const skipGemCost = getFishHouseSkipGemCost(fishStorageUpgrade.targetLevel);
              return (
                <div
                  className="w-full px-4 sm:px-5 py-4 sm:py-5 rounded-2xl border-2 border-amber-400 flex flex-col gap-3.5 shadow-2xl"
                  style={{
                    background: 'linear-gradient(180deg, rgba(23, 37, 68, 0.97) 0%, rgba(7, 13, 29, 0.99) 100%)',
                    boxShadow: '0 8px 28px rgba(245, 158, 11, 0.35)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2.5 flex-wrap">
                    <span className="text-amber-200 font-black text-base sm:text-lg flex items-center gap-2 drop-shadow">
                      <span className="text-xl">🔨</span>
                      <span>جاري ترقية بيت السمك للمستوى {fishStorageUpgrade.targetLevel}</span>
                    </span>
                    <span
                      className="px-3.5 py-1.5 rounded-xl border-2 border-amber-400/80 bg-amber-950/90 text-white font-black text-sm sm:text-base tabular-nums shadow-[0_0_12px_rgba(245,158,11,0.3)]"
                      style={{ direction: 'ltr' }}
                    >
                      ⏳ {remainingMs <= 0 ? 'تكتمل الآن...' : formatFishingCountdown(remainingMs)}
                    </span>
                  </div>

                  <div className="w-full h-3.5 sm:h-4 bg-slate-950 rounded-full overflow-hidden border border-amber-400/45 p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${progressPct}%`,
                        background: 'linear-gradient(to right, #facc15, #22c55e)'
                      }}
                    />
                  </div>

                  {remainingMs > 0 && onSkipUpgrade && (
                    <button
                      onClick={onSkipUpgrade}
                      className="w-full py-3.5 sm:py-4 px-5 rounded-2xl font-black text-base sm:text-lg text-white border-2 border-sky-300 flex items-center justify-center gap-3 shadow-xl transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
                      style={{
                        background: 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)',
                        boxShadow: '0 6px 22px rgba(59, 130, 246, 0.55)'
                      }}
                    >
                      <span>⚡ تخطي الوقت فوراً</span>
                      <span className="bg-slate-950/65 border border-sky-300/60 px-3.5 py-1 rounded-xl text-sky-100 font-black text-sm sm:text-base tabular-nums">
                        💎 {skipGemCost.toLocaleString('en-US')}
                      </span>
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Bottom Twin Royal Action Buttons */}
            <div className="w-full grid grid-cols-2 gap-3">
              {/* Button 1: بيع الأسماك (Blue Gradient) */}
              <button 
                onClick={() => {
                  if (totalFishCount > 0) setShowConfirmSellAll(true);
                }}
                disabled={totalFishCount <= 0}
                className={`py-3.5 px-4 rounded-xl font-black text-base sm:text-lg flex items-center justify-center gap-2 border-2 text-white shadow-xl transition-all ${
                  totalFishCount > 0 
                    ? 'border-sky-400 active:scale-[0.98] cursor-pointer' 
                    : 'border-slate-700 opacity-40 cursor-not-allowed'
                }`}
                style={{
                  background: totalFishCount > 0 
                    ? 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)' 
                    : 'rgba(30, 41, 59, 0.6)',
                  boxShadow: totalFishCount > 0 ? '0 4px 16px rgba(2, 132, 199, 0.45)' : 'none'
                }}
              >
                <span className="text-xl">🗑️</span>
                <span>بيع الأسماك</span>
              </button>

              {/* Button 2: إدارة المخزن (Gold Gradient) */}
              <button 
                onClick={() => {
                  const first = Object.keys(displayInventory)[0];
                  if (first) handleSelectFish(first);
                }}
                disabled={totalFishCount <= 0}
                className={`py-3.5 px-4 rounded-xl font-black text-base sm:text-lg flex items-center justify-center gap-2 border-2 text-slate-950 shadow-xl transition-all ${
                  totalFishCount > 0 
                    ? 'border-amber-300 active:scale-[0.98] cursor-pointer' 
                    : 'border-slate-700 opacity-40 cursor-not-allowed text-slate-400'
                }`}
                style={{
                  background: totalFishCount > 0 
                    ? 'linear-gradient(180deg, #f59e0b 0%, #d97706 100%)' 
                    : 'rgba(30, 41, 59, 0.6)',
                  boxShadow: totalFishCount > 0 ? '0 4px 16px rgba(245, 158, 11, 0.45)' : 'none'
                }}
              >
                <span className="text-lg">🐟</span>
                <span>إدارة المخزن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ SCREEN 2: FISH MARKET & PRICE GRAPH ------------------ */}
      {selectedFish && !showReceipt && (
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 flex flex-col items-center justify-between max-w-lg mx-auto w-full relative z-10">
          
          {/* Header Close Button (X) */}
          <button 
            onClick={() => setSelectedFish(null)}
            className="absolute top-2 right-3 z-30 bg-rose-600 hover:bg-rose-500 text-white w-9 h-9 rounded-full border-2 border-white/70 font-bold flex items-center justify-center shadow-lg transition-all active:scale-90 cursor-pointer"
          >
            ✕
          </button>

          {/* Top Fish Badge */}
          <div className="w-full bg-gradient-to-r from-sky-900/90 via-sky-800/90 to-sky-900/90 border-2 border-sky-400/60 rounded-3xl p-4 sm:p-5 text-center mt-5 shadow-xl relative overflow-hidden">
            <div
              className="w-56 h-30 sm:h-32 mx-auto border-2 border-sky-300/80 rounded-2xl flex items-center justify-center text-6xl shadow-inner mb-3 overflow-hidden p-3"
              style={{
                background: 'radial-gradient(circle, rgba(56,189,248,0.26) 0%, rgba(2,6,23,0.9) 85%)'
              }}
            >
              {getFishImageUrl(selectedFish) ? (
                <img
                  src={getFishImageUrl(selectedFish)}
                  alt={selectedFish}
                  width={200}
                  height={112}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain"
                  style={{
                    filter: 'drop-shadow(0 5px 12px rgba(0,0,0,0.92)) drop-shadow(0 0 8px rgba(186,230,253,0.38)) contrast(1.08) saturate(1.1)'
                  }}
                />
              ) : (
                getFishVisualSpec(selectedFish).symbol
              )}
            </div>
            <div className="bg-sky-950/90 text-sky-200 border border-sky-400/60 inline-block px-7 py-1.5 rounded-full font-black text-lg shadow-sm">
              {selectedFish}
            </div>
          </div>

          {/* Status Row */}
          <div className="w-full flex items-center justify-between gap-2.5 my-3 text-base font-extrabold">
            <div className="flex items-center gap-2 bg-slate-900/95 border border-amber-500/50 px-3.5 py-2.5 rounded-xl text-amber-300 text-sm sm:text-base">
              <span className="text-lg">⏱️</span>
              <span className="font-mono font-bold tracking-wider">{freezeTimer}</span>
              <span className="bg-emerald-600 text-white text-xs font-black px-2 py-0.5 rounded-md mr-1">10H</span>
            </div>

            <div className="bg-sky-950/95 border border-sky-400/50 text-sky-300 px-4 py-2.5 rounded-xl text-sm sm:text-base font-black">
              الجودة: {isFrozen ? '100% (مجمد)' : '100%'}
            </div>

            <button 
              onClick={() => setIsFrozen(!isFrozen)}
              className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-black transition-all border active:scale-95 shadow-md cursor-pointer ${
                isFrozen 
                  ? 'bg-sky-600 border-sky-300 text-white shadow-sky-500/40' 
                  : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300 text-white'
              }`}
            >
              {isFrozen ? '❄️ مجمد' : 'تجميد'}
            </button>
          </div>

          {/* Price Market Chart ("سعر السوق") - Enlarged & Clarified */}
          <div className="w-full bg-slate-900/98 border-2 border-amber-400/85 rounded-2xl p-5 sm:p-6 shadow-[0_8px_30px_rgba(245,158,11,0.22)] relative my-2.5">
            <div className="flex justify-between items-center mb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">📊</span>
                <span className="text-amber-200 font-black text-lg sm:text-xl tracking-wide drop-shadow">سعر السوق</span>
              </div>
              <span className="text-rose-200 font-black text-xs sm:text-sm px-3.5 py-1 bg-rose-950/90 border border-rose-400/70 rounded-full flex items-center gap-1.5 shadow-sm">
                <span className="animate-pulse">🔥</span> مباشر
              </span>
            </div>

            {/* SVG Line Graph with larger spacing, thicker lines, and non-overlapping badges */}
            <div className="w-full h-56 sm:h-64 relative">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 366 155">
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0.06" />
                  </linearGradient>
                  <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#38bdf8" floodOpacity="0.7"/>
                  </filter>
                </defs>

                {/* Horizontal Grid lines */}
                <line x1="46" y1="34" x2="352" y2="34" stroke="#475569" strokeWidth="1.2" strokeDasharray="3 3" />
                <line x1="46" y1="76" x2="352" y2="76" stroke="#475569" strokeWidth="1.2" strokeDasharray="3 3" />
                <line x1="46" y1="118" x2="352" y2="118" stroke="#475569" strokeWidth="1.2" strokeDasharray="3 3" />

                {/* Y-axis Labels with larger, brighter font */}
                <text x="40" y="38" fill="#f1f5f9" fontSize="13" fontWeight="900" textAnchor="end">2.45$</text>
                <text x="40" y="80" fill="#f1f5f9" fontSize="13" fontWeight="900" textAnchor="end">2.30$</text>
                <text x="40" y="122" fill="#f1f5f9" fontSize="13" fontWeight="900" textAnchor="end">2.15$</text>

                {/* Filled Area */}
                <polygon 
                  points="58,136 58,36 96,42 134,54 172,108 210,56 248,94 280,74 308,58 344,118 344,136" 
                  fill="url(#chartGradient)" 
                />

                {/* Line Path */}
                <path 
                  d="M 58 36 L 96 42 L 134 54 L 172 108 L 210 56 L 248 94 L 280 74 L 308 58 L 344 118" 
                  fill="none" 
                  stroke="#38bdf8" 
                  strokeWidth="3.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  filter="url(#glow)"
                />

                {/* Key Data Dots & Price Labels with crisp non-overlapping pills */}
                {[
                  { x: 58, y: 36, label: '2.44' },
                  { x: 96, y: 42, label: '2.43' },
                  { x: 134, y: 54, label: '2.39' },
                  { x: 172, y: 108, label: '2.12' },
                  { x: 210, y: 56, label: '2.35' },
                  { x: 248, y: 94, label: '2.17' },
                  { x: 308, y: 58, label: '2.35' },
                  { x: 344, y: 118, label: '2.12' },
                ].map((pt, i) => (
                  <g key={i}>
                    <rect 
                      x={pt.x - 16} 
                      y={pt.y - 23} 
                      width="32" 
                      height="16" 
                      rx="4" 
                      fill="#07101f" 
                      stroke="#38bdf8" 
                      strokeWidth="1.2" 
                    />
                    <circle cx={pt.x} cy={pt.y} r="4.5" fill="#facc15" stroke="#0284c7" strokeWidth="2" />
                    <text 
                      x={pt.x} 
                      y={pt.y - 11} 
                      fill="#fef08a" 
                      fontSize="11" 
                      fontWeight="900" 
                      textAnchor="middle"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* X-axis Hours Labels (single clean non-wrapping row) */}
            <div
              className="flex justify-between items-center text-[11px] sm:text-xs font-black text-amber-200 mt-2.5 border-t border-slate-700/80 pt-2.5 px-1 whitespace-nowrap"
              dir="ltr"
            >
              <span>5pm</span>
              <span>6pm</span>
              <span>7pm</span>
              <span>8pm</span>
              <span>9pm</span>
              <span>10pm</span>
              <span>11pm</span>
              <span>12am</span>
              <span>1am</span>
              <span>2am</span>
              <span>3am</span>
              <span>4am</span>
            </div>
          </div>

          {/* Quantity Controls & Earned Gold Display - Enlarged & Clarified */}
          <div className="w-full bg-slate-900/98 border-2 border-sky-400/65 rounded-2xl p-5 sm:p-6 my-2.5 shadow-[0_8px_28px_rgba(14,165,233,0.2)]">
            <div className="flex justify-between items-center gap-3 mb-3.5">
              <span className="text-lg sm:text-xl font-black text-white drop-shadow">كمية البيع:</span>
              <span
                className="text-lg sm:text-xl font-black text-sky-100 bg-sky-950 px-4 sm:px-5 py-2 rounded-xl border-2 border-sky-400/65 tabular-nums shadow-inner"
                dir="ltr"
              >
                {sellAmount.toLocaleString()} / {(displayInventory[selectedFish] || 0).toLocaleString()}
              </span>
            </div>

            <input 
              type="range"
              min="1"
              max={displayInventory[selectedFish] || 1}
              value={sellAmount}
              onChange={(e) => setSellAmount(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer h-4 bg-slate-950 rounded-lg my-3"
            />

            <div className="flex justify-between items-center mt-3.5 pt-3.5 border-t border-slate-700/80">
              <span className="text-lg sm:text-xl text-slate-100 font-black">العائد المتوقع:</span>
              <span className="text-2xl sm:text-3xl font-black text-amber-300 flex items-center gap-2 tabular-nums drop-shadow">
                <span className="text-2xl sm:text-3xl">🪙</span>
                <span>{(Math.round(sellAmount * getFishUnitVal(selectedFish))).toLocaleString()}</span>
              </span>
            </div>
          </div>

          {/* Sell Button */}
          <button 
            onClick={handleInitiateSell}
            className="w-full py-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black rounded-2xl shadow-xl border-2 border-amber-300 text-2xl transition-all active:scale-95"
          >
            بيع
          </button>
        </div>
      )}

      {/* ------------------ SCREEN 3: FINAL SALE RECEIPT MODAL ------------------ */}
      {showReceipt && receiptData && (
        <div className="fixed inset-0 z-[150] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border-3 border-amber-400 rounded-3xl p-6 sm:p-8 max-w-md w-[95%] text-center shadow-[0_0_50px_rgba(245,158,11,0.25)] animate-in zoom-in-95 font-['Cairo',_sans-serif]" dir="rtl">
            
            <h3 className="text-amber-300 font-black text-2xl sm:text-3xl mb-4 border-b-2 border-amber-500/40 pb-3">
              السعر النهائي
            </h3>

            {/* Banner Illustration */}
            <div className="bg-gradient-to-r from-amber-950/90 via-sky-950/90 to-amber-950/90 border-2 border-amber-500/50 rounded-2xl p-4 sm:p-5 mb-4 relative overflow-hidden">
              <div className="text-4xl sm:text-5xl mb-2 flex justify-center items-center gap-3">
                <span>🌕</span>
                <span>⚓</span>
                <span>🏴‍☠️</span>
              </div>
              <div className="text-base sm:text-lg font-black text-amber-300">ملاحظات سوق الميناء</div>
            </div>

            {/* Star Rating */}
            <div className="flex justify-center gap-2 text-3xl sm:text-4xl mb-4">
              <span className="text-amber-400 drop-shadow">⭐</span>
              <span className="text-amber-400 drop-shadow">⭐</span>
              <span className="text-slate-600">★</span>
            </div>

            {/* Receipt Breakdown */}
            <div className="bg-slate-950/90 border-2 border-slate-800 rounded-2xl p-4 sm:p-5 text-base sm:text-lg flex flex-col gap-3.5 mb-4">
              <div className="flex justify-between items-center text-slate-200">
                <span className="font-bold">السعر الإجمالي:</span>
                <span className="font-black text-amber-300 text-lg sm:text-xl">{receiptData.basePrice.toLocaleString()} ذهب</span>
              </div>
              <div className="flex justify-between items-center text-slate-200">
                <span className="font-bold">صلاحية السمك:</span>
                <span className="font-black text-rose-400 text-base sm:text-lg">-{receiptData.freshnessPenalty} ذهب</span>
              </div>
              <div className="flex justify-between items-center text-lg sm:text-xl pt-3 border-t-2 border-slate-800/80 font-black">
                <span className="text-slate-100">الدخل:</span>
                <span className="text-emerald-400 text-2xl sm:text-3xl font-black">{receiptData.finalIncome.toLocaleString()} ذهب</span>
              </div>
            </div>

            {/* Note box from game port market */}
            <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-3.5 sm:p-4 text-amber-100 text-xs sm:text-sm font-bold leading-relaxed mb-5 text-center shadow-inner">
              لقد بعت سمكك بسعر متوسط، لحسن حظك أن سمكك مازال طازجاً، مازال لديك فرصة في الحصول على أرباح قليلة.
            </div>

            {/* Main Action Button */}
            <button 
              onClick={handleFinalizeSell}
              className="w-full py-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:brightness-110 text-slate-950 font-black rounded-2xl shadow-xl border-2 border-amber-300 transition-all active:scale-95 text-xl sm:text-2xl"
            >
              الرئيسية
            </button>
          </div>
        </div>
      )}

      {/* ------------------ SELL ALL CONFIRMATION MODAL ------------------ */}
      {showConfirmSellAll && (
        <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-3 border-amber-400/90 rounded-3xl p-6 sm:p-7 max-w-md w-[95%] text-center shadow-2xl font-['Cairo',_sans-serif] animate-in zoom-in-95" dir="rtl">
            <div className="w-18 h-18 mx-auto bg-amber-500/20 border-2 border-amber-400 rounded-full flex items-center justify-center text-4xl mb-3 shadow-inner">
              💰
            </div>
            <h4 className="text-amber-400 font-black text-2xl mb-2">بيع كل الأسماك</h4>
            <p className="text-slate-200 text-base mb-4 font-bold">
              هل أنت متأكد من رغبتك في بيع جميع الأسماك الموجودة بالمخزن دفعة واحدة؟
            </p>
            
            <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 text-base flex flex-col gap-2.5 mb-5">
              <div className="flex justify-between items-center text-slate-300">
                <span>إجمالي الأسماك:</span>
                <span className="font-black text-sky-300 text-lg">{totalFishCount.toLocaleString()} سمكة</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span>أنواع الأسماك:</span>
                <span className="font-black text-amber-200 text-lg">{Object.keys(displayInventory).length} أنواع</span>
              </div>
              <div className="flex justify-between items-center pt-2.5 border-t border-slate-800 text-lg font-black">
                <span className="text-slate-200">العائد الإجمالي:</span>
                <span className="text-emerald-400 text-2xl font-black flex items-center gap-1.5">
                  <span>+{totalSellAllValue.toLocaleString()}</span>
                  <span className="text-amber-300 text-xl">🪙</span>
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowConfirmSellAll(false);
                  if (onSellAllFish) {
                    onSellAllFish(totalSellAllValue);
                  } else {
                    Object.entries(displayInventory).forEach(([fName, count]) => {
                      const numericCount = Number(count) || 0;
                      onSellFish(fName, numericCount, Math.round(numericCount * getFishUnitVal(fName)));
                    });
                  }
                  setReceiptData({
                    fishName: 'جميع أسماك المخزن',
                    amount: totalFishCount,
                    basePrice: totalSellAllValue,
                    freshnessPenalty: 0,
                    finalIncome: totalSellAllValue,
                    stars: 3,
                  });
                  setShowReceipt(true);
                }}
                className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 text-lg flex items-center justify-center gap-2"
              >
                <span>تأكيد البيع</span>
                <span>💰</span>
              </button>
              <button
                onClick={() => setShowConfirmSellAll(false)}
                className="flex-1 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-2xl transition-all active:scale-95 text-lg"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ UPGRADE CONFIRMATION MODAL ------------------ */}
      {showConfirmUpgrade && !fishStorageUpgrade && !building.isMaxLevel && (
        <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-3 border-amber-400 rounded-3xl p-6 sm:p-8 max-w-md w-[95%] text-center shadow-2xl font-['Cairo',_sans-serif]" dir="rtl">
            <h4 className="text-amber-300 font-black text-2xl sm:text-3xl mb-3">ترقية بيت السمك</h4>
            <p className="text-slate-200 text-base sm:text-lg mb-4 font-bold leading-relaxed">
              هل تريد بدء ترقية بيت السمك إلى المستوى {building.level + 1}؟
            </p>
            <div className="text-sm sm:text-base font-black text-amber-200 bg-amber-950/60 p-4 rounded-2xl border-2 border-amber-500/40 mb-6 shadow-inner flex flex-col gap-2">
              <div>التكلفة: {building.cost.toLocaleString()} 🪙 ذهب | السعة الجديدة: {building.nextCapacity.toLocaleString()}</div>
              <div className="text-sky-200">⏳ الوقت المستغرق: {building.durationText}</div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowConfirmUpgrade(false);
                  onUpgrade();
                }}
                className="flex-1 py-3.5 sm:py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 text-lg sm:text-xl cursor-pointer"
              >
                بدء الترقية
              </button>
              <button
                onClick={() => setShowConfirmUpgrade(false)}
                className="flex-1 py-3.5 sm:py-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-2xl transition-all active:scale-95 text-lg sm:text-xl cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FishHouseComponent;
