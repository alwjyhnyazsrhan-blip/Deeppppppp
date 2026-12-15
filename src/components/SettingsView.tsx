import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  Globe,
  HelpCircle,
  Lock,
  Mail,
  Monitor,
  Palette,
  RefreshCw,
  Scale,
  Settings,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { auth } from '../firebase';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { APP_STORE_METADATA } from '../data/legalContent';
import { LegalDocsModal, type LegalDocTab } from './LegalDocsModal';

export type GraphicsQuality = 'high' | 'medium' | 'low';

interface SettingsViewProps {
  playerId: string;
  userEmail?: string;
  language?: string;
  setLanguage?: (lang: string) => void;
  disableAnimatedBackground?: boolean;
  setDisableAnimatedBackground?: (val: boolean) => void;
  powerSaver?: boolean;
  setPowerSaver?: (val: boolean) => void;
  handleSendPasswordReset: () => Promise<void> | void;
  handleLogout: () => Promise<void> | void;
  handleDeleteAccountPermanently: () => Promise<void> | void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  onClose: () => void;
}

type ActiveModal = 'password' | 'logout' | 'delete' | null;
type OpenDropdown = 'language' | 'graphics' | null;

const GRAPHICS_STORAGE_KEY = 'deep_kings_graphics_quality';

const LANGUAGE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
];

const GRAPHICS_OPTIONS: Array<{ value: GraphicsQuality; label: string }> = [
  { value: 'high', label: 'عالية' },
  { value: 'medium', label: 'متوسطة' },
  { value: 'low', label: 'منخفضة' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  playerId,
  userEmail,
  language = 'ar',
  setLanguage,
  disableAnimatedBackground = false,
  setDisableAnimatedBackground,
  powerSaver = false,
  setPowerSaver,
  handleSendPasswordReset,
  handleLogout,
  handleDeleteAccountPermanently,
  showToast,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);

  const [selectedLang, setSelectedLang] = useState<string>(language || 'ar');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
      if (saved === 'high' || saved === 'medium' || saved === 'low') {
        return saved;
      }
    } catch {
      // Ignore storage access failures
    }
    return 'high';
  });

  // Change password modal states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [resetLinkLoading, setResetLinkLoading] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Action loading states
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalDocTab | null>(null);
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const dropdownContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (language && language !== selectedLang) {
      setSelectedLang(language);
    }
  }, [language, selectedLang]);

  useEffect(() => {
    document.documentElement.dataset.graphicsQuality = graphicsQuality;
  }, [graphicsQuality]);

  useEffect(() => {
    if (!openDropdown) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [openDropdown]);

  const resolvedPlayerId = playerId || auth.currentUser?.uid || '';
  const resolvedEmail = userEmail || auth.currentUser?.email || '';

  const currentLanguageLabel =
    LANGUAGE_OPTIONS.find((opt) => opt.value === selectedLang)?.label || 'العربية';
  const currentGraphicsLabel =
    GRAPHICS_OPTIONS.find((opt) => opt.value === graphicsQuality)?.label || 'عالية';

  const handleSelectLanguage = (value: string) => {
    setSelectedLang(value);
    setLanguage?.(value);
    setOpenDropdown(null);
    const label = LANGUAGE_OPTIONS.find((opt) => opt.value === value)?.label || value;
    showToast(`تم تغيير لغة اللعبة إلى ${label}`, 'success');
  };

  const handleSelectGraphics = (value: GraphicsQuality) => {
    setGraphicsQuality(value);
    try {
      window.localStorage.setItem(GRAPHICS_STORAGE_KEY, value);
    } catch {
      // Ignore storage failures
    }
    document.documentElement.dataset.graphicsQuality = value;
    setOpenDropdown(null);
    const label = GRAPHICS_OPTIONS.find((opt) => opt.value === value)?.label || value;
    showToast(`تم ضبط جودة الرسوم على: ${label}`, 'success');
  };

  const handleCopyPlayerId = async () => {
    if (!resolvedPlayerId) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(resolvedPlayerId);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = resolvedPlayerId;
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopiedId(true);
      showToast('تم نسخ معرّف اللاعب بنجاح', 'success');
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      showToast('تعذر نسخ معرّف اللاعب', 'error');
    }
  };

  const openPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswords(false);
    setPasswordFeedback(null);
    setActiveModal('password');
  };

  const handleSubmitPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword.trim()) {
      setPasswordFeedback({ type: 'error', text: 'يرجى إدخال كلمة المرور الحالية.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'error', text: 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', text: 'كلمة المرور الجديدة وتأكيدها غير متطابقتين.' });
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      setPasswordFeedback({ type: 'error', text: 'لا يوجد حساب متصل بالبريد الإلكتروني حالياً.' });
      return;
    }

    setPasswordLoading(true);
    try {
      const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } = await import('firebase/auth');
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ type: 'success', text: 'تم تغيير كلمة المرور بنجاح.' });
      showToast('تم تغيير كلمة المرور بنجاح', 'success');
    } catch (err: any) {
      const code = String(err?.code || '');
      let msg = 'تعذر تغيير كلمة المرور. يرجى التحقق من البيانات والمحاولة مجدداً.';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        msg = 'كلمة المرور الحالية غير صحيحة.';
      } else if (code === 'auth/weak-password') {
        msg = 'كلمة المرور الجديدة ضعيفة جداً. اختر كلمة مرور أقوى.';
      } else if (code === 'auth/requires-recent-login') {
        msg = 'يرجى إعادة تسجيل الدخول ثم المحاولة مرة أخرى.';
      } else if (code === 'auth/too-many-requests') {
        msg = 'تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار قليلاً.';
      }
      setPasswordFeedback({ type: 'error', text: msg });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleSendResetEmailClick = async () => {
    setPasswordFeedback(null);
    setResetLinkLoading(true);
    try {
      await handleSendPasswordReset();
      setPasswordFeedback({
        type: 'success',
        text: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.',
      });
    } catch {
      setPasswordFeedback({
        type: 'error',
        text: 'تعذر إرسال رابط إعادة التعيين حالياً.',
      });
    } finally {
      setResetLinkLoading(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLogoutLoading(true);
    try {
      await handleLogout();
    } finally {
      setLogoutLoading(false);
      setActiveModal(null);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteLoading(true);
    try {
      await handleDeleteAccountPermanently();
    } finally {
      setDeleteLoading(false);
      setActiveModal(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9990] flex flex-col overflow-y-auto overflow-x-hidden select-none text-white"
      style={{
        fontFamily: "'Cairo', system-ui, -apple-system, sans-serif",
        background:
          'radial-gradient(circle at 50% 15%, #073B73 0%, #042147 38%, #02142D 76%, #010B1A 100%)',
      }}
    >
      {/* Top Illustrated Ocean & Crowned Shark Banner */}
      <div className="relative mx-auto w-full max-w-[924px] shrink-0">
        <img
          src="/assets/aistudio/settings_hero_top.jpg"
          alt="ملوك الأعماق"
          referrerPolicy="no-referrer"
          className="block w-full h-auto object-cover"
        />
        {/* Smooth bottom fade into deep ocean canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
          style={{
            background:
              'linear-gradient(180deg, rgba(3,27,58,0) 0%, rgba(3,27,58,0.88) 72%, rgba(3,27,58,1) 100%)',
          }}
        />
        {/* Interactive hit button aligned directly over the golden top-left back arrow */}
        <button
          type="button"
          onClick={onClose}
          aria-label="العودة"
          title="العودة"
          className="absolute left-[3.5%] top-[15.2%] aspect-square w-[14.2%] rounded-full border-0 bg-transparent transition-transform duration-150 hover:scale-105 hover:shadow-[0_0_24px_rgba(253,224,71,0.75)] active:scale-95 focus-visible:outline-4 focus-visible:outline-[#FDE047] cursor-pointer"
        />
      </div>

      {/* Main Content Container */}
      <div dir="rtl" className="relative z-10 mx-auto flex w-full max-w-[924px] flex-1 flex-col px-6 pb-3">
        {/* Ornate Navy & Gold Settings Frame */}
        <div
          className="relative -mt-4 flex w-full flex-col rounded-[34px] border-[4px] border-[#EAB84B] px-6 pt-13 pb-8"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,34,69,0.97) 0%, rgba(4,24,52,0.98) 55%, rgba(3,18,40,0.99) 100%)',
            boxShadow:
              '0 18px 46px rgba(0,0,0,0.75), inset 0 0 0 3px rgba(12,48,94,0.9), inset 0 0 28px rgba(14,75,148,0.35)',
          }}
        >
          {/* Decorative Gold Corner Ornaments */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[-6px] right-[-6px] h-7 w-7 rounded-tr-[22px] border-t-[6px] border-r-[6px] border-[#FDE047]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[-6px] left-[-6px] h-7 w-7 rounded-tl-[22px] border-t-[6px] border-l-[6px] border-[#FDE047]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[-6px] right-[-6px] h-7 w-7 rounded-br-[22px] border-b-[6px] border-r-[6px] border-[#FDE047]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[-6px] left-[-6px] h-7 w-7 rounded-bl-[22px] border-b-[6px] border-l-[6px] border-[#FDE047]"
          />

          {/* Overlapping Top Title Plaque: الإعدادات */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div
              className="flex h-[84px] min-w-[408px] items-center justify-center gap-3.5 rounded-full border-[4px] border-[#F4C44E] px-11"
              style={{
                background:
                  'linear-gradient(180deg, #5A3E18 0%, #38250D 52%, #241707 100%)',
                boxShadow:
                  '0 8px 22px rgba(0,0,0,0.78), inset 0 2px 0 rgba(254,240,138,0.55)',
              }}
            >
              <span className="text-[42px] font-black tracking-wide text-[#FCD34D] drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]">
                الإعدادات
              </span>
              <Settings
                size={44}
                strokeWidth={2.5}
                className="shrink-0 text-[#FBBF24] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
              />
            </div>
          </div>

          {/* ==================== SECTION 1: معلومات الحساب ==================== */}
          <section className="mt-3.5 w-full">
            {/* Right-aligned ornate tab header */}
            <div className="flex justify-start">
              <div
                className="relative z-10 -mb-[3px] inline-flex items-center gap-3 rounded-t-[22px] border-t-[3px] border-x-[3px] border-[#D9A73E] px-6 py-2.5"
                style={{
                  background:
                    'linear-gradient(180deg, #0B2E59 0%, #061D3B 100%)',
                }}
              >
                <User
                  size={36}
                  strokeWidth={2.5}
                  className="shrink-0 text-[#FACC15] fill-[#FACC15]/90"
                />
                <h2 className="m-0 text-[32px] font-black text-[#F8D062] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                  معلومات الحساب
                </h2>
              </div>
            </div>

            {/* Account Info Card */}
            <div
              className="relative flex w-full items-center justify-between gap-5 rounded-b-[26px] rounded-tl-[26px] border-[3px] border-[#D9A73E] px-6 py-5"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6,28,58,0.92) 0%, rgba(4,20,44,0.96) 100%)',
                boxShadow: 'inset 0 2px 18px rgba(0,0,0,0.45)',
              }}
            >
              {/* Right Column: Player ID & Email */}
              <div className="flex min-w-0 flex-1 flex-col">
                {/* Row 1: معرّف اللاعب */}
                <button
                  type="button"
                  onClick={handleCopyPlayerId}
                  title="اضغط لنسخ معرّف اللاعب"
                  className="group flex w-full items-center justify-between gap-4 rounded-[16px] px-2 py-2.5 text-right transition-colors hover:bg-white/5 active:scale-[0.995] cursor-pointer"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[16px] bg-[#0B2D57] border-[2px] border-[#EAB84B]/60 text-[#FACC15]">
                      <User size={38} strokeWidth={2.4} className="fill-[#FACC15]/85" />
                    </div>
                    <div className="min-w-0 flex-1 text-right">
                      <div className="flex items-center gap-3">
                        <span className="text-[29px] font-black leading-tight text-white">
                          معرّف اللاعب
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[21px] font-extrabold text-[#FDE047] opacity-85 group-hover:opacity-100">
                          {copiedId ? (
                            <>
                              <Check size={23} strokeWidth={3} className="text-[#4ADE80]" />
                              <span className="text-[#4ADE80]">تم النسخ</span>
                            </>
                          ) : (
                            <Copy size={21} strokeWidth={2.4} />
                          )}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        className="mt-1 break-all text-right font-mono text-[26px] font-bold leading-snug tabular-nums text-[#E2F0FF] select-text"
                      >
                        {resolvedPlayerId || '—'}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Gold Hairline Divider */}
                <div
                  className="my-2 h-[2.5px] w-full"
                  style={{
                    background:
                      'linear-gradient(270deg, rgba(217,167,62,0.85) 0%, rgba(217,167,62,0.5) 75%, rgba(217,167,62,0) 100%)',
                  }}
                />

                {/* Row 2: البريد الإلكتروني */}
                <div className="flex w-full items-center gap-4 px-2 py-2.5">
                  <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[16px] bg-[#0B2D57] border-[2px] border-[#EAB84B]/60 text-[#FACC15]">
                    <Mail size={36} strokeWidth={2.4} />
                  </div>
                  <div className="min-w-0 flex-1 text-right">
                    <div className="text-[29px] font-black leading-tight text-white">
                      البريد الإلكتروني
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 break-all text-right text-[26px] font-bold leading-snug text-[#E2F0FF] select-text"
                    >
                      {resolvedEmail || 'غير مرتبط ببريد إلكتروني'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Left Column: Royal Blue & Gold Crown Shield Emblem */}
              <div className="flex shrink-0 items-center justify-center pl-1">
                <img
                  src="/assets/aistudio/settings_crown_shield.png"
                  alt="شعار القائد"
                  referrerPolicy="no-referrer"
                  className="h-[182px] w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.8)]"
                />
              </div>
            </div>
          </section>

          {/* ==================== SECTION 2: اللغة والواجهة ==================== */}
          <section ref={dropdownContainerRef} className="mt-6 w-full">
            {/* Right-aligned ornate tab header */}
            <div className="flex justify-start">
              <div
                className="relative z-10 -mb-[3px] inline-flex items-center gap-3 rounded-t-[22px] border-t-[3px] border-x-[3px] border-[#D9A73E] px-6 py-2.5"
                style={{
                  background:
                    'linear-gradient(180deg, #0B2E59 0%, #061D3B 100%)',
                }}
              >
                <Palette
                  size={36}
                  strokeWidth={2.4}
                  className="shrink-0 text-[#FACC15]"
                />
                <h2 className="m-0 text-[32px] font-black text-[#F8D062] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                  اللغة والواجهة
                </h2>
              </div>
            </div>

            {/* Language & Interface Box */}
            <div
              className="flex w-full flex-col gap-4 rounded-b-[26px] rounded-tl-[26px] border-[3px] border-[#D9A73E] px-6 py-5"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6,28,58,0.92) 0%, rgba(4,20,44,0.96) 100%)',
                boxShadow: 'inset 0 2px 18px rgba(0,0,0,0.45)',
              }}
            >
              {/* Row 1: لغة اللعبة */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <Globe size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    لغة اللعبة
                  </span>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'language' ? null : 'language'))
                    }
                    aria-expanded={openDropdown === 'language'}
                    className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] border-[#FEF08A] px-6 text-[31px] font-black text-[#1E1202] transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(180deg, #FEF08A 0%, #FACC15 45%, #CA8A04 100%)',
                      boxShadow:
                        '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.75)',
                    }}
                  >
                    <span className="flex-1 text-center">{currentLanguageLabel}</span>
                    <ChevronDown
                      size={34}
                      strokeWidth={3}
                      className={`shrink-0 text-[#1E1202] transition-transform duration-150 ${
                        openDropdown === 'language' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'language' && (
                    <div className="absolute left-0 top-[86px] z-30 w-full overflow-hidden rounded-[20px] border-[3px] border-[#FACC15] bg-[#061C3A] shadow-[0_14px_34px_rgba(0,0,0,0.85)]">
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const isSelected = selectedLang === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectLanguage(opt.value)}
                            className={`flex w-full items-center justify-between px-6 py-3.5 text-[28px] font-black transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EAB308]/25 text-[#FDE047]'
                                : 'text-white hover:bg-white/10'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={28} strokeWidth={3} className="text-[#FDE047]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: جودة الرسوم */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <Monitor size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    جودة الرسوم
                  </span>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'graphics' ? null : 'graphics'))
                    }
                    aria-expanded={openDropdown === 'graphics'}
                    className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] border-[#FEF08A] px-6 text-[31px] font-black text-[#1E1202] transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(180deg, #FEF08A 0%, #FACC15 45%, #CA8A04 100%)',
                      boxShadow:
                        '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.75)',
                    }}
                  >
                    <span className="flex-1 text-center">{currentGraphicsLabel}</span>
                    <ChevronDown
                      size={34}
                      strokeWidth={3}
                      className={`shrink-0 text-[#1E1202] transition-transform duration-150 ${
                        openDropdown === 'graphics' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'graphics' && (
                    <div className="absolute left-0 top-[86px] z-30 w-full overflow-hidden rounded-[20px] border-[3px] border-[#FACC15] bg-[#061C3A] shadow-[0_14px_34px_rgba(0,0,0,0.85)]">
                      {GRAPHICS_OPTIONS.map((opt) => {
                        const isSelected = graphicsQuality === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectGraphics(opt.value)}
                            className={`flex w-full items-center justify-between px-6 py-3.5 text-[28px] font-black transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EAB308]/25 text-[#FDE047]'
                                : 'text-white hover:bg-white/10'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={28} strokeWidth={3} className="text-[#FDE047]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: الخلفية المتحركة */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <Film size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    الخلفية المتحركة
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={!disableAnimatedBackground}
                  onClick={() => {
                    const nextDisable = !disableAnimatedBackground;
                    setDisableAnimatedBackground?.(nextDisable);
                    showToast(
                      nextDisable ? 'تم إيقاف الخلفية المتحركة' : 'تم تفعيل الخلفية المتحركة',
                      'success'
                    );
                  }}
                  className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] px-6 text-[31px] font-black transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                  style={
                    !disableAnimatedBackground
                      ? {
                          borderColor: '#86EFAC',
                          color: '#FFFFFF',
                          background:
                            'linear-gradient(180deg, #4ADE80 0%, #16A34A 48%, #15803D 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                        }
                      : {
                          borderColor: '#94A3B8',
                          color: '#E2E8F0',
                          background:
                            'linear-gradient(180deg, #334155 0%, #1E293B 55%, #0F172A 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.18)',
                        }
                  }
                >
                  <span className="flex-1 text-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
                    {!disableAnimatedBackground ? 'مفعّلة' : 'متوقفة'}
                  </span>
                  <span
                    className={`flex h-[42px] w-[78px] shrink-0 items-center rounded-full border-[2.5px] p-1 transition-all ${
                      !disableAnimatedBackground
                        ? 'justify-start border-[#FEF08A] bg-[#14532D]'
                        : 'justify-end border-slate-400 bg-slate-900'
                    }`}
                  >
                    <span
                      className={`h-[30px] w-[30px] rounded-full shadow-md transition-all ${
                        !disableAnimatedBackground ? 'bg-[#FEF08A]' : 'bg-slate-300'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Row 4: وضع توفير الطاقة */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <BatteryCharging size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    توفير الطاقة
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={powerSaver}
                  onClick={() => {
                    const nextPowerSaver = !powerSaver;
                    setPowerSaver?.(nextPowerSaver);
                    showToast(
                      nextPowerSaver ? 'تم تفعيل وضع توفير الطاقة' : 'تم إيقاف وضع توفير الطاقة',
                      'success'
                    );
                  }}
                  className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] px-6 text-[31px] font-black transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                  style={
                    powerSaver
                      ? {
                          borderColor: '#86EFAC',
                          color: '#FFFFFF',
                          background:
                            'linear-gradient(180deg, #4ADE80 0%, #16A34A 48%, #15803D 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                        }
                      : {
                          borderColor: '#94A3B8',
                          color: '#E2E8F0',
                          background:
                            'linear-gradient(180deg, #334155 0%, #1E293B 55%, #0F172A 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.18)',
                        }
                  }
                >
                  <span className="flex-1 text-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
                    {powerSaver ? 'مفعّل' : 'متوقف'}
                  </span>
                  <span
                    className={`flex h-[42px] w-[78px] shrink-0 items-center rounded-full border-[2.5px] p-1 transition-all ${
                      powerSaver
                        ? 'justify-start border-[#FEF08A] bg-[#14532D]'
                        : 'justify-end border-slate-400 bg-slate-900'
                    }`}
                  >
                    <span
                      className={`h-[30px] w-[30px] rounded-full shadow-md transition-all ${
                        powerSaver ? 'bg-[#FEF08A]' : 'bg-slate-300'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* ==================== 3 GLOSSY METALLIC ACTION BUTTONS ==================== */}
          <div className="mx-auto mt-7 flex w-[82%] flex-col gap-4">
            {/* Button 1: Blue Glossy — تغيير كلمة المرور */}
            <button
              type="button"
              onClick={openPasswordModal}
              className="relative flex h-[90px] w-full items-center justify-center gap-4 overflow-hidden rounded-full border-[4px] border-[#F3C85A] px-7 text-[34px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] cursor-pointer"
              style={{
                background:
                  'linear-gradient(180deg, #3B82F6 0%, #1D4ED8 46%, #1E40AF 52%, #172554 100%)',
                boxShadow:
                  '0 8px 20px rgba(0,0,0,0.65), inset 0 3px 0 rgba(191,219,254,0.65), inset 0 -3px 6px rgba(0,0,0,0.45)',
              }}
            >
              <Lock
                size={40}
                strokeWidth={2.6}
                className="shrink-0 text-[#FDE047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
              <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                تغيير كلمة المرور
              </span>
            </button>

            {/* Button 2: Green Glossy — تسجيل خروج */}
            <button
              type="button"
              onClick={() => setActiveModal('logout')}
              className="relative flex h-[90px] w-full items-center justify-center gap-4 overflow-hidden rounded-full border-[4px] border-[#F3C85A] px-7 text-[34px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] cursor-pointer"
              style={{
                background:
                  'linear-gradient(180deg, #4ADE80 0%, #16A34A 46%, #15803D 52%, #14532D 100%)',
                boxShadow:
                  '0 8px 20px rgba(0,0,0,0.65), inset 0 3px 0 rgba(187,247,208,0.65), inset 0 -3px 6px rgba(0,0,0,0.45)',
              }}
            >
              <RefreshCw
                size={40}
                strokeWidth={2.7}
                className="shrink-0 text-[#FDE047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
              <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                تسجيل خروج
              </span>
            </button>

            {/* Button 3: Red Glossy — حذف الحساب */}
            <button
              type="button"
              onClick={() => setActiveModal('delete')}
              className="relative flex h-[90px] w-full items-center justify-center gap-4 overflow-hidden rounded-full border-[4px] border-[#F3C85A] px-7 text-[34px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] cursor-pointer"
              style={{
                background:
                  'linear-gradient(180deg, #F87171 0%, #DC2626 46%, #B91C1C 52%, #7F1D1D 100%)',
                boxShadow:
                  '0 8px 20px rgba(0,0,0,0.65), inset 0 3px 0 rgba(254,202,202,0.65), inset 0 -3px 6px rgba(0,0,0,0.45)',
              }}
            >
              <Trash2
                size={40}
                strokeWidth={2.6}
                className="shrink-0 text-[#FDE047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
              <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                حذف الحساب
              </span>
            </button>
          </div>

          {/* ==================== GOLD WARNING BANNER ==================== */}
          <div
            className="mx-auto mt-6 flex w-[92%] items-center justify-between gap-4 rounded-[22px] border-[3px] border-[#D9A73E] px-6 py-4"
            style={{
              background:
                'linear-gradient(180deg, rgba(4,20,42,0.96) 0%, rgba(2,13,28,0.98) 100%)',
              boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.6)',
            }}
          >
            <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center">
              <AlertTriangle
                size={60}
                strokeWidth={2.2}
                className="text-[#1A1002] fill-[#FACC15] drop-shadow-[0_4px_10px_rgba(250,204,21,0.45)]"
              />
            </div>
            <p className="m-0 flex-1 text-center text-[27px] font-black leading-relaxed text-[#FDE68A]">
              حذف الحساب نهائي ولا يمكن استرجاعه
              <br />
              وتأكد من حفظ بياناتك قبل الحذف
            </p>
            <div className="w-[20px] shrink-0" aria-hidden="true" />
          </div>

          {/* ==================== LEGAL, SUPPORT & INSTALL SECTION ==================== */}
          <div
            className="mx-auto mt-6 flex w-[92%] flex-col gap-4 rounded-[22px] border-[3px] border-[#D9A73E]/70 px-6 py-5"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,28,58,0.92) 0%, rgba(4,20,44,0.96) 100%)',
              boxShadow: 'inset 0 2px 14px rgba(0,0,0,0.45)',
            }}
          >
            <div className="grid grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => setLegalModalTab('privacy')}
                className="flex h-[74px] items-center justify-center gap-2.5 rounded-[18px] border-[2.5px] border-[#D9A73E]/65 bg-[#0B2A52] px-3 text-[24px] font-black text-[#FDE68A] transition-all hover:bg-[#12396B] active:scale-[0.98] cursor-pointer"
              >
                <ShieldCheck size={28} strokeWidth={2.4} className="shrink-0 text-[#FACC15]" />
                <span>الخصوصية</span>
              </button>
              <button
                type="button"
                onClick={() => setLegalModalTab('terms')}
                className="flex h-[74px] items-center justify-center gap-2.5 rounded-[18px] border-[2.5px] border-[#D9A73E]/65 bg-[#0B2A52] px-3 text-[24px] font-black text-[#FDE68A] transition-all hover:bg-[#12396B] active:scale-[0.98] cursor-pointer"
              >
                <FileText size={28} strokeWidth={2.4} className="shrink-0 text-[#FACC15]" />
                <span>الشروط</span>
              </button>
              <button
                type="button"
                onClick={() => setLegalModalTab('support')}
                className="flex h-[74px] items-center justify-center gap-2.5 rounded-[18px] border-[2.5px] border-[#D9A73E]/65 bg-[#0B2A52] px-3 text-[24px] font-black text-[#FDE68A] transition-all hover:bg-[#12396B] active:scale-[0.98] cursor-pointer"
              >
                <HelpCircle size={28} strokeWidth={2.4} className="shrink-0 text-[#FACC15]" />
                <span>الدعم</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <button
                type="button"
                onClick={() => setLegalModalTab('licenses')}
                className="inline-flex items-center gap-2 text-[22px] font-extrabold text-[#93C5FD] hover:text-[#FDE047] cursor-pointer"
              >
                <Scale size={24} strokeWidth={2.3} />
                <span>تراخيص المصادر المفتوحة</span>
              </button>

              {!isInstalled && (isInstallable || isIOS) && (
                <button
                  type="button"
                  onClick={async () => {
                    if (isInstallable) {
                      const accepted = await install();
                      if (accepted) {
                        showToast('تم تثبيت تطبيق ملوك الأعماق بنجاح', 'success');
                      }
                    } else if (isIOS) {
                      setShowIOSInstallGuide(true);
                    }
                  }}
                  className="inline-flex h-[60px] items-center gap-2.5 rounded-full border-[2.5px] border-[#FEF08A] bg-gradient-to-b from-[#FACC15] to-[#CA8A04] px-6 text-[24px] font-black text-[#1E1202] shadow-md transition-all hover:brightness-105 active:scale-95 cursor-pointer"
                >
                  <Download size={26} strokeWidth={2.8} />
                  <span>تثبيت التطبيق</span>
                </button>
              )}

              <span className="text-[22px] font-bold text-[#94A3B8]">
                الإصدار {APP_STORE_METADATA.appVersion}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM OCEAN FLOOR & GOLD BACK BUTTON ==================== */}
      <footer className="relative mx-auto mt-auto flex min-h-[186px] w-full max-w-[924px] shrink-0 items-center justify-center px-6 pt-3 pb-7">
        {/* Bottom-left golden treasure chest artwork */}
        <img
          src="/assets/aistudio/settings_bottom_chest.png"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute bottom-0 left-0 z-0 w-[236px] object-contain select-none"
        />

        {/* Bottom-right pirate skull & corals artwork */}
        <img
          src="/assets/aistudio/settings_bottom_skull.png"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute bottom-0 right-0 z-0 w-[250px] object-contain select-none"
        />

        {/* Center Ornate Gold Back CTA */}
        <button
          type="button"
          onClick={onClose}
          dir="rtl"
          className="relative z-10 flex h-[98px] min-w-[380px] items-center justify-center gap-4 rounded-[24px] border-[4px] border-[#FEF08A] px-11 text-[41px] font-black text-[#1B1002] transition-all hover:brightness-105 active:scale-95 cursor-pointer"
          style={{
            background:
              'linear-gradient(180deg, #FEF08A 0%, #FACC15 44%, #D97706 100%)',
            boxShadow:
              '0 10px 28px rgba(0,0,0,0.8), 0 0 22px rgba(250,204,21,0.38), inset 0 3px 0 rgba(255,255,255,0.85)',
          }}
        >
          <span>عودة</span>
          <ArrowLeft size={44} strokeWidth={3.2} className="shrink-0 text-[#1B1002]" />
        </button>
      </footer>

      {/* ==================== CHANGE PASSWORD MODAL ==================== */}
      {activeModal === 'password' && (
        <div
          dir="rtl"
          onClick={() => !passwordLoading && !resetLinkLoading && setActiveModal(null)}
          className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/75 p-8 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[860px] rounded-[36px] border-[4px] border-[#EAB84B] bg-[#061C3A] p-10 text-white shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
          >
            <div className="mb-8 flex items-center gap-5">
              <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-[24px] border-[2.5px] border-[#FACC15] bg-[#0B2D57] text-[#FDE047]">
                <Lock size={44} strokeWidth={2.4} />
              </div>
              <h3 className="m-0 text-[42px] font-black text-[#FDE047]">
                تغيير كلمة المرور
              </h3>
            </div>

            <form onSubmit={handleSubmitPasswordChange} className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <label className="text-[31px] font-extrabold text-[#E2F0FF]">
                  كلمة المرور الحالية
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور الحالية"
                    className="h-[100px] w-full rounded-[22px] border-[3px] border-[#D9A73E] bg-[#04142B] px-6 pl-20 text-[32px] font-bold text-white placeholder:text-slate-400 outline-none focus:border-[#FDE047]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    aria-label={showPasswords ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute top-1/2 left-5 -translate-y-1/2 p-2 text-[#FACC15] hover:text-[#FEF08A] cursor-pointer"
                  >
                    {showPasswords ? <EyeOff size={40} strokeWidth={2.3} /> : <Eye size={40} strokeWidth={2.3} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-[31px] font-extrabold text-[#E2F0FF]">
                  كلمة المرور الجديدة
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="6 أحرف على الأقل"
                  className="h-[100px] w-full rounded-[22px] border-[3px] border-[#D9A73E] bg-[#04142B] px-6 text-[32px] font-bold text-white placeholder:text-slate-400 outline-none focus:border-[#FDE047]"
                />
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-[31px] font-extrabold text-[#E2F0FF]">
                  تأكيد كلمة المرور الجديدة
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد إدخال كلمة المرور الجديدة"
                  className="h-[100px] w-full rounded-[22px] border-[3px] border-[#D9A73E] bg-[#04142B] px-6 text-[32px] font-bold text-white placeholder:text-slate-400 outline-none focus:border-[#FDE047]"
                />
              </div>

              {passwordFeedback && (
                <div
                  className={`rounded-[20px] border-[3px] px-6 py-4 text-[29px] font-extrabold ${
                    passwordFeedback.type === 'success'
                      ? 'border-[#22C55E] bg-[#14532D]/80 text-[#BBF7D0]'
                      : 'border-[#EF4444] bg-[#7F1D1D]/80 text-[#FECACA]'
                  }`}
                >
                  {passwordFeedback.text}
                </div>
              )}

              <div className="mt-3 flex gap-5">
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3.5px] border-[#FEF08A] bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-[35px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                >
                  {passwordLoading ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
                </button>
                <button
                  type="button"
                  disabled={passwordLoading}
                  onClick={() => setActiveModal(null)}
                  className="flex h-[104px] items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] px-10 text-[35px] font-black text-[#FDE047] transition-all hover:bg-[#12396B] cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>

            {resolvedEmail && (
              <div className="mt-8 border-t-[2px] border-[#D9A73E]/35 pt-6 text-center">
                <button
                  type="button"
                  disabled={resetLinkLoading}
                  onClick={handleSendResetEmailClick}
                  className="text-[28px] font-extrabold text-[#FDE047] underline underline-offset-8 hover:text-white disabled:opacity-60 cursor-pointer"
                >
                  {resetLinkLoading
                    ? 'جاري إرسال الرابط...'
                    : 'نسيت كلمة المرور؟ أرسل رابط إعادة التعيين إلى البريد الإلكتروني'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== LOGOUT CONFIRMATION MODAL ==================== */}
      {activeModal === 'logout' && (
        <div
          dir="rtl"
          onClick={() => !logoutLoading && setActiveModal(null)}
          className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/75 p-8 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[820px] rounded-[36px] border-[4px] border-[#EAB84B] bg-[#061C3A] p-10 text-center text-white shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
          >
            <div className="mx-auto mb-6 flex h-[104px] w-[104px] items-center justify-center rounded-[28px] border-[3px] border-[#4ADE80] bg-[#14532D] text-[#FDE047]">
              <RefreshCw size={52} strokeWidth={2.5} />
            </div>
            <h3 className="m-0 text-[44px] font-black text-[#FDE047]">
              تسجيل خروج
            </h3>
            <p className="mt-5 mb-10 text-[33px] font-bold leading-relaxed text-[#E2F0FF]">
              هل تريد تسجيل الخروج من حسابك؟ سيتم حفظ تقدمك ويمكنك تسجيل الدخول مرة أخرى في أي وقت.
            </p>
            <div className="flex gap-5">
              <button
                type="button"
                disabled={logoutLoading}
                onClick={handleConfirmLogout}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3.5px] border-[#F3C85A] bg-gradient-to-b from-[#22C55E] to-[#15803D] text-[35px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
              >
                {logoutLoading ? 'جاري الخروج...' : 'تأكيد الخروج'}
              </button>
              <button
                type="button"
                disabled={logoutLoading}
                onClick={() => setActiveModal(null)}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] text-[35px] font-black text-[#FDE047] transition-all hover:bg-[#12396B] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PERMANENT DELETE ACCOUNT MODAL ==================== */}
      {activeModal === 'delete' && (
        <div
          dir="rtl"
          onClick={() => !deleteLoading && setActiveModal(null)}
          className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/80 p-8 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[840px] rounded-[36px] border-[4px] border-[#EF4444] bg-[#061C3A] p-10 text-center text-white shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
          >
            <div className="mx-auto mb-6 flex h-[104px] w-[104px] items-center justify-center rounded-[28px] border-[3px] border-[#FCA5A5] bg-[#7F1D1D] text-[#FDE047]">
              <Trash2 size={52} strokeWidth={2.5} />
            </div>
            <h3 className="m-0 text-[44px] font-black text-[#FCA5A5]">
              حذف الحساب نهائياً
            </h3>
            <p className="mt-5 mb-10 text-[33px] font-bold leading-relaxed text-[#FDE68A]">
              حذف الحساب نهائي ولا يمكن استرجاعه، وتأكد من حفظ بياناتك قبل الحذف. هل أنت متأكد من المتابعة؟
            </p>
            <div className="flex gap-5">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleConfirmDelete}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3.5px] border-[#F3C85A] bg-gradient-to-b from-[#EF4444] to-[#B91C1C] text-[35px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
              >
                {deleteLoading ? 'جاري الحذف...' : 'تأكيد الحذف النهائي'}
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setActiveModal(null)}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] text-[35px] font-black text-[#FDE047] transition-all hover:bg-[#12396B] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {legalModalTab && (
        <LegalDocsModal initialTab={legalModalTab} onClose={() => setLegalModalTab(null)} />
      )}

      {showIOSInstallGuide && (
        <div
          dir="rtl"
          onClick={() => setShowIOSInstallGuide(false)}
          className="fixed inset-0 z-[100025] flex items-center justify-center bg-black/80 p-8 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[780px] rounded-[34px] border-[4px] border-[#EAB84B] bg-[#061C3A] p-9 text-center text-white shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
          >
            <h3 className="m-0 text-[38px] font-black text-[#FDE047]">
              تثبيت اللعبة على iPhone / iPad
            </h3>
            <p className="mt-5 mb-8 text-[28px] font-bold leading-relaxed text-[#E2F0FF]">
              1. اضغط على زر <strong>المشاركة (Share)</strong> في شريط متصفح Safari.
              <br />
              2. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSInstallGuide(false)}
              className="flex h-[88px] w-full items-center justify-center rounded-full border-[3.5px] border-[#FEF08A] bg-gradient-to-b from-[#FACC15] to-[#D97706] text-[32px] font-black text-[#1E1202] cursor-pointer"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
