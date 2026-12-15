import { useEffect, useState } from 'react';

const spriteCache = new Map<string, Promise<string>>();

/**
 * Removes solid white backgrounds and enclosed upper background gaps from
 * generated character artwork using an edge-seeded flood fill + safe interior
 * pocket cleanup, while preserving white sea-foam and facial details.
 */
export function removeWhiteBackground(src: string): Promise<string> {
  const existing = spriteCache.get(src);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(src);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const total = w * h;
        const bgMask = new Uint8Array(total);

        const isNearWhiteBg = (idx4: number) => {
          const r = data[idx4];
          const g = data[idx4 + 1];
          const b = data[idx4 + 2];
          const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
          return r >= 230 && g >= 230 && b >= 230 && (max - min) <= 28;
        };

        const isPureNeutralWhite = (idx4: number) => {
          const r = data[idx4];
          const g = data[idx4 + 1];
          const b = data[idx4 + 2];
          const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
          return r >= 245 && g >= 245 && b >= 245 && (max - min) <= 10;
        };

        // 1. Edge-seeded BFS flood fill for all outer background pixels
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const seedIfBg = (x: number, y: number) => {
          const p = y * w + x;
          if (bgMask[p] === 0 && isNearWhiteBg(p * 4)) {
            bgMask[p] = 1;
            queue[tail++] = p;
          }
        };

        for (let x = 0; x < w; x++) {
          seedIfBg(x, 0);
          seedIfBg(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          seedIfBg(0, y);
          seedIfBg(w - 1, y);
        }

        while (head < tail) {
          const p = queue[head++];
          const x = p % w;
          const y = (p - x) / w;

          if (x > 0) {
            const n = p - 1;
            if (bgMask[n] === 0 && isNearWhiteBg(n * 4)) {
              bgMask[n] = 1;
              queue[tail++] = n;
            }
          }
          if (x + 1 < w) {
            const n = p + 1;
            if (bgMask[n] === 0 && isNearWhiteBg(n * 4)) {
              bgMask[n] = 1;
              queue[tail++] = n;
            }
          }
          if (y > 0) {
            const n = p - w;
            if (bgMask[n] === 0 && isNearWhiteBg(n * 4)) {
              bgMask[n] = 1;
              queue[tail++] = n;
            }
          }
          if (y + 1 < h) {
            const n = p + w;
            if (bgMask[n] === 0 && isNearWhiteBg(n * 4)) {
              bgMask[n] = 1;
              queue[tail++] = n;
            }
          }
        }

        // 2. Clean enclosed white gaps between arms, fins, and tentacle curls (above lower sea foam)
        const foamCutoffY = Math.floor(h * 0.76);
        const headMinX = Math.floor(w * 0.46);
        const headMaxX = Math.floor(w * 0.66);
        const headMinY = Math.floor(h * 0.14);
        const headMaxY = Math.floor(h * 0.34);
        const visited = new Uint8Array(total);

        for (let y = 1; y < foamCutoffY; y++) {
          for (let x = 1; x < w - 1; x++) {
            const start = y * w + x;
            if (bgMask[start] !== 0 || visited[start] !== 0) continue;
            if (!isPureNeutralWhite(start * 4)) continue;

            // Flood-fill this enclosed white pocket
            const pocket: number[] = [start];
            visited[start] = 1;
            let pHead = 0;
            let insideHeadRegion = false;

            while (pHead < pocket.length) {
              const cur = pocket[pHead++];
              const cx = cur % w;
              const cy = (cur - cx) / w;
              if (cx >= headMinX && cx <= headMaxX && cy >= headMinY && cy <= headMaxY) {
                insideHeadRegion = true;
              }

              const neighbors = [
                cx > 0 ? cur - 1 : -1,
                cx + 1 < w ? cur + 1 : -1,
                cy > 0 ? cur - w : -1,
                cy + 1 < foamCutoffY ? cur + w : -1,
              ];
              for (let i = 0; i < 4; i++) {
                const nb = neighbors[i];
                if (nb >= 0 && bgMask[nb] === 0 && visited[nb] === 0 && isPureNeutralWhite(nb * 4)) {
                  visited[nb] = 1;
                  pocket.push(nb);
                }
              }
            }

            // Preserve tiny highlights on face/teeth/eyes; strip larger background loops
            if (!insideHeadRegion || pocket.length >= 90) {
              for (let i = 0; i < pocket.length; i++) {
                bgMask[pocket[i]] = 1;
              }
            }
          }
        }

        // 3. Apply transparency + 1px soft anti-aliased edge feathering
        for (let p = 0; p < total; p++) {
          if (bgMask[p] === 1) {
            data[p * 4 + 3] = 0;
            continue;
          }

          const x = p % w;
          const y = (p - x) / w;
          const touchesBg =
            (x > 0 && bgMask[p - 1] === 1) ||
            (x + 1 < w && bgMask[p + 1] === 1) ||
            (y > 0 && bgMask[p - w] === 1) ||
            (y + 1 < h && bgMask[p + w] === 1);

          if (touchesBg) {
            const idx4 = p * 4;
            const lum = (data[idx4] + data[idx4 + 1] + data[idx4 + 2]) / 3;
            if (lum > 185) {
              data[idx4 + 3] = Math.max(0, Math.min(255, Math.round((245 - lum) * 3.5)));
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  });

  spriteCache.set(src, promise);
  return promise;
}

export function useCutoutSpriteUrl(src: string): string {
  const [cutoutUrl, setCutoutUrl] = useState<string>(src);

  useEffect(() => {
    let active = true;
    removeWhiteBackground(src).then((result) => {
      if (active) setCutoutUrl(result);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return cutoutUrl;
}

const monsterCutoutCache = new Map<string, Promise<string>>();

/**
 * Extracts the Deep Sea Monster character from the full portrait screenshot by
 * cropping out the top phone status bar/UI icon and lower water reflection,
 * flood-filling the smooth dusk sky, distant violet hills, and enclosed
 * arm/tentacle pockets, feathering edge pixels, and trimming to a tight frame.
 */
export function removeDarkSkyAndCropMonster(src: string): Promise<string> {
  const existing = monsterCutoutCache.get(src);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(src);
          return;
        }

        // Crop out top mobile status bar / UI button and bottom reflection
        const yStart = Math.floor(h * 0.295);
        const yEnd = Math.floor(h * 0.772);
        const cropH = Math.max(1, yEnd - yStart);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = cropH;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, yStart, w, cropH, 0, 0, w, cropH);
        const imageData = ctx.getImageData(0, 0, w, cropH);
        const data = imageData.data;
        const total = w * cropH;
        const bgMask = new Uint8Array(total);

        const isSkyOrDuskBg = (x: number, cy: number): boolean => {
          const i = (cy * w + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const yNorm = (cy + yStart) / h;

          // Preserve bright white/cyan sea foam, face highlights, and bright armor
          if (g >= 108 && r + g + b > 370) return false;
          if (r >= 170 && r + g + b > 415) return false;
          // Preserve warm skin tones, golden armor spikes, and red wristbands
          if (r > b + 5) return false;
          if (r > g + 35 && r > 90 && b < 110) return false;
          // Preserve glowing electric blue/cyan armor & tentacle highlights
          if (g - r >= 34 && b >= 115) return false;
          if (g >= 100 && b >= 165 && g > r + 20) return false;

          // Smooth indigo-to-violet sunset sky
          if (yNorm < 0.57) {
            if (b >= 115 && b <= 188 && g >= 40 && g <= 104 && r >= 20 && r <= 162 && g - r < 34) {
              return true;
            }
          }
          // Distant purple shoreline hills & calm dusk water
          if (yNorm >= 0.46) {
            if (r >= g - 6 && b - g >= 45 && b >= 65 && b <= 185 && g <= 102 && r <= 162) {
              return true;
            }
            if (yNorm >= 0.67 && r <= 55 && g <= 60 && b >= (yNorm >= 0.72 ? 35 : 55) && b <= 135 && g - r <= 25) {
              return true;
            }
          }
          return false;
        };

        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const trySeed = (x: number, cy: number) => {
          const p = cy * w + x;
          if (bgMask[p] === 0 && isSkyOrDuskBg(x, cy)) {
            bgMask[p] = 1;
            queue[tail++] = p;
          }
        };

        // 1. Seed top sky border, upper-left border above tentacles, full right border, and bottom-right calm water
        for (let x = 0; x < w; x++) trySeed(x, 0);
        for (let cy = 0; cy < cropH; cy++) {
          const yNorm = (cy + yStart) / h;
          if (yNorm < 0.59) {
            trySeed(0, cy);
            trySeed(1, cy);
          }
          trySeed(w - 1, cy);
          trySeed(w - 2, cy);
        }
        for (let x = Math.floor(w * 0.82); x < w; x++) {
          trySeed(x, cropH - 1);
        }

        const colorDist = (p1: number, p2: number) => {
          const i1 = p1 * 4;
          const i2 = p2 * 4;
          return (
            Math.abs(data[i1] - data[i2]) +
            Math.abs(data[i1 + 1] - data[i2 + 1]) +
            Math.abs(data[i1 + 2] - data[i2 + 2])
          );
        };

        while (head < tail) {
          const p = queue[head++];
          const x = p % w;
          const cy = (p - x) / w;
          const nbs = [
            x > 0 ? p - 1 : -1,
            x + 1 < w ? p + 1 : -1,
            cy > 0 ? p - w : -1,
            cy + 1 < cropH ? p + w : -1,
          ];

          for (let i = 0; i < 4; i++) {
            const np = nbs[i];
            if (np < 0 || bgMask[np] !== 0) continue;
            const nx = np % w;
            const ncy = (np - nx) / w;
            if (isSkyOrDuskBg(nx, ncy)) {
              bgMask[np] = 1;
              queue[tail++] = np;
            } else {
              const ni = np * 4;
              const r = data[ni];
              const g = data[ni + 1];
              const b = data[ni + 2];
              if (
                colorDist(p, np) <= 16 &&
                g - r < 28 &&
                b >= 65 &&
                b <= 185 &&
                g <= 104 &&
                r <= 162 &&
                (ncy + yStart) / h < 0.72
              ) {
                bgMask[np] = 1;
                queue[tail++] = np;
              }
            }
          }
        }

        // 2. Clean enclosed sunset/hill loops between arms, torso, and tentacle curls
        const pocketMinY = Math.max(0, Math.floor(h * 0.47) - yStart);
        const pocketMaxY = Math.min(cropH, Math.floor(h * 0.65) - yStart);
        const pocketVisited = new Uint8Array(total);

        for (let cy = pocketMinY; cy < pocketMaxY; cy++) {
          for (let x = Math.floor(w * 0.08); x < Math.floor(w * 0.82); x++) {
            if (x > w * 0.36 && x < w * 0.60) continue; // Keep central chest/neck untouched
            const start = cy * w + x;
            if (bgMask[start] !== 0 || pocketVisited[start] !== 0 || !isSkyOrDuskBg(x, cy)) continue;

            const pocket: number[] = [start];
            pocketVisited[start] = 1;
            let ph = 0;
            while (ph < pocket.length && pocket.length < 15000) {
              const cur = pocket[ph++];
              const cx = cur % w;
              const ccy = (cur - cx) / w;
              const nbs = [
                cx > 0 ? cur - 1 : -1,
                cx + 1 < w ? cur + 1 : -1,
                ccy > 0 ? cur - w : -1,
                ccy + 1 < cropH ? cur + w : -1,
              ];
              for (let i = 0; i < 4; i++) {
                const nb = nbs[i];
                if (nb >= 0 && bgMask[nb] === 0 && pocketVisited[nb] === 0) {
                  const nbx = nb % w;
                  const nbcy = (nb - nbx) / w;
                  if (isSkyOrDuskBg(nbx, nbcy)) {
                    pocketVisited[nb] = 1;
                    pocket.push(nb);
                  }
                }
              }
            }

            if (pocket.length >= 100) {
              for (let i = 0; i < pocket.length; i++) {
                bgMask[pocket[i]] = 1;
              }
            }
          }
        }

        // 3. Apply transparency, 1px dusk-halo edge feathering, bottom wave fade, and compute tight bounding box
        let minX = w;
        let maxX = -1;
        let minY = cropH;
        let maxY = -1;
        const bottomFadeStart = cropH - 22;

        for (let p = 0; p < total; p++) {
          const i4 = p * 4;
          if (bgMask[p] === 1) {
            data[i4 + 3] = 0;
            continue;
          }

          const x = p % w;
          const cy = (p - x) / w;
          const touchesBg =
            (x > 0 && bgMask[p - 1] === 1) ||
            (x + 1 < w && bgMask[p + 1] === 1) ||
            (cy > 0 && bgMask[p - w] === 1) ||
            (cy + 1 < cropH && bgMask[p + w] === 1);

          let alpha = 255;
          if (touchesBg) {
            const r = data[i4];
            const g = data[i4 + 1];
            const b = data[i4 + 2];
            // Soften residual violet/indigo sky fringe pixels on the silhouette boundary
            if (b > g + 35 && g < 115 && r < 165) {
              alpha = 115;
            } else {
              alpha = 215;
            }
          }

          if (cy >= bottomFadeStart) {
            const fadeRatio = Math.max(0, (cropH - 1 - cy) / 22);
            alpha = Math.round(alpha * fadeRatio);
          }

          data[i4 + 3] = alpha;
          if (alpha > 16) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;
          }
        }

        ctx.putImageData(imageData, 0, 0);

        if (maxX <= minX || maxY <= minY) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        const pad = 4;
        const trimX = Math.max(0, minX - pad);
        const trimY = Math.max(0, minY - pad);
        const trimW = Math.min(w - trimX, maxX - minX + 1 + pad * 2);
        const trimH = Math.min(cropH - trimY, maxY - minY + 1 + pad * 2);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = trimW;
        outCanvas.height = trimH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }
        outCtx.drawImage(canvas, trimX, trimY, trimW, trimH, 0, 0, trimW, trimH);
        resolve(outCanvas.toDataURL('image/png'));
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  });

  monsterCutoutCache.set(src, promise);
  return promise;
}

export function useMonsterCutoutUrl(src: string): string {
  const [cutoutUrl, setCutoutUrl] = useState<string>(src);

  useEffect(() => {
    let active = true;
    removeDarkSkyAndCropMonster(src).then((result) => {
      if (active) setCutoutUrl(result);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return cutoutUrl;
}

export interface TribeMonsterRig {
  fullUrl: string;
  tentaclesUrl: string;
  torsoHeadUrl: string;
  leftArmUrl: string;
  rightArmUrl: string;
}

const monsterRigCache = new Map<string, Promise<TribeMonsterRig | null>>();

/**
 * Splits the cleaned Tribe Monster cutout into 4 overlapping, soft-feathered
 * anatomical layers (lower tentacles, central torso+head, left arm, right arm)
 * sharing the exact same frame dimensions so each limb can pivot and flex
 * organically during idle breathing, coiling windup, and claw pounce strikes.
 */
export function segmentTribeMonsterRig(src: string): Promise<TribeMonsterRig | null> {
  const existing = monsterRigCache.get(src);
  if (existing) return existing;

  const promise = removeDarkSkyAndCropMonster(src)
    .then(
      (cutoutUrl) =>
        new Promise<TribeMonsterRig | null>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.referrerPolicy = 'no-referrer';

          img.onload = () => {
            try {
              const w = img.naturalWidth || img.width;
              const h = img.naturalHeight || img.height;
              if (!w || !h) {
                resolve(null);
                return;
              }

              const baseCanvas = document.createElement('canvas');
              baseCanvas.width = w;
              baseCanvas.height = h;
              const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
              if (!baseCtx) {
                resolve(null);
                return;
              }
              baseCtx.drawImage(img, 0, 0, w, h);
              const srcPixels = baseCtx.getImageData(0, 0, w, h).data;

              const smoothstep = (edge0: number, edge1: number, val: number): number => {
                if (edge0 === edge1) return val >= edge1 ? 1 : 0;
                const t = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0)));
                return t * t * (3 - 2 * t);
              };

              const buildLayer = (weightFn: (nx: number, ny: number) => number): string => {
                const layerCanvas = document.createElement('canvas');
                layerCanvas.width = w;
                layerCanvas.height = h;
                const layerCtx = layerCanvas.getContext('2d');
                if (!layerCtx) return cutoutUrl;
                const outImg = layerCtx.createImageData(w, h);
                const dst = outImg.data;
                for (let y = 0; y < h; y++) {
                  const ny = y / h;
                  const rowOff = y * w;
                  for (let x = 0; x < w; x++) {
                    const i4 = (rowOff + x) * 4;
                    const srcAlpha = srcPixels[i4 + 3];
                    if (srcAlpha === 0) continue;
                    const wFactor = weightFn(x / w, ny);
                    if (wFactor <= 0.01) continue;
                    dst[i4] = srcPixels[i4];
                    dst[i4 + 1] = srcPixels[i4 + 1];
                    dst[i4 + 2] = srcPixels[i4 + 2];
                    dst[i4 + 3] = Math.round(srcAlpha * Math.min(1, wFactor));
                  }
                }
                layerCtx.putImageData(outImg, 0, 0);
                return layerCanvas.toDataURL('image/png');
              };

              // Waistline curves slightly higher on the outer tentacle curls than at center belt
              const waistLineY = (nx: number): number => {
                const distFromCenter = Math.abs(nx - 0.5);
                return distFromCenter > 0.24 ? 0.55 : 0.61;
              };

              // 1. Lower tentacles + sea foam skirt
              const tentaclesUrl = buildLayer((nx, ny) => {
                const cutY = waistLineY(nx);
                return smoothstep(cutY - 0.055, cutY + 0.035, ny);
              });

              // 2. Central head + chest + armored abs (above waist, between shoulders)
              const torsoHeadUrl = buildLayer((nx, ny) => {
                const cutY = waistLineY(nx);
                const aboveWaist = 1 - smoothstep(cutY - 0.025, cutY + 0.05, ny);
                const leftShoulder = smoothstep(0.32, 0.39, nx);
                const rightShoulder = 1 - smoothstep(0.60, 0.67, nx);
                return aboveWaist * leftShoulder * rightShoulder;
              });

              // 3. Left arm + left shoulder dorsal fin + red wristband + fist
              const leftArmUrl = buildLayer((nx, ny) => {
                const cutY = waistLineY(nx);
                const aboveWaist = 1 - smoothstep(cutY - 0.025, cutY + 0.045, ny);
                const armMask = 1 - smoothstep(0.32, 0.40, nx);
                return aboveWaist * armMask;
              });

              // 4. Right arm + right shoulder dorsal fin + red wristband + fist
              const rightArmUrl = buildLayer((nx, ny) => {
                const cutY = waistLineY(nx);
                const aboveWaist = 1 - smoothstep(cutY - 0.025, cutY + 0.045, ny);
                const armMask = smoothstep(0.59, 0.67, nx);
                return aboveWaist * armMask;
              });

              resolve({
                fullUrl: cutoutUrl,
                tentaclesUrl,
                torsoHeadUrl,
                leftArmUrl,
                rightArmUrl,
              });
            } catch {
              resolve(null);
            }
          };

          img.onerror = () => resolve(null);
          img.src = cutoutUrl;
        })
    )
    .catch(() => null);

  monsterRigCache.set(src, promise);
  return promise;
}

export function useTribeMonsterRig(src: string): TribeMonsterRig | null {
  const [rig, setRig] = useState<TribeMonsterRig | null>(null);

  useEffect(() => {
    let active = true;
    segmentTribeMonsterRig(src).then((result) => {
      if (active) setRig(result);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return rig;
}

const backdropCropCache = new Map<string, Promise<string>>();

/**
 * Crops out top mobile status bar / corner UI button from uploaded portrait
 * harbor backdrops while preserving the clean twilight sky, mountains, and sea.
 */
export function cropHarborBackdrop(src: string, topCropRatio = 0.175): Promise<string> {
  const cacheKey = `${src}::${topCropRatio}`;
  const existing = backdropCropCache.get(cacheKey);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(src);
          return;
        }
        const yStart = Math.max(0, Math.min(h - 1, Math.floor(h * topCropRatio)));
        const cropH = Math.max(1, h - yStart);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = cropH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, yStart, w, cropH, 0, 0, w, cropH);
        resolve(canvas.toDataURL('image/jpeg', 0.94));
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  });

  backdropCropCache.set(cacheKey, promise);
  return promise;
}

export function useCleanBackdropUrl(src: string, topCropRatio = 0.175): string {
  const [cleanUrl, setCleanUrl] = useState<string>(src);

  useEffect(() => {
    let active = true;
    cropHarborBackdrop(src, topCropRatio).then((result) => {
      if (active) setCleanUrl(result);
    });
    return () => {
      active = false;
    };
  }, [src, topCropRatio]);

  return cleanUrl;
}
