import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, ShieldCheck, AlertTriangle, CheckCircle2, Sparkles, ArrowLeft } from 'lucide-react';
import { ShipState } from '../types';
import {
  SHOP_SHIPS,
  SUBMARINE_UPGRADE_RULES,
  getSubmarineUpgradeRule,
  getSubmarineDisplayTier,
  getSubmarineFishInfo,
  getShipMaxHeart,
} from '../data';
import ShipImage from './ShipImage';
import { getShipFishingDurationMs } from '../utils/fishingTimer';
import {
  dispatchOptimisticFinancialTransaction,
  emitToast,
  isNetworkOnline,
  notifyOfflineBlocked,
} from '../services/financialTransaction';

interface SubmarineUpgradeModalProps {
  ships: ShipState[];
  setShips: React.Dispatch<React.SetStateAction<ShipState[]>>;
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  initialShipId?: string;
  onClose: () => void;
}

export const SubmarineUpgradeModal: React.FC<SubmarineUpgradeModalProps> = ({
  ships,
  setShips,
  gold,
  setGold,
  initialShipId,
  onClose,
}) => {
  const ownedSubmarines = useMemo(
    () => ships.filter((s) => s.exists && !s.isCargoShip && typeof s.level === 'number' && s.level >= 32 && s.level <= 37),
    [ships]
  );

  const [selectedShipId, setSelectedShipId] = useState<string>(() => {
    if (initialShipId && ownedSubmarines.some((s) => s.id === initialShipId)) {
      return initialShipId;
    }
    const upgradable = ownedSubmarines.find((s) => (s.level || 32) < 37);
    return upgradable?.id || ownedSubmarines[0]?.id || '';
  });

  const [attemptResult, setAttemptResult] = useState<{
    type: 'success' | 'fail';
    title: string;
    message: string;
  } | null>(null);

  const shipsRef = useRef(ships);
  const goldRef = useRef(gold);
  useEffect(() => {
    shipsRef.current = ships;
  }, [ships]);
  useEffect(() => {
    goldRef.current = gold;
  }, [gold]);

  useEffect(() => {
    if (!ownedSubmarines.some((s) => s.id === selectedShipId) && ownedSubmarines[0]) {
      setSelectedShipId(ownedSubmarines[0].id);
    }
  }, [ownedSubmarines, selectedShipId]);

  const activeSub =
    ownedSubmarines.find((s) => s.id === selectedShipId) || ownedSubmarines[0] || null;

  if (!activeSub) {
    return null;
  }

  const currentLevel = activeSub.level || 32;
  const currentSpec = SHOP_SHIPS.find((s) => s.level === currentLevel);
  const currentFishInfo = getSubmarineFishInfo(currentLevel);
  const rule = getSubmarineUpgradeRule(currentLevel);
  const nextSpec = rule ? SHOP_SHIPS.find((s) => s.level === rule.toLevel) : null;
  const nextFishInfo = rule ? getSubmarineFishInfo(rule.toLevel) : null;
  const failStreak = Math.max(0, Math.min(2, activeSub.upgradeFailStreak || 0));
  const isGuaranteed = failStreak >= 2;
  const isMaxLevel = currentLevel >= 37 || !rule || !nextSpec;

  const effectiveSuccessRate = rule ? (isGuaranteed ? 100 : rule.successRate) : 100;
  const effectiveFailRate = rule ? (isGuaranteed ? 0 : rule.failRate) : 0;
  const canAfford = rule ? gold >= rule.cost : false;

  const formatMillionLabel = (cost: number): string => {
    const millions = cost / 1_000_000;
    return `${millions} مليون ذهب`;
  };

  const handleAttemptUpgrade = () => {
    const liveShips = shipsRef.current;
    const liveGold = goldRef.current;
    const liveSub = liveShips.find((s) => s.id === activeSub.id) || activeSub;
    const liveLevel = liveSub.level || 32;
    const liveRule = getSubmarineUpgradeRule(liveLevel);
    const liveNextSpec = liveRule ? SHOP_SHIPS.find((s) => s.level === liveRule.toLevel) : null;
    if (!liveRule || !liveNextSpec) return;

    if (!isNetworkOnline()) {
      notifyOfflineBlocked('ترقية الغواصة');
      return;
    }

    if (liveGold < liveRule.cost) {
      const msg = `تحتاج إلى ${liveRule.cost.toLocaleString('en-US')} ذهب (${formatMillionLabel(
        liveRule.cost
      )}) لإجراء ${liveRule.title}. رصيدك الحالي: ${liveGold.toLocaleString('en-US')} ذهب.`;
      setAttemptResult({
        type: 'fail',
        title: 'الذهب غير كافٍ للترقية',
        message: msg,
      });
      emitToast(`⚠️ الذهب غير كافٍ للترقية (${liveRule.cost.toLocaleString('en-US')} ذهب)`, 'error');
      return;
    }

    const liveFailStreak = Math.max(0, Math.min(2, liveSub.upgradeFailStreak || 0));
    const liveGuaranteed = liveFailStreak >= 2;
    const roll = Math.random() * 100;
    const succeeded = liveGuaranteed || roll < liveRule.successRate;

    const updatedShips = liveShips.map((s) => {
      if (s.id !== liveSub.id) return s;

      if (succeeded) {
        const nextEnergy = getShipMaxHeart({ ...s, level: liveNextSpec.level, cargo: liveNextSpec.cargo });
        const upgradedShipBase: ShipState = {
          ...s,
          name: liveNextSpec.name,
          level: liveNextSpec.level,
          hook: liveNextSpec.hook,
          cargo: liveNextSpec.cargo,
          heart: nextEnergy,
          maxHeart: nextEnergy,
          energySyncedToCargo: true,
          durationStr: liveNextSpec.durationStr,
          power: liveNextSpec.power,
          armor: liveNextSpec.armor,
          fishTypes: liveNextSpec.fishTypes,
          imgEmoji: liveNextSpec.emoji,
          exists: true,
          upgradeFailStreak: 0,
        };
        if (s.status === 'fishing') {
          const nextDurationMs = getShipFishingDurationMs(upgradedShipBase);
          const startAt = typeof s.fishingStartTime === 'number' && s.fishingStartTime > 0 ? s.fishingStartTime : Date.now();
          upgradedShipBase.fishingStartTime = startAt;
          upgradedShipBase.fishingDurationMs = nextDurationMs;
          upgradedShipBase.fishingEndTime = startAt + nextDurationMs;
        }
        return upgradedShipBase;
      }

      return {
        ...s,
        upgradeFailStreak: Math.min(2, liveFailStreak + 1),
      };
    });

    const reasonText = succeeded
      ? `${liveRule.title}: نجاح ترقية الغواصة إلى ${liveNextSpec.name}`
      : `${liveRule.title}: محاولة ترقية الغواصة (فشل ${liveFailStreak + 1}/2)`;

    const nextGold = Math.max(0, liveGold - liveRule.cost);

    dispatchOptimisticFinancialTransaction({
      goldDelta: -liveRule.cost,
      ships: updatedShips,
      reason: reasonText,
      onOptimisticApply: () => {
        goldRef.current = nextGold;
        shipsRef.current = updatedShips;
        setGold(nextGold);
        setShips(updatedShips);

        if (succeeded) {
          const title = liveRule.isMax
            ? '👑 تهانينا! وصلت الغواصة إلى أقصى مستوى (MAX)'
            : `🎉 نجحت ${liveRule.title}!`;
          setAttemptResult({
            type: 'success',
            title,
            message: liveRule.isMax
              ? `تم تطوير غواصتك بنجاح إلى ${getSubmarineDisplayTier(liveNextSpec.level)} وتم تصفير عداد المحاولات.`
              : `تمت ترقية غواصتك إلى ${getSubmarineDisplayTier(liveNextSpec.level)} (${liveNextSpec.name}) بنجاح!${
                  liveGuaranteed ? ' (بفضل الضمان المؤكد للمحاولة الثالثة)' : ''
                }`,
          });
          emitToast(title, 'success');
        } else {
          const nextStreak = Math.min(2, liveFailStreak + 1);
          const title = `💥 فشلت ${liveRule.title} هذه المرة!`;
          setAttemptResult({
            type: 'fail',
            title,
            message:
              nextStreak >= 2
                ? 'فشلت الترقية للمرة الثانية على التوالي. ⚡ المحاولة الثالثة القادمة مضمونة النجاح 100%!'
                : 'فشلت محاولة الترقية (1 من 2). إذا فشلت محاولة ثانية، فستكون المحاولة الثالثة مضمونة النجاح 100%!',
          });
          emitToast(`${title} (المحاولة ${nextStreak}/2)`, 'warning');
        }
      },
      onRollback: () => {
        setAttemptResult(null);
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm overflow-y-auto overflow-x-hidden"
      style={{ direction: 'rtl', overscrollBehaviorX: 'none', touchAction: 'pan-y' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[820px] my-auto rounded-3xl border-2 border-indigo-400/70 bg-[#0b1324] text-white shadow-2xl overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #0f1b33 0%, #080f1e 100%)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.85), 0 0 36px rgba(99, 102, 241, 0.3)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-indigo-500/30 bg-[#111f3b]/90">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🤿</span>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-amber-300">
                نظام ترقيات الغواصة – ملوك الأعماق
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 font-bold mt-0.5">
                رصيدك الحالي: <span className="text-amber-300 tabular-nums">{gold.toLocaleString('en-US')}</span> 🪙
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Switcher if user owns multiple submarines */}
          {ownedSubmarines.length > 1 && (
            <div className="flex items-center gap-2.5 flex-wrap bg-[#09101f] border border-slate-700/80 rounded-2xl p-3">
              <span className="text-sm font-black text-slate-300 ml-1">اختر الغواصة:</span>
              {ownedSubmarines.map((sub, i) => {
                const isSel = sub.id === activeSub.id;
                const lvl = sub.level || 32;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setSelectedShipId(sub.id);
                      setAttemptResult(null);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-sm font-black border cursor-pointer transition-all ${
                      isSel
                        ? 'bg-indigo-600/35 border-indigo-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    غواصة #{i + 1} ({getSubmarineDisplayTier(lvl)})
                  </button>
                );
              })}
            </div>
          )}

          {/* Visual Preview: Current -> Next */}
          <div className="rounded-2xl border border-indigo-500/35 bg-[#091224]/90 p-4 sm:p-5">
            {isMaxLevel ? (
              <div className="flex flex-col items-center text-center gap-3 py-2">
                <ShipImage level={37} width={210} plain />
                <div className="px-5 py-1.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 font-black text-base">
                  👑 الغواصة في أقصى مستوى (⭐⭐⭐⭐⭐ MAX)
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white">
                  {currentSpec?.name}
                </h3>
                <p className="text-sm sm:text-base text-slate-300 max-w-lg">
                  {currentSpec?.description}
                </p>
                <div className="text-xs sm:text-sm text-sky-300 font-bold tabular-nums">
                  السعة بدون الحظ: {(currentSpec?.cargo || 150000).toLocaleString('en-US')} | مع الحظ: {((currentSpec?.cargo || 150000) * 2).toLocaleString('en-US')} سمكة
                </div>
                {currentFishInfo && (
                  <div className="w-full max-w-md mt-1 rounded-2xl border border-amber-400/50 bg-[#0d1930] p-3 flex items-center gap-3 text-right">
                    <img
                      src={currentFishInfo.image}
                      alt={currentFishInfo.fishName}
                      width={96}
                      height={56}
                      loading="eager"
                      decoding="async"
                      className="w-24 h-14 rounded-lg object-contain bg-[#060d1c] p-1 border border-sky-400/50 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-black text-white">{currentFishInfo.fishName}</div>
                      <div className="text-xs font-bold text-amber-300 mt-0.5">
                        سعر القطعة: {currentFishInfo.priceLabel}
                      </div>
                      <div className="text-[11px] text-emerald-300 font-bold mt-0.5">
                        أعلى سعر للقطعة الواحدة: {currentFishInfo.maxPrice} ذهب
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-11 items-center gap-4">
                {/* Current Submarine */}
                <div className="sm:col-span-5 flex flex-col items-center bg-[#0d1830] border border-slate-700/80 rounded-2xl p-4">
                  <span className="text-xs font-black text-slate-400 mb-1">المستوى الحالي</span>
                  {currentFishInfo && (
                    <span className="text-[11px] font-black text-sky-300 mb-2">
                      {currentFishInfo.starLabel}
                    </span>
                  )}
                  <ShipImage level={currentLevel} width={155} plain />
                  <div className="mt-2 text-base font-black text-white text-center">
                    {getSubmarineDisplayTier(currentLevel)}
                  </div>
                  <div className="text-xs text-sky-300 font-bold mt-1 tabular-nums text-center">
                    بدون الحظ: {(currentSpec?.cargo || 100000).toLocaleString('en-US')} | مع الحظ: {((currentSpec?.cargo || 100000) * 2).toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-cyan-200 font-extrabold mt-0.5 tabular-nums text-center">
                    ⏱️ وقت الصيد: {currentSpec?.durationStr || '70د'}
                  </div>
                  {currentFishInfo && (
                    <div className="w-full mt-3 rounded-xl bg-[#081022] border border-sky-500/35 p-2 flex items-center gap-2.5 text-right">
                      <img
                        src={currentFishInfo.image}
                        alt={currentFishInfo.fishName}
                        width={64}
                        height={40}
                        loading="eager"
                        decoding="async"
                        className="w-16 h-10 rounded-lg object-contain bg-[#060d1c] p-0.5 border border-sky-400/40 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-slate-100 truncate">
                          {currentFishInfo.fishName}
                        </div>
                        <div className="text-[11px] font-black text-amber-300">
                          {currentFishInfo.priceLabel}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Arrow */}
                <div className="sm:col-span-1 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-indigo-500/20 border border-indigo-400/50 flex items-center justify-center text-indigo-300">
                    <ArrowLeft className="w-5 h-5" />
                  </div>
                </div>

                {/* Next Submarine */}
                <div className="sm:col-span-5 flex flex-col items-center bg-[#101c3a] border-2 border-amber-400/60 rounded-2xl p-4 shadow-lg">
                  <span className="text-xs font-black text-amber-300 mb-1">
                    {rule.title}
                  </span>
                  {nextFishInfo && (
                    <span className="text-[11px] font-black text-amber-200 mb-2">
                      {nextFishInfo.starLabel}
                    </span>
                  )}
                  <ShipImage level={rule.toLevel} width={155} plain />
                  <div className="mt-2 text-base font-black text-amber-200 text-center">
                    {getSubmarineDisplayTier(rule.toLevel)}
                  </div>
                  <div className="text-xs text-emerald-300 font-bold mt-1 tabular-nums text-center">
                    بدون الحظ: {(nextSpec.cargo || 108000).toLocaleString('en-US')} | مع الحظ: {((nextSpec.cargo || 108000) * 2).toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-amber-200 font-extrabold mt-0.5 tabular-nums text-center">
                    ⏱️ وقت الصيد: {nextSpec.durationStr}
                  </div>
                  {nextFishInfo && (
                    <div className="w-full mt-3 rounded-xl bg-[#091229] border border-amber-400/45 p-2 flex items-center gap-2.5 text-right">
                      <img
                        src={nextFishInfo.image}
                        alt={nextFishInfo.fishName}
                        width={64}
                        height={40}
                        loading="eager"
                        decoding="async"
                        className="w-16 h-10 rounded-lg object-contain bg-[#060d1c] p-0.5 border border-amber-400/50 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-white truncate">
                          {nextFishInfo.fishName}
                        </div>
                        <div className="text-[11px] font-black text-amber-300">
                          {nextFishInfo.priceNote || nextFishInfo.priceLabel}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 5-Stage Upgrade Roadmap */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SUBMARINE_UPGRADE_RULES.map((step) => {
              const isCompleted = currentLevel >= step.toLevel;
              const isCurrent = rule?.stepNumber === step.stepNumber;
              const stepFish = getSubmarineFishInfo(step.toLevel);
              return (
                <div
                  key={step.stepNumber}
                  className={`rounded-xl p-2 text-center border transition-all flex flex-col items-center gap-1 ${
                    isCompleted
                      ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                      : isCurrent
                      ? 'bg-amber-950/60 border-amber-400 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.25)]'
                      : 'bg-[#091222] border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-[11px] font-black">
                    {step.isMax ? '⭐⭐⭐⭐⭐ MAX' : '⭐'.repeat(step.stepNumber)}
                  </div>
                  {stepFish && (
                    <>
                      <img
                        src={stepFish.image}
                        alt={stepFish.fishName}
                        width={56}
                        height={36}
                        loading="eager"
                        decoding="async"
                        className="w-14 h-9 rounded object-contain bg-[#060d1c] p-0.5 border border-sky-400/35"
                      />
                      <div className="text-[10.5px] font-black text-white leading-tight">
                        {stepFish.fishName}
                      </div>
                      <div className="text-[10px] font-extrabold text-amber-300 leading-tight">
                        {stepFish.priceLabel}
                      </div>
                    </>
                  )}
                  <div className="text-[10px] font-bold tabular-nums opacity-90">
                    {step.cost / 1_000_000} مليون | {step.successRate}%
                  </div>
                </div>
              );
            })}
          </div>

          {/* Result Banner (after an attempt) */}
          {attemptResult && (
            <div
              className={`rounded-2xl border-2 p-4 flex items-start gap-3 ${
                attemptResult.type === 'success'
                  ? 'bg-emerald-950/75 border-emerald-400 text-emerald-100'
                  : 'bg-red-950/75 border-red-400 text-red-100'
              }`}
            >
              {attemptResult.type === 'success' ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-base sm:text-lg font-black">{attemptResult.title}</div>
                <div className="text-sm font-bold mt-1 opacity-95">{attemptResult.message}</div>
              </div>
            </div>
          )}

          {/* Current Attempt Details + Pity Guarantee + Action Button */}
          {!isMaxLevel && rule && (
            <div className="rounded-2xl border border-slate-700/80 bg-[#091120] p-4 sm:p-5 space-y-4">
              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-[#0e1930] border border-amber-500/35 p-3">
                  <div className="text-xs text-slate-400 font-bold">سعر الترقية</div>
                  <div className="text-base sm:text-lg font-black text-amber-300 mt-1 tabular-nums">
                    {formatMillionLabel(rule.cost)}
                  </div>
                  <div className="text-[11px] text-slate-400 font-bold tabular-nums">
                    ({rule.cost.toLocaleString('en-US')})
                  </div>
                </div>

                <div className="rounded-xl bg-[#0e1930] border border-emerald-500/35 p-3">
                  <div className="text-xs text-slate-400 font-bold">نسبة النجاح</div>
                  <div className="text-lg sm:text-2xl font-black text-emerald-400 mt-1 tabular-nums">
                    {effectiveSuccessRate}%
                  </div>
                  {isGuaranteed && (
                    <div className="text-[11px] text-emerald-300 font-black">مضمونة!</div>
                  )}
                </div>

                <div className="rounded-xl bg-[#0e1930] border border-red-500/35 p-3">
                  <div className="text-xs text-slate-400 font-bold">نسبة الفشل</div>
                  <div className="text-lg sm:text-2xl font-black text-red-400 mt-1 tabular-nums">
                    {effectiveFailRate}%
                  </div>
                </div>
              </div>

              {/* Pity Counter Banner */}
              <div
                className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 ${
                  isGuaranteed
                    ? 'bg-emerald-950/65 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900/90 border-slate-700 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck
                    className={`w-5 h-5 shrink-0 ${
                      isGuaranteed ? 'text-emerald-400' : 'text-sky-400'
                    }`}
                  />
                  <div className="text-xs sm:text-sm font-bold">
                    {isGuaranteed
                      ? '⚡ المحاولة الثالثة الآن مضمونة النجاح 100% بعد فشل الترقية مرتين!'
                      : 'إذا فشلت الترقية مرتين، تكون المحاولة الثالثة مضمونة النجاح 100%.'}
                  </div>
                </div>

                <div className="shrink-0 px-3 py-1 rounded-lg bg-black/40 border border-slate-600 text-xs sm:text-sm font-black tabular-nums">
                  الفشل: {failStreak} / 2
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={handleAttemptUpgrade}
                className={`w-full py-4 rounded-2xl font-black text-lg sm:text-xl flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.99] shadow-xl ${
                  !canAfford
                    ? 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/80'
                    : isGuaranteed
                    ? 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white border-2 border-emerald-300'
                    : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white border-2 border-amber-300'
                }`}
              >
                <Sparkles className="w-6 h-6" />
                <span>
                  {!canAfford
                    ? `تحتاج إلى ${rule.cost.toLocaleString('en-US')} ذهب`
                    : `${rule.title} الآن — ${rule.cost.toLocaleString('en-US')} 🪙`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
