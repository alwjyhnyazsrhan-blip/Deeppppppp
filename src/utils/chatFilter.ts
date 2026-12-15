/**
 * Utility to identify automated attack, raid, bomb, and steal messages
 * so they are never sent or displayed in player chat.
 */
export const isAttackChatMessage = (
  senderOrMsg?: string | { sender?: string; userName?: string; text?: string; message?: string },
  textInput?: string
): boolean => {
  let sender = '';
  let text = '';

  if (typeof senderOrMsg === 'object' && senderOrMsg !== null) {
    sender = String(senderOrMsg.sender || senderOrMsg.userName || '');
    text = String(senderOrMsg.text || senderOrMsg.message || '');
  } else {
    sender = String(senderOrMsg || '');
    text = String(textInput || '');
  }

  const s = sender.toLowerCase().trim();
  const t = text.toLowerCase().trim();

  // Attack senders
  const attackSenders = [
    'القوات الصاروخية',
    'رسالة التفجير',
    'قنبلة الموت الأسود',
    'السارق',
    'وحش القبيلة',
    'هجوم',
    'غارة',
    'قصف',
  ];

  if (attackSenders.some((as) => s.includes(as.toLowerCase()))) {
    return true;
  }

  // Attack content keywords
  const attackKeywords = [
    'صاروخ صغير',
    'صاروخ متوسط',
    'صاروخ كبير',
    'قصف القبطان',
    'أطلق القبطان',
    'رسالة التفجير',
    'رسالة تفجير موجهة',
    'قنبلة الموت الأسود',
    'عملية التسلل وسرقة السمك',
    'استولى القبطان',
    'من أسطول القبطان',
    'هاجم وحش القبيلة',
    'غارة بحرية',
    'هجوم بحري',
    'ودمر خلفية الميناء',
    'لتدمير الميناء',
    'طاقة جميع سفنه',
    'طاقة كل سفينة',
  ];

  return attackKeywords.some((kw) => t.includes(kw.toLowerCase()));
};

/**
 * Utility to identify tribe chat messages so they never appear in General Chat.
 */
export const isTribeChatMessage = (
  senderOrMsg?: string | { sender?: string; userName?: string; channel?: string },
  channelInput?: string
): boolean => {
  let sender = '';
  let channel = String(channelInput || '');

  if (typeof senderOrMsg === 'object' && senderOrMsg !== null) {
    sender = String(senderOrMsg.sender || senderOrMsg.userName || '');
    if (!channel && senderOrMsg.channel) {
      channel = String(senderOrMsg.channel);
    }
  } else {
    sender = String(senderOrMsg || '');
  }

  const ch = channel.trim().toLowerCase();
  if (ch === 'tribe' || ch.startsWith('tribe_')) {
    return true;
  }

  const s = sender.trim();
  if (/^قبيلة\s*\[/.test(s)) {
    return true;
  }

  return false;
};

/**
 * Utility to identify automated game-event notifications (friend support,
 * repair assistance, gifts, alliance/tribe events, broadcasts, system notices)
 * so General Chat strictly shows only messages typed and sent by players.
 */
export const isAutomatedSystemChatMessage = (
  senderOrMsg?: string | { sender?: string; userName?: string; text?: string; message?: string },
  textInput?: string
): boolean => {
  let sender = '';
  let text = '';

  if (typeof senderOrMsg === 'object' && senderOrMsg !== null) {
    sender = String(senderOrMsg.sender || senderOrMsg.userName || '');
    text = String(senderOrMsg.text || senderOrMsg.message || '');
  } else {
    sender = String(senderOrMsg || '');
    text = String(textInput || '');
  }

  const s = sender.toLowerCase().trim();
  const t = text.toLowerCase().trim();

  const automatedSenders = [
    'مساعد الصيانة',
    'مساعدة الصيانة',
    'طاقم الصيانة',
    'الصيانة الأسطورية',
    'الصيانة الاسطورية',
    'دعم الأصدقاء',
    'دعم الاصدقاء',
    'دعم الحلفاء',
    'هدية الصداقة',
    'هدايا الأصدقاء',
    'هدايا الاصدقاء',
    'هدية الميناء',
    'إشعار التحالفات',
    'اشعار التحالفات',
    'إشعار القبائل',
    'اشعار القبائل',
    'إشعار القبيلة',
    'اشعار القبيلة',
    'نظام القبيلة',
    'إدارة القبيلة',
    'ادارة القبيلة',
    'إشعار الميناء',
    'اشعار الميناء',
    'إعلان نصر',
    'اعلان نصر',
    'رسالة التحدي',
    'رسالة عالمية',
    'بث عام',
    'broadcast',
    'النظام',
    'نظام',
    'الإدارة',
    'الادارة',
    'system',
  ];

  if (automatedSenders.some((as) => s.includes(as.toLowerCase()))) {
    return true;
  }

  const automatedTextPatterns = [
    'أرسل القبطان الشهم',
    'ارسل القبطان الشهم',
    'طاقم صيانة أسطورياً',
    'طاقم صيانة اسطوريا',
    'طاقم صيانة مجهزاً',
    'طاقم صيانة مجهزا',
    'طاقم صيانة',
    'وقاموا بصيانة وإصلاح كامل أسطول',
    'بصيانة وإصلاح كامل أسطول',
    'وقاموا بصيانة هيكل سفينة',
    'بصيانة هيكل سفينة',
    'بنسبة 100% بنجاح',
    'هدية صيد قيمة',
    'تحتوي على 500 ذهب',
    'هدية الصداقة',
    'أرسل القبطان الحليف',
    'دعماً ومؤناً بحرية',
    'قام بترميم سفنك',
    'قام بصيانة سفنك',
    'قام بإصلاح أسطول',
    'بتأسيس تحالف جديد باسم',
    'إلى التحالف [',
    'وافق شيخ القبيلة @',
    'الدعوة وانضم إلى قبيلة',
    'تبرع القبطان @',
    'أسس القبطان @',
    'لصالح قبيلة [',
    'تم طرد [',
    'تم ترقية [',
    'إلى قائد القبيلة',
    '[رسالة عالمية]',
    'القبطان مباغتاً يعلن:',
  ];

  return automatedTextPatterns.some((kw) => t.includes(kw.toLowerCase()));
};

/**
 * Returns true for any message that must never be sent to or displayed in General Chat
 * (attacks, raids, tribe channel messages, and all automated system/support/repair/gift notices).
 */
export const shouldHideFromGeneralChat = (
  senderOrMsg?: string | { sender?: string; userName?: string; text?: string; message?: string; channel?: string },
  textInput?: string,
  channelInput?: string
): boolean => {
  if (typeof senderOrMsg === 'object' && senderOrMsg !== null) {
    return (
      isAttackChatMessage(senderOrMsg) ||
      isTribeChatMessage(senderOrMsg, channelInput) ||
      isAutomatedSystemChatMessage(senderOrMsg)
    );
  }
  return (
    isAttackChatMessage(senderOrMsg, textInput) ||
    isTribeChatMessage(senderOrMsg, channelInput) ||
    isAutomatedSystemChatMessage(senderOrMsg, textInput)
  );
};

/**
 * Builds a deterministic Supabase `chats.channel` identifier for a private 1-to-1
 * conversation between two real authenticated player UIDs.
 */
export const buildPrivateChannel = (uidA: string, uidB: string): string => {
  const a = String(uidA || '').trim();
  const b = String(uidB || '').trim();
  if (!a || !b || a === b) return '';
  const [first, second] = [a, b].sort();
  return `dm_${first}__${second}`;
};

/**
 * Parses a `dm_<uidA>__<uidB>` channel string into its two participant UIDs.
 * Returns null if the channel is not a valid private DM channel.
 */
export const parsePrivateChannel = (channel?: string | null): [string, string] | null => {
  if (!channel || typeof channel !== 'string' || !channel.startsWith('dm_')) return null;
  const body = channel.slice(3);
  const parts = body.split('__');
  if (parts.length !== 2) return null;
  const [uidA, uidB] = parts;
  if (!uidA || !uidB || uidA === uidB) return null;
  return [uidA, uidB];
};


