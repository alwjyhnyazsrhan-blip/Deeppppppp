import React, { useState } from 'react';
import { ShipState } from '../types';
import { FIXER_SMALL_ICON, FIXER_MEDIUM_ICON, FIXER_LARGE_ICON, FIXER_LEGENDARY_ICON, getShipMaxHeart } from '../data';
import ShipImage from './ShipImage';

interface ShipWorkshopModalProps {
  ship: ShipState;
  allShips: ShipState[];
  crewServices: {
    repairer_small?: number;
    repairer_medium?: number;
    repairer_large?: number;
    repairer_legendary?: number;
    [key: string]: any;
  };
  onClose: () => void;
  onRepair: (shipId: string, type: 'small' | 'medium' | 'large' | 'legendary' | 'gold' | 'gems') => void;
  onSelectShip?: (ship: ShipState) => void;
  gold: number;
  gems: number;
}

export const ShipWorkshopModal: React.FC<ShipWorkshopModalProps> = ({
  ship,
  allShips,
  crewServices,
  onClose,
  onRepair,
  onSelectShip,
  gold,
  gems
}) => {
  const [selectedShipId, setSelectedShipId] = useState<string>(ship.id);

  // Active ship in workshop
  const activeShip = allShips.find(s => s.id === selectedShipId) || ship;

  const maxH = getShipMaxHeart(activeShip);
  const curH = typeof activeShip.heart === 'number' ? Math.max(0, activeShip.heart) : maxH;
  const healthPct = curH <= 0 ? 0 : (curH >= maxH ? 100 : Math.max(1, Math.min(99, Math.round((curH / maxH) * 100))));
  const hasDamage = curH < maxH;
  const anyShipDamaged = allShips.some(s => {
    const sMax = getShipMaxHeart(s);
    const sCur = typeof s.heart === 'number' ? Math.max(0, s.heart) : sMax;
    return sCur < sMax;
  });

  // Real crew count for each repairer from warehouse
  const smallCount = crewServices.repairer_small || 0;
  const mediumCount = crewServices.repairer_medium || 0;
  const largeCount = crewServices.repairer_large || 0;
  const legendaryCount = crewServices.repairer_legendary || 0;

  const handleSelectShip = (targetShip: ShipState) => {
    setSelectedShipId(targetShip.id);
    if (onSelectShip) onSelectShip(targetShip);
  };

  return (
    /* 100% Transparent Backdrop so game background and harbor remain fully visible */
    <div 
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-transparent overflow-y-auto overflow-x-hidden"
      style={{ 
        direction: 'rtl', 
        fontFamily: '"Cairo", "Tajawal", system-ui, sans-serif',
        overscrollBehaviorX: 'none',
        touchAction: 'pan-y',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Centered Modal Card matching the user's preferred layout */}
      <div 
        className="relative w-full max-w-[800px] my-auto rounded-2xl overflow-hidden text-white"
        style={{
          background: 'linear-gradient(180deg, #050f1c 0%, #030812 100%)',
          border: '2.5px solid #0284c7',
          boxShadow: '0 20px 50px rgba(0,0,0,0.85), 0 0 35px rgba(2, 132, 199, 0.45)',
        }}
      >
        {/* ===================== HEADER BANNER ===================== */}
        {/* Exact aspect ratio 1206x245 with object-fill so letter 'و' and 'ورشة' are 100% intact and NEVER cut off */}
        <div className="relative w-full aspect-[1206/245] max-h-[175px] overflow-hidden select-none bg-[#020b16]">
          <img 
            src="/assets/ship_workshop_header.jpg" 
            alt="ورشة ملوك الأعماق" 
            width={1206}
            height={245}
            loading="eager"
            decoding="async"
            className="w-full h-full object-fill pointer-events-none"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />

          {/* Close button on top-left (over the harbor dock scene) */}
          <button 
            onClick={onClose}
            aria-label="إغلاق الورشة"
            className="absolute top-2.5 left-2.5 w-10 h-10 rounded-full flex items-center justify-center text-white text-[20px] font-black bg-black/70 hover:bg-black/90 border border-white/50 hover:border-white transition-all shadow-lg z-20 cursor-pointer active:scale-95"
          >
            ✕
          </button>
        </div>

        {/* Fleet quick switcher (if user has multiple ships) */}
        {allShips.length > 1 && (
          <div className="px-4 py-3 flex items-center flex-wrap gap-2.5 border-b border-cyan-800/60 bg-black/65">
            <span className="text-[14px] sm:text-[16px] text-amber-300 font-black whitespace-nowrap flex items-center gap-1.5">
              <span className="text-[18px]">⛵</span>
              <span>السفينة النشطة:</span>
            </span>
            {allShips.map((s, idx) => {
              const sMax = getShipMaxHeart(s);
              const sCur = typeof s.heart === 'number' ? s.heart : sMax;
              const isDamaged = sCur < sMax;
              const isSelected = s.id === activeShip.id;
              const duplicateName = allShips.filter((x) => (x.name || 'سفينة') === (s.name || 'سفينة')).length > 1;
              const shipLabel = duplicateName ? `${s.name || 'سفينة'} (${idx + 1})` : (s.name || `سفينة ${idx + 1}`);

              return (
                <button
                  key={s.id}
                  onClick={() => handleSelectShip(s)}
                  className={`px-3.5 py-2 rounded-lg text-[14px] sm:text-[16px] font-black transition-all whitespace-nowrap flex items-center gap-2 border cursor-pointer shadow-sm ${
                    isSelected
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 border-yellow-200 text-slate-950 shadow-amber-500/40 font-black'
                      : 'bg-slate-900/90 border-slate-600 text-slate-100 hover:border-amber-400 hover:text-white'
                  }`}
                >
                  <span>{shipLabel}</span>
                  {isDamaged ? (
                    <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse border border-white" title="متضررة" />
                  ) : (
                    <span className="w-3 h-3 rounded-full bg-emerald-400 border border-white" title="جاهزة" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* ===================== BODY CONTENT ===================== */}
        <div className="p-4 sm:p-5 space-y-4">

          {/* Ship Status & Health Card */}
          <div 
            className="relative rounded-2xl p-4 sm:p-5 overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #091a2e 0%, #040d18 100%)',
              border: '2px solid #0284c7',
              boxShadow: 'inset 0 0 18px rgba(2, 132, 199, 0.25), 0 8px 25px rgba(0,0,0,0.65)'
            }}
          >
            {/* Top row: Status on Left (in RTL), Ship Name and boat on Right */}
            <div className="flex items-center justify-between gap-3 mb-3">
              
              {/* Left side (in RTL): Badge + HP percentage and ratio */}
              <div className="flex flex-col items-start gap-1.5">
                {hasDamage ? (
                  <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[13.5px] sm:text-[15.5px] font-black bg-[#16a34a] text-white border border-[#4ade80] shadow-md shadow-green-500/30">
                    <span className="text-amber-300 text-[15.5px]">⚠️</span>
                    <span>عندك ضرر</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[13.5px] sm:text-[15.5px] font-black bg-emerald-950/90 text-emerald-300 border border-emerald-500/60">
                    <span>✅ جاهزة للإبحار</span>
                  </div>
                )}

                {/* Durability (Ship Energy) ratio text */}
                <div 
                  className="text-amber-400 font-black text-[20px] sm:text-[22px] tracking-wide mt-0.5" 
                  style={{ textShadow: '0 0 12px rgba(251, 191, 36, 0.65)' }}
                >
                  {curH.toLocaleString()} / {maxH.toLocaleString()} ({healthPct}%)
                </div>
              </div>

              {/* Right side (in RTL): Ship Name + قوة التحمل + Boat render */}
              <div className="flex items-center gap-3.5">
                <div className="text-right">
                  <h4 className="text-amber-400 font-black text-[22px] sm:text-[26px] tracking-wide drop-shadow-md leading-tight">
                    {activeShip.name || 'قارب'}
                  </h4>
                  <div className="text-slate-100 text-[13.5px] sm:text-[15.5px] font-bold mt-1">
                    سعة التخزين (طاقة السفينة):
                  </div>
                </div>

                {/* Boat Silhouette / Render */}
                <div className="w-[106px] h-[70px] sm:w-[124px] sm:h-[88px] flex-shrink-0 flex items-center justify-center overflow-hidden">
                  {activeShip.level && activeShip.level > 0 ? (
                    <ShipImage level={activeShip.level} width={110} plain={true} fill={true} customImage={activeShip.customImage} />
                  ) : (
                    <img 
                      src="/assets/workshop_boat_crop.png" 
                      alt={activeShip.name}
                      width={110}
                      height={82}
                      loading="eager"
                      decoding="async"
                      className="max-w-full max-h-full object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  )}
                </div>
              </div>

            </div>

            {/* Glowing HP Progress Bar with neon cap */}
            <div className="relative w-full h-[18px] bg-[#030712] rounded-full overflow-visible border border-[#0284c7]/90 p-[1.5px] shadow-inner">
              <div 
                className="h-full rounded-full transition-all duration-500 relative flex items-center justify-end"
                style={{
                  width: `${Math.max(2, healthPct)}%`,
                  background: 'linear-gradient(90deg, #0369a1 0%, #0284c7 40%, #38bdf8 100%)',
                  boxShadow: '0 0 12px rgba(56, 189, 248, 0.75)'
                }}
              >
                {/* Glowing orange/gold end cap */}
                {healthPct > 0 && (
                  <span 
                    className="w-4 h-4 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 shadow-[0_0_10px_#f97316] absolute -left-1"
                    style={{ transform: 'translateX(-50%)' }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section Title */}
          <div className="flex items-center justify-start gap-2 pt-0.5 text-slate-100 font-black text-[18px] sm:text-[20px]">
            <span className="text-[22px]">📦</span>
            <span className="text-amber-300">متوفر في ورشة ملوك الأعماق:</span>
          </div>

          {/* ===================== 2x2 GRID OF TECHNICIANS ===================== */}
          {/* Note: with direction: rtl, item 1 is top-right, item 2 is top-left, item 3 is bottom-right, item 4 is bottom-left */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            
            {/* CARD 1: مُصْلِح صغِير (Top Right in RTL) */}
            <div 
              className="rounded-2xl p-4 flex items-center justify-between gap-3 min-h-[148px]"
              style={{
                background: 'linear-gradient(180deg, #091a2e 0%, #040c17 100%)',
                border: '2px solid #0284c7',
                boxShadow: 'inset 0 0 14px rgba(2, 132, 199, 0.2), 0 6px 18px rgba(0,0,0,0.55)'
              }}
            >
              {/* Left Column (in RTL): Title, HP value, and button */}
              <div className="flex-1 flex flex-col justify-between items-start h-full py-0.5">
                <div>
                  <h5 className="text-amber-400 font-black text-[18px] sm:text-[20px] leading-tight">
                    مُصْلِح صغِير
                  </h5>
                  <div className="text-cyan-300 font-bold text-[13.5px] sm:text-[15.5px] mt-1">
                    (+25% طاقة)
                  </div>
                </div>

                <button
                  disabled={smallCount <= 0 || !hasDamage}
                  onClick={() => onRepair(activeShip.id, 'small')}
                  className={`mt-3 px-5 py-1.5 rounded-lg font-black text-[13.5px] sm:text-[15.5px] transition-all shadow-md flex items-center justify-center cursor-pointer min-w-[104px] ${
                    smallCount > 0 && hasDamage
                      ? 'bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#16a34a] hover:to-[#15803d] text-white border border-[#4ade80] shadow-green-600/40 active:scale-[0.98]'
                      : 'bg-gradient-to-b from-slate-700 to-slate-800 text-slate-300 border border-slate-500 cursor-not-allowed opacity-85'
                  }`}
                >
                  استخدم
                </button>
              </div>

              {/* Right Column (in RTL): Character portrait + Level */}
              <div className="flex flex-col items-center justify-center gap-1 min-w-[96px] sm:min-w-[106px]">
                <div className="w-[88px] h-[88px] sm:w-[106px] sm:h-[106px] flex items-center justify-center overflow-visible">
                  <img 
                    src="/assets/mechanic_small_photo.png" 
                    alt="مُصْلِح صغِير"
                    width={97}
                    height={97}
                    loading="eager"
                    decoding="async"
                    className="max-w-full max-h-full object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FIXER_SMALL_ICON;
                    }}
                  />
                </div>
                <div className="text-[13.5px] sm:text-[15.5px] font-black text-cyan-300 whitespace-nowrap">
                  ليفل <span className={smallCount > 0 ? "text-emerald-400 font-black text-[15.5px] sm:text-[18px]" : "text-red-400 font-black text-[15.5px] sm:text-[18px]"}>{smallCount}</span>
                </div>
              </div>
            </div>

            {/* CARD 2: مُصْلِح وسِيط (Top Left in RTL) */}
            <div 
              className="rounded-2xl p-4 flex items-center justify-between gap-3 min-h-[148px]"
              style={{
                background: 'linear-gradient(180deg, #091a2e 0%, #040c17 100%)',
                border: '2px solid #0284c7',
                boxShadow: 'inset 0 0 14px rgba(2, 132, 199, 0.2), 0 6px 18px rgba(0,0,0,0.55)'
              }}
            >
              {/* Left Column (in RTL): Title, HP value, and button */}
              <div className="flex-1 flex flex-col justify-between items-start h-full py-0.5">
                <div>
                  <h5 className="text-amber-400 font-black text-[18px] sm:text-[20px] leading-tight">
                    مُصْلِح وسِيط
                  </h5>
                  <div className="text-cyan-300 font-bold text-[13.5px] sm:text-[15.5px] mt-1">
                    (+50% طاقة)
                  </div>
                </div>

                <button
                  disabled={mediumCount <= 0 || !hasDamage}
                  onClick={() => onRepair(activeShip.id, 'medium')}
                  className={`mt-3 px-5 py-1.5 rounded-lg font-black text-[13.5px] sm:text-[15.5px] transition-all shadow-md flex items-center justify-center cursor-pointer min-w-[104px] ${
                    mediumCount > 0 && hasDamage
                      ? 'bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#16a34a] hover:to-[#15803d] text-white border border-[#4ade80] shadow-green-600/40 active:scale-[0.98]'
                      : 'bg-gradient-to-b from-slate-700 to-slate-800 text-slate-300 border border-slate-500 cursor-not-allowed opacity-85'
                  }`}
                >
                  استخدم
                </button>
              </div>

              {/* Right Column (in RTL): Character portrait + Level */}
              <div className="flex flex-col items-center justify-center gap-1 min-w-[96px] sm:min-w-[106px]">
                <div className="w-[88px] h-[88px] sm:w-[106px] sm:h-[106px] flex items-center justify-center overflow-visible">
                  <img 
                    src="/assets/mechanic_medium_photo.png" 
                    alt="مُصْلِح وسِيط"
                    width={97}
                    height={97}
                    loading="eager"
                    decoding="async"
                    className="max-w-full max-h-full object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FIXER_MEDIUM_ICON;
                    }}
                  />
                </div>
                <div className="text-[13.5px] sm:text-[15.5px] font-black text-cyan-300 whitespace-nowrap">
                  ليفل <span className={mediumCount > 0 ? "text-emerald-400 font-black text-[15.5px] sm:text-[18px]" : "text-red-400 font-black text-[15.5px] sm:text-[18px]"}>{mediumCount}</span>
                </div>
              </div>
            </div>

            {/* CARD 3: مُصْلِح كبِير (Bottom Right in RTL) */}
            <div 
              className="rounded-2xl p-4 flex items-center justify-between gap-3 min-h-[148px]"
              style={{
                background: 'linear-gradient(180deg, #091a2e 0%, #040c17 100%)',
                border: '2px solid #0284c7',
                boxShadow: 'inset 0 0 14px rgba(2, 132, 199, 0.2), 0 6px 18px rgba(0,0,0,0.55)'
              }}
            >
              {/* Left Column (in RTL): Title, HP value, and button */}
              <div className="flex-1 flex flex-col justify-between items-start h-full py-0.5">
                <div>
                  <h5 className="text-amber-400 font-black text-[18px] sm:text-[20px] leading-tight">
                    مُصْلِح كبِير
                  </h5>
                  <div className="text-cyan-300 font-bold text-[13.5px] sm:text-[15.5px] mt-1">
                    (+100% كامل طاقة السفينة)
                  </div>
                </div>

                <button
                  disabled={largeCount <= 0 || !hasDamage}
                  onClick={() => onRepair(activeShip.id, 'large')}
                  className={`mt-3 px-5 py-1.5 rounded-lg font-black text-[13.5px] sm:text-[15.5px] transition-all shadow-md flex items-center justify-center cursor-pointer min-w-[104px] ${
                    largeCount > 0 && hasDamage
                      ? 'bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#16a34a] hover:to-[#15803d] text-white border border-[#4ade80] shadow-green-600/40 active:scale-[0.98]'
                      : 'bg-gradient-to-b from-slate-700 to-slate-800 text-slate-300 border border-slate-500 cursor-not-allowed opacity-85'
                  }`}
                >
                  استخدم
                </button>
              </div>

              {/* Right Column (in RTL): Character portrait + Level */}
              <div className="flex flex-col items-center justify-center gap-1 min-w-[96px] sm:min-w-[106px]">
                <div className="w-[88px] h-[88px] sm:w-[106px] sm:h-[106px] flex items-center justify-center overflow-visible">
                  <img 
                    src="/assets/mechanic_large_photo.png" 
                    alt="مُصْلِح كبِير"
                    width={97}
                    height={97}
                    loading="eager"
                    decoding="async"
                    className="max-w-full max-h-full object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FIXER_LARGE_ICON;
                    }}
                  />
                </div>
                <div className="text-[13.5px] sm:text-[15.5px] font-black text-cyan-300 whitespace-nowrap">
                  ليفل <span className={largeCount > 0 ? "text-emerald-400 font-black text-[15.5px] sm:text-[18px]" : "text-red-400 font-black text-[15.5px] sm:text-[18px]"}>{largeCount}</span>
                </div>
              </div>
            </div>

            {/* CARD 4: مصلح يصلح جميع سفن ملوك الأعماق (Bottom Left in RTL) */}
            <div 
              className="rounded-2xl p-4 flex items-center justify-between gap-3 min-h-[148px]"
              style={{
                background: 'linear-gradient(180deg, #091a2e 0%, #040c17 100%)',
                border: '2px solid #0284c7',
                boxShadow: 'inset 0 0 14px rgba(2, 132, 199, 0.2), 0 6px 18px rgba(0,0,0,0.55)'
              }}
            >
              {/* Left Column (in RTL): Title, HP value, and button */}
              <div className="flex-1 flex flex-col justify-between items-start h-full py-0.5">
                <div>
                  <h5 className="text-amber-400 font-black text-[15.5px] sm:text-[18px] leading-snug">
                    مصلح يصلح جميع سفن ملوك الأعماق
                  </h5>
                  <div className="text-cyan-300 font-bold text-[13.5px] sm:text-[15.5px] mt-1">
                    (100% كامل الأسطول)
                  </div>
                </div>

                {/* Steel grey disabled button when level is 0 */}
                <button
                  disabled={legendaryCount <= 0 || !anyShipDamaged}
                  onClick={() => onRepair(activeShip.id, 'legendary')}
                  className={`mt-3 px-5 py-1.5 rounded-lg font-black text-[13.5px] sm:text-[15.5px] transition-all shadow-md flex items-center justify-center min-w-[104px] ${
                    legendaryCount > 0 && anyShipDamaged
                      ? 'bg-gradient-to-b from-[#22c55e] to-[#16a34a] hover:from-[#16a34a] hover:to-[#15803d] text-white border border-[#4ade80] shadow-green-600/40 cursor-pointer active:scale-[0.98]'
                      : 'bg-gradient-to-b from-[#475569] to-[#334155] text-slate-200 border border-[#64748b] cursor-not-allowed opacity-90'
                  }`}
                >
                  استخدم
                </button>
              </div>

              {/* Right Column (in RTL): Character portrait + Level (0 in red!) */}
              <div className="flex flex-col items-center justify-center gap-1 min-w-[96px] sm:min-w-[106px]">
                <div className="w-[88px] h-[88px] sm:w-[106px] sm:h-[106px] flex items-center justify-center overflow-visible">
                  <img 
                    src="/assets/mechanic_legendary_photo.png" 
                    alt="مصلح يصلح جميع سفن ملوك الأعماق"
                    width={97}
                    height={97}
                    loading="eager"
                    decoding="async"
                    className="max-w-full max-h-full object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FIXER_LEGENDARY_ICON;
                    }}
                  />
                </div>
                <div className="text-[13.5px] sm:text-[15.5px] font-black text-cyan-300 whitespace-nowrap">
                  ليفل <span className={legendaryCount > 0 ? "text-emerald-400 font-black text-[15.5px] sm:text-[18px]" : "text-red-500 font-black text-[15.5px] sm:text-[18px]"}>{legendaryCount}</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
