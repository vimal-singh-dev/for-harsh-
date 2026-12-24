import React, { useEffect, useRef, useState } from 'react';
import { LovePhrase, PaletteTheme } from '../lib/phrases';

export interface ActivePickedPhrase {
  uid: number;
  instanceId: number;
  phrase: LovePhrase;
  originX: number;
  originY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dragging: boolean;
  returning: boolean;
  releasedAt: number | null;
}

interface FloatingPhrasesLayerProps {
  items: ActivePickedPhrase[];
  palette: PaletteTheme;
  onUpdateItems: (updater: (prev: ActivePickedPhrase[]) => ActivePickedPhrase[]) => void;
  onReturnComplete: (uid: number, instanceId: number) => void;
  onDragPulse: (clientX: number, clientY: number, colorHex: string) => void;
}

const GLITTER_STARS = [
  { left: '6%', top: '10%', size: 12, delay: '0s', dur: '1.6s' },
  { left: '94%', top: '16%', size: 13, delay: '0.4s', dur: '1.9s' },
  { left: '14%', top: '88%', size: 10, delay: '0.75s', dur: '1.5s' },
  { left: '86%', top: '84%', size: 11, delay: '0.2s', dur: '1.8s' },
];

function GlitterStar({
  left,
  top,
  size,
  delay,
  dur,
  tint,
}: {
  left: string;
  top: string;
  size: number;
  delay: string;
  dur: string;
  tint: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      className="phrase-glitter-star pointer-events-none absolute"
      style={
        {
          left,
          top,
          '--twinkle-delay': delay,
          '--twinkle-dur': dur,
          filter: `drop-shadow(0 0 7px ${tint})`,
        } as React.CSSProperties
      }
    >
      <path
        d="M12 0 L14.4 9.6 L24 12 L14.4 14.4 L12 24 L9.6 14.4 L0 12 L9.6 9.6 Z"
        fill="#fffaf5"
      />
    </svg>
  );
}

/**
 * Renders picked-up multilingual phrases directly pulled from Palak's portrait.
 * Uses Pointer Events + pointer capture for reliable mobile dragging, spring-based
 * motion, a brief float on release, and smooth return to the phrase's original position.
 */
export function FloatingPhrasesLayer({
  items,
  palette,
  onUpdateItems,
  onReturnComplete,
  onDragPulse,
}: FloatingPhrasesLayerProps) {
  const [draggingUid, setDraggingUid] = useState<number | null>(null);
  const offsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // Smooth spring physics loop: briefly floats after release, then springs gently home
  useEffect(() => {
    if (items.length === 0) return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const current = itemsRef.current;
      let anyNeedsTick = false;
      const completed: Array<{ uid: number; instanceId: number }> = [];

      const next = current.map((it) => {
        if (it.dragging) {
          anyNeedsTick = true;
          return it;
        }
        const elapsedSinceRelease = it.releasedAt ? (now - it.releasedAt) / 1000 : 0;

        // Float softly for 2.2s after release before springing home
        if (!it.returning && it.releasedAt && elapsedSinceRelease < 2.2) {
          anyNeedsTick = true;
          const vx = it.vx * Math.exp(-3.2 * dt);
          const vy = it.vy * Math.exp(-3.2 * dt) - 10 * dt * 0.25;
          return {
            ...it,
            x: it.x + vx * dt,
            y: it.y + vy * dt,
            vx,
            vy,
          };
        }

        // Smooth spring return back to original portrait coordinates
        const tx = it.originX;
        const ty = it.originY;
        const dx = tx - it.x;
        const dy = ty - it.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 2.5 && Math.hypot(it.vx, it.vy) < 12) {
          completed.push({ uid: it.uid, instanceId: it.instanceId });
          return { ...it, returning: true, x: tx, y: ty, vx: 0, vy: 0 };
        }
        anyNeedsTick = true;
        const k = 28; // gentle spring stiffness
        const damping = 8.4; // critically calm settle
        const ax = k * dx - damping * it.vx;
        const ay = k * dy - damping * it.vy;
        const vx = it.vx + ax * dt;
        const vy = it.vy + ay * dt;
        return {
          ...it,
          returning: true,
          x: it.x + vx * dt,
          y: it.y + vy * dt,
          vx,
          vy,
        };
      });

      if (completed.length > 0) {
        const doneIds = new Set(completed.map((c) => c.uid));
        onUpdateItems(() => next.filter((it) => !doneIds.has(it.uid)));
        completed.forEach((c) => onReturnComplete(c.uid, c.instanceId));
      } else {
        onUpdateItems(() => next);
      }

      if (anyNeedsTick) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [items.length, onReturnComplete, onUpdateItems]);

  const clampPos = (x: number, y: number) => {
    const padX = 78;
    const padTop = 72;
    const padBottom = 112;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    return {
      x: Math.max(padX, Math.min(vw - padX, x)),
      y: Math.max(padTop, Math.min(vh - padBottom, y)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, item: ActivePickedPhrase) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingUid(item.uid);
    offsetRef.current = { dx: e.clientX - item.x, dy: e.clientY - item.y };
    onUpdateItems((prev) =>
      prev.map((it) =>
        it.uid === item.uid
          ? { ...it, dragging: true, returning: false, releasedAt: null, vx: 0, vy: 0 }
          : it
      )
    );
    onDragPulse(e.clientX, e.clientY, item.phrase.colorHex);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, item: ActivePickedPhrase) => {
    if (draggingUid !== item.uid) return;
    e.stopPropagation();
    const nextPos = clampPos(e.clientX - offsetRef.current.dx, e.clientY - offsetRef.current.dy);
    onUpdateItems((prev) =>
      prev.map((it) =>
        it.uid === item.uid
          ? {
              ...it,
              vx: (nextPos.x - it.x) * 14,
              vy: (nextPos.y - it.y) * 14,
              x: nextPos.x,
              y: nextPos.y,
            }
          : it
      )
    );
    onDragPulse(e.clientX, e.clientY, item.phrase.colorHex);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>, item: ActivePickedPhrase) => {
    if (draggingUid !== item.uid) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    setDraggingUid(null);
    const releaseTime = performance.now();
    onUpdateItems((prev) =>
      prev.map((it) =>
        it.uid === item.uid ? { ...it, dragging: false, releasedAt: releaseTime } : it
      )
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden" aria-live="polite">
      {items.map((item) => {
        const isDragging = item.dragging || draggingUid === item.uid;
        const scale = item.returning ? 0.88 : isDragging ? 1.18 : 1.08;
        const opacity = item.returning ? 0.72 : 1;

        return (
          <div
            key={item.uid}
            role="button"
            tabIndex={0}
            aria-label={`${item.phrase.lang}: ${item.phrase.text}. Drag anywhere across the screen.`}
            onPointerDown={(e) => handlePointerDown(e, item)}
            onPointerMove={(e) => handlePointerMove(e, item)}
            onPointerUp={(e) => handlePointerUp(e, item)}
            onPointerCancel={(e) => handlePointerUp(e, item)}
            className="pointer-events-auto absolute touch-none cursor-grab active:cursor-grabbing select-none"
            style={{
              left: `${item.x}px`,
              top: `${item.y}px`,
              opacity,
              transform: `translate(-50%, -50%) scale(${scale})`,
              zIndex: isDragging ? 45 : 28,
              transition: isDragging ? 'none' : 'opacity 280ms ease, transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform, left, top, opacity',
            }}
          >
            <div className="phrase-bloom">
              <div
                className="relative px-4 py-2 text-center"
                style={{
                  filter: `drop-shadow(0 0 18px ${item.phrase.colorHex}) drop-shadow(0 2px 14px rgba(0,0,0,0.92))`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[-12px] rounded-full opacity-55"
                  style={{
                    background: `radial-gradient(ellipse at center, ${palette.glowRgba} 0%, rgba(7,5,11,0) 72%)`,
                  }}
                />
                {GLITTER_STARS.map((s, idx) => (
                  <GlitterStar key={idx} {...s} tint={item.phrase.colorHex} />
                ))}
                <span
                  dir={item.phrase.rtl ? 'rtl' : 'ltr'}
                  className="relative block whitespace-nowrap font-multilang text-[22px] sm:text-[26px] font-semibold tracking-[0.01em] leading-tight"
                  style={{ color: item.phrase.colorHex }}
                >
                  {item.phrase.text}
                </span>
                <span className="relative mt-0.5 block whitespace-nowrap text-[11px] font-medium tracking-[0.05em] text-white/88">
                  {item.phrase.lang}
                  {item.phrase.roman ? ` · ${item.phrase.roman}` : ''}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
