/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Flower2, RotateCcw } from 'lucide-react';
import {
  HotspotHitEvent,
  LovePortraitScene,
  LovePortraitSceneHandle,
  PickedPhraseEvent,
  SpotEventPayload,
} from './components/LovePortraitScene';
import {
  ActivePickedPhrase,
  FloatingPhrasesLayer,
} from './components/FloatingPhrasesLayer';
import { IntroOverlay, IntroPhase } from './components/IntroOverlay';
import { Canvas2DFallback } from './components/Canvas2DFallback';
import { BloomingGardenView } from './components/BloomingGardenView';
import { LovePhrase, PALETTES } from './lib/phrases';
import { LOVE_CONFIG } from './config/loveConfig';
import { sparkleAudio } from './lib/audio';

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [1, 0.55, 0.78];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export default function App() {
  const sceneRef = useRef<LovePortraitSceneHandle | null>(null);
  const uidCounterRef = useRef(1);
  const hotspotTimerRef = useRef<number | null>(null);

  const [palette] = useState(PALETTES[0]);
  const [page, setPage] = useState<'portrait' | 'garden'>('portrait');
  const [webglFailed, setWebglFailed] = useState(false);
  const [introPhase, setIntroPhase] = useState<IntroPhase>('waiting');

  const [pickedPhrases, setPickedPhrases] = useState<ActivePickedPhrase[]>([]);
  const [activeWhisper, setActiveWhisper] = useState<{
    phrase: LovePhrase;
    x: number;
    y: number;
  } | null>(null);
  const [hotspotToast, setHotspotToast] = useState<{
    message: string;
    accent: 'lavender' | 'rose' | 'gold';
  } | null>(null);

  useEffect(() => {
    return () => {
      if (hotspotTimerRef.current !== null) window.clearTimeout(hotspotTimerRef.current);
      sparkleAudio.stopMusic();
    };
  }, []);

  const showToast = useCallback((message: string, accent: 'lavender' | 'rose' | 'gold') => {
    if (hotspotTimerRef.current !== null) window.clearTimeout(hotspotTimerRef.current);
    setHotspotToast({ message, accent });
    hotspotTimerRef.current = window.setTimeout(() => {
      setHotspotToast(null);
      hotspotTimerRef.current = null;
    }, 2800);
  }, []);

  const handleSpotMove = useCallback((payload: SpotEventPayload) => {
    if (payload.isDown) {
      setActiveWhisper({
        phrase: payload.nearestPhrase,
        x: payload.clientX,
        y: payload.clientY,
      });
      sparkleAudio.playSparkle(0.38, payload.nearestPhrase.hue);
    } else {
      setActiveWhisper(null);
    }
  }, []);

  const handleSpotEnd = useCallback(() => {
    setActiveWhisper(null);
  }, []);

  const handlePickPhrase = useCallback((ev: PickedPhraseEvent) => {
    const uid = uidCounterRef.current++;
    setActiveWhisper(null);
    setPickedPhrases((prev) => {
      const trimmed = prev.length >= 5 ? prev.slice(prev.length - 4) : prev;
      return [
        ...trimmed,
        {
          uid,
          instanceId: ev.instanceId,
          phrase: ev.phrase,
          originX: ev.originClientX,
          originY: ev.originClientY,
          x: ev.currentClientX,
          y: ev.currentClientY,
          vx: 0,
          vy: 0,
          dragging: false,
          returning: false,
          releasedAt: performance.now(),
        },
      ];
    });
    sparkleAudio.playSparkle(0.8, ev.phrase.hue);
  }, []);

  const handleReturnComplete = useCallback((uid: number, instanceId: number) => {
    sceneRef.current?.releaseHiddenInstance(instanceId);
    setPickedPhrases((prev) => prev.filter((it) => it.uid !== uid));
  }, []);

  const handleDragPulse = useCallback((clientX: number, clientY: number, colorHex: string) => {
    sceneRef.current?.pulseAtClient(clientX, clientY, 6, hexToRgbTuple(colorHex));
  }, []);

  const handleHotspotHit = useCallback(
    (ev: HotspotHitEvent) => {
      showToast(ev.message, ev.accent);
      sparkleAudio.playBloomChord();
    },
    [showToast]
  );

  const handleHoldHeart = useCallback(() => {
    showToast('Every heartbeat says your name, Gauri.', 'rose');
    sparkleAudio.playBloomChord();
  }, [showToast]);

  const handleStart = useCallback(() => {
    sparkleAudio.startMusic(true);
    if (webglFailed || !sceneRef.current) {
      setIntroPhase('done');
      return;
    }
    sceneRef.current.startReveal();
  }, [webglFailed]);

  const handleReplay = useCallback(() => {
    setPickedPhrases([]);
    setHotspotToast(null);
    sparkleAudio.startMusic(true);
    sceneRef.current?.replayFilm();
  }, []);

  const handleSkipIntro = useCallback(() => {
    sceneRef.current?.skipFilm();
  }, []);

  const handleEnterBloomingGarden = useCallback(() => {
    sparkleAudio.stopMusic();
    setPage('garden');
  }, []);

  if (page === 'garden') {
    return <BloomingGardenView />;
  }

  const isIntroRunning = introPhase !== 'done';
  const whisperLeft = activeWhisper
    ? Math.max(100, Math.min(window.innerWidth - 100, activeWhisper.x))
    : 0;
  const whisperTop = activeWhisper ? Math.max(82, activeWhisper.y - 52) : 0;

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#07050b] text-white">
      {/* Main artwork: pure typography 2.5D portrait (with Canvas 2D fallback if WebGL fails) */}
      {webglFailed ? (
        <Canvas2DFallback />
      ) : (
        <LovePortraitScene
          ref={sceneRef}
          mode="bloom"
          palette={palette}
          onSpotMove={handleSpotMove}
          onSpotEnd={handleSpotEnd}
          onPickPhrase={handlePickPhrase}
          onHotspotHit={handleHotspotHit}
          onHoldHeart={handleHoldHeart}
          onIntroPhase={setIntroPhase}
          onWebGLUnavailable={() => setWebglFailed(true)}
          onFirstInteract={() => {}}
        />
      )}

      {/* Top bar: For Gauri + Replay & Blooming Garden buttons (hidden on blank opening page) */}
      {introPhase !== 'waiting' && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-0 left-0 right-0 z-10 h-20 bg-gradient-to-b from-[#07050b]/85 via-[#07050b]/35 to-transparent"
          />
          <header className="pointer-events-none fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-5 pt-safe">
            <h1 className="font-display text-[26px] sm:text-[30px] font-medium italic tracking-[0.01em] text-white/95 whitespace-nowrap shrink-0">
              {LOVE_CONFIG.shortTitle}
            </h1>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleEnterBloomingGarden}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#ffb6d6]/35 bg-[#ff75b2]/14 px-3.5 py-1.5 text-xs font-medium text-[#ffd7e8] transition-colors hover:bg-[#ff75b2]/26 active:scale-95 whitespace-nowrap shrink-0"
              >
                <Flower2 className="h-3.5 w-3.5" />
                <span>Blooming Garden</span>
              </button>

              <button
                type="button"
                onClick={handleReplay}
                aria-label="Replay"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0a0810]/80 px-3.5 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 active:scale-95 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Replay</span>
              </button>
            </div>
          </header>
        </>
      )}

      {/* Blank landing page & cinematic opening sequence overlay */}
      <IntroOverlay phase={introPhase} onStart={handleStart} onSkip={handleSkipIntro} />

      {/* Picked-up spring-physics draggable multilingual love messages */}
      <FloatingPhrasesLayer
        items={pickedPhrases}
        palette={palette}
        onUpdateItems={setPickedPhrases}
        onReturnComplete={handleReturnComplete}
        onDragPulse={handleDragPulse}
      />

      {/* Live finger-following whisper showing nearest phrase language & translation */}
      {activeWhisper && !isIntroRunning && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-full px-3 py-1 text-center"
          style={{
            left: `${whisperLeft}px`,
            top: `${whisperTop}px`,
            filter: `drop-shadow(0 0 12px ${activeWhisper.phrase.colorHex}) drop-shadow(0 2px 10px rgba(0,0,0,0.92))`,
          }}
        >
          <span
            dir={activeWhisper.phrase.rtl ? 'rtl' : 'ltr'}
            className="block whitespace-nowrap font-multilang text-[18px] font-semibold leading-tight"
            style={{ color: activeWhisper.phrase.colorHex }}
          >
            {activeWhisper.phrase.text}
          </span>
          <span className="block whitespace-nowrap text-[10px] font-medium tracking-[0.06em] text-white/80">
            {activeWhisper.phrase.lang}
          </span>
        </div>
      )}

      {/* Hidden hotspot / hold-to-heart poetic whisper toast */}
      {hotspotToast && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed left-0 right-0 top-16 z-30 flex justify-center px-6 phrase-bloom"
        >
          <p
            className={`text-center font-display text-[20px] italic tracking-[0.01em] ${
              hotspotToast.accent === 'gold'
                ? 'text-[#ffe099]'
                : hotspotToast.accent === 'rose'
                ? 'text-[#ffbad8]'
                : 'text-[#e3c8ff]'
            }`}
            style={{
              textShadow: '0 2px 16px rgba(5, 3, 10, 0.95), 0 0 12px rgba(255,140,190,0.35)',
            }}
          >
            {hotspotToast.message}
          </p>
        </div>
      )}

      {/* Bottom message & button once the 56-language portrait completes */}
      {!isIntroRunning && (
        <div className="pointer-events-none fixed inset-x-0 bottom-7 z-30 flex justify-center px-6 phrase-bloom">
          <button
            type="button"
            onClick={handleEnterBloomingGarden}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#ffb6d6]/45 bg-[#0a0810]/82 px-6 py-2.5 font-display text-[19px] sm:text-[21px] italic tracking-[0.02em] text-[#ffe3ef] shadow-[0_0_28px_rgba(255,118,174,0.28)] transition-all duration-200 hover:border-[#ffb6d6]/75 hover:bg-[#ff75b2]/20 active:scale-95"
          >
            <Flower2 className="h-4 w-4 text-[#ff9ec8]" />
            <span>Enter the blooming world</span>
          </button>
        </div>
      )}
    </main>
  );
}
