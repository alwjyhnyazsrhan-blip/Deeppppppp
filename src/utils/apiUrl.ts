/**
 * Resolves backend API URLs cleanly across both Web (relative `/api/*`)
 * and Capacitor Mobile builds (cloud server via `VITE_API_URL`).
 */
const sanitizeApiBaseUrl = (raw?: string): string => {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
};

const API_BASE_URL = sanitizeApiBaseUrl(
  typeof import.meta !== 'undefined' ? (import.meta.env?.VITE_API_URL as string | undefined) : ''
);

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!API_BASE_URL) {
    return normalizedPath;
  }
  return `${API_BASE_URL}${normalizedPath}`;
}
