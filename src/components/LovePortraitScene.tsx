import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { LOVE_CONFIG } from '../config/loveConfig';
import { LOVE_PHRASES, LovePhrase, PaletteTheme } from '../lib/phrases';
import { analyzePortrait, PortraitField } from '../lib/portrait';
import { ATLAS_COLS, ATLAS_ROWS, buildPhraseAtlas } from '../lib/textAtlas';

export type InteractionMode = 'bloom' | 'pick' | 'orbit';

export interface PickedPhraseEvent {
  instanceId: number;
  phrase: LovePhrase;
  originClientX: number;
  originClientY: number;
  currentClientX: number;
  currentClientY: number;
}

export interface SpotEventPayload {
  clientX: number;
  clientY: number;
  uvX: number;
  uvY: number;
  isDown: boolean;
  nearestPhrase: LovePhrase;
}

export interface HotspotHitEvent {
  id: 'eyes' | 'eyes-r' | 'smile' | 'nosering';
  message: string;
  accent: 'lavender' | 'rose' | 'gold';
  clientX: number;
  clientY: number;
}

export interface LovePortraitSceneHandle {
  startReveal: () => void;
  replayFilm: () => void;
  skipFilm: () => void;
  triggerBurst: () => void;
  pulseAtClient: (clientX: number, clientY: number, emitCount?: number, colorOverride?: [number, number, number]) => void;
  releaseHiddenInstance: (instanceId: number) => void;
  resetView: () => void;
  requestGyro: () => Promise<'granted' | 'denied' | 'unsupported'>;
}

interface LovePortraitSceneProps {
  mode: InteractionMode;
  palette: PaletteTheme;
  onSpotMove?: (payload: SpotEventPayload) => void;
  onSpotEnd?: () => void;
  onPickPhrase?: (event: PickedPhraseEvent) => void;
  onHotspotHit?: (event: HotspotHitEvent) => void;
  onHoldHeart?: (clientX: number, clientY: number) => void;
  onIntroPhase?: (phase: 'waiting' | 'opening' | 'build' | 'quote' | 'done') => void;
  onWebGLUnavailable?: () => void;
  onFirstInteract?: () => void;
}

const TRAIL_LEN = 16;
const BURST_COUNT = 960;
const AMBIENT_COUNT = 360;
const HEART_PARTICLE_COUNT = 48;

const GRID_HASH_X = 24;
const GRID_HASH_Y = 36;

// Reusable module-scope math helpers (zero GC inside animation loop)
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _hitPoint = new THREE.Vector3();
const _plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _planeNormal = new THREE.Vector3();
const _invMat = new THREE.Matrix4();
const _localHit = new THREE.Vector3();
const _tmpColor = new THREE.Color();

const INSTANCED_VERTEX = /* glsl */ `
  attribute vec3 aOffset;       // x, y, base z relief in portrait local space
  attribute vec2 aSize;         // quad width, height
  attribute vec2 aCell;         // col, row in shared phrase atlas
  attribute vec2 aPortraitUv;   // u, v in 0..1 portrait space
  attribute float aLum;         // center luminance for density/lift weighting
  attribute float aSeed;        // random seed 0..1 per phrase
  attribute vec3 aScatter;      // scattered 3D start position for cinematic intro assembly
  attribute float aIndex;       // instance index for hiding while picked up & dragged

  uniform float uTime;
  uniform float uAssemble;      // 0 = floating scattered phrases, 1 = assembled portrait
  uniform float uAspect;
  uniform float uHiddenIdx;     // currently picked-up instance index (-1 if none)
  uniform vec2 uSpotUv;
  uniform float uSpotPower;
  uniform vec3 uTrail[${TRAIL_LEN}];
  uniform vec2 uHoldHeartUv;
  uniform float uHoldHeartPower;

  varying vec2 vAtlasUv;
  varying vec2 vPortraitUv;
  varying float vBloom;
  varying float vSeed;
  varying float vHidden;
  varying float vSpotCore;
  varying float vBirth;
  varying float vBirthFlash;

  void main() {
    vSeed = aSeed;
    vHidden = abs(aIndex - uHiddenIdx) < 0.5 ? 1.0 : 0.0;

    // Bit-by-bit radial construction radiating softly outward from Palak's eyes & smile
    vec2 centerDiff = (aPortraitUv - vec2(0.52, 0.56)) * vec2(uAspect, 1.0);
    float radOrder = clamp(length(centerDiff) * 1.18, 0.0, 1.0);
    // Mix radial center-out order with subtle organic sparkle jitter so phrases arrive piece by piece
    float spawnAt = radOrder * 0.68 + aSeed * 0.24;
    float localT = clamp((uAssemble - spawnAt) / 0.14, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - localT, 3.0);

    // Warm rose-gold flash precisely as each phrase lands into the portrait
    vBirth = ease;
    vBirthFlash = smoothstep(0.0, 0.35, localT) * (1.0 - smoothstep(0.42, 1.0, localT));

    // Distance to active finger illumination field
    vec2 sDiff = aPortraitUv - uSpotUv;
    sDiff.x *= uAspect;
    float sDist = length(sDiff);
    float spotField = exp(-sDist * sDist * 19.0) * uSpotPower;
    float spotCore = exp(-sDist * sDist * 65.0) * uSpotPower;

    float trailE = spotField;
    for (int i = 0; i < ${TRAIL_LEN}; i++) {
      vec3 tp = uTrail[i];
      if (tp.z > 0.01) {
        vec2 td = aPortraitUv - tp.xy;
        td.x *= uAspect;
        float tDist = length(td);
        trailE = max(trailE, exp(-tDist * tDist * 30.0) * tp.z * 0.92);
      }
    }

    // Subtle bloom wave around held heart
    vec2 hDiff = aPortraitUv - uHoldHeartUv;
    hDiff.x *= uAspect;
    float hDist = length(hDiff);
    float heartWave = exp(-hDist * hDist * 18.0) * uHoldHeartPower;
    trailE = max(trailE, heartWave);

    vBloom = clamp(trailE, 0.0, 1.0);
    vSpotCore = spotCore;

    // Gentle scale pop when each bit arrives + expand under Palak's finger
    float arriveScale = 0.62 + ease * 0.38 + vBirthFlash * 0.52;
    float expand = arriveScale * (1.0 + vBloom * 0.58 + spotCore * 0.32);
    float rotAngle = (vBloom * sin(uTime * 2.8 + aSeed * 25.0) * 0.09) + (1.0 - ease) * (aSeed - 0.5) * 0.5;
    float ca = cos(rotAngle);
    float sa = sin(rotAngle);

    vec2 localQuad = position.xy * aSize * expand;
    vec2 rotQuad = vec2(localQuad.x * ca - localQuad.y * sa, localQuad.x * sa + localQuad.y * ca);

    // Compute exact cell UV inside the shared 7x8 multilingual phrase atlas (zero word clipping)
    vec2 cellOrigin = vec2(aCell.x / ${ATLAS_COLS}.0, aCell.y / ${ATLAS_ROWS}.0);
    vec2 cellSize = vec2(1.0 / ${ATLAS_COLS}.0, 1.0 / ${ATLAS_ROWS}.0);
    vec2 padUv = mix(vec2(0.01, 0.05), vec2(0.99, 0.95), uv);
    vAtlasUv = cellOrigin + padUv * cellSize;

    // Compute sub-pixel portrait UV so letters follow Palak's exact contours
    vPortraitUv = clamp(aPortraitUv + (rotQuad / vec2(3.6, 5.7)), 0.0, 1.0);

    // Fly in gently from soft 3D depth as each piece constructs the portrait
    float breathZ = sin(uTime * 0.9 + aPortraitUv.y * 2.8 + aSeed * 6.0) * 0.014;
    float rippleZ = sin(sDist * 30.0 - uTime * 6.0) * exp(-sDist * 8.0) * uSpotPower * 0.04;
    vec3 targetPos = aOffset + vec3(0.0, 0.0, breathZ + vBloom * 0.24 + spotCore * 0.14 + rippleZ + vBirthFlash * 0.22);

    if (sDist > 0.002 && uSpotPower > 0.01) {
      vec2 pushDir = normalize(sDiff + vec2(0.0001));
      targetPos.xy += vec2(pushDir.x / uAspect, pushDir.y) * spotField * 0.045;
    }

    vec3 spawnPos = aOffset + vec3((aSeed - 0.5) * 0.35, (fract(aSeed * 7.3) - 0.5) * 0.35, 1.15 + aSeed * 0.85);
    vec3 worldCenter = mix(spawnPos, targetPos, ease);
    vec3 finalPos = worldCenter + vec3(rotQuad, 0.0);

    // Completely hide un-constructed pieces while blank or before their turn arrives
    if (localT <= 0.001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    } else {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
    }
  }
`;

const INSTANCED_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlasTex;
  uniform sampler2D uMaskTex;  // Internal reference only: R=luminance, G=edge contour, B=vignette (NEVER drawn as background photo)
  uniform float uTime;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  uniform vec3 uC4;
  uniform float uRevealGlow;

  varying vec2 vAtlasUv;
  varying vec2 vPortraitUv;
  varying float vBloom;
  varying float vSeed;
  varying float vHidden;
  varying float vSpotCore;
  varying float vBirth;
  varying float vBirthFlash;

  vec3 samplePalette(float t) {
    float s = fract(t) * 4.0;
    if (s < 1.0) return mix(uC1, uC2, s);
    if (s < 2.0) return mix(uC2, uC3, s - 1.0);
    if (s < 3.0) return mix(uC3, uC4, s - 2.0);
    return mix(uC4, uC1, s - 3.0);
  }

  void main() {
    if (vHidden > 0.5 || vBirth <= 0.01) discard;

    // Sample crisp letter ink alpha strictly from the multilingual phrase atlas
    float glyphAlpha = texture2D(uAtlasTex, vAtlasUv).a;
    if (glyphAlpha < 0.06) discard;

    // Modulate ONLY the glyph ink brightness from Palak's portrait reference data
    // Pure obsidian background remains completely empty between every letter stroke!
    vec3 ref = texture2D(uMaskTex, vPortraitUv).rgb;
    float lum = ref.r;
    float edge = ref.g;
    float vig = ref.b;

    float portraitTone = pow(max(0.0001, clamp(lum * vig, 0.0, 1.0)), 0.90);
    float contourBoost = smoothstep(0.18, 0.72, edge) * vig * 0.42;

    float monoBrightness = 0.06 + portraitTone * 1.18 + contourBoost;
    vec3 monoCol = vec3(0.95, 0.93, 0.98) * monoBrightness;

    // Delicate ambient pearl/rose shimmer wave sweeping slowly over highlights
    float idleWave = 0.5 + 0.5 * sin(uTime * 1.05 - vPortraitUv.y * 3.8 + vPortraitUv.x * 2.1 + vSeed * 0.8);
    float idleGlint = pow(max(0.0001, idleWave), 6.0) * portraitTone * 0.24;
    monoCol += mix(uC1, uC2, 0.5) * idleGlint;

    // Rapid twinkling diamond sparkles on letters
    float twinkle = pow(max(0.0001, 0.5 + 0.5 * sin(uTime * (4.2 + vSeed * 7.5) + vSeed * 62.8)), 10.0);

    // Radiant rose-pink, champagne-gold, soft lavender & white bloom under finger OR bit-by-bit arrival flash
    float colorMask = clamp(vBloom + vBirthFlash * 1.25 + uRevealGlow * 0.3, 0.0, 1.0);
    float huePhase = vSeed + uTime * 0.09 + vPortraitUv.y * 0.35 + vPortraitUv.x * 0.20;
    vec3 bloomHue = samplePalette(huePhase);
    vec3 whiteHot = vec3(1.0, 0.98, 0.99);

    vec3 litCol = mix(bloomHue, whiteHot, clamp(vSpotCore * 0.52 + vBirthFlash * 0.55 + twinkle * 0.45, 0.0, 0.88));
    litCol *= (0.86 + portraitTone * 0.48 + vBloom * 0.62 + vBirthFlash * 0.85);

    vec3 finalCol = mix(monoCol, litCol, colorMask);
    finalCol += mix(whiteHot, bloomHue, 0.4) * twinkle * (0.20 * vig + vBloom * 1.35 + vBirthFlash * 0.9);

    float outAlpha = glyphAlpha * vBirth * clamp(0.14 + portraitTone * 0.88 + contourBoost * 0.45 + colorMask * 0.65, 0.0, 1.0);

    gl_FragColor = vec4(finalCol, outAlpha);
  }
`;

const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.55 + 0.45 * sin(uTime * (2.6 + fract(aPhase) * 4.5) + aPhase * 6.2831);
    vAlpha = aAlpha * twinkle;
    vColor = aColor;
    gl_PointSize = aSize * uPixelRatio * (5.6 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float core = exp(-d * d * 24.0);
    float cx = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 4.6);
    float cy = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 4.6);
    float star = clamp(core + (cx + cy) * 0.72, 0.0, 1.0);
    vec3 col = mix(vColor, vec3(1.0, 0.99, 1.0), core * 0.7);
    gl_FragColor = vec4(col, star * vAlpha);
  }
`;

const HEART_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.35;
    p.y = -p.y + 0.14;
    float a = p.x * p.x + p.y * p.y - 0.58;
    float h = a * a * a - p.x * p.x * p.y * p.y * p.y * 1.15;
    if (h > 0.18) discard;
    float fill = smoothstep(0.18, -0.06, h);
    float glow = exp(-max(0.0, h) * 8.0) * 0.55;
    float alpha = clamp(fill + glow, 0.0, 1.0) * vAlpha;
    vec3 col = mix(vColor, vec3(1.0, 0.95, 0.98), fill * 0.42);
    gl_FragColor = vec4(col, alpha);
  }
`;

interface PhraseRecord {
  idx: number;
  u: number;
  v: number;
  phraseIdx: number;
}

export const LovePortraitScene = forwardRef<LovePortraitSceneHandle, LovePortraitSceneProps>(
  function LovePortraitScene(
    {
      mode,
      palette,
      onSpotMove,
      onSpotEnd,
      onPickPhrase,
      onHotspotHit,
      onHoldHeart,
      onIntroPhase,
      onWebGLUnavailable,
      onFirstInteract,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const modeRef = useRef<InteractionMode>(mode);
    const paletteRef = useRef<PaletteTheme>(palette);
    const cbRef = useRef({
      onSpotMove,
      onSpotEnd,
      onPickPhrase,
      onHotspotHit,
      onHoldHeart,
      onIntroPhase,
      onWebGLUnavailable,
      onFirstInteract,
    });
    const apiRef = useRef<LovePortraitSceneHandle | null>(null);

    modeRef.current = mode;
    paletteRef.current = palette;
    cbRef.current = {
      onSpotMove,
      onSpotEnd,
      onPickPhrase,
      onHotspotHit,
      onHoldHeart,
      onIntroPhase,
      onWebGLUnavailable,
      onFirstInteract,
    };

    useImperativeHandle(ref, () => ({
      startReveal: () => apiRef.current?.startReveal(),
      replayFilm: () => apiRef.current?.replayFilm(),
      skipFilm: () => apiRef.current?.skipFilm(),
      triggerBurst: () => apiRef.current?.triggerBurst(),
      pulseAtClient: (x, y, n, c) => apiRef.current?.pulseAtClient(x, y, n, c),
      releaseHiddenInstance: (id) => apiRef.current?.releaseHiddenInstance(id),
      resetView: () => apiRef.current?.resetView(),
      requestGyro: () => apiRef.current?.requestGyro() ?? Promise.resolve('unsupported'),
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Check WebGL availability & software renderer
      let hasWebGL = true;
      const isSoftwareGl = (() => {
        try {
          const probe = document.createElement('canvas');
          const gl = probe.getContext('webgl2') || probe.getContext('webgl');
          if (!gl) {
            hasWebGL = false;
            return true;
          }
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param) || '');
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          hasWebGL = false;
          return true;
        }
      })();

      if (!hasWebGL) {
        cbRef.current.onWebGLUnavailable?.();
        return;
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let disposed = false;
      let frameId = 0;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        });
      } catch {
        cbRef.current.onWebGLUnavailable?.();
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setClearColor(0x07050b, 1);

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'none';
      container.appendChild(canvas);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x07050b);
      scene.fog = new THREE.FogExp2(0x07050b, 0.055);

      const vw = container.clientWidth || window.innerWidth;
      const vh = container.clientHeight || window.innerHeight;
      const camera = new THREE.PerspectiveCamera(44, vw / vh, 0.1, 45);

      const portraitW = 3.6;
      const portraitH = 5.7;
      const aspect = portraitW / portraitH;

      const computeFitZ = (w: number, h: number) => {
        const a = w / Math.max(1, h);
        const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
        const distH = (portraitH * 0.53) / Math.tan(halfFov);
        const distW = (portraitW * 0.52) / (Math.tan(halfFov) * a);
        return Math.max(distH, distW) * (a < 0.72 ? 0.96 : 1.02);
      };

      let fitZ = computeFitZ(vw, vh);
      camera.position.set(0, 0, fitZ);
      renderer.setSize(vw, vh, false);

      const heroGroup = new THREE.Group();
      scene.add(heroGroup);

      // Subtle midnight-purple radial aura behind the typography portrait (NOT a photo)
      const auraGeo = new THREE.PlaneGeometry(portraitW * 1.9, portraitH * 1.6, 1, 1);
      const auraMat = new THREE.ShaderMaterial({
        uniforms: {
          uC1: { value: new THREE.Color(...paletteRef.current.c1) },
          uC3: { value: new THREE.Color(...paletteRef.current.c3) },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uC1;
          uniform vec3 uC3;
          varying vec2 vUv;
          void main() {
            float d = length((vUv - vec2(0.5, 0.52)) * vec2(1.4, 1.1));
            float g = exp(-d * d * 4.5) * 0.14;
            vec3 col = mix(vec3(0.11, 0.06, 0.18), mix(uC1, uC3, 0.6), 0.25) * g;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const auraPlane = new THREE.Mesh(auraGeo, auraMat);
      auraPlane.position.z = -0.65;
      heroGroup.add(auraPlane);

      // Build crisp shared multilingual phrase atlas
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      let phraseAtlas = buildPhraseAtlas(maxAniso);

      // Adaptive phrase density (~7,200 on mobile portrait screens, ~8,800 on larger desktops)
      const isCompact = Math.min(window.innerWidth, window.innerHeight) < 520;
      const COLS = isCompact ? 34 : 38;
      const ROWS = isCompact ? 212 : 230;
      const INSTANCE_COUNT = COLS * ROWS; // 7,208 mobile / 8,740 desktop

      // Shared trail & shader uniforms
      const trailUniforms = Array.from({ length: TRAIL_LEN }, () => new THREE.Vector3(0.5, 0.5, 0));

      // Temporary 1x1 mask until portrait finishes analyzing
      const dummyMask = new THREE.DataTexture(new Uint8Array([140, 20, 255, 255]), 1, 1);
      dummyMask.needsUpdate = true;

      const textMat = new THREE.ShaderMaterial({
        uniforms: {
          uAtlasTex: { value: phraseAtlas.texture },
          uMaskTex: { value: dummyMask },
          uTime: { value: 0 },
          uAssemble: { value: 0.0 },
          uAspect: { value: aspect },
          uHiddenIdx: { value: -1 },
          uSpotUv: { value: new THREE.Vector2(0.5, 0.54) },
          uSpotPower: { value: 0 },
          uRevealGlow: { value: 0 },
          uTrail: { value: trailUniforms },
          uHoldHeartUv: { value: new THREE.Vector2(0.5, 0.5) },
          uHoldHeartPower: { value: 0 },
          uC1: { value: new THREE.Color(...paletteRef.current.c1) },
          uC2: { value: new THREE.Color(...paletteRef.current.c2) },
          uC3: { value: new THREE.Color(...paletteRef.current.c3) },
          uC4: { value: new THREE.Color(...paletteRef.current.c4) },
        },
        vertexShader: INSTANCED_VERTEX,
        fragmentShader: INSTANCED_FRAGMENT,
        transparent: true,
        depthWrite: false,
      });

      // Build single-draw-call InstancedBufferGeometry
      const baseQuad = new THREE.PlaneGeometry(1, 1);
      const instGeo = new THREE.InstancedBufferGeometry();
      instGeo.index = baseQuad.index;
      instGeo.attributes.position = baseQuad.attributes.position;
      instGeo.attributes.uv = baseQuad.attributes.uv;
      instGeo.instanceCount = INSTANCE_COUNT;

      const aOffset = new Float32Array(INSTANCE_COUNT * 3);
      const aSize = new Float32Array(INSTANCE_COUNT * 2);
      const aCell = new Float32Array(INSTANCE_COUNT * 2);
      const aPortraitUv = new Float32Array(INSTANCE_COUNT * 2);
      const aLum = new Float32Array(INSTANCE_COUNT);
      const aSeed = new Float32Array(INSTANCE_COUNT);
      const aScatter = new Float32Array(INSTANCE_COUNT * 3);
      const aIndex = new Float32Array(INSTANCE_COUNT);

      // Spatial hash grid for instant O(1) phrase picking on touch / long-press
      const spatialGrid: PhraseRecord[][] = Array.from(
        { length: GRID_HASH_X * GRID_HASH_Y },
        () => []
      );
      const phraseRecords: PhraseRecord[] = new Array(INSTANCE_COUNT);

      const cellStepW = portraitW / COLS;
      const cellStepH = portraitH / ROWS;

      let ptr = 0;
      for (let r = 0; r < ROWS; r++) {
        // Stagger odd rows for organic woven fabric rhythm
        const rowShift = (r % 2) * 0.5;
        const v = (r + 0.5) / ROWS;
        for (let c = 0; c < COLS; c++) {
          const idx = ptr++;
          const u = Math.min(0.999, Math.max(0.001, (c + 0.5 + rowShift) / (COLS + 0.5)));
          const phraseIdx = (idx * 17 + r * 7 + c * 3) % LOVE_PHRASES.length;
          const colIdx = phraseIdx % ATLAS_COLS;
          const rowIdx = Math.floor(phraseIdx / ATLAS_COLS);

          const lx = (u - 0.5) * portraitW;
          const ly = (v - 0.5) * portraitH;
          const seed = Math.random();

          aOffset[idx * 3] = lx;
          aOffset[idx * 3 + 1] = ly;
          aOffset[idx * 3 + 2] = 0;

          // Subtle natural phrase width & height filling the portrait tightly while staying readable on zoom
          const wScale = cellStepW * (1.26 + seed * 0.14);
          const hScale = cellStepH * (1.58 + (seed * 0.22));
          aSize[idx * 2] = wScale;
          aSize[idx * 2 + 1] = hScale;

          aCell[idx * 2] = colIdx;
          aCell[idx * 2 + 1] = ATLAS_ROWS - 1 - rowIdx; // flip Y for WebGL UV

          aPortraitUv[idx * 2] = u;
          aPortraitUv[idx * 2 + 1] = v;
          aLum[idx] = 0.5;
          aSeed[idx] = seed;
          aIndex[idx] = idx;

          // Scattered 3D galaxy field for cinematic intro assembly
          const theta = seed * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const rad = 1.6 + Math.random() * 4.4;
          aScatter[idx * 3] = Math.sin(phi) * Math.cos(theta) * rad * 0.85;
          aScatter[idx * 3 + 1] = Math.cos(phi) * rad * 1.15;
          aScatter[idx * 3 + 2] = -0.8 + Math.random() * 3.8;

          const rec: PhraseRecord = { idx, u, v, phraseIdx };
          phraseRecords[idx] = rec;
          const gx = Math.max(0, Math.min(GRID_HASH_X - 1, Math.floor(u * GRID_HASH_X)));
          const gy = Math.max(0, Math.min(GRID_HASH_Y - 1, Math.floor(v * GRID_HASH_Y)));
          spatialGrid[gy * GRID_HASH_X + gx].push(rec);
        }
      }

      instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(aOffset, 3));
      instGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 2));
      instGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 2));
      instGeo.setAttribute('aPortraitUv', new THREE.InstancedBufferAttribute(aPortraitUv, 2));
      instGeo.setAttribute('aLum', new THREE.InstancedBufferAttribute(aLum, 1));
      instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
      instGeo.setAttribute('aScatter', new THREE.InstancedBufferAttribute(aScatter, 3));
      instGeo.setAttribute('aIndex', new THREE.InstancedBufferAttribute(aIndex, 1));

      const instMesh = new THREE.Mesh(instGeo, textMat);
      instMesh.frustumCulled = false;
      heroGroup.add(instMesh);

      const findNearestPhrase = (u: number, v: number): PhraseRecord => {
        const gx = Math.max(0, Math.min(GRID_HASH_X - 1, Math.floor(u * GRID_HASH_X)));
        const gy = Math.max(0, Math.min(GRID_HASH_Y - 1, Math.floor(v * GRID_HASH_Y)));
        let best = phraseRecords[0];
        let bestD2 = Infinity;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = gy + oy;
          if (ny < 0 || ny >= GRID_HASH_Y) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = gx + ox;
            if (nx < 0 || nx >= GRID_HASH_X) continue;
            const bucket = spatialGrid[ny * GRID_HASH_X + nx];
            for (let k = 0; k < bucket.length; k++) {
              const rec = bucket[k];
              const dx = (rec.u - u) * aspect;
              const dy = rec.v - v;
              const d2 = dx * dx + dy * dy;
              if (d2 < bestD2) {
                bestD2 = d2;
                best = rec;
              }
            }
          }
        }
        return best;
      };

      // Ambient twinkling starlight dust
      const ambPos = new Float32Array(AMBIENT_COUNT * 3);
      const ambCol = new Float32Array(AMBIENT_COUNT * 3);
      const ambSize = new Float32Array(AMBIENT_COUNT);
      const ambAlpha = new Float32Array(AMBIENT_COUNT);
      const ambPhase = new Float32Array(AMBIENT_COUNT);
      for (let i = 0; i < AMBIENT_COUNT; i++) {
        ambPos[i * 3] = (Math.random() - 0.5) * portraitW * 1.45;
        ambPos[i * 3 + 1] = (Math.random() - 0.5) * portraitH * 1.3;
        ambPos[i * 3 + 2] = -0.35 + Math.random() * 2.1;
        ambSize[i] = 5 + Math.random() * 12;
        ambAlpha[i] = 0.22 + Math.random() * 0.62;
        ambPhase[i] = Math.random() * 10;
        const c = i % 3 === 0 ? paletteRef.current.c1 : i % 3 === 1 ? paletteRef.current.c2 : paletteRef.current.c3;
        ambCol[i * 3] = 0.58 + c[0] * 0.42;
        ambCol[i * 3 + 1] = 0.58 + c[1] * 0.42;
        ambCol[i * 3 + 2] = 0.58 + c[2] * 0.42;
      }

      const ambGeo = new THREE.BufferGeometry();
      ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
      ambGeo.setAttribute('aColor', new THREE.BufferAttribute(ambCol, 3));
      ambGeo.setAttribute('aSize', new THREE.BufferAttribute(ambSize, 1));
      ambGeo.setAttribute('aAlpha', new THREE.BufferAttribute(ambAlpha, 1));
      ambGeo.setAttribute('aPhase', new THREE.BufferAttribute(ambPhase, 1));

      const starMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: dpr },
        },
        vertexShader: STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const ambPoints = new THREE.Points(ambGeo, starMat);
      ambPoints.frustumCulled = false;
      heroGroup.add(ambPoints);

      // Subtle floating glowing mini hearts pool
      const hPos = new Float32Array(HEART_PARTICLE_COUNT * 3);
      const hVel = new Float32Array(HEART_PARTICLE_COUNT * 3);
      const hLife = new Float32Array(HEART_PARTICLE_COUNT);
      const hMax = new Float32Array(HEART_PARTICLE_COUNT);
      const hSize = new Float32Array(HEART_PARTICLE_COUNT);
      const hAlpha = new Float32Array(HEART_PARTICLE_COUNT);
      const hCol = new Float32Array(HEART_PARTICLE_COUNT * 3);
      const hPhase = new Float32Array(HEART_PARTICLE_COUNT);
      let hCursor = 0;

      for (let i = 0; i < HEART_PARTICLE_COUNT; i++) {
        // Seed a few delicate drifting ambient hearts gently floating around Palak
        hPos[i * 3] = (Math.random() - 0.5) * portraitW * 1.15;
        hPos[i * 3 + 1] = (Math.random() - 0.5) * portraitH;
        hPos[i * 3 + 2] = 0.25 + Math.random() * 0.9;
        hVel[i * 3] = (Math.random() - 0.5) * 0.05;
        hVel[i * 3 + 1] = 0.08 + Math.random() * 0.12;
        hVel[i * 3 + 2] = 0;
        hLife[i] = i < 12 ? 3 + Math.random() * 4 : 0;
        hMax[i] = 7;
        hSize[i] = 16 + Math.random() * 14;
        hAlpha[i] = 0;
        hPhase[i] = Math.random() * 10;
        hCol[i * 3] = 1.0;
        hCol[i * 3 + 1] = 0.52;
        hCol[i * 3 + 2] = 0.74;
      }

      const heartGeo = new THREE.BufferGeometry();
      heartGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
      heartGeo.setAttribute('aColor', new THREE.BufferAttribute(hCol, 3));
      heartGeo.setAttribute('aSize', new THREE.BufferAttribute(hSize, 1));
      heartGeo.setAttribute('aAlpha', new THREE.BufferAttribute(hAlpha, 1));
      heartGeo.setAttribute('aPhase', new THREE.BufferAttribute(hPhase, 1));

      const heartMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: dpr },
        },
        vertexShader: STAR_VERTEX,
        fragmentShader: HEART_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const heartPoints = new THREE.Points(heartGeo, heartMat);
      heartPoints.frustumCulled = false;
      heroGroup.add(heartPoints);

      // Interactive dynamic glitter burst pool
      const bPos = new Float32Array(BURST_COUNT * 3);
      const bVel = new Float32Array(BURST_COUNT * 3);
      const bLife = new Float32Array(BURST_COUNT);
      const bMax = new Float32Array(BURST_COUNT);
      const bSize = new Float32Array(BURST_COUNT);
      const bAlpha = new Float32Array(BURST_COUNT);
      const bCol = new Float32Array(BURST_COUNT * 3);
      const bPhase = new Float32Array(BURST_COUNT);
      let bCursor = 0;

      for (let i = 0; i < BURST_COUNT; i++) {
        bPos[i * 3 + 2] = -50;
        bSize[i] = 12;
        bPhase[i] = Math.random() * 10;
      }

      const burstGeo = new THREE.BufferGeometry();
      burstGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
      burstGeo.setAttribute('aColor', new THREE.BufferAttribute(bCol, 3));
      burstGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
      burstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bAlpha, 1));
      burstGeo.setAttribute('aPhase', new THREE.BufferAttribute(bPhase, 1));

      const burstPoints = new THREE.Points(burstGeo, starMat);
      burstPoints.frustumCulled = false;
      heroGroup.add(burstPoints);

      const emitHeartAtUv = (uvX: number, uvY: number, colorRGB?: [number, number, number]) => {
        const idx = hCursor;
        hCursor = (hCursor + 1) % HEART_PARTICLE_COUNT;
        hPos[idx * 3] = (uvX - 0.5) * portraitW + (Math.random() - 0.5) * 0.14;
        hPos[idx * 3 + 1] = (uvY - 0.5) * portraitH + (Math.random() - 0.5) * 0.14;
        hPos[idx * 3 + 2] = 0.45;
        hVel[idx * 3] = (Math.random() - 0.5) * 0.18;
        hVel[idx * 3 + 1] = 0.34 + Math.random() * 0.25;
        hVel[idx * 3 + 2] = 0.08;
        hLife[idx] = 2.4 + Math.random() * 1.4;
        hMax[idx] = hLife[idx];
        hSize[idx] = 22 + Math.random() * 18;
        const c = colorRGB ?? [1.0, 0.48, 0.72];
        hCol[idx * 3] = c[0];
        hCol[idx * 3 + 1] = c[1];
        hCol[idx * 3 + 2] = c[2];
      };

      const emitGlitterAtUv = (
        uvX: number,
        uvY: number,
        count: number,
        spread = 0.22,
        colorOverride?: [number, number, number]
      ) => {
        const lx = (uvX - 0.5) * portraitW;
        const ly = (uvY - 0.5) * portraitH;
        const pal = paletteRef.current;
        const cols: Array<[number, number, number]> = colorOverride
          ? [colorOverride, [1, 0.96, 0.92], pal.c2]
          : [pal.c1, pal.c2, pal.c3, pal.c4];

        for (let i = 0; i < count; i++) {
          const idx = bCursor;
          bCursor = (bCursor + 1) % BURST_COUNT;
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * spread;
          bPos[idx * 3] = lx + Math.cos(ang) * rad;
          bPos[idx * 3 + 1] = ly + Math.sin(ang) * rad;
          bPos[idx * 3 + 2] = 0.28 + Math.random() * 0.44;
          const spd = 0.14 + Math.random() * 0.52;
          bVel[idx * 3] = Math.cos(ang) * spd;
          bVel[idx * 3 + 1] = Math.sin(ang) * spd + 0.20;
          bVel[idx * 3 + 2] = 0.08 + Math.random() * 0.3;
          const life = 0.7 + Math.random() * 1.1;
          bLife[idx] = life;
          bMax[idx] = life;
          bSize[idx] = 9 + Math.random() * 19;
          const c = cols[Math.floor(Math.random() * cols.length)];
          bCol[idx * 3] = c[0];
          bCol[idx * 3 + 1] = c[1];
          bCol[idx * 3 + 2] = c[2];
        }
      };

      // Emit a sculpted outline heart made of sparkles when Palak holds a finger still!
      const emitFormedHeartAtUv = (uvX: number, uvY: number) => {
        const lx = (uvX - 0.5) * portraitW;
        const ly = (uvY - 0.5) * portraitH;
        const steps = 42;
        for (let i = 0; i < steps; i++) {
          const t = (i / steps) * Math.PI * 2;
          const hx = 16 * Math.sin(t) ** 3;
          const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
          const idx = bCursor;
          bCursor = (bCursor + 1) % BURST_COUNT;
          bPos[idx * 3] = lx + hx * 0.022;
          bPos[idx * 3 + 1] = ly + hy * 0.022;
          bPos[idx * 3 + 2] = 0.42;
          bVel[idx * 3] = hx * 0.008 + (Math.random() - 0.5) * 0.04;
          bVel[idx * 3 + 1] = hy * 0.008 + 0.08;
          bVel[idx * 3 + 2] = 0.06;
          bLife[idx] = 1.65 + Math.random() * 0.45;
          bMax[idx] = bLife[idx];
          bSize[idx] = 16 + Math.random() * 10;
          bCol[idx * 3] = 1.0;
          bCol[idx * 3 + 1] = i % 3 === 0 ? 0.88 : 0.48;
          bCol[idx * 3 + 2] = i % 3 === 0 ? 0.65 : 0.72;
        }
        emitHeartAtUv(uvX, uvY, [1.0, 0.46, 0.70]);
      };

      const pushTrailUv = (uvX: number, uvY: number, strength = 1.0) => {
        for (let i = TRAIL_LEN - 1; i > 0; i--) {
          trailUniforms[i].copy(trailUniforms[i - 1]);
        }
        trailUniforms[0].set(uvX, uvY, strength);
      };

      // Load internal portrait reference field & update instanced 2.5D relief + packed mask texture
      let maskTex: THREE.DataTexture | null = null;
      let portraitReady = false;
      analyzePortrait().then((field: PortraitField) => {
        if (disposed) return;

        // Pack luminance, Sobel edges, and vignette into internal reference mask texture (NEVER rendered as photo!)
        const packed = new Uint8Array(field.width * field.height * 4);
        for (let i = 0; i < field.width * field.height; i++) {
          packed[i * 4] = Math.round(field.luminance[i] * 255);
          packed[i * 4 + 1] = Math.round(field.edges[i] * 255);
          packed[i * 4 + 2] = Math.round(field.vignette[i] * 255);
          packed[i * 4 + 3] = 255;
        }
        maskTex = new THREE.DataTexture(packed, field.width, field.height, THREE.RGBAFormat);
        // Flip Y so texture v=0 matches WebGL bottom & field.luminance row 0 is top
        maskTex.flipY = true;
        maskTex.colorSpace = THREE.NoColorSpace;
        maskTex.minFilter = THREE.LinearFilter;
        maskTex.magFilter = THREE.LinearFilter;
        maskTex.needsUpdate = true;
        textMat.uniforms.uMaskTex.value = maskTex;

        // Sculpt real 2.5D relief Z-position and per-instance highlight scale from Palak's photo
        const offAttr = instGeo.attributes.aOffset as THREE.InstancedBufferAttribute;
        const lumAttr = instGeo.attributes.aLum as THREE.InstancedBufferAttribute;
        const sizeAttr = instGeo.attributes.aSize as THREE.InstancedBufferAttribute;

        for (let i = 0; i < INSTANCE_COUNT; i++) {
          const u = aPortraitUv[i * 2];
          const v = aPortraitUv[i * 2 + 1];
          const lum = field.sampleLuminance(u, v) * field.sampleVignette(u, v);
          const d = field.sampleDepth(u, v);
          offAttr.setZ(i, (d - 0.36) * 0.62);
          lumAttr.setX(i, lum);
          // Slightly bolder text scale in bright highlights (smile, cheeks, pendant) & finer in shadows
          const baseW = aSize[i * 2];
          const baseH = aSize[i * 2 + 1];
          sizeAttr.setXY(i, baseW * (0.94 + lum * 0.16), baseH * (0.92 + lum * 0.24));
        }
        offAttr.needsUpdate = true;
        lumAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;
        portraitReady = true;
      });

      // Refresh phrase atlas once Google Fonts load for razor-sharp Indic, CJK, Arabic & Latin scripts
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (disposed) return;
          const fresh = buildPhraseAtlas(maxAniso);
          textMat.uniforms.uAtlasTex.value = fresh.texture;
          phraseAtlas.dispose();
          phraseAtlas = fresh;
        });
      }

      // Camera, pan, zoom, parallax & gyro state
      let zoomFactor = 1.0;
      let targetZoom = 1.0;
      let panX = 0;
      let panY = 0;
      let targetPanX = 0;
      let targetPanY = 0;
      let rotX = 0;
      let rotY = 0;
      let targetRotX = 0;
      let targetRotY = 0;
      let gyroRotX = 0;
      let gyroRotY = 0;

      const spotTarget = new THREE.Vector2(0.5, 0.56);
      const spotCurrent = new THREE.Vector2(0.5, 0.56);
      let spotPowerTarget = 0;
      let spotPowerCurrent = 0;
      let holdHeartPower = 0;
      let holdHeartTarget = 0;

      // Start completely blank ('waiting') until Palak clicks Open
      let started = false;
      let filmActive = false;
      let filmTime = 0;
      let buildSparkTimer = 0;
      let lastReportedPhase: 'waiting' | 'opening' | 'build' | 'quote' | 'done' = 'waiting';
      cbRef.current.onIntroPhase?.(lastReportedPhase);

      const reportPhase = (p: typeof lastReportedPhase) => {
        if (lastReportedPhase !== p) {
          lastReportedPhase = p;
          cbRef.current.onIntroPhase?.(p);
        }
      };

      let interactedOnce = false;
      const markInteracted = () => {
        if (!interactedOnce) {
          interactedOnce = true;
          cbRef.current.onFirstInteract?.();
        }
      };

      const finishFilm = () => {
        started = true;
        filmActive = false;
        textMat.uniforms.uAssemble.value = 1.15;
        textMat.uniforms.uRevealGlow.value = 0.0;
        targetZoom = 1.0;
        targetPanX = 0;
        targetPanY = 0;
        targetRotX = 0;
        targetRotY = 0;
        spotPowerTarget = 0;
        reportPhase('done');
      };

      // Gyroscope subtle parallax (safe on iOS/Android)
      const handleOrientation = (e: DeviceOrientationEvent) => {
        if (e.gamma === null || e.beta === null) return;
        gyroRotY = THREE.MathUtils.clamp((e.gamma / 45) * 0.16, -0.16, 0.16);
        gyroRotX = THREE.MathUtils.clamp(((e.beta - 45) / 45) * 0.12, -0.12, 0.12);
      };
      let gyroListening = false;
      const enableGyroListener = () => {
        if (!gyroListening && typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
          window.addEventListener('deviceorientation', handleOrientation);
          gyroListening = true;
        }
      };

      // Gesture tracking: pinch-to-zoom, two-finger pan, long-press phrase pick, hold-to-heart, double-tap zoom
      const activePointers = new Map<number, { x: number; y: number }>();
      let prevPinchDist = 0;
      let prevPinchMidX = 0;
      let prevPinchMidY = 0;
      let isPointerDown = false;
      let downStartX = 0;
      let downStartY = 0;
      let lastDragX = 0;
      let lastDragY = 0;
      let lastTapTime = 0;
      let trailAccum = 0;
      let lastHotspotTrigger = 0;
      let longPressTimer: number | null = null;
      let holdHeartTimer: number | null = null;
      let hasTriggeredPickThisGesture = false;

      const clearHoldTimers = () => {
        if (longPressTimer !== null) {
          window.clearTimeout(longPressTimer);
          longPressTimer = null;
        }
        if (holdHeartTimer !== null) {
          window.clearTimeout(holdHeartTimer);
          holdHeartTimer = null;
        }
        holdHeartTarget = 0;
      };

      const raycastUv = (clientX: number, clientY: number): THREE.Vector2 | null => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_ndc, camera);
        _planeNormal.set(0, 0, 1).applyQuaternion(heroGroup.quaternion);
        _plane.setFromNormalAndCoplanarPoint(_planeNormal, heroGroup.position);
        if (_raycaster.ray.intersectPlane(_plane, _hitPoint)) {
          _invMat.copy(heroGroup.matrixWorld).invert();
          _localHit.copy(_hitPoint).applyMatrix4(_invMat);
          const u = THREE.MathUtils.clamp(_localHit.x / portraitW + 0.5, 0, 1);
          const v = THREE.MathUtils.clamp(_localHit.y / portraitH + 0.5, 0, 1);
          return new THREE.Vector2(u, v);
        }
        return null;
      };

      const checkHotspot = (uv: THREE.Vector2, clientX: number, clientY: number) => {
        const now = performance.now();
        if (now - lastHotspotTrigger < 1400) return;
        for (const hs of LOVE_CONFIG.hotspots) {
          const d = Math.hypot((uv.x - hs.u) * aspect, uv.y - hs.v);
          if (d <= hs.radius) {
            lastHotspotTrigger = now;
            if (hs.accent === 'gold') {
              emitGlitterAtUv(uv.x, uv.y, 44, 0.25, [1.0, 0.84, 0.44]);
            } else if (hs.accent === 'rose') {
              emitGlitterAtUv(uv.x, uv.y, 38, 0.26, [1.0, 0.48, 0.72]);
              emitHeartAtUv(uv.x, uv.y, [1.0, 0.5, 0.74]);
            } else {
              emitGlitterAtUv(uv.x, uv.y, 32, 0.24, [0.80, 0.64, 1.0]);
            }
            cbRef.current.onHotspotHit?.({
              id: hs.id,
              message: hs.message,
              accent: hs.accent,
              clientX,
              clientY,
            });
            break;
          }
        }
      };

      const triggerPickAtClient = (clientX: number, clientY: number) => {
        const uv = raycastUv(clientX, clientY);
        if (!uv) return;
        const rec = findNearestPhrase(uv.x, uv.y);
        const phrase = LOVE_PHRASES[rec.phraseIdx];
        textMat.uniforms.uHiddenIdx.value = rec.idx;
        hasTriggeredPickThisGesture = true;
        emitGlitterAtUv(rec.u, rec.v, 22, 0.18);
        cbRef.current.onPickPhrase?.({
          instanceId: rec.idx,
          phrase,
          originClientX: clientX,
          originClientY: clientY,
          currentClientX: clientX,
          currentClientY: clientY,
        });
      };

      const updateSpotAt = (clientX: number, clientY: number, isDown: boolean, allowHotspot = false) => {
        const uv = raycastUv(clientX, clientY);
        if (!uv) return;
        spotTarget.copy(uv);
        spotPowerTarget = 1.0;

        if (modeRef.current !== 'orbit') {
          targetRotY = THREE.MathUtils.clamp((uv.x - 0.5) * 0.22, -0.18, 0.18);
          targetRotX = THREE.MathUtils.clamp(-(uv.y - 0.5) * 0.15, -0.13, 0.13);
        }

        if (isDown && trailAccum > 0.032) {
          pushTrailUv(uv.x, uv.y, 1.0);
          emitGlitterAtUv(uv.x, uv.y, 8, 0.16);
          if (Math.random() < 0.08) emitHeartAtUv(uv.x, uv.y);
          trailAccum = 0;
        }

        if (allowHotspot) checkHotspot(uv, clientX, clientY);

        const rec = findNearestPhrase(uv.x, uv.y);
        cbRef.current.onSpotMove?.({
          clientX,
          clientY,
          uvX: uv.x,
          uvY: uv.y,
          isDown,
          nearestPhrase: LOVE_PHRASES[rec.phraseIdx],
        });
      };

      const handlePointerDown = (e: PointerEvent) => {
        markInteracted();
        if (filmActive) finishFilm();

        canvas.setPointerCapture(e.pointerId);
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        // Two-finger pinch/pan immediately cancels single-finger holds
        if (activePointers.size === 2) {
          clearHoldTimers();
          const pts = Array.from(activePointers.values());
          prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          prevPinchMidX = (pts[0].x + pts[1].x) * 0.5;
          prevPinchMidY = (pts[0].y + pts[1].y) * 0.5;
          return;
        }

        isPointerDown = true;
        hasTriggeredPickThisGesture = false;
        downStartX = e.clientX;
        downStartY = e.clientY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;

        // Double-tap zooms directly into the tapped facial region (or toggles back out)
        const now = performance.now();
        if (now - lastTapTime < 280) {
          clearHoldTimers();
          if (targetZoom < 0.65) {
            targetZoom = 1.0;
            targetPanX = 0;
            targetPanY = 0;
          } else {
            const uv = raycastUv(e.clientX, e.clientY);
            targetZoom = 0.36;
            if (uv) {
              targetPanX = -(uv.x - 0.5) * portraitW * 0.72;
              targetPanY = -(uv.y - 0.5) * portraitH * 0.72;
            }
          }
          lastTapTime = 0;
          return;
        }
        lastTapTime = now;

        if (modeRef.current === 'pick') {
          triggerPickAtClient(e.clientX, e.clientY);
          return;
        }

        if (modeRef.current === 'bloom') {
          updateSpotAt(e.clientX, e.clientY, true, true);
          const uv = raycastUv(e.clientX, e.clientY);
          if (uv) emitGlitterAtUv(uv.x, uv.y, 18, 0.22);

          // Long press picks up the real sentence right under Palak's finger
          clearHoldTimers();
          const cx = e.clientX;
          const cy = e.clientY;
          longPressTimer = window.setTimeout(() => {
            if (isPointerDown && !hasTriggeredPickThisGesture && activePointers.size === 1) {
              triggerPickAtClient(cx, cy);
            }
          }, 340);

          // Extended still hold gently forms a glowing heart!
          holdHeartTimer = window.setTimeout(() => {
            if (isPointerDown && activePointers.size === 1 && !hasTriggeredPickThisGesture) {
              const huv = raycastUv(cx, cy);
              if (huv) {
                textMat.uniforms.uHoldHeartUv.value.copy(huv);
                holdHeartTarget = 1.0;
                emitFormedHeartAtUv(huv.x, huv.y);
                cbRef.current.onHoldHeart?.(cx, cy);
              }
            }
          }, 700);
        }
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (activePointers.has(e.pointerId)) {
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Two-finger pinch zoom + two-finger pan
        if (activePointers.size === 2) {
          clearHoldTimers();
          const pts = Array.from(activePointers.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const midX = (pts[0].x + pts[1].x) * 0.5;
          const midY = (pts[0].y + pts[1].y) * 0.5;

          if (prevPinchDist > 8) {
            const ratio = prevPinchDist / Math.max(8, dist);
            targetZoom = THREE.MathUtils.clamp(targetZoom * ratio, 0.22, 1.38);
          }
          const panScale = 0.0055 * targetZoom;
          targetPanX = THREE.MathUtils.clamp(targetPanX + (midX - prevPinchMidX) * panScale, -1.85, 1.85);
          targetPanY = THREE.MathUtils.clamp(targetPanY - (midY - prevPinchMidY) * panScale, -2.55, 2.55);

          prevPinchDist = dist;
          prevPinchMidX = midX;
          prevPinchMidY = midY;
          return;
        }

        // Cancel stationary long-press/heart if finger starts dragging clearly
        if (isPointerDown && Math.hypot(e.clientX - downStartX, e.clientY - downStartY) > 12) {
          clearHoldTimers();
        }

        if (modeRef.current === 'orbit' && isPointerDown) {
          const dx = e.clientX - lastDragX;
          const dy = e.clientY - lastDragY;
          lastDragX = e.clientX;
          lastDragY = e.clientY;
          targetRotY = THREE.MathUtils.clamp(targetRotY + dx * 0.0062, -0.72, 0.72);
          targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.005, -0.46, 0.46);
          return;
        }

        if (isPointerDown && modeRef.current === 'bloom') {
          updateSpotAt(e.clientX, e.clientY, true, false);
        } else if (!isPointerDown && e.pointerType === 'mouse' && modeRef.current === 'bloom') {
          updateSpotAt(e.clientX, e.clientY, false, false);
        }
      };

      const handlePointerUp = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        if (activePointers.size < 2) prevPinchDist = 0;
        if (activePointers.size === 0) {
          clearHoldTimers();
          isPointerDown = false;
          spotPowerTarget = 0;
          if (modeRef.current !== 'orbit') {
            targetRotX = 0;
            targetRotY = 0;
          }
          cbRef.current.onSpotEnd?.();
        }
      };

      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        markInteracted();
        if (filmActive) finishFilm();
        targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.00085, 0.22, 1.38);
      };

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      };

      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointermove', handlePointerMove);
      canvas.addEventListener('pointerup', handlePointerUp);
      canvas.addEventListener('pointercancel', handlePointerUp);
      canvas.addEventListener('pointerleave', handlePointerUp);
      canvas.addEventListener('wheel', handleWheel, { passive: false });
      canvas.addEventListener('webglcontextlost', handleContextLost, false);

      // Expose imperative methods
      apiRef.current = {
        startReveal: () => {
          started = true;
          if (prefersReducedMotion) {
            finishFilm();
            return;
          }
          filmActive = true;
          filmTime = 0;
          buildSparkTimer = 0;
          targetPanX = 0;
          targetPanY = 0;
          targetRotX = 0;
          targetRotY = 0;
          targetZoom = 1.06;
          textMat.uniforms.uAssemble.value = 0;
          reportPhase('opening');
        },
        replayFilm: () => {
          started = true;
          if (prefersReducedMotion) {
            finishFilm();
            return;
          }
          filmActive = true;
          filmTime = 0;
          buildSparkTimer = 0;
          targetPanX = 0;
          targetPanY = 0;
          targetRotX = 0;
          targetRotY = 0;
          targetZoom = 1.06;
          textMat.uniforms.uAssemble.value = 0;
          reportPhase('opening');
        },
        skipFilm: () => {
          started = true;
          finishFilm();
        },
        triggerBurst: () => {
          if (filmActive) finishFilm();
          const pts: Array<[number, number]> = [
            [0.43, 0.66],
            [0.68, 0.72],
            [0.63, 0.52],
            [0.55, 0.57],
            [0.34, 0.45],
          ];
          pts.forEach(([px, py]) => {
            pushTrailUv(px, py, 1.0);
            emitGlitterAtUv(px, py, 56, 0.36);
            emitHeartAtUv(px, py);
          });
          spotTarget.set(0.54, 0.52);
          spotPowerTarget = 1.0;
          setTimeout(() => {
            if (!isPointerDown) spotPowerTarget = 0;
          }, 950);
        },
        pulseAtClient: (clientX, clientY, emitCount = 8, colorOverride) => {
          const uv = raycastUv(clientX, clientY);
          if (!uv) return;
          spotTarget.copy(uv);
          spotPowerTarget = 1.0;
          pushTrailUv(uv.x, uv.y, 1.0);
          emitGlitterAtUv(uv.x, uv.y, emitCount, 0.18, colorOverride);
        },
        releaseHiddenInstance: (id: number) => {
          if (Math.abs(textMat.uniforms.uHiddenIdx.value - id) < 0.5) {
            textMat.uniforms.uHiddenIdx.value = -1;
          }
        },
        resetView: () => {
          targetZoom = 1.0;
          targetPanX = 0;
          targetPanY = 0;
          targetRotX = 0;
          targetRotY = 0;
          textMat.uniforms.uHiddenIdx.value = -1;
        },
        requestGyro: async () => {
          if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
            return 'unsupported';
          }
          const DOE = DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          };
          if (typeof DOE.requestPermission === 'function') {
            try {
              const res = await DOE.requestPermission();
              if (res === 'granted') enableGyroListener();
              return res;
            } catch {
              return 'denied';
            }
          }
          enableGyroListener();
          return 'granted';
        },
      };

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        fitZ = computeFitZ(w, h);
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(container);

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 85);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      let lastTime = performance.now();
      let elapsed = 0;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;
        trailAccum += dt;

        // Smooth palette transitions
        const pal = paletteRef.current;
        const tu = textMat.uniforms;
        _tmpColor.setRGB(...pal.c1);
        tu.uC1.value.lerp(_tmpColor, Math.min(1, dt * 4));
        auraMat.uniforms.uC1.value.copy(tu.uC1.value);
        _tmpColor.setRGB(...pal.c2);
        tu.uC2.value.lerp(_tmpColor, Math.min(1, dt * 4));
        _tmpColor.setRGB(...pal.c3);
        tu.uC3.value.lerp(_tmpColor, Math.min(1, dt * 4));
        auraMat.uniforms.uC3.value.copy(tu.uC3.value);
        _tmpColor.setRGB(...pal.c4);
        tu.uC4.value.lerp(_tmpColor, Math.min(1, dt * 4));

        // Decay fading trail
        for (let i = 0; i < TRAIL_LEN; i++) {
          if (trailUniforms[i].z > 0) {
            trailUniforms[i].z = Math.max(0, trailUniforms[i].z - dt * 0.44);
          }
        }

        // Bit-by-bit portrait construction after clicking "Open":
        // 0..1.5s: Gentle first sentence "I love you, Palak." over quiet dark canvas
        // 1.5..9.8s: Portrait constructs bit by bit outward from eyes & smile with golden-rose arrival sparks
        // 9.8..13.0s: Poetic quote over the freshly revealed portrait
        // 13.0s+: Smooth handoff to full interactive canvas
        let revealGlow = 0;
        ambPoints.visible = started;
        heartPoints.visible = started;
        auraPlane.visible = started;

        if (!started) {
          tu.uAssemble.value = 0.0;
          spotPowerTarget = 0.0;
        } else if (filmActive) {
          filmTime += dt;
          if (filmTime < 1.5) {
            reportPhase('opening');
            tu.uAssemble.value = 0.0;
            targetZoom = 1.06;
            revealGlow = 0.1;
          } else if (filmTime < 9.8) {
            reportPhase('build');
            const t = (filmTime - 1.5) / 8.3;
            const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const progress = portraitReady ? eased * 1.12 : Math.min(0.45, eased * 0.65);
            tu.uAssemble.value = progress;
            targetZoom = THREE.MathUtils.lerp(1.06, 1.0, eased);
            revealGlow = 0.12 * (1 - eased);

            // Soft shimmering dust sparkling along the expanding construction frontier
            buildSparkTimer += dt;
            if (buildSparkTimer > 0.085) {
              buildSparkTimer = 0;
              const ringR = Math.min(0.62, eased * 0.68);
              const ang = Math.random() * Math.PI * 2;
              const su = THREE.MathUtils.clamp(0.52 + (Math.cos(ang) * ringR) / aspect * 0.85, 0.05, 0.95);
              const sv = THREE.MathUtils.clamp(0.56 + Math.sin(ang) * ringR * 0.85, 0.05, 0.95);
              emitGlitterAtUv(su, sv, 6, 0.14);
              if (Math.random() < 0.25) emitHeartAtUv(su, sv);
            }
          } else if (filmTime < 13.0) {
            reportPhase('quote');
            tu.uAssemble.value = 1.15;
            targetZoom = 1.0;
            revealGlow = 0.0;
            spotPowerTarget = 0.0;
          } else {
            finishFilm();
          }
        }

        // Smooth exponential damping
        zoomFactor = THREE.MathUtils.damp(zoomFactor, targetZoom, 4.8, dt);
        panX = THREE.MathUtils.damp(panX, targetPanX, 6.2, dt);
        panY = THREE.MathUtils.damp(panY, targetPanY, 6.2, dt);
        rotX = THREE.MathUtils.damp(rotX, targetRotX + gyroRotX, 5.4, dt);
        rotY = THREE.MathUtils.damp(rotY, targetRotY + gyroRotY, 5.4, dt);
        spotCurrent.x = THREE.MathUtils.damp(spotCurrent.x, spotTarget.x, 14.0, dt);
        spotCurrent.y = THREE.MathUtils.damp(spotCurrent.y, spotTarget.y, 14.0, dt);
        spotPowerCurrent = THREE.MathUtils.damp(spotPowerCurrent, spotPowerTarget, 6.5, dt);
        holdHeartPower = THREE.MathUtils.damp(holdHeartPower, holdHeartTarget, 4.5, dt);

        heroGroup.rotation.x = rotX;
        heroGroup.rotation.y = rotY;
        heroGroup.position.x = panX;
        heroGroup.position.y = panY;
        camera.position.z = fitZ * zoomFactor;
        camera.lookAt(0, 0, 0);

        tu.uTime.value = elapsed;
        tu.uSpotUv.value.copy(spotCurrent);
        tu.uSpotPower.value = spotPowerCurrent;
        tu.uRevealGlow.value = THREE.MathUtils.damp(tu.uRevealGlow.value, revealGlow, 3.8, dt);
        tu.uHoldHeartPower.value = holdHeartPower;

        // Update glitter particle pool
        starMat.uniforms.uTime.value = elapsed;
        for (let i = 0; i < BURST_COUNT; i++) {
          if (bLife[i] > 0) {
            bLife[i] -= dt;
            const r = Math.max(0, bLife[i] / bMax[i]);
            bPos[i * 3] += bVel[i * 3] * dt;
            bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt;
            bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
            bVel[i * 3] *= 0.96;
            bVel[i * 3 + 1] = bVel[i * 3 + 1] * 0.96 + dt * 0.12;
            bAlpha[i] = r * r;
          } else {
            bAlpha[i] = 0;
          }
        }
        (burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (burstGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
        (burstGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
        (burstGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;

        // Update subtle floating hearts
        heartMat.uniforms.uTime.value = elapsed;
        for (let i = 0; i < HEART_PARTICLE_COUNT; i++) {
          if (hLife[i] > 0) {
            hLife[i] -= dt;
            const r = Math.max(0, hLife[i] / hMax[i]);
            hPos[i * 3] += hVel[i * 3] * dt + Math.sin(elapsed * 1.4 + hPhase[i]) * 0.002;
            hPos[i * 3 + 1] += hVel[i * 3 + 1] * dt;
            hAlpha[i] = Math.sin(r * Math.PI) * 0.78;
          } else {
            hAlpha[i] = 0;
            // Respawn very occasional ambient floating heart
            if (i < 10 && Math.random() < dt * 0.25) {
              hPos[i * 3] = (Math.random() - 0.5) * portraitW * 1.1;
              hPos[i * 3 + 1] = -portraitH * 0.45;
              hPos[i * 3 + 2] = 0.25 + Math.random() * 0.6;
              hVel[i * 3] = (Math.random() - 0.5) * 0.06;
              hVel[i * 3 + 1] = 0.12 + Math.random() * 0.10;
              hLife[i] = 5 + Math.random() * 4;
              hMax[i] = hLife[i];
            }
          }
        }
        (heartGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (heartGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
        (heartGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
        (heartGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;

        renderer.render(scene, camera);

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      if (!isSoftwareGl) renderer.compile(scene, camera);
      tick();

      return () => {
        disposed = true;
        clearHoldTimers();
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        if (gyroListening) window.removeEventListener('deviceorientation', handleOrientation);
        canvas.removeEventListener('pointerdown', handlePointerDown);
        canvas.removeEventListener('pointermove', handlePointerMove);
        canvas.removeEventListener('pointerup', handlePointerUp);
        canvas.removeEventListener('pointercancel', handlePointerUp);
        canvas.removeEventListener('pointerleave', handlePointerUp);
        canvas.removeEventListener('wheel', handleWheel);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        baseQuad.dispose();
        instGeo.dispose();
        textMat.dispose();
        auraGeo.dispose();
        auraMat.dispose();
        ambGeo.dispose();
        burstGeo.dispose();
        heartGeo.dispose();
        starMat.dispose();
        heartMat.dispose();
        dummyMask.dispose();
        if (maskTex) maskTex.dispose();
        phraseAtlas.dispose();
        renderer.dispose();
        if (canvas.parentElement === container) container.removeChild(canvas);
        apiRef.current = null;
      };
    }, []);

    return (
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full overflow-hidden bg-[#07050b]"
        aria-label="Interactive 2.5D typography portrait of Gauri"
      />
    );
  }
);
