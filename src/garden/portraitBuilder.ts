import * as THREE from 'three';
import {
  PORTRAIT_CENTER_Y,
  PORTRAIT_CENTER_Z,
  PORTRAIT_HEIGHT,
  PORTRAIT_PHOTOS,
  PORTRAIT_WIDTH,
  type PortraitPhoto,
  createSeededRandom,
  sampleHeartContour,
} from './constants';
import type { ProceduralTextures } from './textures';

export interface PortraitSystem {
  group: THREE.Group;
  hitTargets: THREE.Mesh[];
  setActiveIndex: (index: number) => void;
  getActiveIndex: () => number;
  update: (
    elapsed: number,
    timelineT: number,
    pointerWorld: THREE.Vector3,
    rippleTime: number
  ) => void;
  dispose: () => void;
}

interface PetalSampleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  isCore: Float32Array;
}

interface PortraitCard {
  index: number;
  photo: PortraitPhoto;
  group: THREE.Group;
  photoMesh: THREE.Mesh;
  photoMat: THREE.MeshBasicMaterial;
  frameMesh: THREE.Mesh;
  frameMat: THREE.ShaderMaterial;
  auraMesh: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  texture: THREE.CanvasTexture | null;
  petalSamples: PetalSampleData | null;
  curPos: THREE.Vector3;
  curRotY: number;
  curScale: number;
}

const PETAL_COUNT = 12800;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a crystal-clear, high-resolution organically feathered oval portrait
 * texture (768x960) with subtle clarity/contrast tuning so Gauri's face, eyes,
 * bindi, and smile look sharp and luminous floating in the starry sky.
 */
function buildCrispPortraitTexture(
  img: HTMLImageElement,
  photo: PortraitPhoto,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 768;
  const h = 960;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const sx = iw * photo.crop.sx;
  const sy = ih * photo.crop.sy;
  const sw = iw * photo.crop.sw;
  const sh = ih * photo.crop.sh;

  // Draw crisp cover-fitted image inside rounded oval aperture with gentle boost
  ctx.save();
  ctx.filter = 'contrast(1.06) saturate(1.08) brightness(1.03)';
  const dstAspect = w / h;
  const srcAspect = sw / sh;
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (srcAspect > dstAspect) {
    dw = h * srcAspect;
    dx = (w - dw) * 0.5;
  } else {
    dh = w / srcAspect;
    dy = (h - dh) * 0.5;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();

  // Apply velvety organic feathered oval mask so background walls melt into stars
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(1, h / w);
  const maskR = w * 0.49;
  const grad = ctx.createRadialGradient(0, -10, maskR * 0.62, 0, -4, maskR * 0.99);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.99)');
  grad.addColorStop(0.84, 'rgba(255,255,255,0.82)');
  grad.addColorStop(0.94, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, maskR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Samples high-density flower petals concentrated around the portrait's outer
 * floral halo and gracefully sprinkled with faithful colors over the portrait
 * so the face stays razor-clear while radiating living 3D petal shimmer.
 */
function samplePhotoPetals(
  img: HTMLImageElement,
  photo: PortraitPhoto,
  seed: number
): PetalSampleData {
  const sampleW = 160;
  const sampleH = 200;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d')!;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const sx = iw * photo.crop.sx;
  const sy = ih * photo.crop.sy;
  const sw = iw * photo.crop.sw;
  const sh = ih * photo.crop.sh;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  const rand = createSeededRandom(seed);
  const positions = new Float32Array(PETAL_COUNT * 3);
  const colors = new Float32Array(PETAL_COUNT * 3);
  const sizes = new Float32Array(PETAL_COUNT);
  const isCore = new Float32Array(PETAL_COUNT);

  const auraCol = new THREE.Color(photo.auraHex);
  let cursor = 0;

  // 1) Ring of lush jewel-toned framing flower petals hugging the oval portrait edge
  const ringCount = 5400;
  for (let i = 0; i < ringCount && cursor < PETAL_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 0.80 + Math.pow(rand(), 1.45) * 0.34;
    const nx = 0.5 + Math.cos(a) * 0.48 * rad;
    const ny = 0.5 + Math.sin(a) * 0.48 * rad;

    const px = Math.min(sampleW - 1, Math.max(0, Math.floor(nx * (sampleW - 1))));
    const py = Math.min(sampleH - 1, Math.max(0, Math.floor(ny * (sampleH - 1))));
    const idx = (py * sampleW + px) * 4;
    const pr = data[idx] / 255;
    const pg = data[idx + 1] / 255;
    const pb = data[idx + 2] / 255;

    // Blend photo edge tone with luminous orchid / rose / gold floral glow
    const mixPick = rand();
    let r = pr;
    let g = pg;
    let b = pb;
    if (mixPick < 0.38) {
      r = pr * 0.42 + auraCol.r * 0.58;
      g = pg * 0.42 + auraCol.g * 0.58;
      b = pb * 0.42 + auraCol.b * 0.58;
    } else if (mixPick < 0.62) {
      r = pr * 0.38 + 0.86 * 0.62;
      g = pg * 0.38 + 0.42 * 0.62;
      b = pb * 0.38 + 0.96 * 0.62;
    } else if (mixPick < 0.78) {
      r = pr * 0.35 + 1.0 * 0.65;
      g = pg * 0.35 + 0.82 * 0.65;
      b = pb * 0.35 + 0.46 * 0.65;
    }

    const tx = Math.cos(a) * (PORTRAIT_WIDTH * 0.49) * rad;
    const ty = PORTRAIT_CENTER_Y + Math.sin(a) * (PORTRAIT_HEIGHT * 0.49) * rad;
    const tz = PORTRAIT_CENTER_Z + 0.18 + (rand() - 0.5) * 1.6;

    positions[cursor * 3] = tx;
    positions[cursor * 3 + 1] = ty;
    positions[cursor * 3 + 2] = tz;
    colors[cursor * 3] = clamp01(r * 1.08);
    colors[cursor * 3 + 1] = clamp01(g * 1.08);
    colors[cursor * 3 + 2] = clamp01(b * 1.08);
    sizes[cursor] = 0.22 + rand() * 0.26;
    isCore[cursor] = 0.0;
    cursor++;
  }

  // 2) Fine delicate shimmer petals across the portrait body & edges (keeping face clear!)
  let attempts = 0;
  while (cursor < PETAL_COUNT && attempts < 140000) {
    attempts++;
    const nx = rand();
    const ny = rand();
    const ex = (nx - 0.5) / 0.47;
    const ey = (ny - 0.5) / 0.47;
    const radial = Math.hypot(ex, ey);
    if (radial > 1.06) continue;

    // Gentle airy probability in central facial oval so underlying crisp photo shines brightly
    const faceDist = Math.hypot((nx - 0.5) / 0.26, (ny - 0.36) / 0.24);
    const keepProb = faceDist < 1.0 ? 0.16 : 0.45 + radial * 0.42;
    if (rand() > keepProb) continue;

    const px = Math.floor(nx * (sampleW - 1));
    const py = Math.floor(ny * (sampleH - 1));
    const idx = (py * sampleW + px) * 4;
    const r = clamp01((data[idx] / 255) * 1.08);
    const g = clamp01((data[idx + 1] / 255) * 1.06);
    const b = clamp01((data[idx + 2] / 255) * 1.06);

    const tx = (nx - 0.5) * PORTRAIT_WIDTH;
    const ty = PORTRAIT_CENTER_Y + (0.5 - ny) * PORTRAIT_HEIGHT;
    const depth = faceDist < 1.0 ? 0.48 : 0.24 + (1 - Math.min(1, radial)) * 0.35;
    const tz = PORTRAIT_CENTER_Z + depth + (rand() - 0.5) * 0.35;

    positions[cursor * 3] = tx;
    positions[cursor * 3 + 1] = ty;
    positions[cursor * 3 + 2] = tz;
    colors[cursor * 3] = r;
    colors[cursor * 3 + 1] = g;
    colors[cursor * 3 + 2] = b;
    sizes[cursor] = faceDist < 1.0 ? 0.12 + rand() * 0.08 : 0.16 + rand() * 0.14;
    isCore[cursor] = 1.0;
    cursor++;
  }

  // Ensure any remainder fills softly around outer starry drift ring
  while (cursor < PETAL_COUNT) {
    const a = rand() * Math.PI * 2;
    const rad = 1.02 + rand() * 0.48;
    positions[cursor * 3] = Math.cos(a) * PORTRAIT_WIDTH * 0.52 * rad;
    positions[cursor * 3 + 1] = PORTRAIT_CENTER_Y + Math.sin(a) * PORTRAIT_HEIGHT * 0.5 * rad;
    positions[cursor * 3 + 2] = PORTRAIT_CENTER_Z + (rand() - 0.5) * 2.8;
    colors[cursor * 3] = clamp01(auraCol.r + 0.15);
    colors[cursor * 3 + 1] = clamp01(auraCol.g + 0.15);
    colors[cursor * 3 + 2] = clamp01(auraCol.b + 0.15);
    sizes[cursor] = 0.22 + rand() * 0.24;
    isCore[cursor] = 0.0;
    cursor++;
  }

  return { positions, colors, sizes, isCore };
}

/** Delicate glowing golden-rose petal frame shader ringing each oval portrait */
function createHaloFrameMaterial(auraHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(auraHex) },
      uOpacity: { value: 0 },
      uActive: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uActive;
      varying vec2 vUv;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        float angle = atan(centered.y, centered.x);

        // Soft glowing inner rim + twinkling scalloped floral halo
        float wave = 0.015 * sin(angle * 14.0 + uTime * 0.8) + 0.008 * cos(angle * 22.0 - uTime * 1.1);
        float ring = exp(-pow((r - (0.87 + wave)) * 18.0, 2.0));
        float softBloom = exp(-pow((r - 0.89) * 5.2, 2.0)) * 0.42;

        float shimmer = 0.82 + 0.18 * sin(angle * 8.0 + uTime * 1.6);
        vec3 col = mix(uColor, vec3(1.0, 0.94, 0.86), 0.42 + uActive * 0.25) * shimmer;
        float alpha = (ring * (0.65 + uActive * 0.35) + softBloom) * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Curved crescent layout slots for all 5 portraits simultaneously visible in the night sky:
 * Slot 0 = Center Hero Spotlight (razor-clear, large, surrounded by floating petals)
 * Slots -2, -1, +1, +2 = Dreamy tilted side medallions arcing gently around Gauri
 */
function getSlotTransform(relSlot: number): {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
} {
  switch (relSlot) {
    case 0:
      return { x: 0, y: PORTRAIT_CENTER_Y + 0.2, z: PORTRAIT_CENTER_Z, rotY: 0, scale: 1.0 };
    case -1:
      return { x: -12.6, y: PORTRAIT_CENTER_Y - 0.5, z: PORTRAIT_CENTER_Z - 5.2, rotY: 0.34, scale: 0.56 };
    case 1:
      return { x: 12.6, y: PORTRAIT_CENTER_Y - 0.5, z: PORTRAIT_CENTER_Z - 5.2, rotY: -0.34, scale: 0.56 };
    case -2:
      return { x: -20.8, y: PORTRAIT_CENTER_Y + 1.4, z: PORTRAIT_CENTER_Z - 11.4, rotY: 0.52, scale: 0.44 };
    case 2:
      return { x: 20.8, y: PORTRAIT_CENTER_Y + 1.4, z: PORTRAIT_CENTER_Z - 11.4, rotY: -0.52, scale: 0.44 };
    default:
      return {
        x: relSlot < 0 ? -26.0 : 26.0,
        y: PORTRAIT_CENTER_Y + 2.2,
        z: PORTRAIT_CENTER_Z - 18.0,
        rotY: relSlot < 0 ? 0.7 : -0.7,
        scale: 0.25,
      };
  }
}

export function buildGauriPortrait(
  textures: ProceduralTextures,
  maxAnisotropy: number
): PortraitSystem {
  const group = new THREE.Group();
  const cards: PortraitCard[] = [];
  const hitTargets: THREE.Mesh[] = [];
  const total = PORTRAIT_PHOTOS.length;

  let activeIndex = 0;
  let lastAppliedPetalIndex = -1;
  let morphProgress = 1.0;

  // Build shared floating petal cloud (morphs smoothly whenever active portrait switches!)
  const rand = createSeededRandom(556677);
  const petalGeo = new THREE.PlaneGeometry(1, 1, 1, 1);

  const originPos = new Float32Array(PETAL_COUNT * 3);
  const fromPos = new Float32Array(PETAL_COUNT * 3);
  const toPos = new Float32Array(PETAL_COUNT * 3);
  const fromColor = new Float32Array(PETAL_COUNT * 3);
  const toColor = new Float32Array(PETAL_COUNT * 3);
  const fromSize = new Float32Array(PETAL_COUNT);
  const toSize = new Float32Array(PETAL_COUNT);
  const isCoreAttr = new Float32Array(PETAL_COUNT);
  const seeds = new Float32Array(PETAL_COUNT);

  for (let i = 0; i < PETAL_COUNT; i++) {
    const u = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.6) * 0.84;
    const gPt = sampleHeartContour(u, rad);
    originPos[i * 3] = gPt.x;
    originPos[i * 3 + 1] = 0.6 + rand() * 3.8;
    originPos[i * 3 + 2] = gPt.z;

    // Initial subtle halo ring placeholder until first image finishes loading
    const a = rand() * Math.PI * 2;
    const r = 0.85 + rand() * 0.35;
    const x = Math.cos(a) * PORTRAIT_WIDTH * 0.5 * r;
    const y = PORTRAIT_CENTER_Y + Math.sin(a) * PORTRAIT_HEIGHT * 0.5 * r;
    const z = PORTRAIT_CENTER_Z + (rand() - 0.5) * 1.4;
    fromPos[i * 3] = x;
    fromPos[i * 3 + 1] = y;
    fromPos[i * 3 + 2] = z;
    toPos[i * 3] = x;
    toPos[i * 3 + 1] = y;
    toPos[i * 3 + 2] = z;

    fromColor[i * 3] = 1.0;
    fromColor[i * 3 + 1] = 0.65;
    fromColor[i * 3 + 2] = 0.82;
    toColor[i * 3] = 1.0;
    toColor[i * 3 + 1] = 0.65;
    toColor[i * 3 + 2] = 0.82;

    fromSize[i] = 0.22;
    toSize[i] = 0.22;
    isCoreAttr[i] = 0.0;
    seeds[i] = rand();
  }

  const originAttr = new THREE.InstancedBufferAttribute(originPos, 3);
  const fromPosAttr = new THREE.InstancedBufferAttribute(fromPos, 3);
  const toPosAttr = new THREE.InstancedBufferAttribute(toPos, 3);
  const fromColorAttr = new THREE.InstancedBufferAttribute(fromColor, 3);
  const toColorAttr = new THREE.InstancedBufferAttribute(toColor, 3);
  const fromSizeAttr = new THREE.InstancedBufferAttribute(fromSize, 1);
  const toSizeAttr = new THREE.InstancedBufferAttribute(toSize, 1);
  const coreAttr = new THREE.InstancedBufferAttribute(isCoreAttr, 1);
  const seedAttr = new THREE.InstancedBufferAttribute(seeds, 1);

  petalGeo.setAttribute('aOriginPos', originAttr);
  petalGeo.setAttribute('aFromPos', fromPosAttr);
  petalGeo.setAttribute('aToPos', toPosAttr);
  petalGeo.setAttribute('aFromColor', fromColorAttr);
  petalGeo.setAttribute('aToColor', toColorAttr);
  petalGeo.setAttribute('aFromSize', fromSizeAttr);
  petalGeo.setAttribute('aToSize', toSizeAttr);
  petalGeo.setAttribute('aIsCore', coreAttr);
  petalGeo.setAttribute('aSeed', seedAttr);

  const petalMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: textures.miniButterfly },
      uTime: { value: 0 },
      uTimeline: { value: 0 },
      uMorph: { value: 1 },
      uPointer: { value: new THREE.Vector3(0, -99, 0) },
      uRippleTime: { value: -10 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOriginPos;
      attribute vec3 aFromPos;
      attribute vec3 aToPos;
      attribute vec3 aFromColor;
      attribute vec3 aToColor;
      attribute float aFromSize;
      attribute float aToSize;
      attribute float aIsCore;
      attribute float aSeed;

      uniform float uTime;
      uniform float uTimeline;
      uniform float uMorph;
      uniform vec3 uPointer;
      uniform float uRippleTime;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vGlow;

      void main() {
        vUv = uv;
        float m = uMorph * uMorph * (3.0 - 2.0 * uMorph);
        vColor = mix(aFromColor, aToColor, m);

        vec3 targetPos = mix(aFromPos, aToPos, m);
        // Subtle swirling burst while switching between Palak's photos
        float burst = sin(m * 3.1415926);
        float burstAng = aSeed * 6.28318 + m * 3.6;
        targetPos.x += cos(burstAng) * burst * 2.4;
        targetPos.z += sin(burstAng) * burst * 2.2;

        // Ascent morph from the heart flower garden up into the moonlit portrait sky
        float delay = aSeed * 0.14;
        float rise = smoothstep(0.42 + delay, 0.72 + delay * 0.65, uTimeline);
        float ease = rise * rise * (3.0 - 2.0 * rise);
        float swirlAmt = sin(ease * 3.1415926);
        float angle = aSeed * 6.28318 * 2.0 + ease * 5.2;

        vec3 pos = mix(aOriginPos, targetPos, ease);
        pos.x += cos(angle) * swirlAmt * 7.2;
        pos.z += sin(angle) * swirlAmt * 7.2;
        pos.y += swirlAmt * (2.5 + aSeed * 3.2);

        // Gentle breathing silk motion
        pos.z += (sin(uTime * 1.15 + pos.y * 0.3 + aSeed * 6.28) * 0.18 +
                  cos(uTime * 0.92 + pos.x * 0.34 + aSeed * 4.5) * 0.14) * ease;
        pos.x += sin(uTime * 0.75 + aSeed * 19.0) * 0.05 * ease;
        pos.y += cos(uTime * 0.9 + aSeed * 17.0) * 0.05 * ease;

        // Click ripple wave
        float age = uTime - uRippleTime;
        float ripple = 0.0;
        if (age > 0.0 && age < 3.6 && ease > 0.5) {
          float d = length(pos.xy - vec2(0.0, ${PORTRAIT_CENTER_Y.toFixed(2)}));
          ripple = exp(-pow((d - age * 7.5) * 0.52, 2.0)) * exp(-age * 0.75);
          pos.z += ripple * 1.5;
        }

        // Gentle interactive pointer flutter
        vec3 toPtr = pos - uPointer;
        float dPtr = length(toPtr);
        if (dPtr < 3.2 && dPtr > 0.001 && ease > 0.5) {
          pos += normalize(toPtr) * (1.0 - dPtr / 3.2) * 1.25;
        }

        float flick = sin(uTime * (2.8 + aSeed * 5.0) + aSeed * 43.0) * 0.5 + 0.5;
        vGlow = 0.96 + flick * 0.32 + ripple * 0.72;

        // Keep face micro-butterflies delicate & translucent so Palak's crisp portrait shines clearly
        float baseAlpha = mix(0.90, 0.32, aIsCore * ease);
        vAlpha = smoothstep(0.38, 0.54, uTimeline) * baseAlpha * (0.78 + flick * 0.22);

        // Simulated wing-flap squash along X so tiny butterflies visibly flutter!
        float flap = 0.58 + 0.42 * abs(sin(uTime * (6.5 + aSeed * 6.0) + aSeed * 31.0));
        float sz = mix(aFromSize, aToSize, m) * 1.18;
        float spin = (aSeed - 0.5) * 0.85 + sin(uTime * 1.1 + aSeed * 12.0) * 0.26;
        float cs = cos(spin);
        float sn = sin(spin);
        vec2 local = vec2(position.x * flap, position.y) * sz * (0.7 + ease * 0.35);
        vec2 rotated = vec2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = pos + camRight * rotated.x + camUp * rotated.y;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vGlow;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.08 || vAlpha < 0.02) discard;
        gl_FragColor = vec4(tex.rgb * vColor * vGlow, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  petalMesh.frustumCulled = false;
  petalMesh.renderOrder = 3;
  const identity = new THREE.Matrix4();
  for (let i = 0; i < PETAL_COUNT; i++) {
    petalMesh.setMatrixAt(i, identity);
  }
  petalMesh.instanceMatrix.needsUpdate = true;
  group.add(petalMesh);

  const applyPetalTarget = (index: number, instant: boolean) => {
    const card = cards[index];
    if (!card || !card.petalSamples) return;
    const target = card.petalSamples;

    if (instant) {
      fromPos.set(target.positions);
      toPos.set(target.positions);
      fromColor.set(target.colors);
      toColor.set(target.colors);
      fromSize.set(target.sizes);
      toSize.set(target.sizes);
      morphProgress = 1.0;
    } else {
      // Snapshot current blended positions so mid-morph switching is silky smooth
      const m = morphProgress * morphProgress * (3 - 2 * morphProgress);
      for (let i = 0; i < PETAL_COUNT * 3; i++) {
        fromPos[i] = fromPos[i] + (toPos[i] - fromPos[i]) * m;
        fromColor[i] = fromColor[i] + (toColor[i] - fromColor[i]) * m;
      }
      for (let i = 0; i < PETAL_COUNT; i++) {
        fromSize[i] = fromSize[i] + (toSize[i] - fromSize[i]) * m;
      }
      toPos.set(target.positions);
      toColor.set(target.colors);
      toSize.set(target.sizes);
      morphProgress = 0.0;
    }

    isCoreAttr.set(target.isCore);
    fromPosAttr.needsUpdate = true;
    toPosAttr.needsUpdate = true;
    fromColorAttr.needsUpdate = true;
    toColorAttr.needsUpdate = true;
    fromSizeAttr.needsUpdate = true;
    toSizeAttr.needsUpdate = true;
    coreAttr.needsUpdate = true;
    lastAppliedPetalIndex = index;
  };

  // Shared geometries for the 5 floating gallery portraits
  const photoGeo = new THREE.PlaneGeometry(PORTRAIT_WIDTH * 0.96, PORTRAIT_HEIGHT * 0.96, 1, 1);
  const frameGeo = new THREE.PlaneGeometry(PORTRAIT_WIDTH * 1.16, PORTRAIT_HEIGHT * 1.16, 1, 1);
  const auraGeo = new THREE.PlaneGeometry(PORTRAIT_WIDTH * 1.65, PORTRAIT_HEIGHT * 1.55, 1, 1);
  const hitGeo = new THREE.PlaneGeometry(PORTRAIT_WIDTH * 0.95, PORTRAIT_HEIGHT * 0.95, 1, 1);

  const getRelativeSlot = (idx: number): number => {
    let d = idx - activeIndex;
    const half = Math.floor(total / 2);
    if (d > half) d -= total;
    if (d < -half) d += total;
    return d;
  };

  // Create all 5 portrait cards in the starry crescent gallery
  PORTRAIT_PHOTOS.forEach((photo, idx) => {
    const cardGroup = new THREE.Group();
    const rel = getRelativeSlot(idx);
    const slot = getSlotTransform(rel);
    cardGroup.position.set(slot.x, slot.y, slot.z);
    cardGroup.rotation.y = slot.rotY;
    cardGroup.scale.setScalar(slot.scale);

    const auraMat = new THREE.MeshBasicMaterial({
      map: textures.softGlow,
      color: photo.auraHex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    auraMesh.position.z = -1.2;
    cardGroup.add(auraMesh);

    const photoMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const photoMesh = new THREE.Mesh(photoGeo, photoMat);
    photoMesh.renderOrder = 2;
    cardGroup.add(photoMesh);

    const frameMat = createHaloFrameMaterial(photo.auraHex);
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.z = 0.08;
    frameMesh.renderOrder = 2;
    cardGroup.add(frameMesh);

    // Invisible click target so users can click any of the 5 portraits directly in 3D!
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.z = 0.2;
    hitMesh.userData = { portraitIndex: idx };
    cardGroup.add(hitMesh);
    hitTargets.push(hitMesh);

    group.add(cardGroup);

    const card: PortraitCard = {
      index: idx,
      photo,
      group: cardGroup,
      photoMesh,
      photoMat,
      frameMesh,
      frameMat,
      auraMesh,
      auraMat,
      hitMesh,
      texture: null,
      petalSamples: null,
      curPos: new THREE.Vector3(slot.x, slot.y, slot.z),
      curRotY: slot.rotY,
      curScale: slot.scale,
    };
    cards.push(card);

    // Load each high-res photo asynchronously
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      const tex = buildCrispPortraitTexture(img, photo, maxAnisotropy);
      card.texture = tex;
      card.photoMat.map = tex;
      card.photoMat.needsUpdate = true;

      card.petalSamples = samplePhotoPetals(img, photo, 7000 + idx * 997);
      if (idx === activeIndex && lastAppliedPetalIndex !== idx) {
        applyPetalTarget(idx, lastAppliedPetalIndex === -1);
      }
    };
    img.src = photo.url;
  });

  let disposed = false;

  const setActiveIndex = (index: number) => {
    const next = ((index % total) + total) % total;
    if (next === activeIndex) return;
    activeIndex = next;
    if (cards[next].petalSamples) {
      applyPetalTarget(next, false);
    }
  };

  let lastElapsed = 0;

  const update = (
    elapsed: number,
    timelineT: number,
    pointerWorld: THREE.Vector3,
    rippleTime: number
  ) => {
    const dt = Math.min(0.08, Math.max(0.001, elapsed - lastElapsed));
    lastElapsed = elapsed;

    // Smooth petal morph transition when switching portraits
    if (morphProgress < 1.0) {
      morphProgress = Math.min(1.0, morphProgress + dt * 1.15);
    }

    petalMat.uniforms.uTime.value = elapsed;
    petalMat.uniforms.uTimeline.value = timelineT;
    petalMat.uniforms.uMorph.value = morphProgress;
    petalMat.uniforms.uPointer.value.copy(pointerWorld);
    petalMat.uniforms.uRippleTime.value = rippleTime;

    // Global reveal curve as camera lifts into the starry moonlit sky
    const reveal = smoothstep(0.56, 0.78, timelineT);
    const sideReveal = smoothstep(0.68, 0.86, timelineT);

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const rel = getRelativeSlot(i);
      const isActive = rel === 0;
      const inCrescent = Math.abs(rel) <= 2;
      const targetSlot = getSlotTransform(rel);

      // Gentle floating bob unique to each portrait medallion
      const bobY = Math.sin(elapsed * 0.72 + i * 1.45) * (isActive ? 0.22 : 0.34);

      card.curPos.x = THREE.MathUtils.damp(card.curPos.x, targetSlot.x, 4.5, dt);
      card.curPos.y = THREE.MathUtils.damp(card.curPos.y, targetSlot.y + bobY, 4.5, dt);
      card.curPos.z = THREE.MathUtils.damp(card.curPos.z, targetSlot.z, 4.5, dt);
      card.curRotY = THREE.MathUtils.damp(card.curRotY, targetSlot.rotY, 4.5, dt);
      card.curScale = THREE.MathUtils.damp(card.curScale, targetSlot.scale, 4.5, dt);

      card.group.position.copy(card.curPos);
      card.group.rotation.y = card.curRotY;
      card.group.scale.setScalar(card.curScale);

      // Active portrait shows razor-clear crisp opacity; flanking portraits glow softly; far slots fade out
      const targetOp =
        card.texture && inCrescent
          ? isActive
            ? reveal * 0.98
            : sideReveal * 0.82
          : 0;
      card.photoMat.opacity = THREE.MathUtils.damp(
        card.photoMat.opacity,
        targetOp,
        5.5,
        dt
      );
      card.photoMesh.renderOrder = isActive ? 2 : 1;

      card.auraMat.opacity = inCrescent
        ? (isActive ? reveal * 0.34 : sideReveal * 0.22) *
          (0.9 + Math.sin(elapsed * 0.8 + i) * 0.1)
        : 0;

      card.frameMat.uniforms.uTime.value = elapsed;
      card.frameMat.uniforms.uOpacity.value = inCrescent
        ? isActive
          ? reveal * 0.92
          : sideReveal * 0.65
        : 0;
      card.frameMat.uniforms.uActive.value = THREE.MathUtils.damp(
        card.frameMat.uniforms.uActive.value,
        isActive ? 1.0 : 0.0,
        5.0,
        dt
      );
      card.group.visible = reveal > 0.01 && (inCrescent || card.photoMat.opacity > 0.01);
    }
  };

  const dispose = () => {
    disposed = true;
    petalGeo.dispose();
    petalMat.dispose();
    photoGeo.dispose();
    frameGeo.dispose();
    auraGeo.dispose();
    hitGeo.dispose();
    cards.forEach((c) => {
      c.texture?.dispose();
      c.photoMat.dispose();
      c.frameMat.dispose();
      c.auraMat.dispose();
      (c.hitMesh.material as THREE.Material).dispose();
    });
  };

  return {
    group,
    hitTargets,
    setActiveIndex,
    getActiveIndex: () => activeIndex,
    update,
    dispose,
  };
}
