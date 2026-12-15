const DISALLOWED_DEFAULT_USERNAMES = new Set([
  'سياف_البحار',
  'سياف البحار',
  'قبطان_البحار',
  'قبطان البحار',
  'قبطان_الأعماق',
  'قبطان الأعماق',
  'قبطان_الاعماق',
  'قبطان الاعماق',
  'قبطان_مجهول',
  'قبطان مجهول',
  'قبطان_معادٍ',
  'قبطان معادٍ',
  'قبطان معادي',
  'قبطان آخر',
  'قبطان_آخر',
  'قبطان',
  'القبطان',
  'لاعب',
  'اللاعب',
  'مجهول',
]);

export function isDisallowedDefaultUsername(name?: string | null): boolean {
  const cleaned = (name || '').trim();
  if (!cleaned) return true;
  if (DISALLOWED_DEFAULT_USERNAMES.has(cleaned)) return true;
  if (/^(لاعب|قبطان)_[0-9a-zA-Z]+$/.test(cleaned)) return true;
  return false;
}

export function resolveRealUsername(
  ...candidates: Array<string | null | undefined>
): string {
  for (const candidate of candidates) {
    const trimmed = (candidate || '').trim();
    if (trimmed && !isDisallowedDefaultUsername(trimmed)) {
      return trimmed;
    }
  }
  return '';
}

export function extractEmailUsername(email?: string | null): string {
  const cleaned = (email || '').trim().toLowerCase();
  if (!cleaned || !cleaned.includes('@')) return '';
  return cleaned.split('@')[0].trim();
}
