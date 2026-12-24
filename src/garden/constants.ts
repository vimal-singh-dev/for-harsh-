export interface PortraitPhoto {
  id: string;
  label: string;
  url: string;
  crop: { sx: number; sy: number; sw: number; sh: number };
  auraHex: number;
  caption: string;
}

export const RECIPIENT_NAME = 'Gauri';

export const PORTRAIT_PHOTOS: PortraitPhoto[] = [
  {
    id: 'gauri-main',
    label: 'Gauri',
    url: '/assets/aistudio/gauri_portrait.jpg',
    crop: { sx: 0.0, sy: 0.0, sw: 1.0, sh: 0.88 },
    auraHex: 0xff70c2,
    caption: 'Every butterfly found its way to you.',
  },
  {
    id: 'gauri-1',
    label: 'Starlight',
    url: '/assets/aistudio/gauri_1.jpg',
    crop: { sx: 0.0, sy: 0.04, sw: 1.0, sh: 0.82 },
    auraHex: 0x7dd3fc,
    caption: 'Your smile lights up the whole night sky.',
  },
  {
    id: 'gauri-2',
    label: 'Golden',
    url: '/assets/aistudio/gauri_2.jpg',
    crop: { sx: 0.0, sy: 0.0, sw: 1.0, sh: 0.82 },
    auraHex: 0xffbe63,
    caption: 'Graceful in every single moment, Gauri.',
  },
  {
    id: 'gauri-3',
    label: 'Marigold',
    url: '/assets/aistudio/gauri_3.jpg',
    crop: { sx: 0.0, sy: 0.08, sw: 1.0, sh: 0.78 },
    auraHex: 0xff9b54,
    caption: 'Warmth that turns every evening into magic.',
  },
  {
    id: 'gauri-4',
    label: 'Crimson',
    url: '/assets/aistudio/gauri_4.jpg',
    crop: { sx: 0.0, sy: 0.0, sw: 1.0, sh: 0.84 },
    auraHex: 0xff5a8a,
    caption: 'Every glance feels like home.',
  },
  {
    id: 'gauri-5',
    label: 'Blossom',
    url: '/assets/aistudio/gauri_5.jpg',
    crop: { sx: 0.0, sy: 0.08, sw: 1.0, sh: 0.78 },
    auraHex: 0xc084fc,
    caption: 'A laugh worth a thousand blooming flowers.',
  },
  {
    id: 'gauri-6',
    label: 'Amber',
    url: '/assets/aistudio/gauri_6.jpg',
    crop: { sx: 0.0, sy: 0.1, sw: 1.0, sh: 0.76 },
    auraHex: 0xe6a14c,
    caption: 'Shining brighter than every star above.',
  },
  {
    id: 'gauri-7',
    label: 'Sunbeam',
    url: '/assets/aistudio/gauri_7.jpg',
    crop: { sx: 0.0, sy: 0.08, sw: 1.0, sh: 0.8 },
    auraHex: 0xf472b6,
    caption: 'Always in bloom, Gauri.',
  },
];

export const TOTAL_DURATION_SECONDS = 26;

export interface GardenChapter {
  id: 'garden' | 'descent' | 'vortex' | 'gauri';
  label: string;
  start: number; // normalized 0..1
  end: number;   // normalized 0..1
  targetT: number;
  caption: string;
  subcaption: string;
}

export const GARDEN_CHAPTERS: GardenChapter[] = [
  {
    id: 'garden',
    label: 'Flower Garden',
    start: 0.0,
    end: 0.22,
    targetT: 0.02,
    caption: 'For you, Gauri — a quiet garden in bloom.',
    subcaption: 'Where every flower held a wish to make you smile.',
  },
  {
    id: 'descent',
    label: 'Through the Blooms',
    start: 0.22,
    end: 0.48,
    targetT: 0.31,
    caption: 'Butterflies waking from the petals.',
    subcaption: 'Rising softly from daisies, golden roses, and dewy moss.',
  },
  {
    id: 'vortex',
    label: 'Butterfly Flight',
    start: 0.48,
    end: 0.72,
    targetT: 0.57,
    caption: 'Every wing took flight toward the moon.',
    subcaption: 'Gathering to form something meant only for you.',
  },
  {
    id: 'gauri',
    label: 'Gauri',
    start: 0.72,
    end: 1.0,
    targetT: 0.9,
    caption: 'Every butterfly found its way to you.',
    subcaption: 'Gauri',
  },
];

// Vibrant natural botanical floral palette
export const FLOWER_PALETTE = [
  0xff4fa3, // vivid rose magenta
  0xff7eb3, // blush sakura pink
  0xff9b54, // warm apricot marigold
  0xffc94d, // sunlit honey gold
  0xffe484, // soft buttercream gold
  0xc86bff, // luminous orchid violet
  0x946dff, // twilight lavender
  0xff4966, // ruby coral rose
  0x59d2ff, // morpho sky blue
  0x7df3e1, // seafoam mint blossom
  0xfff2e8, // creamy pearl ivory
  0xff6b8b, // peony coral pink
];

// Iridescent prism palette for butterflies
export const BUTTERFLY_PALETTE = [
  0xff74c6, // prism pink
  0xffb347, // golden amber
  0x6be5ff, // iridescent cyan
  0xc084fc, // luminous lilac
  0xff6b81, // rose coral
  0xffe066, // champagne yellow
  0x86efac, // jade shimmer
  0xfdf2f8, // pearl opal
];

export const PORTRAIT_CENTER_Y = 26.5;
export const PORTRAIT_CENTER_Z = -4.0;
export const PORTRAIT_WIDTH = 13.8;
export const PORTRAIT_HEIGHT = 17.25;

/**
 * Parametric heart curve scaled to world units (XZ plane).
 * u in [0, 2*PI]
 */
export function sampleHeartContour(u: number, scale = 0.85): { x: number; z: number } {
  const sinU = Math.sin(u);
  const x = 16 * sinU * sinU * sinU;
  const y =
    13 * Math.cos(u) -
    5 * Math.cos(2 * u) -
    2 * Math.cos(3 * u) -
    Math.cos(4 * u);
  return {
    x: x * scale,
    z: -y * scale,
  };
}

/** Deterministic PRNG (Mulberry32) so layouts are rich and reproducible */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getActiveChapter(t: number): GardenChapter {
  for (let i = GARDEN_CHAPTERS.length - 1; i >= 0; i--) {
    if (t >= GARDEN_CHAPTERS[i].start) return GARDEN_CHAPTERS[i];
  }
  return GARDEN_CHAPTERS[0];
}
