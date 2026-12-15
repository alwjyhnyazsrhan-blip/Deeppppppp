import React, { useRef, useState } from 'react';

interface ProfileAvatarModalProps {
  isOpen: boolean;
  currentAvatar: string;
  useCustomAvatarFrame: boolean;
  username: string;
  pirateClass: string;
  level: number;
  googlePhotoUrl?: string | null;
  onSelectAvatar: (nextAvatar: string, isCustom: boolean) => void;
  onUpdateUsername?: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const READY_PORTRAITS: Array<{ id: string; src: string; label: string }> = [
  { id: 'portrait_1', src: '/assets/chat_avatar_1.png', label: 'قبطان البحر' },
  { id: 'portrait_2', src: '/assets/chat_avatar_2.png', label: 'القبطان الشاب' },
  { id: 'portrait_3', src: '/assets/chat_avatar_3.png', label: 'ربان الأسطول' },
  { id: 'portrait_4', src: '/assets/chat_avatar_4.png', label: 'صياد العواصف' },
  { id: 'portrait_5', src: '/assets/chat_avatar_5.png', label: 'قائد القراصنة' },
  { id: 'portrait_6', src: '/assets/chat_avatar_6.png', label: 'ملاح البحار' },
  { id: 'portrait_7', src: '/assets/chat_avatar_7.png', label: 'سيد المحيط' },
  { id: 'portrait_skull', src: '/assets/alerts_skull_icon.jpg', label: 'شعار القراصنة' },
];

const NAVAL_SYMBOLS = ['☠️', '⚓', '⚔️', '👑', '🔱', '🦁', '🐉', '🦅', '🦈', '🧭'];

export const isImageAvatarValue = (val?: string): boolean => {
  const s = (val || '').trim();
  return s.startsWith('data:image') || s.startsWith('/') || s.startsWith('http://') || s.startsWith('https://');
};

export const ProfileAvatarModal: React.FC<ProfileAvatarModalProps> = ({
  isOpen,
  currentAvatar,
  useCustomAvatarFrame,
  username,
  pirateClass,
  level,
  googlePhotoUrl,
  onSelectAvatar,
  onUpdateUsername,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(username || '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [isSavingName, setIsSavingName] = useState(false);

  if (!isOpen) return null;

  const handleSaveName = async () => {
    if (!onUpdateUsername) return;
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError('يرجى كتابة الاسم أولاً.');
      return;
    }
    setIsSavingName(true);
    setNameError(null);
    const res = await onUpdateUsername(trimmed);
    setIsSavingName(false);
    if (!res.ok) {
      setNameError(res.error || 'تعذر حفظ الاسم.');
    } else {
      setIsEditingName(false);
    }
  };

  const isImg = isImageAvatarValue(currentAvatar);
  const showDefaultSilhouette = !useCustomAvatarFrame || !currentAvatar || currentAvatar === 'default' || currentAvatar === 'silhouette';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith('image/')) {
      setUploadError('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
      return;
    }

    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const targetSize = 160;
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setUploadError('تعذر معالجة الصورة في المتصفح.');
            setIsProcessing(false);
            return;
          }

          // Center-crop square from uploaded photo so it fills the hexagon cleanly
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          onSelectAvatar(dataUrl, true);
          setIsProcessing(false);
        } catch {
          setUploadError('حدث خطأ أثناء تجهيز الصورة، جرب صورة أخرى.');
          setIsProcessing(false);
        }
      };
      img.onerror = () => {
        setUploadError('تعذر قراءة الصورة المختارة.');
        setIsProcessing(false);
      };
      img.src = String(reader.result || '');
    };
    reader.onerror = () => {
      setUploadError('فشل تحميل الملف من الجهاز.');
      setIsProcessing(false);
    };
    reader.readAsDataURL(file);

    // Allow re-selecting the same file
    e.target.value = '';
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100020,
        backgroundColor: 'rgba(2, 8, 18, 0.86)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        fontFamily: 'Cairo, sans-serif',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '860px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          overflowX: 'hidden',
          overscrollBehaviorX: 'none',
          touchAction: 'pan-y',
          background: 'linear-gradient(180deg, #0b1829 0%, #06101c 100%)',
          border: '2.5px solid #c98650',
          borderRadius: '26px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(255, 215, 160, 0.2)',
          padding: '28px',
          color: '#f8fafc',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1.5px solid rgba(201, 134, 80, 0.4)',
            paddingBottom: '18px',
            marginBottom: '22px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '34px', fontWeight: '900', color: '#fde68a', lineHeight: 1.2 }}>
              تغيير صورة البروفايل
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '21px', fontWeight: '700', color: '#e2e8f0' }}>
              ارفع صورتك الشخصية أو اختر أي صورة تناسبك
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              border: '2px solid rgba(201, 134, 80, 0.65)',
              background: 'rgba(15, 23, 42, 0.95)',
              color: '#ffffff',
              fontSize: '28px',
              fontWeight: 'bold',
              cursor: 'pointer',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>

        {/* Live Hexagonal Preview */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '24px',
            background: 'rgba(15, 23, 42, 0.82)',
            border: '2px solid rgba(201, 134, 80, 0.45)',
            borderRadius: '20px',
            padding: '20px 24px',
            marginBottom: '22px',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '128px',
              height: '148px',
              flexShrink: 0,
            }}
          >
            {showDefaultSilhouette ? (
              <img
                src="/assets/profile_hex_default.png"
                alt="معاينة البروفايل"
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            ) : (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: '12%',
                    top: '11%',
                    width: '76%',
                    height: '72%',
                    clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                    background: '#352925',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {isImg ? (
                    <img
                      src={currentAvatar}
                      alt="الصورة المختارة"
                      referrerPolicy="no-referrer"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <span style={{ fontSize: '56px', lineHeight: 1 }}>{currentAvatar}</span>
                  )}
                </div>
                <img
                  src="/assets/profile_hex_frame.png"
                  alt="إطار البروفايل"
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    pointerEvents: 'none',
                  }}
                />
              </>
            )}
            <div
              style={{
                position: 'absolute',
                left: '34%',
                top: '79%',
                width: '32%',
                height: '16%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <span
                style={{
                  fontFamily: 'Georgia, "Times New Roman", serif',
                  fontSize: level >= 100 ? '18px' : '22px',
                  fontWeight: '900',
                  color: '#ffffff',
                  textShadow:
                    '-1px -1px 0 #1f0e06, 1px -1px 0 #1f0e06, -1px 1px 0 #1f0e06, 1px 1px 0 #1f0e06',
                }}
              >
                {level}
              </span>
            </div>
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            {!isEditingName ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '30px', fontWeight: '900', color: '#fef08a', wordBreak: 'break-word' }}>
                  @{username || '—'}
                </div>
                {onUpdateUsername && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(username || '');
                      setNameError(null);
                      setIsEditingName(true);
                    }}
                    style={{
                      padding: '8px 18px',
                      borderRadius: '12px',
                      border: '1.5px solid rgba(251, 191, 36, 0.65)',
                      background: 'rgba(217, 119, 6, 0.3)',
                      color: '#fde68a',
                      fontSize: '20px',
                      fontWeight: '900',
                      cursor: 'pointer',
                    }}
                  >
                    تعديل الاسم
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="اكتب اسمك الحقيقي..."
                    maxLength={40}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '12px 16px',
                      borderRadius: '12px',
                      border: '2px solid #fbbf24',
                      background: '#091322',
                      color: '#fef08a',
                      fontSize: '21px',
                      fontWeight: '800',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    disabled={isSavingName}
                    onClick={handleSaveName}
                    style={{
                      padding: '12px 18px',
                      borderRadius: '12px',
                      border: 'none',
                      background: '#16a34a',
                      color: '#fff',
                      fontSize: '20px',
                      fontWeight: '900',
                      cursor: isSavingName ? 'wait' : 'pointer',
                    }}
                  >
                    {isSavingName ? '...' : 'حفظ'}
                  </button>
                  <button
                    type="button"
                    disabled={isSavingName}
                    onClick={() => {
                      setIsEditingName(false);
                      setNameError(null);
                    }}
                    style={{
                      padding: '12px 16px',
                      borderRadius: '12px',
                      border: '1.5px solid rgba(148,163,184,0.45)',
                      background: 'rgba(15,23,42,0.85)',
                      color: '#f1f5f9',
                      fontSize: '20px',
                      fontWeight: '800',
                      cursor: 'pointer',
                    }}
                  >
                    إلغاء
                  </button>
                </div>
                {nameError && (
                  <div style={{ fontSize: '18px', color: '#fca5a5', fontWeight: '700' }}>{nameError}</div>
                )}
              </div>
            )}
            <div style={{ fontSize: '22px', color: '#bae6fd', fontWeight: '800', marginTop: '8px' }}>
              {pirateClass || 'صياد البحار'} • مستوى {level}
            </div>
          </div>
        </div>

        {/* Upload Personal Photo Action */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
        <div style={{ display: 'flex', gap: '14px', marginBottom: '22px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            style={{
              flex: 1,
              minWidth: '280px',
              padding: '18px 24px',
              borderRadius: '16px',
              border: '2px solid #fbbf24',
              background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
              color: '#ffffff',
              fontSize: '24px',
              fontWeight: '900',
              cursor: isProcessing ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              boxShadow: '0 6px 20px rgba(180, 83, 9, 0.45)',
            }}
          >
            <span style={{ fontSize: '30px' }}>📷</span>
            <span>{isProcessing ? 'جاري تجهيز الصورة...' : 'رفع صورتك الشخصية من الجهاز'}</span>
          </button>

          {googlePhotoUrl && (
            <button
              type="button"
              onClick={() => onSelectAvatar(googlePhotoUrl, true)}
              style={{
                padding: '18px 22px',
                borderRadius: '16px',
                border: '2px solid #38bdf8',
                background: 'rgba(14, 116, 144, 0.48)',
                color: '#f0f9ff',
                fontSize: '22px',
                fontWeight: '900',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <img
                src={googlePhotoUrl}
                alt="صورة جوجل"
                referrerPolicy="no-referrer"
                style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover' }}
              />
              <span>صورة حساب جوجل</span>
            </button>
          )}
        </div>

        {uploadError && (
          <div
            style={{
              marginBottom: '18px',
              padding: '14px 18px',
              borderRadius: '14px',
              background: 'rgba(239, 68, 68, 0.2)',
              border: '1.5px solid #ef4444',
              color: '#fecaca',
              fontSize: '19px',
              fontWeight: '800',
            }}
          >
            {uploadError}
          </div>
        )}

        {/* Ready Portraits + Default Icon */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ fontSize: '24px', fontWeight: '900', color: '#f8fafc', marginBottom: '14px' }}>
            أو اختر من الصور الجاهزة:
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
              gap: '14px',
            }}
          >
            {/* Default Silhouette Option */}
            <button
              type="button"
              onClick={() => onSelectAvatar('default', false)}
              style={{
                padding: '14px 10px',
                borderRadius: '18px',
                border: showDefaultSilhouette ? '2.5px solid #fbbf24' : '1.5px solid rgba(148, 163, 184, 0.4)',
                background: showDefaultSilhouette ? 'rgba(217, 119, 6, 0.28)' : 'rgba(15, 23, 42, 0.82)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <img
                src="/assets/profile_hex_default.png"
                alt="الافتراضية"
                style={{ width: '90px', height: '96px', objectFit: 'contain' }}
              />
              <span style={{ fontSize: '19px', color: '#ffffff', fontWeight: '900' }}>الافتراضية</span>
            </button>

            {READY_PORTRAITS.map((item) => {
              const selected = !showDefaultSilhouette && currentAvatar === item.src;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectAvatar(item.src, true)}
                  style={{
                    padding: '14px 10px',
                    borderRadius: '18px',
                    border: selected ? '2.5px solid #fbbf24' : '1.5px solid rgba(148, 163, 184, 0.4)',
                    background: selected ? 'rgba(217, 119, 6, 0.28)' : 'rgba(15, 23, 42, 0.82)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <img
                    src={item.src}
                    alt={item.label}
                    style={{
                      width: '94px',
                      height: '94px',
                      borderRadius: '16px',
                      objectFit: 'cover',
                      border: '2px solid rgba(251, 191, 36, 0.55)',
                    }}
                  />
                  <span
                    style={{
                      fontSize: '19px',
                      color: '#ffffff',
                      fontWeight: '900',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '100%',
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Classic Naval Symbols */}
        <div style={{ marginBottom: '26px' }}>
          <div style={{ fontSize: '24px', fontWeight: '900', color: '#f8fafc', marginBottom: '14px' }}>
            رموز القراصنة:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            {NAVAL_SYMBOLS.map((sym) => {
              const selected = !showDefaultSilhouette && currentAvatar === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => onSelectAvatar(sym, true)}
                  style={{
                    width: '74px',
                    height: '74px',
                    borderRadius: '16px',
                    border: selected ? '2.5px solid #fbbf24' : '1.5px solid rgba(148, 163, 184, 0.4)',
                    background: selected ? 'rgba(217, 119, 6, 0.3)' : 'rgba(15, 23, 42, 0.85)',
                    fontSize: '42px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {sym}
                </button>
              );
            })}
          </div>
        </div>

        {/* Confirm / Close */}
        <button
          type="button"
          onClick={onClose}
          style={{
            width: '100%',
            padding: '18px',
            borderRadius: '16px',
            border: '2px solid rgba(56, 189, 248, 0.75)',
            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
            color: '#ffffff',
            fontSize: '26px',
            fontWeight: '900',
            cursor: 'pointer',
          }}
        >
          حفظ وإغلاق
        </button>
      </div>
    </div>
  );
};

export default ProfileAvatarModal;
