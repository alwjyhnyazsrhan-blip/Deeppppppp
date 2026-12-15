import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, List, X } from 'lucide-react';

export type BombingWeaponType =
  | 'ATOMIC_BOMB'
  | 'AD_BOMB'
  | 'ROCKET_LARGE'
  | 'ROCKET_MEDIUM'
  | 'ROCKET_SMALL';

export interface GlobalBombingEvent {
  id: string;
  attackerId: string;
  attackerName: string;
  attackerAvatar?: string;
  defenderId: string;
  defenderName: string;
  weaponType: BombingWeaponType;
  weaponLabel: string;
  adTitle?: string;
  createdAt: string;
}

interface BombingTickerAndModalProps {
  events: GlobalBombingEvent[];
  visible: boolean;
  latestPulseAt: number;
  onOpenLeaderboard?: () => void;
  onOpenChat?: () => void;
}

const WEAPON_BADGE_STYLES: Record<
  BombingWeaponType,
  { label: string; bg: string; border: string }
> = {
  ATOMIC_BOMB: {
    label: 'قنبلة الموت الأسود',
    bg: 'linear-gradient(180deg, #3f3f46 0%, #18181b 100%)',
    border: '#eab308',
  },
  AD_BOMB: {
    label: 'رسالة تفجير',
    bg: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
    border: '#facc15',
  },
  ROCKET_LARGE: {
    label: 'صاروخ كبير',
    bg: 'linear-gradient(180deg, #d97706 0%, #92400e 100%)',
    border: '#fde047',
  },
  ROCKET_MEDIUM: {
    label: 'صاروخ متوسط',
    bg: 'linear-gradient(180deg, #ea580c 0%, #9a3412 100%)',
    border: '#fde047',
  },
  ROCKET_SMALL: {
    label: 'صاروخ صغير',
    bg: 'linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%)',
    border: '#fde047',
  },
};

const MissileBadgeIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.45))' }}
  >
    {/* Exhaust Glow */}
    <path d="M5 32C4 34.5 5 36.5 7.5 35.5C9.5 34.5 11.5 32.5 13 30.5L9.5 27C7.5 28.5 6 30.5 5 32Z" fill="#f97316" />
    <path d="M7 31.5C6.5 33 7 34 8.5 33.5C9.5 33 10.5 32 11.5 31L9.5 29C8.5 29.8 7.5 30.8 7 31.5Z" fill="#fef08a" />
    {/* Tail Fins */}
    <path d="M9.5 24.5L3.5 29.5L11.5 29.5L9.5 24.5Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M15.5 30.5L10.5 36.5L10.5 28.5L15.5 30.5Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" strokeLinejoin="round" />
    {/* Missile Body */}
    <path
      d="M10.5 24.5C15 16.5 22.5 9.5 34 6C30.5 17.5 23.5 25 15.5 29.5L10.5 24.5Z"
      fill="#f8fafc"
      stroke="#1e293b"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Metallic Shading */}
    <path
      d="M13 27C18 23.5 24.5 17 29.5 10.5C27.5 17.5 21.5 23.5 15.5 28.5L13 27Z"
      fill="#cbd5e1"
    />
    {/* Blue Nose Cone */}
    <path
      d="M25.5 10.2C28.4 8 31.2 6.7 34 6C33.3 8.8 32 11.6 29.8 14.5L25.5 10.2Z"
      fill="#2563eb"
      stroke="#1e3a8a"
      strokeWidth="1"
    />
    {/* Red Stripe */}
    <path d="M18 16.5L23.5 22" stroke="#dc2626" strokeWidth="3.2" strokeLinecap="round" />
    {/* Porthole Window */}
    <circle cx="21.5" cy="18.5" r="3.2" fill="#38bdf8" stroke="#1e293b" strokeWidth="1.3" />
    <circle cx="20.7" cy="17.7" r="1" fill="#ffffff" />
  </svg>
);

const SkullBombIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 44"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0, filter: 'drop-shadow(0 0 8px rgba(249, 115, 22, 0.9))' }}
  >
    {/* Lit Fuse */}
    <path d="M27 11C29.5 6.5 32.5 5 35.5 6.5" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="36.5" cy="6.8" r="4.2" fill="#f97316" />
    <circle cx="36.5" cy="6.8" r="2.2" fill="#fef08a" />
    {/* Cap */}
    <rect
      x="22"
      y="9.5"
      width="7.5"
      height="4.5"
      rx="1.2"
      transform="rotate(22 22 9.5)"
      fill="#52525b"
      stroke="#eab308"
      strokeWidth="1.2"
    />
    {/* Glossy Black Sphere */}
    <circle cx="19.5" cy="24" r="14" fill="url(#bombSphereGrad)" stroke="#d97706" strokeWidth="1.8" />
    <ellipse cx="14.5" cy="16.5" rx="4.5" ry="2.2" transform="rotate(-25 14.5 16.5)" fill="rgba(255,255,255,0.22)" />
    {/* Pirate Skull Emblem */}
    <circle cx="19.5" cy="22.8" r="5.6" fill="#fefce8" />
    <rect x="16.8" y="26.5" width="5.4" height="3" rx="0.9" fill="#fefce8" />
    <circle cx="17.4" cy="22.5" r="1.4" fill="#18181b" />
    <circle cx="21.6" cy="22.5" r="1.4" fill="#18181b" />
    <path d="M19.5 24.4L18.7 25.8H20.3L19.5 24.4Z" fill="#18181b" />
    <defs>
      <radialGradient id="bombSphereGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(14 18) rotate(50) scale(24)">
        <stop stopColor="#3f3f46" />
        <stop offset="0.6" stopColor="#18181b" />
        <stop offset="1" stopColor="#09090b" />
      </radialGradient>
    </defs>
  </svg>
);

/* Yellow filled dark-rimmed clock icon matching IMG-20261127-WA0042 */
const YellowClockIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.35))' }}
  >
    <circle cx="14" cy="14" r="12" fill="#fde047" stroke="#291a0d" strokeWidth="2.2" />
    <circle cx="14" cy="14" r="9.5" stroke="#ca8a04" strokeWidth="0.9" strokeOpacity="0.45" />
    <path d="M14 7.5V14.2L18.5 16.2" stroke="#1e140a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="14" cy="14" r="1.6" fill="#1e140a" />
  </svg>
);

/* Pirate Skull Captain & Crossed Cannons Emblem for Modal Header */
const PirateCannonsHeaderArt: React.FC = () => (
  <svg
    width="260"
    height="92"
    viewBox="0 0 260 92"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ display: 'block', margin: '0 auto', filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.85))' }}
  >
    {/* Left Outer Cannon */}
    <g transform="translate(22 52) rotate(-28)">
      <rect x="0" y="-7" width="54" height="14" rx="5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="46" y="-8.5" width="9" height="17" rx="2" fill="#334155" stroke="#eab308" strokeWidth="1.2" />
      <circle cx="6" cy="0" r="8" fill="#0f172a" stroke="#eab308" strokeWidth="1.4" />
    </g>
    {/* Left Inner Cannon */}
    <g transform="translate(56 44) rotate(-20)">
      <rect x="0" y="-8" width="56" height="16" rx="5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.5" />
      <rect x="48" y="-9.5" width="10" height="19" rx="2" fill="#334155" stroke="#facc15" strokeWidth="1.3" />
      <circle cx="6" cy="0" r="9" fill="#0f172a" stroke="#facc15" strokeWidth="1.5" />
    </g>
    {/* Right Outer Cannon */}
    <g transform="translate(238 52) scale(-1 1) rotate(-28)">
      <rect x="0" y="-7" width="54" height="14" rx="5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="46" y="-8.5" width="9" height="17" rx="2" fill="#334155" stroke="#eab308" strokeWidth="1.2" />
      <circle cx="6" cy="0" r="8" fill="#0f172a" stroke="#eab308" strokeWidth="1.4" />
    </g>
    {/* Right Inner Cannon */}
    <g transform="translate(204 44) scale(-1 1) rotate(-20)">
      <rect x="0" y="-8" width="56" height="16" rx="5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.5" />
      <rect x="48" y="-9.5" width="10" height="19" rx="2" fill="#334155" stroke="#facc15" strokeWidth="1.3" />
      <circle cx="6" cy="0" r="9" fill="#0f172a" stroke="#facc15" strokeWidth="1.5" />
    </g>

    {/* Red Bandana Tails behind Skull */}
    <path d="M102 42L84 58L96 64L110 50Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />
    <path d="M158 42L176 58L164 64L150 50Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />

    {/* Tricorn Pirate Hat */}
    <path
      d="M78 30C94 12 114 4 130 4C146 4 166 12 182 30C165 36 146 39 130 39C114 39 95 36 78 30Z"
      fill="#111827"
      stroke="#eab308"
      strokeWidth="2"
    />
    <path d="M105 25C117 17 143 17 155 25" stroke="#ca8a04" strokeWidth="1.4" strokeOpacity="0.6" />
    {/* Mini Skull Crest on Hat */}
    <circle cx="130" cy="18" r="5" fill="#fef3c7" />
    <circle cx="128.2" cy="17.5" r="1.1" fill="#111827" />
    <circle cx="131.8" cy="17.5" r="1.1" fill="#111827" />

    {/* Main Skull Face */}
    <path
      d="M107 37C107 28 153 28 153 37C153 46 148 53 142 56V64C142 67 118 67 118 64V56C112 53 107 46 107 37Z"
      fill="#f5e6c8"
      stroke="#27190e"
      strokeWidth="2"
    />
    {/* Eye Sockets */}
    <ellipse cx="120" cy="43" rx="5.5" ry="5" fill="#1c1008" />
    <ellipse cx="140" cy="43" rx="5.5" ry="5" fill="#1c1008" />
    <circle cx="120" cy="43" r="1.8" fill="#ef4444" />
    <circle cx="140" cy="43" r="1.8" fill="#ef4444" />
    {/* Nose & Teeth */}
    <path d="M130 48L127.5 53H132.5L130 48Z" fill="#1c1008" />
    <path d="M122 57V64M127 57V65M133 57V65M138 57V64" stroke="#1c1008" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

function formatRelativeArabicTime(isoDate: string, nowMs: number): string {
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return 'الآن';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `قبل ${diffMin} د`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `قبل ${diffHours} س`;
  const diffDays = Math.floor(diffHours / 24);
  return `قبل ${diffDays} ي`;
}

function formatCountdownSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `00:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const BombingTickerAndModal: React.FC<BombingTickerAndModalProps> = ({
  events,
  visible,
  latestPulseAt,
  onOpenLeaderboard,
  onOpenChat,
}) => {
  const [isHidden, setIsHidden] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [unreadWhileHidden, setUnreadWhileHidden] = useState<boolean>(false);

  // Update relative timestamps and countdown every second continuously
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Pulse indicator if a new bombing arrives while ticker is docked on the side edge
  useEffect(() => {
    if (!latestPulseAt) return;
    if (isHidden) {
      setUnreadWhileHidden(true);
    }
  }, [latestPulseAt, isHidden]);

  const filteredEvents = useMemo(
    () => events.filter((ev) => ev.weaponType === 'ATOMIC_BOMB' || ev.weaponType === 'AD_BOMB'),
    [events]
  );

  const latestEvent = filteredEvents[0] || null;

  // Active list events: notifications disappear from the list after 10 seconds
  const listEvents = useMemo(() => {
    return filteredEvents.filter((ev) => {
      const evMs = new Date(ev.createdAt).getTime();
      const refMs = Math.max(
        evMs || 0,
        ev.id === latestEvent?.id && latestPulseAt ? latestPulseAt : 0
      );
      if (!Number.isFinite(refMs) || refMs <= 0) return false;
      const elapsedSec = (nowMs - refMs) / 1000;
      return elapsedSec >= 0 && elapsedSec <= 10;
    });
  }, [filteredEvents, latestEvent?.id, latestPulseAt, nowMs]);

  // Sync clock immediately when a new bombing pulse/event arrives
  useEffect(() => {
    if (latestPulseAt || latestEvent?.id) {
      setNowMs(Date.now());
    }
  }, [latestPulseAt, latestEvent?.id]);

  const freshRemainingSec = useMemo(() => {
    if (!latestEvent) return 0;
    const evMs = new Date(latestEvent.createdAt).getTime();
    const refMs = Math.max(evMs || 0, latestPulseAt || 0);
    if (!refMs) return 0;
    const rawElapsedSec = (nowMs - refMs) / 1000;
    const elapsedSec = rawElapsedSec < 0 && rawElapsedSec > -10 ? 0 : rawElapsedSec;
    const totalWindowSec = 10;
    if (elapsedSec < 0 || elapsedSec >= totalWindowSec) return 0;
    return Math.ceil(totalWindowSec - elapsedSec);
  }, [latestEvent, latestPulseAt, nowMs]);

  const freshProgressPct = Math.min(100, Math.max(0, (freshRemainingSec / 10) * 100));

  const toggleHidden = (nextHidden: boolean) => {
    setIsHidden(nextHidden);
    if (!nextHidden) {
      setUnreadWhileHidden(false);
    }
  };

  if (!visible && !isModalOpen) return null;

  const latestBadge = latestEvent
    ? WEAPON_BADGE_STYLES[latestEvent.weaponType] || {
        label: latestEvent.weaponLabel,
        bg: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
        border: '#facc15',
      }
    : null;

  return (
    <>
      <style>{`
        @keyframes bombTickerSlideText {
          0% { transform: translateX(-12%); }
          100% { transform: translateX(100%); }
        }
        @keyframes bombStripeMove {
          0% { background-position: 0 0; }
          100% { background-position: 28px 0; }
        }
        .bomb-ticker-marquee {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          white-space: nowrap;
          will-change: transform;
          animation: bombTickerSlideText 10s linear infinite;
        }
        .bomb-ticker-bar:hover .bomb-ticker-marquee {
          animation-play-state: paused;
        }
        .bomb-modal-scroll::-webkit-scrollbar {
          width: 7px;
        }
        .bomb-modal-scroll::-webkit-scrollbar-track {
          background: rgba(120, 53, 15, 0.14);
        }
        .bomb-modal-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, #eab308 0%, #a16207 100%);
          border-radius: 9999px;
        }
      `}</style>

      {/* FLOATING BOMBING TICKER / SIDE-DOCKED HANDLE */}
      {visible && (
        <div
          dir="rtl"
          style={{
            position: 'fixed',
            top: 'calc(min(26.5vw, 16.5dvh) + 12px)',
            left: isHidden ? 0 : '50%',
            transform: isHidden ? 'none' : 'translateX(-50%)',
            zIndex: 28,
            pointerEvents: 'auto',
            userSelect: 'none',
            fontFamily: 'Cairo, sans-serif',
            maxWidth: isHidden ? 'none' : '72%',
          }}
        >
          {!isHidden ? (
            /* EXPANDED TICKER BAR (centered below Top HUD) */
            <div
              className="bomb-ticker-bar"
              onClick={() => {
                setUnreadWhileHidden(false);
                setIsModalOpen(true);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsModalOpen(true);
                }
              }}
              title="اضغط لعرض قائمة آخر التفجيرات"
              style={{
                position: 'relative',
                width: 'min(670px, 66vw)',
                height: '62px',
                borderRadius: '9999px',
                background:
                  'linear-gradient(180deg, rgba(64, 24, 34, 0.94) 0%, rgba(28, 10, 16, 0.96) 100%)',
                border: freshRemainingSec > 0 ? '2px solid #f59e0b' : '2px solid #d4af37',
                boxShadow:
                  freshRemainingSec > 0
                    ? '0 0 22px rgba(239, 68, 68, 0.72), 0 8px 20px rgba(0, 0, 0, 0.8)'
                    : '0 8px 20px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(254, 240, 138, 0.25)',
                display: 'flex',
                alignItems: 'center',
                padding: '0 10px',
                gap: '10px',
                cursor: 'pointer',
                overflow: 'hidden',
                boxSizing: 'border-box',
              }}
            >
              {/* Hide/Dock-to-Side Chevron (Right end inside RTL) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleHidden(true);
                }}
                title="إخفاء شريط التفجير بجانب الشاشة"
                aria-label="إخفاء شريط التفجير بجانب الشاشة"
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1.5px solid rgba(250, 204, 21, 0.55)',
                  color: '#fef08a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                  padding: 0,
                }}
              >
                <ChevronLeft style={{ width: '22px', height: '22px' }} />
              </button>

              {/* Rocket Icon */}
              <MissileBadgeIcon size={34} />

              {/* Ticker Text Track */}
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {latestEvent ? (
                  <div
                    key={latestEvent.id}
                    className="bomb-ticker-marquee"
                    style={{
                      fontSize: '24px',
                      fontWeight: '800',
                      color: '#fef3c7',
                    }}
                  >
                    <span>قام</span>
                    {latestEvent.attackerName && (
                      <span style={{ color: '#facc15', fontWeight: '900' }}>
                        {latestEvent.attackerName}
                      </span>
                    )}
                    <span>بتفجير</span>
                    {latestEvent.defenderName && (
                      <span style={{ color: '#fca5a5', fontWeight: '900' }}>
                        {latestEvent.defenderName}
                      </span>
                    )}
                    <span>باستخدام</span>
                    <span
                      style={{
                        background: latestBadge?.bg || '#991b1b',
                        border: `1.5px solid ${latestBadge?.border || '#facc15'}`,
                        color: '#ffffff',
                        padding: '2px 12px',
                        borderRadius: '9999px',
                        fontSize: '20px',
                        fontWeight: '900',
                      }}
                    >
                      {latestBadge?.label || latestEvent.weaponLabel}
                    </span>
                  </div>
                ) : (
                  <span
                    style={{
                      fontSize: '23px',
                      fontWeight: '800',
                      color: '#fef3c7',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    آخر التفجيرات — اضغط لعرض سجل الهجمات البحرية
                  </span>
                )}
              </div>

              {/* Open List Chevron Indicator */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#fde047',
                  flexShrink: 0,
                  paddingLeft: '4px',
                }}
              >
                <ChevronLeft style={{ width: '22px', height: '22px' }} />
              </div>

              {/* Subtle Bottom Progress Strip during Fresh Detonation */}
              {freshRemainingSec > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    left: '14px',
                    right: '14px',
                    bottom: 0,
                    height: '4px',
                    background: 'rgba(0, 0, 0, 0.5)',
                    borderRadius: '9999px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${freshProgressPct}%`,
                      height: '100%',
                      background:
                        'repeating-linear-gradient(45deg, #ef4444 0px, #ef4444 7px, #f97316 7px, #f97316 14px)',
                      backgroundSize: '28px 28px',
                      animation: 'bombStripeMove 0.6s linear infinite',
                      transition: 'width 0.9s linear',
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            /* COLLAPSED / HIDDEN STATE — DOCKED FLUSH TO THE LEFT EDGE OF THE SCREEN */
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                height: '50px',
                borderRadius: '0 9999px 9999px 0',
                background:
                  'linear-gradient(180deg, rgba(64, 20, 20, 0.95) 0%, rgba(24, 8, 10, 0.97) 100%)',
                borderTop:
                  freshRemainingSec > 0 || unreadWhileHidden
                    ? '2px solid #ef4444'
                    : '2px solid #d4af37',
                borderRight:
                  freshRemainingSec > 0 || unreadWhileHidden
                    ? '2px solid #ef4444'
                    : '2px solid #d4af37',
                borderBottom:
                  freshRemainingSec > 0 || unreadWhileHidden
                    ? '2px solid #ef4444'
                    : '2px solid #d4af37',
                borderLeft: 'none',
                boxShadow:
                  freshRemainingSec > 0
                    ? '4px 0 20px rgba(239, 68, 68, 0.78), 0 6px 16px rgba(0, 0, 0, 0.85)'
                    : '4px 0 18px rgba(0, 0, 0, 0.82)',
                padding: '0 10px 0 8px',
                gap: '6px',
                overflow: 'hidden',
              }}
            >
              {/* Expand / Slide Back Out Button (RTL: ChevronRight sits rightmost on the curved tip) */}
              <button
                type="button"
                onClick={() => toggleHidden(false)}
                title="إظهار شريط التفجير"
                aria-label="إظهار شريط التفجير"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'transparent',
                  border: 'none',
                  padding: '4px 2px',
                  cursor: 'pointer',
                  color: '#fef08a',
                }}
              >
                <ChevronRight style={{ width: '22px', height: '22px', color: '#fde047' }} />
                <SkullBombIcon size={30} />
              </button>

              {freshRemainingSec > 0 && (
                <span
                  dir="ltr"
                  style={{
                    background: 'linear-gradient(180deg, #991b1b 0%, #450a0a 100%)',
                    border: '1.5px solid #f87171',
                    color: '#fecaca',
                    borderRadius: '9999px',
                    padding: '2px 8px',
                    fontSize: '14px',
                    fontWeight: '900',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatCountdownSeconds(freshRemainingSec)}
                </span>
              )}

              {unreadWhileHidden && freshRemainingSec <= 0 && (
                <span
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    background: '#ef4444',
                    boxShadow: '0 0 8px #ef4444',
                    flexShrink: 0,
                  }}
                />
              )}

              {/* Direct Quick Open List Button */}
              <button
                type="button"
                onClick={() => {
                  setUnreadWhileHidden(false);
                  setIsModalOpen(true);
                }}
                title="فتح قائمة آخر التفجيرات"
                aria-label="فتح قائمة آخر التفجيرات"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'rgba(202, 138, 4, 0.28)',
                  border: '1.5px solid #d4af37',
                  color: '#fde047',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: 0,
                  flexShrink: 0,
                }}
              >
                <List style={{ width: '17px', height: '17px' }} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* LAST BOMBINGS POPUP MODAL (100% MATCH TO IMG-20261127-WA0042) */}
      {isModalOpen && (
        <div
          dir="rtl"
          onClick={() => setIsModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100020,
            background: 'rgba(0, 0, 0, 0.76)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            fontFamily: 'Cairo, sans-serif',
            overscrollBehavior: 'none',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              width: 'min(860px, 95vw)',
              maxHeight: 'min(1150px, 58dvh)',
              borderRadius: '20px',
              border: '3px solid #eab308',
              background:
                'radial-gradient(circle at 50% 0%, #1e40af 0%, #0b2247 38%, #071630 100%)',
              boxShadow:
                '0 28px 80px rgba(0, 0, 0, 0.95), 0 0 0 2px #78350f, inset 0 0 24px rgba(234, 179, 8, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* 1. ILLUSTRATED NAVAL BATTLE HEADER BANNER */}
            <div
              style={{
                position: 'relative',
                padding: '6px 14px 10px',
                background:
                  'linear-gradient(180deg, #0b2554 0%, #163b75 48%, #0b2247 100%)',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {/* Subtle Storm Clouds + Fiery Horizon Glow */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'radial-gradient(circle at 14% 58%, rgba(249, 115, 22, 0.45) 0%, transparent 32%), radial-gradient(circle at 86% 58%, rgba(249, 115, 22, 0.45) 0%, transparent 32%), radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.25) 0%, transparent 55%)',
                  pointerEvents: 'none',
                }}
              />

              {/* Left & Right Battling Galleons */}
              <img
                src="/ships/ship_30.webp"
                alt=""
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: '14px',
                  bottom: '6px',
                  height: '110px',
                  objectFit: 'contain',
                  opacity: 0.92,
                  filter: 'drop-shadow(0 0 12px rgba(249, 115, 22, 0.75))',
                  pointerEvents: 'none',
                }}
              />
              <img
                src="/ships/ship_31.webp"
                alt=""
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '14px',
                  bottom: '6px',
                  height: '110px',
                  objectFit: 'contain',
                  transform: 'scaleX(-1)',
                  opacity: 0.92,
                  filter: 'drop-shadow(0 0 12px rgba(249, 115, 22, 0.75))',
                  pointerEvents: 'none',
                }}
              />

              {/* Close Button (Top-Left Corner) */}
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                title="إغلاق"
                aria-label="إغلاق"
                style={{
                  position: 'absolute',
                  top: '10px',
                  left: '10px',
                  zIndex: 10,
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: 'linear-gradient(180deg, #ef4444 0%, #991b1b 100%)',
                  border: '2px solid #fde047',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.65)',
                  padding: 0,
                }}
              >
                <X style={{ width: '22px', height: '22px', strokeWidth: 3 }} />
              </button>

              {/* Center Skull Captain + Crossed Cannons */}
              <div style={{ position: 'relative', zIndex: 2 }}>
                <PirateCannonsHeaderArt />

                {/* Ornate Gold-Framed Title Plaque ("آخر تفجيرات" + "ملوك الأعماق") */}
                <div
                  style={{
                    margin: '-18px auto 0',
                    width: 'fit-content',
                    minWidth: '300px',
                    maxWidth: '90%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      padding: '4px 36px 6px',
                      borderRadius: '14px',
                      background:
                        'linear-gradient(180deg, #1b2838 0%, #090f18 100%)',
                      border: '3px solid #facc15',
                      boxShadow:
                        '0 0 0 2px #78350f, 0 8px 20px rgba(0,0,0,0.85), inset 0 1px 0 rgba(254,240,138,0.45)',
                      textAlign: 'center',
                    }}
                  >
                    <h2
                      style={{
                        margin: 0,
                        fontSize: '40px',
                        fontWeight: '900',
                        lineHeight: 1.15,
                        background:
                          'linear-gradient(180deg, #fef08a 0%, #f59e0b 55%, #b45309 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.95))',
                      }}
                    >
                      آخر تفجيرات
                    </h2>
                  </div>

                  <div
                    style={{
                      marginTop: '-2px',
                      padding: '2px 26px 4px',
                      borderRadius: '0 0 12px 12px',
                      background:
                        'linear-gradient(180deg, #1e293b 0%, #090f1a 100%)',
                      borderLeft: '2.5px solid #eab308',
                      borderRight: '2.5px solid #eab308',
                      borderBottom: '2.5px solid #eab308',
                      boxShadow: '0 4px 10px rgba(0,0,0,0.75)',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '24px',
                        fontWeight: '900',
                        color: '#facc15',
                        textShadow: '0 2px 4px rgba(0,0,0,0.95)',
                      }}
                    >
                      ملوك الأعماق
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. URGENT THREAT BANNER STRIP ("خبر هام وعاجل — تتعرض محيطك لتهديد جوي !") */}
            <div
              style={{
                position: 'relative',
                margin: '0 10px 8px',
                borderRadius: '12px',
                border: '2.5px solid #f59e0b',
                background:
                  'linear-gradient(90deg, #7f1d1d 0%, #b91c1c 35%, #dc2626 50%, #b91c1c 65%, #7f1d1d 100%)',
                boxShadow:
                  '0 0 18px rgba(249, 115, 22, 0.72), inset 0 0 16px rgba(0, 0, 0, 0.45)',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                overflow: 'visible',
                flexShrink: 0,
              }}
            >
              {/* Diagonal Caution Stripes Overlay */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '10px',
                  backgroundImage:
                    'repeating-linear-gradient(-45deg, rgba(245, 158, 11, 0.35) 0px, rgba(245, 158, 11, 0.35) 10px, transparent 10px, transparent 22px)',
                  maskImage:
                    'linear-gradient(90deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.12) 30%, rgba(0,0,0,0.12) 70%, rgba(0,0,0,0.85) 100%)',
                  WebkitMaskImage:
                    'linear-gradient(90deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.12) 30%, rgba(0,0,0,0.12) 70%, rgba(0,0,0,0.85) 100%)',
                  pointerEvents: 'none',
                }}
              />

              {/* Right Side: Overhanging 3D Skull Bomb */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  marginRight: '-6px',
                  marginTop: '-10px',
                  marginBottom: '-6px',
                  flexShrink: 0,
                }}
              >
                <SkullBombIcon size={54} />
              </div>

              {/* Center Urgent Text */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  flex: 1,
                  textAlign: 'center',
                  lineHeight: 1.25,
                }}
              >
                <div
                  style={{
                    fontSize: '24px',
                    fontWeight: '900',
                    color: '#fde047',
                    textShadow: '0 2px 4px rgba(0, 0, 0, 0.9)',
                  }}
                >
                  خبر هام وعاجل
                </div>
                <div
                  style={{
                    fontSize: '26px',
                    fontWeight: '900',
                    color: '#ffffff',
                    textShadow: '0 2px 5px rgba(0, 0, 0, 0.95)',
                  }}
                >
                  تتعرض محيطك{' '}
                  <span style={{ color: '#facc15' }}>لتهديد جوي !</span>
                </div>
              </div>

              {/* Left Side: Crimson Digital LED Countdown Box */}
              <div
                dir="ltr"
                style={{
                  position: 'relative',
                  zIndex: 2,
                  background:
                    'linear-gradient(180deg, #1f0505 0%, #3b0808 50%, #190404 100%)',
                  border: '2px solid #f59e0b',
                  borderRadius: '10px',
                  padding: '6px 12px',
                  boxShadow:
                    '0 0 12px rgba(239, 68, 68, 0.65), inset 0 0 8px rgba(0, 0, 0, 0.85)',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontFamily: 'monospace',
                    fontSize: '26px',
                    fontWeight: '900',
                    letterSpacing: '1.5px',
                    color: '#ef4444',
                    textShadow: '0 0 8px rgba(239, 68, 68, 0.85)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatCountdownSeconds(freshRemainingSec)}
                </span>
              </div>
            </div>

            {/* 3. ORNATE GOLD-FRAMED PARCHMENT ROWS CONTAINER */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                margin: '0 10px',
                borderRadius: '14px',
                border: '3px solid #eab308',
                boxShadow:
                  '0 0 0 2px #78350f, inset 0 0 14px rgba(146, 64, 14, 0.25)',
                background:
                  'linear-gradient(180deg, #fbf0d3 0%, #f5e2ba 50%, #f1d9ab 100%)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
            >
              <div
                className="bomb-modal-scroll"
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  overscrollBehavior: 'none',
                  touchAction: 'pan-y',
                }}
              >
                {listEvents.length === 0 ? (
                  <div
                    style={{
                      padding: '44px 24px',
                      textAlign: 'center',
                      color: '#6b4c35',
                      fontSize: '25px',
                      fontWeight: '800',
                    }}
                  >
                    <div style={{ fontSize: '44px', marginBottom: '8px' }}>⚓</div>
                    لا توجد تفجيرات بقنبلة الموت الأسود أو رسالة التفجير حالياً
                  </div>
                ) : (
                  listEvents.map((ev, index) => {
                    const badge = WEAPON_BADGE_STYLES[ev.weaponType] || {
                      label: ev.weaponLabel,
                      bg: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
                      border: '#facc15',
                    };
                    const useSkullSuffix = ev.weaponType === 'ATOMIC_BOMB';
                    const evMs = new Date(ev.createdAt).getTime();
                    const refMs = Math.max(
                      evMs || 0,
                      ev.id === latestEvent?.id && latestPulseAt ? latestPulseAt : 0
                    );
                    const elapsedSec = Math.max(0, Math.floor((nowMs - refMs) / 1000));
                    const remainingSec = Math.max(0, 10 - elapsedSec);

                    return (
                      <div
                        key={ev.id}
                        style={{
                          padding: '12px 14px',
                          borderBottom:
                            index === listEvents.length - 1
                              ? 'none'
                              : '1px solid #d9bf91',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          flexWrap: 'nowrap',
                        }}
                      >
                        {/* Rightmost: Rocket Icon + Glossy Gold-Rimmed Oval Pill */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexShrink: 0,
                          }}
                        >
                          <MissileBadgeIcon size={36} />
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: badge.bg,
                              border: `2px solid ${badge.border}`,
                              color: '#ffffff',
                              padding: '5px 16px',
                              borderRadius: '9999px',
                              fontSize: '22px',
                              fontWeight: '900',
                              lineHeight: 1.25,
                              boxShadow:
                                'inset 0 1px 1px rgba(255, 255, 255, 0.38), 0 2px 5px rgba(0, 0, 0, 0.35)',
                              whiteSpace: 'nowrap',
                              minWidth: '132px',
                            }}
                          >
                            {badge.label}
                          </span>
                        </div>

                        {/* Center: Single-Line Event Text */}
                        <div
                          style={{
                            flex: 1,
                            minWidth: 0,
                            textAlign: 'center',
                            fontSize: '26px',
                            fontWeight: '900',
                            color: '#1e140a',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            lineHeight: 1.4,
                          }}
                          title={`${ev.attackerName ? `قام ${ev.attackerName} بتفجير ` : 'تم تفجير '}${ev.defenderName} ${useSkullSuffix ? '☠️' : 'باستخدام'} ${badge.label}`}
                        >
                          <span>قام </span>
                          {ev.attackerName && (
                            <span
                              style={{
                                color: '#d97706',
                                textShadow: '0 1px 0 rgba(69, 26, 3, 0.35)',
                              }}
                            >
                              {ev.attackerName}
                            </span>
                          )}
                          <span> بتفجير </span>
                          {ev.defenderName && (
                            <span style={{ color: '#dc2626' }}>
                              {ev.defenderName}
                            </span>
                          )}
                          <span> {useSkullSuffix ? '☠️' : 'باستخدام'}</span>
                        </div>

                        {/* Leftmost: Relative Time / Countdown + Yellow Filled Circle Clock Icon */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexShrink: 0,
                          }}
                        >
                          <span
                            style={{
                              fontSize: '22px',
                              fontWeight: '900',
                              color: '#1e140a',
                              whiteSpace: 'nowrap',
                              minWidth: '82px',
                              textAlign: 'center',
                            }}
                          >
                            {remainingSec > 0 ? `الآن (${remainingSec} ث)` : 'الآن'}
                          </span>
                          <YellowClockIcon size={30} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 4. NAVY FOOTER BAR WITH STRADDLING GOLDEN ANCHOR + GLOBE & CHAT BUTTONS */}
            <div
              style={{
                position: 'relative',
                margin: '12px 12px 10px',
                borderRadius: '14px',
                background: 'linear-gradient(180deg, #0b1c36 0%, #050d1a 100%)',
                border: '2.5px solid #eab308',
                boxShadow:
                  '0 6px 18px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(254, 240, 138, 0.25)',
                padding: '8px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexShrink: 0,
              }}
            >
              {/* Centered Gold Anchor Straddling Top Border */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: '-18px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  pointerEvents: 'none',
                  filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.85))',
                }}
              >
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                  <circle cx="16" cy="5.5" r="2.6" stroke="#fde047" strokeWidth="2.2" fill="#091529" />
                  <path d="M16 8.2V25.5" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
                  <path d="M11 12.5H21" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
                  <path
                    d="M7 19.5C7 24 11 27 16 27C21 27 25 24 25 19.5"
                    stroke="#facc15"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <path d="M5.5 21L7 18.2L9.8 20" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M26.5 21L25 18.2L22.2 20" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              {/* Right Side (RTL first): Gold-Rimmed Globe Circle Button */}
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  onOpenLeaderboard?.();
                }}
                title="الترتيب العالمي"
                aria-label="الترتيب العالمي"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #172e54 0%, #091326 100%)',
                  border: '2.5px solid #facc15',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: 0,
                  flexShrink: 0,
                }}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9.5" stroke="#fde047" strokeWidth="1.8" />
                  <ellipse cx="12" cy="12" rx="4.5" ry="9.5" stroke="#fde047" strokeWidth="1.5" />
                  <path d="M2.8 12H21.2M4.5 7.5H19.5M4.5 16.5H19.5" stroke="#fde047" strokeWidth="1.4" />
                </svg>
              </button>

              {/* Center Banner Tagline */}
              <span
                style={{
                  fontSize: '25px',
                  fontWeight: '900',
                  color: '#fde047',
                  textShadow: '0 2px 4px rgba(0, 0, 0, 0.9)',
                  textAlign: 'center',
                }}
              >
                ملوك الأعماق .. دائماً في الصدارة
              </span>

              {/* Left Side (RTL last): Gold-Rimmed Yellow Chat Bubble Button */}
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  onOpenChat?.();
                }}
                title="الدردشة"
                aria-label="الدردشة"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #172e54 0%, #091326 100%)',
                  border: '2.5px solid #facc15',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: 0,
                  flexShrink: 0,
                }}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 3.5C6.8 3.5 2.5 7 2.5 11.3C2.5 13.7 3.8 15.8 5.9 17.2L4.7 20.6L8.8 18.7C9.8 19 10.9 19.1 12 19.1C17.2 19.1 21.5 15.6 21.5 11.3C21.5 7 17.2 3.5 12 3.5Z"
                    fill="#facc15"
                    stroke="#78350f"
                    strokeWidth="1.2"
                  />
                  <circle cx="8.2" cy="11.4" r="1.35" fill="#1e140a" />
                  <circle cx="12" cy="11.4" r="1.35" fill="#1e140a" />
                  <circle cx="15.8" cy="11.4" r="1.35" fill="#1e140a" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default BombingTickerAndModal;
