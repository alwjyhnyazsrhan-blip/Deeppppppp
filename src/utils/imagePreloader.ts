// Pure in-memory session image preloader (zero localStorage / IndexedDB / game data caching)

const readyImageUrls = new Set<string>();
const inflightImagePreloads = new Map<string, Promise<void>>();

export const isImageReady = (url?: string): boolean => {
  if (!url) return false;
  return readyImageUrls.has(url);
};

export const markImageReady = (url?: string): void => {
  if (url) {
    readyImageUrls.add(url);
  }
};

export const preloadImage = (
  url?: string,
  priority: 'high' | 'auto' | 'low' = 'auto'
): Promise<void> => {
  if (!url || typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (readyImageUrls.has(url)) {
    return Promise.resolve();
  }
  const existing = inflightImagePreloads.get(url);
  if (existing) {
    return existing;
  }

  const promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    try {
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = priority;
    } catch {
      // Ignore if browser does not support fetchPriority
    }

    const finalize = () => {
      inflightImagePreloads.delete(url);
      resolve();
    };

    img.onload = () => {
      readyImageUrls.add(url);
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finalize);
      } else {
        finalize();
      }
    };

    img.onerror = () => {
      finalize();
    };

    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      readyImageUrls.add(url);
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finalize);
      } else {
        finalize();
      }
    }
  });

  inflightImagePreloads.set(url, promise);
  return promise;
};

export const preloadImageBatch = (
  urls: (string | undefined | null)[],
  concurrency = 6,
  priority: 'high' | 'auto' | 'low' = 'auto'
): void => {
  if (typeof window === 'undefined') return;

  const uniquePending: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    if (!raw || seen.has(raw) || readyImageUrls.has(raw)) continue;
    seen.add(raw);
    uniquePending.push(raw);
  }

  if (uniquePending.length === 0) return;

  let index = 0;
  const workerCount = Math.max(1, Math.min(concurrency, uniquePending.length));

  const runWorker = async () => {
    while (index < uniquePending.length) {
      const nextUrl = uniquePending[index++];
      if (nextUrl) {
        await preloadImage(nextUrl, priority);
      }
    }
  };

  for (let i = 0; i < workerCount; i++) {
    void runWorker();
  }
};
