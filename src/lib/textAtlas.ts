import * as THREE from 'three';
import { LOVE_PHRASES } from './phrases';

export const ATLAS_COLS = 7;
export const ATLAS_ROWS = 8;

export interface PhraseAtlas {
  texture: THREE.CanvasTexture;
  cellWidths: Float32Array; // normalized horizontal fill 0..1 per phrase
  cols: number;
  rows: number;
  dispose: () => void;
}

const FONT_STACK =
  "'Cormorant Garamond', 'Noto Sans Devanagari', 'Noto Sans Gujarati', 'Noto Sans Bengali', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Arabic', 'Noto Sans Thai', 'Noto Sans JP', 'Noto Sans KR', 'Plus Jakarta Sans', sans-serif";

/**
 * Generates a single crisp shared GPU texture atlas containing all 56 genuine translations
 * of "I love you, Palak." arranged cleanly in a 7×8 grid (one complete readable phrase per cell).
 * Zero overlapping or sliced words when zoomed in!
 */
export function buildPhraseAtlas(maxAnisotropy = 4): PhraseAtlas {
  const canvas = document.createElement('canvas');
  // 2048×1024 guarantees crisp rendering across all Android Chrome & iPhone Safari WebGL drivers
  canvas.width = 2048;
  canvas.height = 1024;
  const actualCellW = canvas.width / ATLAS_COLS;
  const actualCellH = canvas.height / ATLAS_ROWS;

  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cellWidths = new Float32Array(ATLAS_COLS * ATLAS_ROWS);

  for (let i = 0; i < LOVE_PHRASES.length && i < ATLAS_COLS * ATLAS_ROWS; i++) {
    const phrase = LOVE_PHRASES[i];
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    const x0 = col * actualCellW;
    const y0 = row * actualCellH;
    const cx = x0 + actualCellW * 0.5;
    const cy = y0 + actualCellH * 0.52;

    const maxDrawW = actualCellW * 0.90;
    let fontSize = Math.round(actualCellH * 0.52);
    ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
    let measured = ctx.measureText(phrase.text).width;

    if (measured > maxDrawW && measured > 0) {
      fontSize = Math.max(20, Math.floor(fontSize * (maxDrawW / measured)));
      ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
      measured = ctx.measureText(phrase.text).width;
    }

    cellWidths[i] = Math.max(0.42, Math.min(0.95, measured / actualCellW));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(phrase.text, cx, cy, maxDrawW);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;

  return {
    texture,
    cellWidths,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
    dispose: () => {
      texture.dispose();
    },
  };
}
