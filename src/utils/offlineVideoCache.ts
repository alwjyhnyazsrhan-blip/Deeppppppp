/**
 * Offline-first local cache + in-memory Blob URL manager for the harbor background video.
 * Once downloaded once (~1.3MB), the full MP4 is stored in browser Cache Storage and served
 * from a local `blob:` URL in RAM so looping playback never hits the network and is completely
 * unaffected by slow, unstable, or disconnected internet.
 */

const VIDEO_CACHE_NAME = 'king-of-deep-bg-video-v2';
export const HARBOR_BG_VIDEO_URL = '/background_video.mp4?v=2';

let cachedBlobUrl: string | null = null;
let inflightPromise: Promise<string> | null = null;

async function readBlobFromCache(url: string): Promise<Blob | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(VIDEO_CACHE_NAME);
    const match = await cache.match(url);
    if (!match || !match.ok) return null;
    const blob = await match.blob();
    if (blob && blob.size > 10_000) {
      return blob;
    }
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
  return null;
}

async function writeResponseToCache(url: string, response: Response): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(VIDEO_CACHE_NAME);
    await cache.put(url, response);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

async function fetchFullVideoBlobWithRetry(url: string, maxAttempts = 4): Promise<Blob | null> {
  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;
    try {
      const response = await fetch(url, {
        method: 'GET',
        cache: 'force-cache',
        credentials: 'same-origin',
      });
      if (response.ok && response.status === 200) {
        const cloneForCache = response.clone();
        const blob = await response.blob();
        if (blob && blob.size > 10_000) {
          void writeResponseToCache(url, cloneForCache);
          return blob;
        }
      }
    } catch {
      // Retry below on weak/flaky network
    }
    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(8000, 1200 * attempt)));
    }
  }
  return null;
}

/**
 * Returns a local `blob:` URL for the harbor background video if already cached in RAM/CacheStorage,
 * or downloads it once with retry, caches it persistently, and returns the local `blob:` URL.
 * Falls back to the network URL only if Blob/Cache download completely fails.
 */
export async function getOfflineHarborVideoUrl(url = HARBOR_BG_VIDEO_URL): Promise<string> {
  if (cachedBlobUrl) return cachedBlobUrl;
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    // 1. Instant local Cache Storage hit (0 network requests, works 100% offline)
    const fromCache = await readBlobFromCache(url);
    if (fromCache) {
      cachedBlobUrl = URL.createObjectURL(fromCache);
      return cachedBlobUrl;
    }

    // 2. First-time full download into Cache Storage + RAM Blob URL
    const fetchedBlob = await fetchFullVideoBlobWithRetry(url, 4);
    if (fetchedBlob) {
      cachedBlobUrl = URL.createObjectURL(fetchedBlob);
      return cachedBlobUrl;
    }

    // 3. Fallback if offline on very first visit before cache existed
    return url;
  })().finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
}

export function getCachedHarborVideoUrlSync(): string | null {
  return cachedBlobUrl;
}
