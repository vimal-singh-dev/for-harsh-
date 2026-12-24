import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { GauriGardenScene } from '../garden/GauriGardenScene';
import { GardenAudioEngine } from '../garden/audioEngine';
import {
  PORTRAIT_PHOTOS,
  RECIPIENT_NAME,
  getActiveChapter,
} from '../garden/constants';

export function BloomingGardenView() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GauriGardenScene | null>(null);
  const audioRef = useRef<GardenAudioEngine | null>(null);

  const [timelineT, setTimelineT] = useState(0);
  const [mode, setMode] = useState<'cinema' | 'walk' | 'orbit'>('cinema');
  const [activePortrait, setActivePortrait] = useState(0);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new GardenAudioEngine();
    audioRef.current = audio;
    audio.start();

    const unlockAudio = () => {
      audio.resumeIfNeeded();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);

    const scene = new GauriGardenScene(container, {
      onTimelineChange: (t) => setTimelineT(t),
      onModeChange: (nextMode) => setMode(nextMode),
      onPortraitChange: (index) => setActivePortrait(index),
      onContextLost: (lost) => setContextLost(lost),
      onRippleSound: () => audio.playRippleChime(),
    });
    sceneRef.current = scene;

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      scene.dispose();
      audio.dispose();
      sceneRef.current = null;
      audioRef.current = null;
    };
  }, []);

  const handleReplay = useCallback(() => {
    setMode('cinema');
    sceneRef.current?.replay();
  }, []);

  const chapter = getActiveChapter(timelineT);
  const isWalking = mode === 'walk';
  const isFinale = !isWalking && chapter.id === 'gauri';
  const currentPhoto = PORTRAIT_PHOTOS[activePortrait] ?? PORTRAIT_PHOTOS[0];

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#060612]">
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {contextLost && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#060612] px-6 text-center">
          <img
            src={PORTRAIT_PHOTOS[0].url}
            alt={`Portrait of ${RECIPIENT_NAME}`}
            referrerPolicy="no-referrer"
            className="mb-4 h-44 w-36 rounded-2xl object-cover border border-white/15"
          />
          <p className="font-display italic text-2xl text-[#fff7f0]">
            Restoring {RECIPIENT_NAME}&apos;s garden...
          </p>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
        {/* Top Bar: Gauri Wordmark + Replay button only */}
        <header className="flex items-start justify-between px-6 pt-5 sm:px-8 sm:pt-6">
          <div className="pointer-events-auto">
            <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-wide text-[#fff7f0] leading-none">
              {RECIPIENT_NAME}
            </h1>
            <p className="mt-1 text-xs tracking-wide text-[#e8d5cc]/75 whitespace-nowrap">
              A garden of butterflies
            </p>
          </div>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay journey"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0c0a18]/82 px-3.5 py-2 text-xs font-medium text-[#f8efe8] transition-colors duration-150 hover:bg-[#1a152e]/92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#fde2c4]" />
            <span>Replay</span>
          </button>
        </header>

        {/* Bottom Area: Poetic Caption (controls permanently hidden) */}
        <div className="flex flex-col items-center px-4 pb-6 sm:pb-8">
          <div
            className="pointer-events-none max-w-2xl text-center px-5 py-2 rounded-xl"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(6, 5, 16, 0.72) 0%, rgba(6, 5, 16, 0.0) 80%)',
            }}
          >
            {isFinale ? (
              <>
                <p className="font-display italic text-[22px] sm:text-[26px] font-medium tracking-[0.015em] text-[#fff6ef] leading-tight [text-shadow:0_2px_16px_rgba(0,0,0,0.92)]">
                  {currentPhoto.caption}
                </p>
                <p className="mt-1 font-display text-sm sm:text-base font-medium tracking-[0.14em] text-[#fde2c4] [text-shadow:0_2px_14px_rgba(253,212,168,0.45)]">
                  For {RECIPIENT_NAME}
                </p>
              </>
            ) : (
              <>
                <p className="font-display italic text-[22px] sm:text-[26px] font-medium tracking-[0.015em] text-[#fff8f2] leading-tight [text-shadow:0_2px_18px_rgba(0,0,0,0.85)]">
                  {chapter.caption}
                </p>
                <p className="mt-0.5 text-xs sm:text-[13px] tracking-wide text-[#f0dfd6]/85 [text-shadow:0_1px_12px_rgba(0,0,0,0.85)]">
                  {chapter.subcaption}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
