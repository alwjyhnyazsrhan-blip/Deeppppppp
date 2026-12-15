import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { 
  Send, 
  Smile, 
  X, 
  Megaphone, 
  Settings, 
  Users, 
  ShieldAlert, 
  Ban, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  MessageCircle, 
  ChevronLeft, 
  ChevronRight, 
  UserCheck, 
  UserX, 
  Search, 
  Flame, 
  Radio, 
  Crown, 
  Gift 
} from 'lucide-react';
import { isAttackChatMessage, isTribeChatMessage, shouldHideFromGeneralChat, buildPrivateChannel } from '../utils/chatFilter';

export interface ChatMessage {
  id: string;
  sender: string;
  senderId?: string;
  avatar?: string;
  avatarIndex?: number;
  level?: number | string;
  vip?: boolean;
  text: string;
  time: string;
  userId?: string;
  createdAt?: string;
  isMe?: boolean;
  channel?: 'general' | 'private' | 'tribe' | 'friends' | 'broadcast';
  recipientId?: string;
  recipientName?: string;
  dmChannel?: string;
  status?: 'pending' | 'sent' | 'failed';
  errorMsg?: string;
}

interface ChatViewProps {
  chatMessages: ChatMessage[];
  privateChatMessages?: ChatMessage[];
  sendChatMessage: (e: React.FormEvent) => void;
  sendPrivateChatMessage?: (recipientUid: string, recipientName: string, text: string) => void | Promise<void> | Promise<boolean>;
  chatInput: string;
  setChatInput: (val: string) => void;
  currentUser: any;
  realPlayers: any[];
  onClose: () => void;
  isMuted?: boolean;
  setIsMuted?: (val: boolean) => void;
  showToast?: (msg: string, type?: 'success' | 'error') => void;
  friends?: string[];
  friendRequests?: any[];
  onAcceptFriendRequest?: (req: any) => void | Promise<void>;
  onDeclineFriendRequest?: (req: any) => void | Promise<void>;
  onRemoveFriend?: (player: any) => void | Promise<void>;
  onVisitFriendHarbor?: (player: any) => void;
  onSendGiftToFriend?: (player: any) => void;
  tribeId?: string | null;
  tribeName?: string;
  onOpenTribes?: () => void;
  initialTab?: 'general' | 'private' | 'friends';
  initialPrivatePlayerId?: string;
  initialPrivatePlayerName?: string;
  launchNonce?: number;
  unreadPrivateCount?: number;
  onPrivateTabViewed?: () => void;
  resolveCanonicalUid?: (rawUid?: string) => string;
}

export const ChatView: React.FC<ChatViewProps> = ({
  chatMessages,
  privateChatMessages = [],
  sendChatMessage,
  sendPrivateChatMessage,
  chatInput,
  setChatInput,
  currentUser,
  realPlayers,
  onClose,
  isMuted = false,
  setIsMuted,
  showToast,
  friends = [],
  friendRequests = [],
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onRemoveFriend,
  onVisitFriendHarbor,
  onSendGiftToFriend,
  initialTab = 'general',
  initialPrivatePlayerId = '',
  initialPrivatePlayerName = '',
  launchNonce = 0,
  unreadPrivateCount = 0,
  onPrivateTabViewed,
  resolveCanonicalUid,
}) => {
  // 3 Top Tabs: العام | الخاص | الأصدقاء
  const [activeTab, setActiveTab] = useState<'general' | 'private' | 'friends'>(initialTab);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [internalMuted, setInternalMuted] = useState(isMuted);

  // Modals for actions
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMegaphoneModal, setShowMegaphoneModal] = useState(false);
  const [megaphoneText, setMegaphoneText] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedWhisperPlayerId, setSelectedWhisperPlayerId] = useState<string>(() => {
    if (initialPrivatePlayerId) return initialPrivatePlayerId;
    try {
      const saved = localStorage.getItem('last_private_chat_uid');
      if (saved) return saved;
    } catch {}
    return '';
  });

  // Blocked users (in-memory session list)
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [userToBlock, setUserToBlock] = useState('');

  // Report state
  const [reportTarget, setReportTarget] = useState('');
  const [reportReason, setReportReason] = useState('شتائم وألفاظ نابية');
  const [reportNotes, setReportNotes] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const lastHandledLaunchNonceRef = useRef<number>(launchNonce);
  const resolveCanonicalUidRef = useRef(resolveCanonicalUid);
  resolveCanonicalUidRef.current = resolveCanonicalUid;

  // Dynamic visualViewport tracking so the mobile virtual keyboard never covers the chat input box
  const [viewportMetrics, setViewportMetrics] = useState<{ top: number; height: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    const vv = window.visualViewport;
    const h = Math.round(vv?.height || window.innerHeight || 0);
    const t = Math.max(0, Math.round(vv?.offsetTop || 0));
    return h > 0 ? { top: t, height: h } : null;
  });
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [fallbackKeyboardLift, setFallbackKeyboardLift] = useState(false);
  const baselineHeightRef = useRef<number>(
    typeof window !== 'undefined'
      ? Math.round(Math.max(window.innerHeight || 0, window.visualViewport?.height || 0))
      : 0
  );
  const isInputFocusedRef = useRef<boolean>(false);
  isInputFocusedRef.current = isInputFocused;

  const syncViewportMetrics = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    const vvHeight = vv ? Math.round(vv.height) : 0;
    const winHeight = Math.round(window.innerHeight || 0);
    const visibleHeight =
      vvHeight > 0 && winHeight > 0
        ? Math.min(vvHeight, winHeight)
        : (vvHeight || winHeight);
    const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;

    if (!isInputFocusedRef.current && visibleHeight > 0) {
      baselineHeightRef.current = Math.max(baselineHeightRef.current, visibleHeight, winHeight);
    }

    if (visibleHeight > 0) {
      setViewportMetrics((prev) =>
        prev && prev.top === offsetTop && prev.height === visibleHeight
          ? prev
          : { top: offsetTop, height: visibleHeight }
      );
      if (baselineHeightRef.current - visibleHeight > 120) {
        setFallbackKeyboardLift(false);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    syncViewportMetrics();

    const vv = window.visualViewport;
    const handleViewportChange = () => {
      syncViewportMetrics();
      if (isInputFocusedRef.current && chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    };
    const handleOrientationChange = () => {
      baselineHeightRef.current = 0;
      setFallbackKeyboardLift(false);
      setTimeout(syncViewportMetrics, 180);
    };

    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleOrientationChange);
    vv?.addEventListener('resize', handleViewportChange);
    vv?.addEventListener('scroll', handleViewportChange);

    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleOrientationChange);
      vv?.removeEventListener('resize', handleViewportChange);
      vv?.removeEventListener('scroll', handleViewportChange);
    };
  }, [syncViewportMetrics]);

  useEffect(() => {
    if (!isInputFocused) {
      setFallbackKeyboardLift(false);
      syncViewportMetrics();
      return;
    }

    const scrollBottom = () => {
      syncViewportMetrics();
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    };

    const t1 = window.setTimeout(scrollBottom, 80);
    const t2 = window.setTimeout(scrollBottom, 240);
    const t3 = window.setTimeout(() => {
      scrollBottom();
      // Fallback for mobile WebViews / locked iframes where the keyboard overlays without resizing visualViewport
      const isCoarseMobile =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(pointer: coarse)').matches) &&
        Math.min(window.screen?.width || 1024, window.screen?.height || 1024) < 768;
      const vv = window.visualViewport;
      const currentVisible = Math.round(
        vv && window.innerHeight
          ? Math.min(vv.height, window.innerHeight)
          : (vv?.height || window.innerHeight || 0)
      );
      if (isCoarseMobile && baselineHeightRef.current > 0 && baselineHeightRef.current - currentVisible <= 80) {
        setFallbackKeyboardLift(true);
      }
    }, 400);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isInputFocused, syncViewportMetrics]);

  useEffect(() => {
    if (launchNonce > 0 && launchNonce !== lastHandledLaunchNonceRef.current) {
      lastHandledLaunchNonceRef.current = launchNonce;
      setActiveTab(initialTab);
      if (initialPrivatePlayerId) {
        const resolver = resolveCanonicalUidRef.current;
        const canonical = resolver ? resolver(initialPrivatePlayerId) : initialPrivatePlayerId;
        const resolvedId = canonical || initialPrivatePlayerId;
        setSelectedWhisperPlayerId(resolvedId);
        try {
          localStorage.setItem('last_private_chat_uid', resolvedId);
          if (initialPrivatePlayerName) {
            localStorage.setItem('last_private_chat_name', initialPrivatePlayerName);
          }
        } catch {}
      }
    }
  }, [launchNonce, initialTab, initialPrivatePlayerId, initialPrivatePlayerName]);

  useEffect(() => {
    if (activeTab === 'private') {
      onPrivateTabViewed?.();
    }
  }, [activeTab, onPrivateTabViewed, privateChatMessages.length]);

  // Quick game emojis
  const quickEmojis = [
    '👑', '🔱', '🦈', '🐉', '⚔️', '🪙', '💎', '⚓', '🌊', '🔥', 
    '💪', '👏', '💥', '🏴‍☠️', '🍻', '🛡️', '⚡', '💣', '🐟', '🎯', 
    '🚀', '😎', '❤️', '🏆'
  ];

  const handleToggleMute = () => {
    const newState = !internalMuted;
    setInternalMuted(newState);
    if (setIsMuted) {
      setIsMuted(newState);
    }
    if (showToast) {
      showToast(newState ? 'تم كتم صوت الشات 🔇' : 'تم تفعيل صوت الشات 🔊');
    }
  };

  const handleBlockUser = (username: string) => {
    if (!username.trim()) return;
    const cleanName = username.trim();
    if (!blockedUsers.includes(cleanName)) {
      const updated = [...blockedUsers, cleanName];
      setBlockedUsers(updated);
      if (showToast) {
        showToast(`تم حظر اللاعب @${cleanName} بنجاح`, 'success');
      }
    }
    setUserToBlock('');
  };

  const handleUnblockUser = (username: string) => {
    const updated = blockedUsers.filter(u => u !== username);
    setBlockedUsers(updated);
    if (showToast) {
      showToast(`تم إلغاء حظر @${username}`, 'success');
    }
  };

  const handleBroadcastMegaphone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!megaphoneText.trim()) return;
    setActiveTab('general');
    setChatInput(`📢 [إعلان عالمي] ${megaphoneText.trim()}`);
    setShowMegaphoneModal(false);
    setMegaphoneText('');
    setTimeout(() => {
      // Trigger submission with announcement format
      const form = document.getElementById('chat-form') as HTMLFormElement;
      if (form) {
        form.requestSubmit();
      }
    }, 50);
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget.trim()) {
      if (showToast) showToast('يرجى تحديد اسم اللاعب المخالف', 'error');
      return;
    }
    setReportSuccess(true);
    setTimeout(() => {
      setReportSuccess(false);
      setShowReportModal(false);
      setReportTarget('');
      setReportNotes('');
      if (showToast) {
        showToast('تم إرسال بلاغك للإدارة بنجاح', 'success');
      }
    }, 1200);
  };

  const getPlayerDetails = (userId?: string, senderName?: string, fallbackLevel?: number | string, fallbackVip?: boolean) => {
    if (fallbackLevel !== undefined && fallbackLevel !== null) {
      return { level: fallbackLevel, isVip: !!fallbackVip };
    }
    if (!userId && !senderName) {
      return { level: null, isVip: false };
    }
    const found = realPlayers?.find(p => 
      (userId && (p.userId === userId || p.id === userId)) || 
      (senderName && (p.username === senderName || p.displayName === senderName))
    );
    if (!found) {
      return { level: null, isVip: fallbackVip ?? false };
    }
    
    const lvl = found.shipTowerLevel || Math.min(99, Math.max(1, Math.floor(Math.sqrt((found.exp || 0) / 100)) + 1));
    const isVip = (found.gold || 0) > 100000000 || (found.power || 0) > 1000000000 || false;
    return { level: lvl, isVip };
  };

  const normalizeUid = (raw?: string): string => {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    return (resolveCanonicalUid ? resolveCanonicalUid(clean) : clean) || clean;
  };

  const currentUid = normalizeUid(currentUser?.uid || '');

  // Strictly real other players only (exclude self, rival_ bots, and nameless entries),
  // merged with any real conversation partners from privateChatMessages so incoming senders are always replyable.
  const targetMap = new Map<string, { uid: string; name: string }>();
  for (const p of Array.isArray(realPlayers) ? realPlayers : []) {
    const uid = normalizeUid(p?.userId || p?.id || '');
    const name = String(p?.username || p?.displayName || '').trim();
    if (!uid || !name || uid.startsWith('rival_') || (currentUid && uid === currentUid)) continue;
    if (!targetMap.has(uid)) {
      targetMap.set(uid, { uid, name });
    }
  }
  for (const msg of Array.isArray(privateChatMessages) ? privateChatMessages : []) {
    const isMsgMe = Boolean(msg.isMe || (currentUid && normalizeUid(msg.userId || msg.senderId) === currentUid));
    const peerUid = normalizeUid(isMsgMe ? msg.recipientId : (msg.senderId || msg.userId));
    const peerName = String(isMsgMe ? (msg.recipientName || '') : (msg.sender || '')).trim();
    if (!peerUid || !peerName || peerUid.startsWith('rival_') || (currentUid && peerUid === currentUid)) continue;
    if (!targetMap.has(peerUid)) {
      targetMap.set(peerUid, { uid: peerUid, name: peerName });
    }
  }
  if (initialPrivatePlayerId && initialPrivatePlayerName) {
    const initUid = normalizeUid(initialPrivatePlayerId);
    const initName = String(initialPrivatePlayerName).trim();
    if (initUid && initName && !initUid.startsWith('rival_') && (!currentUid || initUid !== currentUid) && !targetMap.has(initUid)) {
      targetMap.set(initUid, { uid: initUid, name: initName });
    }
  }
  const normalizedFriendSet = new Set(
    (Array.isArray(friends) ? friends : [])
      .map((f) => normalizeUid(f))
      .filter((id) => Boolean(id) && !id.startsWith('rival_') && (!currentUid || id !== currentUid))
  );

  // Real friends list resolved strictly from realPlayers (zero fake/demo/default entries)
  const realFriendPlayers = (() => {
    const byUid = new Map<string, any>();
    for (const p of Array.isArray(realPlayers) ? realPlayers : []) {
      const uid = normalizeUid(p?.userId || p?.id || '');
      const name = String(p?.username || p?.displayName || '').trim();
      if (!uid || !name || uid.startsWith('rival_') || (currentUid && uid === currentUid)) continue;
      if (!normalizedFriendSet.has(uid)) continue;
      if (!byUid.has(uid)) {
        byUid.set(uid, { ...p, canonicalUid: uid, resolvedName: name });
      }
    }
    return Array.from(byUid.values());
  })();

  // Extract all distinct recent conversation partners in order of most recent message
  const recentConversationPartners = useMemo(() => {
    const list: Array<{ uid: string; name: string; lastTime: number }> = [];
    const seen = new Set<string>();

    const privList = Array.isArray(privateChatMessages) ? privateChatMessages : [];
    for (let i = privList.length - 1; i >= 0; i--) {
      const msg = privList[i];
      const isMsgMe = Boolean(msg.isMe || (currentUid && normalizeUid(msg.userId || msg.senderId) === currentUid));
      const peerUid = normalizeUid(isMsgMe ? msg.recipientId : (msg.senderId || msg.userId));
      const peerName = String(isMsgMe ? (msg.recipientName || '') : (msg.sender || '')).trim();

      if (!peerUid || !peerName || peerUid.startsWith('rival_') || (currentUid && peerUid === currentUid)) continue;

      if (!seen.has(peerUid)) {
        seen.add(peerUid);
        list.push({
          uid: peerUid,
          name: peerName,
          lastTime: msg.createdAt ? new Date(msg.createdAt).getTime() : 0,
        });
      }
    }

    // Also include any friend players if not already in list
    for (const friend of realFriendPlayers) {
      if (!seen.has(friend.canonicalUid)) {
        seen.add(friend.canonicalUid);
        list.push({
          uid: friend.canonicalUid,
          name: friend.resolvedName,
          lastTime: 0,
        });
      }
    }

    return list;
  }, [privateChatMessages, currentUid, realFriendPlayers]);

  const validWhisperTargets = Array.from(targetMap.values());

  const normalizedSelectedWhisperId = normalizeUid(selectedWhisperPlayerId);

  // Resolved active whisper target:
  // 1) Explicitly selected valid target
  // 2) Or most recent conversation partner
  // 3) Or first friend / whisper target
  const selectedWhisperTarget = useMemo(() => {
    if (selectedWhisperPlayerId) {
      const found = validWhisperTargets.find((p) => p.uid === normalizedSelectedWhisperId || p.uid === selectedWhisperPlayerId);
      if (found) return found;
      const rec = recentConversationPartners.find((p) => p.uid === normalizedSelectedWhisperId || p.uid === selectedWhisperPlayerId);
      if (rec) return { uid: rec.uid, name: rec.name };
    }
    if (recentConversationPartners.length > 0) {
      return { uid: recentConversationPartners[0].uid, name: recentConversationPartners[0].name };
    }
    if (validWhisperTargets.length > 0) {
      return validWhisperTargets[0];
    }
    return null;
  }, [selectedWhisperPlayerId, normalizedSelectedWhisperId, validWhisperTargets, recentConversationPartners]);

  // Keep selectedWhisperPlayerId automatically in sync with the resolved active target so it's always set
  useEffect(() => {
    if (activeTab === 'private' && selectedWhisperTarget?.uid) {
      if (!selectedWhisperPlayerId || selectedWhisperPlayerId !== selectedWhisperTarget.uid) {
        setSelectedWhisperPlayerId(selectedWhisperTarget.uid);
        try {
          localStorage.setItem('last_private_chat_uid', selectedWhisperTarget.uid);
          localStorage.setItem('last_private_chat_name', selectedWhisperTarget.name);
        } catch {}
      }
    }
  }, [activeTab, selectedWhisperTarget, selectedWhisperPlayerId]);

  const activeTargetUid = selectedWhisperTarget?.uid || normalizedSelectedWhisperId;

  // Real Supabase messages only (never mix global messages into private chat, zero fake/demo/default data)
  const baseMessages = activeTab === 'private'
    ? (Array.isArray(privateChatMessages) ? privateChatMessages : [])
    : (Array.isArray(chatMessages) ? chatMessages : []);

  const selectedDmChannel =
    activeTab === 'private' && currentUid && activeTargetUid
      ? buildPrivateChannel(currentUid, activeTargetUid)
      : '';

  // Filter messages based on active tab
  const filteredMessages = baseMessages.filter(msg => {
    // Attack messages and tribe chat messages are never shown in general chat
    if (isAttackChatMessage(msg) || isTribeChatMessage(msg)) return false;

    // Check block list
    if (blockedUsers.some(b => msg.sender.includes(b))) return false;

    if (activeTab === 'private') {
      // Strictly real private messages only
      if (msg.channel !== 'private' || !msg.dmChannel) return false;
      if (activeTargetUid) {
        const canonicalTarget = normalizeUid(activeTargetUid);
        const msgSenderCanonical = normalizeUid(msg.senderId || msg.userId);
        const msgRecipientCanonical = normalizeUid(msg.recipientId);
        if (msgSenderCanonical === canonicalTarget || msgRecipientCanonical === canonicalTarget) {
          return true;
        }
        if (selectedDmChannel && msg.dmChannel === selectedDmChannel) return true;
        return false;
      }
      return true;
    }

    // General tab: Strictly player-typed chat messages in general channel
    const ch = String(msg.channel || 'general').toLowerCase();
    if (ch && ch !== 'general') return false;
    if (shouldHideFromGeneralChat(msg)) return false;

    const text = String(msg.text || '').trim();
    if (!text) return false;

    return true; // Genuine player messages only
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    if (activeTab === 'private') {
      e.preventDefault();
      const trimmed = chatInput.trim();
      if (!trimmed) return;
      if (!selectedWhisperTarget) {
        showToast?.('يرجى اختيار قبطان من القائمة لبدء محادثة خاصة', 'error');
        return;
      }
      if (sendPrivateChatMessage) {
        void sendPrivateChatMessage(selectedWhisperTarget.uid, selectedWhisperTarget.name, trimmed);
        try {
          localStorage.setItem('last_private_chat_uid', selectedWhisperTarget.uid);
          localStorage.setItem('last_private_chat_name', selectedWhisperTarget.name);
        } catch {}
      }
      return;
    }
    sendChatMessage(e);
  };

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const rafId = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(rafId);
  }, [filteredMessages.length, activeTab]);

  // Map avatar to cropped character artwork
  const getAvatarForMessage = (msg: ChatMessage, index: number): string => {
    const rawAv = (msg.avatar || '').trim();
    if (rawAv.startsWith('data:image') || rawAv.startsWith('/assets/') || rawAv.startsWith('http://') || rawAv.startsWith('https://')) {
      return rawAv;
    }
    if (typeof msg.avatarIndex === 'number' && msg.avatarIndex >= 0) {
      return `/assets/chat_avatar_${(msg.avatarIndex % 7) + 1}.png`;
    }
    let hash = 0;
    const seed = msg.sender || msg.senderId || msg.userId || `msg-${index}`;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    const avatarNum = (Math.abs(hash) % 7) + 1;
    return `/assets/chat_avatar_${avatarNum}.png`;
  };

  // Convert digits to Arabic-Indic format
  const toArabicDigits = (num: number | string): string => {
    const arabicNums = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return String(num).replace(/[0-9]/g, (w) => arabicNums[+w]);
  };

  const effectiveViewportHeight =
    viewportMetrics?.height || (typeof window !== 'undefined' ? window.innerHeight : 0);
  const resolvedChatHeight =
    fallbackKeyboardLift && effectiveViewportHeight > 0
      ? `${Math.max(380, Math.round(effectiveViewportHeight * 0.56))}px`
      : viewportMetrics && viewportMetrics.height > 0
        ? `${viewportMetrics.height}px`
        : '100dvh';

  return (
    <div 
      style={{
        position: 'fixed',
        top: viewportMetrics ? `${viewportMetrics.top}px` : 0,
        right: 0,
        bottom: viewportMetrics || fallbackKeyboardLift ? 'auto' : 0,
        left: 0,
        zIndex: 9999,
        width: '100%',
        height: resolvedChatHeight,
        maxHeight: resolvedChatHeight,
        minHeight: 0,
        background: 'linear-gradient(180deg, #06254d 0%, #03152e 55%, #020e22 100%)',
        color: '#f8fafc',
        fontFamily: "'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif",
        WebkitFontSmoothing: 'antialiased',
        direction: 'rtl',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxSizing: 'border-box',
        transition: 'height 0.14s ease-out',
      }}
    >
      {/* Main Royal Ocean-Blue Ornate Chat Frame */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          flex: '1 1 0%',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: '10px 10px 12px 10px',
          background: 'linear-gradient(180deg, #052044 0%, #03142c 100%)',
          border: '3px solid #2b8be6',
          boxShadow: 'inset 0 0 26px rgba(56, 189, 248, 0.25), 0 0 30px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* ===================== TOP TABS ROW (العام | الخاص | ✕) ===================== */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '6px 8px',
            background: 'linear-gradient(180deg, #0b3366 0%, #061d3d 100%)',
            border: '1.5px solid #2574c7',
            borderRadius: '12px',
            marginBottom: '10px',
            flexShrink: 0,
            boxShadow: '0 4px 12px rgba(0,0,0,0.45)',
          }}
        >
          {/* Tab Buttons (Right to Left: العام -> الخاص) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flex: 1,
            }}
          >
            {/* TAB 1: العام */}
            <button
              onClick={() => setActiveTab('general')}
              style={{
                flex: 1,
                height: '56px',
                padding: '0 14px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '24px',
                fontWeight: '900',
                whiteSpace: 'nowrap',
                textAlign: 'center',
                transition: 'all 0.15s ease',
                background:
                  activeTab === 'general'
                    ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 55%, #b45309 100%)'
                    : 'linear-gradient(180deg, #0c3973 0%, #062147 100%)',
                color: activeTab === 'general' ? '#1e1202' : '#ffffff',
                border:
                  activeTab === 'general'
                    ? '2px solid #fef08a'
                    : '1.5px solid #2b7de0',
                boxShadow:
                  activeTab === 'general'
                    ? '0 0 16px rgba(250, 204, 21, 0.55), inset 0 1px 0 rgba(255,255,255,0.75)'
                    : 'inset 0 1px 0 rgba(147, 197, 253, 0.25)',
              }}
            >
              العام
            </button>

            {/* TAB 2: الخاص */}
            <button
              onClick={() => setActiveTab('private')}
              style={{
                position: 'relative',
                flex: 1,
                height: '56px',
                padding: '0 10px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '23px',
                fontWeight: '900',
                whiteSpace: 'nowrap',
                textAlign: 'center',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.15s ease',
                background:
                  activeTab === 'private'
                    ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 55%, #b45309 100%)'
                    : 'linear-gradient(180deg, #0c3973 0%, #062147 100%)',
                color: activeTab === 'private' ? '#1e1202' : '#ffffff',
                border:
                  activeTab === 'private'
                    ? '2px solid #fef08a'
                    : '1.5px solid #2b7de0',
                boxShadow:
                  activeTab === 'private'
                    ? '0 0 16px rgba(250, 204, 21, 0.55), inset 0 1px 0 rgba(255,255,255,0.75)'
                    : 'inset 0 1px 0 rgba(147, 197, 253, 0.25)',
              }}
            >
              <span>الخاص</span>
              {unreadPrivateCount > 0 && activeTab !== 'private' && (
                <span
                  style={{
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '15px',
                    fontWeight: '900',
                    minWidth: '24px',
                    height: '24px',
                    padding: '0 6px',
                    borderRadius: '9999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1.5px solid #fecaca',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.5)',
                  }}
                >
                  {unreadPrivateCount > 99 ? '99+' : unreadPrivateCount}
                </span>
              )}
            </button>

            {/* TAB 3: الأصدقاء */}
            <button
              onClick={() => {
                setShowEmojiPicker(false);
                setShowActionMenu(false);
                setActiveTab('friends');
              }}
              style={{
                position: 'relative',
                flex: 1,
                height: '56px',
                padding: '0 10px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '23px',
                fontWeight: '900',
                whiteSpace: 'nowrap',
                textAlign: 'center',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.15s ease',
                background:
                  activeTab === 'friends'
                    ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 55%, #b45309 100%)'
                    : 'linear-gradient(180deg, #0c3973 0%, #062147 100%)',
                color: activeTab === 'friends' ? '#1e1202' : '#ffffff',
                border:
                  activeTab === 'friends'
                    ? '2px solid #fef08a'
                    : '1.5px solid #2b7de0',
                boxShadow:
                  activeTab === 'friends'
                    ? '0 0 16px rgba(250, 204, 21, 0.55), inset 0 1px 0 rgba(255,255,255,0.75)'
                    : 'inset 0 1px 0 rgba(147, 197, 253, 0.25)',
              }}
            >
              <span>الأصدقاء</span>
              {friendRequests.length > 0 && (
                <span
                  style={{
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '15px',
                    fontWeight: '900',
                    minWidth: '24px',
                    height: '24px',
                    padding: '0 6px',
                    borderRadius: '9999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1.5px solid #fecaca',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.5)',
                  }}
                >
                  {friendRequests.length > 99 ? '99+' : friendRequests.length}
                </span>
              )}
            </button>

          </div>

          {/* Close / Return to Harbor Button (Far Left) */}
          <button
            onClick={onClose}
            title="إغلاق والعودة للميناء"
            style={{
              width: '58px',
              height: '56px',
              borderRadius: '10px',
              background: 'linear-gradient(180deg, #0a2e5c 0%, #051833 100%)',
              border: '2px solid #3898ff',
              color: '#ffffff',
              fontSize: '26px',
              fontWeight: '900',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              boxShadow: '0 2px 10px rgba(0,0,0,0.45), inset 0 1px 0 rgba(147,197,253,0.3)',
            }}
          >
            ✕
          </button>
        </div>

        {/* Sub-Header Context Notification (if Private selected) */}
        {activeTab === 'private' && (
          <div
            style={{
              padding: '10px 14px',
              background: 'linear-gradient(180deg, rgba(8, 28, 58, 0.96) 0%, rgba(4, 18, 38, 0.98) 100%)',
              borderRadius: '12px',
              border: '1.5px solid #2b8be6',
              marginBottom: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              flexShrink: 0,
            }}
          >
            {/* Top row: Active partner indicator + Captain changer */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '23px', color: '#bae6fd', fontWeight: '800' }}>💬 الدردشة مع:</span>
                {selectedWhisperTarget ? (
                  <span style={{ fontSize: '25px', fontWeight: '900', color: '#fde047', background: 'rgba(234, 179, 8, 0.25)', padding: '4px 16px', borderRadius: '10px', border: '1.5px solid #ca8a04', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
                    @{selectedWhisperTarget.name}
                  </span>
                ) : (
                  <span style={{ fontSize: '20px', color: '#94a3b8' }}>لا توجد محادثة محددة</span>
                )}
              </div>

              {/* Quick Dropdown for picking a new or other captain */}
              {validWhisperTargets.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <select
                    value={selectedWhisperTarget?.uid || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        const t = targetMap.get(val);
                        setSelectedWhisperPlayerId(val);
                        try {
                          localStorage.setItem('last_private_chat_uid', val);
                          if (t?.name) localStorage.setItem('last_private_chat_name', t.name);
                        } catch {}
                      }
                    }}
                    style={{
                      background: '#051b36',
                      color: '#fde047',
                      border: '2px solid #2b8be6',
                      borderRadius: '10px',
                      padding: '8px 16px',
                      fontFamily: 'inherit',
                      fontSize: '20px',
                      fontWeight: '800',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="">+ محادثة مع قبطان آخر...</option>
                    {validWhisperTargets.map(p => (
                      <option key={p.uid} value={p.uid}>
                        @{p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Quick Conversation Switcher Chips if multiple partners exist */}
            {recentConversationPartners.length > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  overflowX: 'auto',
                  paddingBottom: '2px',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                <span style={{ fontSize: '14px', color: '#7dd3fc', fontWeight: 'bold', flexShrink: 0 }}>
                  المحادثات الأخيرة:
                </span>
                {recentConversationPartners.map((peer) => {
                  const isActive = selectedWhisperTarget?.uid === peer.uid;
                  return (
                    <button
                      key={peer.uid}
                      type="button"
                      onClick={() => {
                        setSelectedWhisperPlayerId(peer.uid);
                        try {
                          localStorage.setItem('last_private_chat_uid', peer.uid);
                          localStorage.setItem('last_private_chat_name', peer.name);
                        } catch {}
                      }}
                      style={{
                        background: isActive
                          ? 'linear-gradient(180deg, #ca8a04 0%, #854d0e 100%)'
                          : 'rgba(15, 35, 65, 0.9)',
                        color: isActive ? '#ffffff' : '#93c5fd',
                        border: isActive ? '1.5px solid #fef08a' : '1px solid #1e4976',
                        borderRadius: '9999px',
                        padding: '3px 12px',
                        fontSize: '15px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      @{peer.name} {isActive ? '✓' : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================== FRIENDS TAB CONTENT (الأصدقاء) ===================== */}
        {activeTab === 'friends' ? (
          <div
            style={{
              flex: '1 1 0%',
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'none',
              touchAction: 'pan-y',
              padding: '4px 4px 14px 4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {/* Incoming Friend Requests Section */}
            {friendRequests.length > 0 && (
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(161, 98, 7, 0.26) 0%, rgba(113, 63, 18, 0.22) 100%)',
                  border: '2px solid #eab308',
                  borderRadius: '14px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '22px', fontWeight: '900', color: '#fde047' }}>
                  🤝 طلبات الصداقة الواردة ({friendRequests.length})
                </div>
                {friendRequests.map((req, rIdx) => {
                  const rawAv = String(req.senderAvatar || '').trim();
                  const isImgAv =
                    rawAv.startsWith('data:image') ||
                    rawAv.startsWith('/assets/') ||
                    rawAv.startsWith('http://') ||
                    rawAv.startsWith('https://');
                  return (
                    <div
                      key={req.id || req.senderId || rIdx}
                      style={{
                        background: 'linear-gradient(180deg, rgba(10, 34, 68, 0.96) 0%, rgba(5, 20, 44, 0.98) 100%)',
                        border: '1.5px solid #38bdf8',
                        borderRadius: '12px',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '50%',
                            border: '2px solid #facc15',
                            background: '#03152e',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            flexShrink: 0,
                            fontSize: '28px',
                          }}
                        >
                          {isImgAv ? (
                            <img
                              src={rawAv}
                              alt={req.senderName}
                              referrerPolicy="no-referrer"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span>{rawAv || '⚓'}</span>
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '21px', fontWeight: '900', color: '#38bdf8' }}>
                            @{req.senderName}
                          </div>
                          <div style={{ fontSize: '16px', fontWeight: '700', color: '#cbd5e1' }}>
                            يريد إضافتك إلى قائمة الأصدقاء
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => void onAcceptFriendRequest?.(req)}
                          style={{
                            background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                            border: '1.5px solid #86efac',
                            color: '#ffffff',
                            borderRadius: '10px',
                            padding: '8px 16px',
                            fontSize: '18px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          قبول ✅
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeclineFriendRequest?.(req)}
                          style={{
                            background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
                            border: '1.5px solid #fca5a5',
                            color: '#ffffff',
                            borderRadius: '10px',
                            padding: '8px 16px',
                            fontSize: '18px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          رفض ❌
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Real Friends Header */}
            <div
              style={{
                padding: '10px 14px',
                background: 'rgba(10, 38, 74, 0.9)',
                borderRadius: '10px',
                border: '1.5px solid #2b8be6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '21px',
                fontWeight: '900',
                color: '#fde047',
              }}
            >
              <span>👥 أصدقائي ({realFriendPlayers.length})</span>
            </div>

            {realFriendPlayers.length === 0 ? (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#cbd5e1',
                  gap: '12px',
                  textAlign: 'center',
                  padding: '24px 16px',
                }}
              >
                <Users style={{ width: '62px', height: '62px', color: '#38bdf8', opacity: 0.75 }} />
                <p style={{ margin: 0, fontSize: '26px', fontWeight: '900', color: '#ffffff' }}>
                  لا يوجد أصدقاء مضافون بعد
                </p>
                <p style={{ margin: 0, fontSize: '20px', color: '#cbd5e1', fontWeight: '700', lineHeight: 1.5 }}>
                  اضغط على «إضافة صديق» من بطاقة أي قبطان لإضافته إلى قائمة أصدقائك ومراسلته مباشرة.
                </p>
              </div>
            ) : (
              realFriendPlayers.map((friendPlayer, fIdx) => {
                const details = getPlayerDetails(friendPlayer.canonicalUid, friendPlayer.resolvedName);
                const rawAv = String(friendPlayer.avatar || '').trim();
                const isImgAv =
                  rawAv.startsWith('data:image') ||
                  rawAv.startsWith('/assets/') ||
                  rawAv.startsWith('http://') ||
                  rawAv.startsWith('https://');
                return (
                  <div
                    key={friendPlayer.canonicalUid || fIdx}
                    style={{
                      background: 'linear-gradient(180deg, rgba(10, 34, 68, 0.96) 0%, rgba(5, 20, 44, 0.98) 100%)',
                      border: '1.5px solid #2367b5',
                      borderRadius: '14px',
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.4)',
                    }}
                  >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '84px',
                          height: '84px',
                          borderRadius: '50%',
                          border: '3px solid #38bdf8',
                          background: '#031728',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                          flexShrink: 0,
                          fontSize: '38px',
                        }}
                      >
                        {isImgAv ? (
                          <img
                            src={rawAv}
                            alt={friendPlayer.resolvedName}
                            referrerPolicy="no-referrer"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <span>{rawAv || '⚓'}</span>
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '27px', fontWeight: '900', color: '#ffffff', textShadow: '0 2px 4px rgba(0,0,0,0.8)' }}>
                            @{friendPlayer.resolvedName}
                          </span>
                          {details.level !== null && details.level !== undefined && (
                            <span
                              style={{
                                background: '#0b3366',
                                border: '1.5px solid #38bdf8',
                                borderRadius: '9999px',
                                padding: '3px 12px',
                                fontSize: '18px',
                                fontWeight: '900',
                                color: '#fde047',
                              }}
                            >
                              مستوى {details.level}
                            </span>
                          )}
                        </div>
                        {friendPlayer.tribeName && (
                          <div style={{ fontSize: '19px', fontWeight: '800', color: '#7dd3fc', marginTop: '4px' }}>
                            🏴‍☠️ القبيلة: {friendPlayer.tribeName}
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWhisperPlayerId(friendPlayer.canonicalUid);
                          setActiveTab('private');
                        }}
                        style={{
                          background: 'linear-gradient(180deg, #8b5cf6 0%, #6d28d9 100%)',
                          border: '2px solid #c4b5fd',
                          color: '#ffffff',
                          borderRadius: '12px',
                          padding: '10px 18px',
                          fontSize: '21px',
                          fontWeight: '900',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          boxShadow: '0 4px 12px rgba(109, 40, 217, 0.4)',
                        }}
                      >
                        💬 رسالة خاصة
                      </button>
                      {onVisitFriendHarbor && (
                        <button
                          type="button"
                          onClick={() => onVisitFriendHarbor(friendPlayer)}
                          style={{
                            background: 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)',
                            border: '2px solid #7dd3fc',
                            color: '#ffffff',
                            borderRadius: '12px',
                            padding: '10px 18px',
                            fontSize: '21px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            boxShadow: '0 4px 12px rgba(3, 105, 161, 0.4)',
                          }}
                        >
                          ⚓ زيارة الميناء
                        </button>
                      )}
                      {onRemoveFriend && (
                        confirmRemoveUid === friendPlayer.canonicalUid ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={async () => {
                                setConfirmRemoveUid(null);
                                await onRemoveFriend(friendPlayer);
                              }}
                              style={{
                                background: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
                                border: '2px solid #f87171',
                                color: '#ffffff',
                                borderRadius: '12px',
                                padding: '10px 16px',
                                fontSize: '19px',
                                fontWeight: '900',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                              }}
                              title="تأكيد إزالة الصديق"
                            >
                              تأكيد الإزالة ⚠️
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveUid(null)}
                              style={{
                                background: 'rgba(51, 65, 85, 0.9)',
                                border: '2px solid #94a3b8',
                                color: '#e2e8f0',
                                borderRadius: '12px',
                                padding: '10px 16px',
                                fontSize: '19px',
                                fontWeight: '900',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                              }}
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(friendPlayer.canonicalUid)}
                            style={{
                              background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
                              border: '2px solid #fca5a5',
                              color: '#ffffff',
                              borderRadius: '12px',
                              padding: '10px 18px',
                              fontSize: '21px',
                              fontWeight: '900',
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                              boxShadow: '0 4px 12px rgba(185, 28, 28, 0.4)',
                            }}
                          >
                            ❌ إزالة صديق
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
        /* ===================== MESSAGES SCROLL STREAM ===================== */
        <div
          ref={chatScrollRef}
          style={{
            flex: '1 1 0%',
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'none',
            touchAction: 'pan-y',
            paddingRight: '2px',
            paddingLeft: '2px',
            paddingBottom: '10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
          }}
        >
          {filteredMessages.length === 0 ? (
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#cbd5e1',
                gap: '12px',
              }}
            >
              <MessageCircle style={{ width: '62px', height: '62px', color: '#38bdf8', opacity: 0.7 }} />
              <p style={{ margin: 0, fontSize: '27px', fontWeight: '900', color: '#ffffff' }}>
                {activeTab === 'private'
                  ? 'لا توجد محادثات خاصة بعد'
                  : 'لا توجد رسائل'}
              </p>
              <p style={{ margin: 0, fontSize: '21px', color: '#cbd5e1', fontWeight: '700' }}>
                {activeTab === 'private'
                  ? selectedWhisperTarget
                    ? `لا توجد رسائل سابقة مع @${selectedWhisperTarget.name} — اكتب رسالتك في الأسفل لبدء المحادثة مباشرة!`
                    : 'اختر لاعباً من الأعلى لبدء محادثة خاصة.'
                  : 'اكتب رسالتك في الأسفل وكن أول من يبدأ الحديث!'}
              </p>
            </div>
          ) : (
            filteredMessages.map((msg, idx) => {
              const details = getPlayerDetails(msg.userId, msg.sender, msg.level, msg.vip);
              const isMe = Boolean(msg.isMe || (currentUid && (msg.userId === currentUid || msg.senderId === currentUid)));
              const avatarSrc = getAvatarForMessage(msg, idx);
              const isSpecialAnnouncement =
                msg.channel === 'broadcast' ||
                msg.sender.includes('القوات') ||
                msg.sender.includes('نظام') ||
                msg.sender.includes('رسالة التحدي') ||
                msg.sender.includes('التحدي');
              const isGoldCard = isSpecialAnnouncement || isMe;

              return (
                <div
                  key={msg.id || idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    width: '100%',
                    direction: 'ltr', // Avatar on Left, Right-aligned RTL content on Right
                    background: msg.status === 'failed'
                      ? 'linear-gradient(180deg, rgba(84, 16, 24, 0.96) 0%, rgba(44, 8, 14, 0.98) 100%)'
                      : isGoldCard
                      ? 'linear-gradient(180deg, rgba(16, 46, 84, 0.96) 0%, rgba(8, 26, 52, 0.98) 100%)'
                      : 'linear-gradient(180deg, rgba(10, 34, 68, 0.96) 0%, rgba(5, 20, 44, 0.98) 100%)',
                    border: msg.status === 'failed'
                      ? '1.8px solid #ef4444'
                      : isGoldCard
                      ? '1.8px solid #eab308'
                      : '1.5px solid #2367b5',
                    borderRadius: '14px',
                    padding: '8px 16px 8px 10px',
                    boxShadow: isGoldCard
                      ? '0 2px 12px rgba(0, 0, 0, 0.45), inset 0 0 12px rgba(234, 179, 8, 0.14)'
                      : '0 2px 10px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(147, 197, 253, 0.1)',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* Circular Avatar on Left + Bottom Overlapping Level Badge */}
                  <div
                    style={{
                      position: 'relative',
                      width: '72px',
                      height: '72px',
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        width: '72px',
                        height: '72px',
                        borderRadius: '50%',
                        border: isGoldCard ? '2.5px solid #facc15' : '2.5px solid #38bdf8',
                        overflow: 'hidden',
                        background: '#031728',
                        boxShadow: isGoldCard
                          ? '0 0 10px rgba(250, 204, 21, 0.5)'
                          : '0 0 10px rgba(56, 189, 248, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <img
                        src={avatarSrc}
                        alt={msg.sender}
                        referrerPolicy="no-referrer"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                    </div>

                    {/* Level Badge Pill at Bottom Center (only when real level is known) */}
                    {details.level !== null && details.level !== undefined && (
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '-4px',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          minWidth: '32px',
                          height: '24px',
                          padding: '0 7px',
                          background: 'linear-gradient(180deg, #0b3366 0%, #04152e 100%)',
                          border: isGoldCard ? '1.5px solid #facc15' : '1.5px solid #38bdf8',
                          borderRadius: '9999px',
                          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.75)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 2,
                        }}
                        title={`المستوى ${details.level}`}
                      >
                        <span
                          style={{
                            fontSize: '16px',
                            fontWeight: '900',
                            color: '#ffffff',
                            lineHeight: 1,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {details.level}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Right-Aligned Message Column (Sender Name + VIP, Body, Timestamp) */}
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      direction: 'rtl',
                      textAlign: 'right',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px',
                    }}
                  >
                    {/* Sender Name + VIP Badge */}
                    {msg.sender && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '23px',
                            fontWeight: '900',
                            color: (isGoldCard || details.isVip) ? '#facc15' : '#f8fafc',
                            textShadow: '0 1px 2px rgba(0, 0, 0, 0.75)',
                          }}
                        >
                          {msg.sender}
                        </span>

                        {(details.isVip || isSpecialAnnouncement) && (
                          <span
                            style={{
                              background: 'linear-gradient(180deg, #fde047 0%, #d97706 100%)',
                              color: '#1e1002',
                              fontSize: '15px',
                              fontWeight: '900',
                              padding: '2px 8px',
                              borderRadius: '5px',
                              lineHeight: 1.2,
                              border: '1px solid #fef08a',
                              boxShadow: '0 1px 4px rgba(0,0,0,0.45)',
                            }}
                          >
                            VIP
                          </span>
                        )}

                        {activeTab === 'private' && isMe && msg.recipientName && (
                          <span
                            style={{
                              fontSize: '16px',
                              fontWeight: '800',
                              color: '#7dd3fc',
                              background: 'rgba(14, 116, 144, 0.35)',
                              border: '1px solid rgba(56, 189, 248, 0.45)',
                              borderRadius: '6px',
                              padding: '1px 8px',
                            }}
                          >
                            إلى @{msg.recipientName}
                          </span>
                        )}

                        {activeTab === 'private' && !isMe && (msg.senderId || msg.userId) && (
                          <button
                            type="button"
                            onClick={() => {
                              const peer = normalizeUid(msg.senderId || msg.userId);
                              const peerName = String(msg.sender || '').trim();
                              if (peer) {
                                setSelectedWhisperPlayerId(peer);
                                try {
                                  localStorage.setItem('last_private_chat_uid', peer);
                                  if (peerName) localStorage.setItem('last_private_chat_name', peerName);
                                } catch {}
                                showToast?.(`تم توجيه الرد إلى @${peerName || 'القبطان'}`);
                              }
                            }}
                            style={{
                              background: 'linear-gradient(180deg, #7c3aed 0%, #5b21b6 100%)',
                              border: '1px solid #c4b5fd',
                              color: '#ffffff',
                              fontSize: '15px',
                              fontWeight: '900',
                              padding: '2px 10px',
                              borderRadius: '7px',
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                            }}
                          >
                            رد 💬
                          </button>
                        )}
                      </div>
                    )}

                    {/* Message Body Text */}
                    <div
                      style={{
                        fontSize: '25px',
                        fontWeight: '700',
                        color: '#ffffff',
                        lineHeight: '1.45',
                        wordBreak: 'break-word',
                        textAlign: 'right',
                        whiteSpace: 'pre-line',
                        textShadow: '0 1px 2px rgba(0, 0, 0, 0.7)',
                      }}
                    >
                      {msg.text}
                    </div>

                    {/* Right-aligned Timestamp in Arabic-Indic numerals + delivery status */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-start',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap',
                        marginTop: '1px',
                      }}
                    >
                      {msg.time && (
                        <span
                          style={{
                            fontSize: '17px',
                            color: '#cbd5e1',
                            fontWeight: '700',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {toArabicDigits(msg.time)}
                        </span>
                      )}
                      {msg.status === 'pending' && (
                        <span style={{ fontSize: '14px', color: '#fde047', fontWeight: '700' }}>
                          ⏳ جاري الإرسال...
                        </span>
                      )}
                      {msg.status === 'failed' && (
                        <span style={{ fontSize: '14px', color: '#fca5a5', fontWeight: '800' }}>
                          ⚠️ {msg.errorMsg || 'تعذر حفظ الرسالة في السيرفر'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        )}

        {/* ===================== EMOJI PICKER POPUP ===================== */}
        {showEmojiPicker && (
          <div
            style={{
              position: 'absolute',
              bottom: '126px',
              left: '14px',
              right: '14px',
              zIndex: 30,
              background: 'rgba(5, 22, 46, 0.98)',
              border: '2px solid #2b8be6',
              borderRadius: '16px',
              padding: '14px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.85)',
              backdropFilter: 'blur(10px)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '8px',
                borderBottom: '1px solid rgba(56, 189, 248, 0.3)',
                marginBottom: '10px',
                fontSize: '21px',
                fontWeight: '900',
                color: '#7dd3fc',
              }}
            >
              <span>رموز وتعبيرات ملوك الأعماق:</span>
              <button
                onClick={() => setShowEmojiPicker(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  fontSize: '22px',
                  fontWeight: 'bold',
                }}
              >
                ✕
              </button>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 1fr)',
                gap: '8px',
              }}
            >
              {quickEmojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    setChatInput(chatInput + emoji);
                    setShowEmojiPicker(false);
                  }}
                  style={{
                    background: 'rgba(14, 42, 78, 0.8)',
                    border: '1.5px solid rgba(56, 189, 248, 0.35)',
                    borderRadius: '10px',
                    height: '52px',
                    fontSize: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ===================== QUICK ACTIONS POPUP (Megaphone + Settings) ===================== */}
        {showActionMenu && (
          <div
            style={{
              position: 'absolute',
              bottom: '132px',
              left: '14px',
              zIndex: 35,
              background: 'linear-gradient(180deg, #0b2d59 0%, #051733 100%)',
              border: '2px solid #2b8be6',
              borderRadius: '14px',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              minWidth: '260px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.85)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                setShowMegaphoneModal(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 16px',
                borderRadius: '10px',
                background: 'rgba(14, 46, 86, 0.9)',
                border: '1.5px solid rgba(250, 204, 21, 0.55)',
                color: '#fde047',
                fontFamily: 'inherit',
                fontSize: '20px',
                fontWeight: '800',
                cursor: 'pointer',
                textAlign: 'right',
              }}
            >
              <Megaphone style={{ width: '24px', height: '24px', color: '#facc15', flexShrink: 0 }} />
              <span>بوق الإعلانات العالمي</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                setShowSettingsModal(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 16px',
                borderRadius: '10px',
                background: 'rgba(14, 46, 86, 0.9)',
                border: '1.5px solid rgba(56, 189, 248, 0.5)',
                color: '#ffffff',
                fontFamily: 'inherit',
                fontSize: '20px',
                fontWeight: '800',
                cursor: 'pointer',
                textAlign: 'right',
              }}
            >
              <Settings style={{ width: '24px', height: '24px', color: '#38bdf8', flexShrink: 0 }} />
              <span>إعدادات الشات والحظر</span>
            </button>
          </div>
        )}

        {/* ===================== BOTTOM DOCK BAR (Left: Emoji + Gift/Actions | Center: Input | Right: Golden Send) ===================== */}
        {activeTab !== 'friends' && (
        <div
          style={{
            marginTop: '6px',
            padding: '8px',
            paddingBottom: 'max(8px, env(safe-area-inset-bottom, 8px))',
            background: 'linear-gradient(180deg, #072248 0%, #04142c 100%)',
            border: '2px solid #2b8be6',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'stretch',
            gap: '8px',
            flexShrink: 0,
            position: 'relative',
            zIndex: 10,
            direction: 'ltr', // Left column (2 stacked buttons), Center (Input), Right (Golden Send)
            boxShadow: 'inset 0 0 18px rgba(43, 139, 230, 0.25), 0 4px 16px rgba(0,0,0,0.6)',
          }}
        >
          {/* Left Column: Stacked Emoji (top) + Gift/Broadcast/Settings (bottom) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                setShowEmojiPicker(!showEmojiPicker);
              }}
              title="إضافة رمز تعبيري"
              style={{
                width: '56px',
                height: '48px',
                borderRadius: '10px',
                background: 'linear-gradient(180deg, #0e3d78 0%, #062146 100%)',
                border: '1.5px solid #2b8be6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: 'inset 0 1px 0 rgba(147,197,253,0.25)',
              }}
            >
              <Smile style={{ width: '28px', height: '28px', color: '#facc15' }} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowEmojiPicker(false);
                setShowActionMenu(!showActionMenu);
              }}
              title="بوق الإعلانات وإعدادات الشات"
              style={{
                width: '56px',
                height: '48px',
                borderRadius: '10px',
                background: 'linear-gradient(180deg, #0e3d78 0%, #062146 100%)',
                border: '1.5px solid #2b8be6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: 'inset 0 1px 0 rgba(147,197,253,0.25)',
              }}
            >
              <Gift style={{ width: '26px', height: '26px', color: '#facc15' }} />
            </button>
          </div>

          {/* Center Input + Right Golden Send Form */}
          <form
            id="chat-form"
            onSubmit={handleFormSubmit}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              alignItems: 'stretch',
              gap: '8px',
            }}
          >
            <input
              ref={chatInputRef}
              type="text"
              enterKeyHint="send"
              placeholder={
                activeTab === 'private'
                  ? selectedWhisperTarget
                    ? `رسالة خاصة إلى @${selectedWhisperTarget.name}...`
                    : 'اكتب رسالتك الخاصة هنا...'
                  : 'اكتب رسالتك هنا ...'
              }
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onFocus={() => {
                setShowEmojiPicker(false);
                setShowActionMenu(false);
                setIsInputFocused(true);
                syncViewportMetrics();
                setTimeout(() => {
                  if (chatScrollRef.current) {
                    chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
                  }
                  chatInputRef.current?.scrollIntoView({ block: 'nearest' });
                }, 120);
              }}
              onBlur={() => {
                setIsInputFocused(false);
                setFallbackKeyboardLift(false);
              }}
              dir="rtl"
              style={{
                flex: 1,
                minWidth: 0,
                height: '102px',
                background: 'linear-gradient(180deg, #041730 0%, #031024 100%)',
                border: isInputFocused ? '2px solid #38bdf8' : '1.5px solid #2574c7',
                borderRadius: '10px',
                padding: '0 22px',
                color: '#ffffff',
                fontFamily: "'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif",
                fontSize: '28px',
                lineHeight: '1.4',
                fontWeight: '700',
                outline: 'none',
                boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6)',
                boxSizing: 'border-box',
                userSelect: 'text',
                WebkitUserSelect: 'text',
              }}
            />

            {/* Right: Tall Golden Send Button with Black Paper Airplane */}
            <button
              type="submit"
              disabled={!chatInput.trim()}
              title="إرسال"
              style={{
                width: '76px',
                height: '102px',
                borderRadius: '12px',
                background: 'linear-gradient(180deg, #fde047 0%, #eab308 55%, #b45309 100%)',
                border: '2px solid #fef08a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: chatInput.trim() ? 'pointer' : 'not-allowed',
                opacity: chatInput.trim() ? 1 : 0.85,
                flexShrink: 0,
                boxShadow: '0 0 14px rgba(250, 204, 21, 0.45), inset 0 1px 0 rgba(255,255,255,0.65)',
                transition: 'all 0.15s ease',
              }}
            >
              <Send
                style={{
                  width: '34px',
                  height: '34px',
                  color: '#0f172a',
                  transform: 'rotate(-45deg)',
                }}
              />
            </button>
          </form>
        </div>
        )}
      </div>

      {/* ===================== MODAL: MEGAPHONE BROADCAST ===================== */}
      {showMegaphoneModal && (
        <div
          onClick={() => setShowMegaphoneModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '540px',
              background: 'linear-gradient(180deg, #0f2b48 0%, #081728 100%)',
              border: '2px solid #facc15',
              borderRadius: '18px',
              padding: '24px',
              boxShadow: '0 10px 40px rgba(0,0,0,0.8), 0 0 20px rgba(250, 204, 21, 0.3)',
              color: '#f8fafc',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '14px',
                borderBottom: '1px solid rgba(250, 204, 21, 0.3)',
                marginBottom: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Megaphone style={{ width: '28px', height: '28px', color: '#facc15' }} />
                <h3 style={{ margin: 0, fontSize: '25px', fontWeight: '900', color: '#fef08a' }}>
                  بوق الإعلانات العالمي
                </h3>
              </div>
              <button
                onClick={() => setShowMegaphoneModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  fontSize: '24px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '20px', color: '#e2e8f0', lineHeight: '1.6', margin: '0 0 16px 0', fontWeight: '600' }}>
              أطلق نداءً مدوياً لجميع القراصنة والبحارة في ملوك الأعماق بلون ذهبي مميز!
            </p>

            <form onSubmit={handleBroadcastMegaphone}>
              <textarea
                placeholder="اكتب إعلانك العام هنا..."
                value={megaphoneText}
                onChange={(e) => setMegaphoneText(e.target.value)}
                rows={3}
                style={{
                  width: '100%',
                  background: 'rgba(5, 16, 28, 0.92)',
                  border: '1.5px solid rgba(250, 204, 21, 0.5)',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  color: '#ffffff',
                  fontFamily: 'inherit',
                  fontSize: '23px',
                  fontWeight: '700',
                  outline: 'none',
                  boxSizing: 'border-box',
                  resize: 'none',
                  marginBottom: '16px',
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowMegaphoneModal(false)}
                  style={{
                    background: '#1e293b',
                    color: '#e2e8f0',
                    border: '1px solid #475569',
                    borderRadius: '10px',
                    padding: '10px 22px',
                    fontFamily: 'inherit',
                    fontSize: '20px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={!megaphoneText.trim()}
                  style={{
                    background: 'linear-gradient(135deg, #facc15 0%, #ca8a04 100%)',
                    color: '#0f172a',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '10px 24px',
                    fontFamily: 'inherit',
                    fontSize: '20px',
                    fontWeight: '900',
                    cursor: megaphoneText.trim() ? 'pointer' : 'not-allowed',
                    opacity: megaphoneText.trim() ? 1 : 0.5,
                  }}
                >
                  📢 إطلاق الإعلان
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: SETTINGS & BLOCKS ===================== */}
      {showSettingsModal && (
        <div
          onClick={() => setShowSettingsModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '540px',
              background: 'linear-gradient(180deg, #0d253f 0%, #061322 100%)',
              border: '2px solid rgba(56, 189, 248, 0.55)',
              borderRadius: '18px',
              padding: '24px',
              boxShadow: '0 10px 40px rgba(0,0,0,0.85)',
              color: '#f8fafc',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '14px',
                borderBottom: '1px solid rgba(56, 189, 248, 0.3)',
                marginBottom: '18px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Settings style={{ width: '28px', height: '28px', color: '#38bdf8' }} />
                <h3 style={{ margin: 0, fontSize: '25px', fontWeight: '900', color: '#ffffff' }}>
                  إعدادات الشات والخصوصية
                </h3>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  fontSize: '24px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>

            {/* Sound Toggle */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 16px',
                background: 'rgba(15, 38, 64, 0.75)',
                borderRadius: '12px',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                marginBottom: '18px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {internalMuted ? (
                  <VolumeX style={{ width: '26px', height: '26px', color: '#f87171' }} />
                ) : (
                  <Volume2 style={{ width: '26px', height: '26px', color: '#38bdf8' }} />
                )}
                <div>
                  <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#ffffff' }}>أصوات إشعارات الشات</div>
                  <div style={{ fontSize: '17px', color: '#cbd5e1' }}>
                    {internalMuted ? 'الصوت مكتوم حالياً' : 'الصوت مفعل للرسائل الواردة'}
                  </div>
                </div>
              </div>

              <button
                onClick={handleToggleMute}
                style={{
                  background: internalMuted
                    ? '#ef4444'
                    : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '9px 18px',
                  fontFamily: 'inherit',
                  fontSize: '18px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                {internalMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
              </button>
            </div>

            {/* Block Players Section */}
            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '19px', fontWeight: 'bold', color: '#e2e8f0', marginBottom: '8px' }}>
                🚫 حظر لاعب مزعج:
              </label>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="اكتب اسم اللاعب لحظر رسائله..."
                  value={userToBlock}
                  onChange={(e) => setUserToBlock(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'rgba(5, 16, 28, 0.92)',
                    border: '1.5px solid #475569',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: '21px',
                    fontWeight: '700',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleBlockUser(userToBlock)}
                  style={{
                    background: '#dc2626',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '10px 22px',
                    fontFamily: 'inherit',
                    fontSize: '19px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  حظر
                </button>
              </div>
            </div>

            {/* Blocked List */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#cbd5e1', marginBottom: '8px' }}>
                قائمة المحظورين ({blockedUsers.length}):
              </div>
              {blockedUsers.length === 0 ? (
                <div style={{ fontSize: '17px', color: '#94a3b8' }}>لا يوجد أي لاعب محظور حالياً.</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxHeight: '110px', overflowY: 'auto' }}>
                  {blockedUsers.map((name) => (
                    <div
                      key={name}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'rgba(239, 68, 68, 0.18)',
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        borderRadius: '8px',
                        padding: '6px 12px',
                        fontSize: '18px',
                      }}
                    >
                      <span>{name}</span>
                      <button
                        onClick={() => handleUnblockUser(name)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#f87171',
                          cursor: 'pointer',
                          padding: 0,
                          fontSize: '17px',
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Report Player Action */}
            <div
              style={{
                paddingTop: '14px',
                borderTop: '1px solid rgba(56, 189, 248, 0.25)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setShowSettingsModal(false);
                  setShowReportModal(true);
                }}
                style={{
                  background: 'transparent',
                  border: '1.5px solid #f59e0b',
                  color: '#facc15',
                  borderRadius: '10px',
                  padding: '9px 16px',
                  fontFamily: 'inherit',
                  fontSize: '18px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                }}
              >
                <ShieldAlert style={{ width: '20px', height: '20px' }} />
                <span>الإبلاغ عن إساءة أو شتائم</span>
              </button>

              <button
                onClick={() => setShowSettingsModal(false)}
                style={{
                  background: '#0284c7',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '9px 22px',
                  fontFamily: 'inherit',
                  fontSize: '19px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: REPORT PLAYER ===================== */}
      {showReportModal && (
        <div
          onClick={() => setShowReportModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              background: 'linear-gradient(180deg, #1f1118 0%, #10080d 100%)',
              border: '2px solid #ef4444',
              borderRadius: '18px',
              padding: '24px',
              boxShadow: '0 10px 40px rgba(0,0,0,0.9)',
              color: '#f8fafc',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '14px',
                borderBottom: '1px solid rgba(239, 68, 68, 0.35)',
                marginBottom: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ShieldAlert style={{ width: '28px', height: '28px', color: '#ef4444' }} />
                <h3 style={{ margin: 0, fontSize: '25px', fontWeight: '900', color: '#f87171' }}>
                  إبلاغ عن مخالفة
                </h3>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  fontSize: '24px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitReport}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '19px', fontWeight: 'bold', marginBottom: '6px' }}>
                  اسم اللاعب المخالف:
                </label>
                <input
                  type="text"
                  placeholder="اكتب اسم اللاعب..."
                  value={reportTarget}
                  onChange={(e) => setReportTarget(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#180d12',
                    border: '1.5px solid #7f1d1d',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: '21px',
                    fontWeight: '700',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '19px', fontWeight: 'bold', marginBottom: '6px' }}>
                  سبب البلاغ:
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#180d12',
                    border: '1.5px solid #7f1d1d',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: '20px',
                    fontWeight: '700',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="شتائم وألفاظ نابية">شتائم وألفاظ نابية</option>
                  <option value="سباب وإساءة شخصية">سباب وإساءة شخصية</option>
                  <option value="تهديد أو ابتزاز">تهديد أو ابتزاز</option>
                  <option value="احتيال ونصب">احتيال ونصب</option>
                  <option value="إزعاج وتكرار (سبام)">إزعاج وتكرار (سبام)</option>
                </select>
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '19px', fontWeight: 'bold', marginBottom: '6px' }}>
                  تفاصيل إضافية:
                </label>
                <textarea
                  placeholder="صف المخالفة باختصار..."
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  rows={2}
                  style={{
                    width: '100%',
                    background: '#180d12',
                    border: '1.5px solid #7f1d1d',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: '21px',
                    fontWeight: '700',
                    outline: 'none',
                    boxSizing: 'border-box',
                    resize: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  style={{
                    background: '#29141c',
                    color: '#e2e8f0',
                    border: '1px solid #4a1d2d',
                    borderRadius: '10px',
                    padding: '10px 22px',
                    fontFamily: 'inherit',
                    fontSize: '19px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={reportSuccess}
                  style={{
                    background: '#ef4444',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '10px 24px',
                    fontFamily: 'inherit',
                    fontSize: '19px',
                    fontWeight: '900',
                    cursor: 'pointer',
                  }}
                >
                  {reportSuccess ? 'جاري الإرسال...' : 'إرسال البلاغ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatView;
