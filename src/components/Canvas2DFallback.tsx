import { useEffect, useRef } from 'react';
import { LOVE_PHRASES } from '../lib/phrases';
import { analyzePortrait } from '../lib/portrait';

/**
 * High-contrast Canvas 2D typography portrait fallback if WebGL is unavailable.
 * Renders pure multilingual "I love you, Palak." text with zero raw photo behind it.
 */
export function Canvas2DFallback() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    analyzePortrait().then((field) => {
      if (!active) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = canvas.clientWidth || window.innerWidth;
      const vh = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#07050b';
      ctx.fillRect(0, 0, vw, vh);

      const scale = Math.min(vw / field.aspect, vh) * 0.94;
      const drawH = scale;
      const drawW = scale * field.aspect;
      const ox = (vw - drawW) * 0.5;
      const oy = (vh - drawH) * 0.5;

      ctx.textBaseline = 'middle';
      ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
      const rowH = 10;
      let idx = 0;
      for (let y = 0; y < drawH; y += rowH) {
        let x = 0;
        const v = 1 - y / drawH;
        while (x < drawW) {
          const u = x / drawW;
          const lum = field.sampleLuminance(u, v) * field.sampleVignette(u, v);
          const phrase = LOVE_PHRASES[idx % LOVE_PHRASES.length];
          idx++;
          const alpha = Math.min(1, 0.08 + lum * 0.92);
          const shade = Math.round(160 + lum * 95);
          ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade + 4}, ${alpha.toFixed(2)})`;
          ctx.fillText(phrase.text, ox + x, oy + y);
          x += ctx.measureText(phrase.text).width + 6;
        }
      }
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full bg-[#07050b]"
      aria-label="Typography portrait of Gauri"
    />
  );
}
