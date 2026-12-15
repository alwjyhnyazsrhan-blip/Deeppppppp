import React from 'react';

export interface HarborSignData {
  message: string;
  adKey?: string;
  adTitle?: string;
  attackerId: string;
  attackerName: string;
  createdAt: string;
  expiresAt: string;
}

interface HarborWoodenSignProps {
  sign: HarborSignData;
  onClick?: () => void;
  left?: string;
  top?: string;
}

export const HarborWoodenSign: React.FC<HarborWoodenSignProps> = ({
  sign,
  onClick,
  left = '27.8%',
  top = '39.5%',
}) => {
  const displayText = (sign.message || '').trim() || 'تم تدمير سفينك';
  const charLen = displayText.length;

  // Adjust font size dynamically so short phrases like "تم تدمير سفينك" render bold & prominent
  // and slightly longer custom messages wrap cleanly inside the plank without overflowing
  const fontSize =
    charLen <= 18
      ? '22px'
      : charLen <= 32
      ? '18px'
      : charLen <= 54
      ? '15px'
      : '13.5px';

  return (
    <div
      dir="rtl"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onClick?.();
        }
      }}
      title={`رسالة التفجير من @${sign.attackerName || 'مهاجم'}: ${displayText}`}
      style={{
        position: 'absolute',
        left,
        top,
        width: '204px',
        zIndex: 22,
        cursor: 'pointer',
        userSelect: 'none',
        pointerEvents: 'auto',
        fontFamily: 'Cairo, sans-serif',
        transform: 'translateZ(0)',
        transition: 'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
      className="hover:scale-105 active:scale-95"
    >
      {/* Top Wooden Post Cap peeking above center of board */}
      <div
        style={{
          width: '32px',
          height: '18px',
          margin: '0 auto -4px',
          borderRadius: '7px 7px 0 0',
          background:
            'linear-gradient(90deg, #3a1f0d 0%, #6d3c1a 38%, #854d24 58%, #361c0a 100%)',
          border: '2px solid #261206',
          borderBottom: 'none',
          boxShadow: 'inset 0 2px 3px rgba(251, 191, 36, 0.25)',
          position: 'relative',
          zIndex: 1,
        }}
      />

      {/* Main Horizontal Rustic Wooden Signboard */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          minHeight: '74px',
          padding: '12px 24px',
          borderRadius: '8px',
          background: `
            repeating-linear-gradient(
              180deg,
              rgba(255, 224, 178, 0.04) 0px,
              rgba(255, 224, 178, 0.04) 2px,
              rgba(26, 12, 4, 0.14) 2px,
              rgba(26, 12, 4, 0.14) 6px
            ),
            linear-gradient(180deg, #7c4720 0%, #5f3414 48%, #47240c 100%)
          `,
          border: '2.5px solid #2a1407',
          boxShadow: `
            0 10px 22px rgba(0, 0, 0, 0.78),
            0 0 18px rgba(245, 158, 11, 0.25),
            inset 0 2px 1px rgba(253, 224, 170, 0.35),
            inset 0 -3px 6px rgba(20, 8, 2, 0.75)
          `,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        {/* Inner Warm Wood Seam Line */}
        <div
          style={{
            position: 'absolute',
            inset: '5px 14px',
            borderRadius: '4px',
            border: '1px solid rgba(254, 215, 170, 0.18)',
            pointerEvents: 'none',
          }}
        />

        {/* Right Vertical Wooden/Iron Brace + Rivets */}
        <div
          style={{
            position: 'absolute',
            top: '-2px',
            bottom: '-2px',
            right: '10px',
            width: '7px',
            borderRadius: '2px',
            background: 'linear-gradient(90deg, #271307 0%, #4d2911 55%, #1e0e04 100%)',
            border: '1px solid #1b0c04',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '7px 0',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: '4px',
              height: '4px',
              borderRadius: '50%',
              background: '#d6b48c',
              boxShadow: '0 1px 1px #000',
            }}
          />
          <span
            style={{
              width: '4px',
              height: '4px',
              borderRadius: '50%',
              background: '#d6b48c',
              boxShadow: '0 1px 1px #000',
            }}
          />
        </div>

        {/* Left Vertical Wooden/Iron Brace + Rivets */}
        <div
          style={{
            position: 'absolute',
            top: '-2px',
            bottom: '-2px',
            left: '10px',
            width: '7px',
            borderRadius: '2px',
            background: 'linear-gradient(90deg, #271307 0%, #4d2911 55%, #1e0e04 100%)',
            border: '1px solid #1b0c04',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '7px 0',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: '4px',
              height: '4px',
              borderRadius: '50%',
              background: '#d6b48c',
              boxShadow: '0 1px 1px #000',
            }}
          />
          <span
            style={{
              width: '4px',
              height: '4px',
              borderRadius: '50%',
              background: '#d6b48c',
              boxShadow: '0 1px 1px #000',
            }}
          />
        </div>

        {/* Carved Warm Golden/Ivory Arabic Text on Signboard */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            color: '#fef3c7',
            fontSize,
            fontWeight: 900,
            lineHeight: 1.32,
            textShadow:
              '0 2px 3px rgba(18, 7, 1, 0.98), 0 -1px 0 rgba(45, 20, 6, 0.8), 0 0 10px rgba(251, 191, 36, 0.35)',
            wordBreak: 'break-word',
            overflowWrap: 'anywhere',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {displayText}
        </div>

        {/* Warm Glowing Harbor Lantern Attached to Right Side of Wooden Sign */}
        <div
          style={{
            position: 'absolute',
            right: '-24px',
            bottom: '-18px',
            width: '42px',
            height: '52px',
            pointerEvents: 'none',
            zIndex: 4,
          }}
        >
          {/* Ambient Sunset-Amber Lantern Glow */}
          <div
            style={{
              position: 'absolute',
              left: '-14px',
              top: '-6px',
              width: '68px',
              height: '68px',
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(251, 191, 36, 0.65) 0%, rgba(249, 115, 22, 0.32) 45%, rgba(249, 115, 22, 0) 75%)',
              animation: 'pulse 2.2s ease-in-out infinite',
            }}
          />
          <svg
            width="42"
            height="52"
            viewBox="0 0 42 52"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{
              position: 'relative',
              filter: 'drop-shadow(0 3px 6px rgba(0, 0, 0, 0.8))',
            }}
          >
            {/* Bracket Hook */}
            <path d="M4 12H19V16" stroke="#2d180a" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="20" cy="14" r="3" stroke="#78350f" strokeWidth="1.8" fill="#1c0d04" />
            {/* Lantern Roof */}
            <path d="M11 21L20 15L29 21H11Z" fill="#29170b" stroke="#92400e" strokeWidth="1.2" />
            {/* Glowing Flame Glass Chamber */}
            <path d="M13 21H27L25.5 38H14.5L13 21Z" fill="url(#harborLanternGlow)" stroke="#451a03" strokeWidth="1.5" />
            <path d="M17 21L17.5 38M23 21L22.5 38" stroke="#451a03" strokeWidth="1.1" />
            <ellipse cx="20" cy="30" rx="3.2" ry="5.2" fill="#fffbeb" />
            {/* Lantern Base */}
            <rect x="13" y="38" width="14" height="4.5" rx="1.5" fill="#29170b" stroke="#92400e" strokeWidth="1" />
            <defs>
              <radialGradient id="harborLanternGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(20 30) rotate(90) scale(11 9)">
                <stop stopColor="#fef08a" />
                <stop offset="0.55" stopColor="#fb923c" />
                <stop offset="1" stopColor="#b45309" />
              </radialGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Lower Wooden Post Standing in the Grass */}
      <div
        style={{
          position: 'relative',
          width: '28px',
          height: '38px',
          margin: '-2px auto 0',
          background:
            'linear-gradient(90deg, #351b0b 0%, #643616 40%, #7d451e 58%, #2e1608 100%)',
          borderLeft: '2px solid #221005',
          borderRight: '2px solid #221005',
          borderBottom: '2px solid #1a0b03',
          borderRadius: '0 0 4px 4px',
          boxShadow: 'inset 0 -8px 10px rgba(15, 7, 2, 0.75)',
          zIndex: 1,
        }}
      >
        {/* Grass & Soft Ground Shadow at Post Base */}
        <div
          style={{
            position: 'absolute',
            bottom: '-6px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '74px',
            height: '14px',
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at center, rgba(12, 8, 4, 0.78) 0%, rgba(12, 8, 4, 0) 75%)',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
};
