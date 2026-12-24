import { LOVE_CONFIG } from '../config/loveConfig';

export interface PortraitField {
  width: number;
  height: number;
  aspect: number;
  /** High-contrast luminance (0..1) sculpted for pure typography portrait rendering */
  luminance: Float32Array;
  /** Sobel sketch contour edge strength (0..1) for crisp eyes, smile, nose pin, hand, hair */
  edges: Float32Array;
  /** Smooth 2.5D relief depth map (0..1) */
  depth: Float32Array;
  /** Soft outer dark vignette mask (0..1) */
  vignette: Float32Array;
  sampleLuminance: (u: number, v: number) => number;
  sampleEdge: (u: number, v: number) => number;
  sampleDepth: (u: number, v: number) => number;
  sampleVignette: (u: number, v: number) => number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function createFallbackSource(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#08060c';
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.04, w * 0.5, h * 0.44, w * 0.50);
  g.addColorStop(0, '#f5f5f5');
  g.addColorStop(0.45, '#999999');
  g.addColorStop(0.75, '#303030');
  g.addColorStop(1, '#08060c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return c;
}

/**
 * Analyzes Palak's uploaded photograph purely as internal reference data to compute
 * luminance, shadows, contours, edges, and 2.5D depth relief.
 * Never displays the raw photograph in the final typography portrait.
 */
export async function analyzePortrait(): Promise<PortraitField> {
  const W = 540;
  const H = 855;
  const aspect = W / H;

  let sourceCanvas: HTMLCanvasElement;
  try {
    const img = await loadImage(LOVE_CONFIG.photoUrl);
    sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = W;
    sourceCanvas.height = H;
    const sctx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;

    // Frame the full portrait width (no stickers on this photo) while gently trimming only the
    // very bottom edge (720x1281 -> 720x1140) to match 540x855 cleanly and preserve all hair & face.
    const cropX = 0;
    const cropY = 0;
    const cropW = img.naturalWidth;
    const cropH = img.naturalHeight * 0.89;

    const srcAspect = cropW / cropH;
    const dstAspect = W / H;
    let dx = 0;
    let dy = 0;
    let dw = W;
    let dh = H;
    if (srcAspect > dstAspect) {
      dw = H * srcAspect;
      dx = (W - dw) * 0.5;
    } else {
      dh = W / srcAspect;
      dy = (H - dh) * 0.15;
    }
    sctx.fillStyle = '#08060c';
    sctx.fillRect(0, 0, W, H);
    sctx.drawImage(img, cropX, cropY, cropW, cropH, dx, dy, dw, dh);
  } catch {
    sourceCanvas = createFallbackSource(W, H);
  }

  const sctx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const data = sctx.getImageData(0, 0, W, H).data;

  const rawLum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    rawLum[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
  }

  // Fast separable box blur for unsharp detail enhancement
  const blurTmp = new Float32Array(W * H);
  const blurLocal = new Float32Array(W * H);
  const r1 = 3;
  for (let y = 0; y < H; y++) {
    let acc = 0;
    const row = y * W;
    for (let x = -r1; x <= r1; x++) acc += rawLum[row + Math.max(0, Math.min(W - 1, x))];
    for (let x = 0; x < W; x++) {
      blurTmp[row + x] = acc / (r1 * 2 + 1);
      acc += rawLum[row + Math.min(W - 1, x + r1 + 1)] - rawLum[row + Math.max(0, x - r1)];
    }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r1; y <= r1; y++) acc += blurTmp[Math.max(0, Math.min(H - 1, y)) * W + x];
    for (let y = 0; y < H; y++) {
      blurLocal[y * W + x] = acc / (r1 * 2 + 1);
      acc += blurTmp[Math.min(H - 1, y + r1 + 1) * W + x] - blurTmp[Math.max(0, y - r1) * W + x];
    }
  }

  // Wider separable blur for smooth 2.5D facial depth relief
  const depthTmp = new Float32Array(W * H);
  const depthBlur = new Float32Array(W * H);
  const r2 = 14;
  for (let y = 0; y < H; y++) {
    let acc = 0;
    const row = y * W;
    for (let x = -r2; x <= r2; x++) acc += blurLocal[row + Math.max(0, Math.min(W - 1, x))];
    for (let x = 0; x < W; x++) {
      depthTmp[row + x] = acc / (r2 * 2 + 1);
      acc += blurLocal[row + Math.min(W - 1, x + r2 + 1)] - blurLocal[row + Math.max(0, x - r2)];
    }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r2; y <= r2; y++) acc += depthTmp[Math.max(0, Math.min(H - 1, y)) * W + x];
    for (let y = 0; y < H; y++) {
      depthBlur[y * W + x] = acc / (r2 * 2 + 1);
      acc += depthTmp[Math.min(H - 1, y + r2 + 1) * W + x] - depthTmp[Math.max(0, y - r2) * W + x];
    }
  }

  const luminance = new Float32Array(W * H);
  const edges = new Float32Array(W * H);
  const depth = new Float32Array(W * H);
  const vignette = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const ny = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const nx = x / (W - 1);
      const i = y * W + x;

      // Crisp local contrast boost so eyes, eyelashes, smile, nose pin, hand & hair read unmistakably
      const detail = rawLum[i] - blurLocal[i];
      let lum = Math.max(0, Math.min(1, rawLum[i] + detail * 1.75));
      // Gentle contrast curve that deepens hazy shadows while keeping luminous skin highlights crisp
      lum = Math.pow(lum, 1.28);
      const sCurve = lum * lum * (3 - 2 * lum);
      luminance[i] = Math.max(0, Math.min(1, sCurve * 0.96 + lum * 0.12));

      // Sobel edge detector for crisp contours
      const xm = Math.max(0, x - 1);
      const xp = Math.min(W - 1, x + 1);
      const ym = Math.max(0, y - 1);
      const yp = Math.min(H - 1, y + 1);
      const gx =
        -rawLum[ym * W + xm] - 2 * rawLum[y * W + xm] - rawLum[yp * W + xm] +
        rawLum[ym * W + xp] + 2 * rawLum[y * W + xp] + rawLum[yp * W + xp];
      const gy =
        -rawLum[ym * W + xm] - 2 * rawLum[ym * W + x] - rawLum[ym * W + xp] +
        rawLum[yp * W + xm] + 2 * rawLum[yp * W + x] + rawLum[yp * W + xp];
      edges[i] = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.9);

      // Soft outer frame fade keeping bright upper curtain corners gentle so Palak's face glows brightest
      const dx = (nx - 0.52) / 0.54;
      const dy = (ny - 0.42) / 0.56;
      const rad = Math.sqrt(dx * dx + dy * dy);
      const vRaw = 1 - Math.max(0, Math.min(1, (rad - 0.56) / 0.50));
      const vSmooth = vRaw * vRaw * (3 - 2 * vRaw);
      const topCornerDim = Math.max(0, Math.min(1, 1 - Math.max(0, 0.22 - ny) * 2.1));
      vignette[i] = 0.22 + 0.78 * vSmooth * (0.46 + 0.54 * topCornerDim);

      // 2.5D depth dome: smooth portrait depth + subtle elliptical protrusion across face & hand
      const dome = Math.max(0, 1 - ((nx - 0.53) ** 2 / 0.25 + (ny - 0.36) ** 2 / 0.28));
      depth[i] = Math.max(0, Math.min(1, depthBlur[i] * 0.58 + dome * 0.50 + edges[i] * 0.08));
    }
  }

  const sampleArr = (arr: Float32Array, u: number, v: number) => {
    const px = Math.max(0, Math.min(W - 1, Math.round(u * (W - 1))));
    // WebGL UV v=0 is bottom, canvas y=0 is top
    const py = Math.max(0, Math.min(H - 1, Math.round((1 - v) * (H - 1))));
    return arr[py * W + px];
  };

  return {
    width: W,
    height: H,
    aspect,
    luminance,
    edges,
    depth,
    vignette,
    sampleLuminance: (u, v) => sampleArr(luminance, u, v),
    sampleEdge: (u, v) => sampleArr(edges, u, v),
    sampleDepth: (u, v) => sampleArr(depth, u, v),
    sampleVignette: (u, v) => sampleArr(vignette, u, v),
  };
}
