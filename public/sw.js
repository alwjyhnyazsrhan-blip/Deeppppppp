const CACHE_NAME = 'king-of-deep-v2';
const VIDEO_CACHE_NAME = 'king-of-deep-bg-video-v2';
const BG_VIDEO_URL = '/background_video.mp4?v=2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(VIDEO_CACHE_NAME).then((cache) =>
      cache.match(BG_VIDEO_URL).then((existing) => {
        if (existing) return;
        return fetch(BG_VIDEO_URL)
          .then((res) => {
            if (res && res.ok && res.status === 200) {
              return cache.put(BG_VIDEO_URL, res.clone());
            }
          })
          .catch(() => {});
      })
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function serveCachedVideo(request) {
  const cache = await caches.open(VIDEO_CACHE_NAME);
  let cachedResponse = await cache.match(BG_VIDEO_URL);

  if (!cachedResponse) {
    try {
      const fullRes = await fetch(BG_VIDEO_URL);
      if (fullRes && fullRes.ok && fullRes.status === 200) {
        await cache.put(BG_VIDEO_URL, fullRes.clone());
        cachedResponse = fullRes;
      }
    } catch {
      return fetch(request);
    }
  }

  if (!cachedResponse) {
    return fetch(request);
  }

  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) {
    return cachedResponse.clone();
  }

  const arrayBuffer = await cachedResponse.clone().arrayBuffer();
  const totalBytes = arrayBuffer.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(totalBytes),
        'Accept-Ranges': 'bytes',
      },
    });
  }

  const start = Math.min(Number(match[1]) || 0, Math.max(0, totalBytes - 1));
  const end = match[2] ? Math.min(Number(match[2]), totalBytes - 1) : totalBytes - 1;
  const chunk = arrayBuffer.slice(start, end + 1);

  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${totalBytes}`,
      'Content-Length': String(chunk.byteLength),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/') || event.request.mode === 'navigate') {
    return;
  }

  const reqUrl = new URL(event.request.url);
  if (reqUrl.pathname === '/background_video.mp4') {
    event.respondWith(serveCachedVideo(event.request));
    return;
  }

  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    }).catch(() => fetch(event.request))
  );
});
