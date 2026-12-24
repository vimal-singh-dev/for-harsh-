import { Volume2, VolumeX } from 'lucide-react';
import {
  PORTRAIT_PHOTOS,
  RECIPIENT_NAME,
  getActiveChapter,
} from '../scene/constants';

interface GardenOverlayProps {
  timelineT: number;
  mode: 'cinema' | 'walk' | 'orbit';
  isAudioOn: boolean;
  onToggleAudio: () => void;
}

export function GardenOverlay({
  timelineT,
  mode,
  isAudioOn,
  onToggleAudio,
}: GardenOverlayProps) {
  const chapter = getActiveChapter(timelineT);
  const isWalking = mode === 'walk';
  const isFinale = !isWalking && chapter.id === 'gauri';
  const currentPhoto = PORTRAIT_PHOTOS[0];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Bar: Gauri Wordmark + Music Button */}
      <header className="flex items-start justify-between px-6 pt-5 sm:px-8 sm:pt-6">
        <div className="pointer-events-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-wide text-[#fff7f0] leading-none">
            {RECIPIENT_NAME}
          </h1>
          <p className="mt-1 text-xs tracking-wide text-[#e8d5cc]/75 whitespace-nowrap">
            A garden of butterflies
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={isAudioOn ? 'Mute music' : 'Play music'}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0c0a18]/82 px-3.5 py-2 text-xs font-medium text-[#f8efe8] transition-colors duration-150 hover:bg-[#1a152e]/92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70 whitespace-nowrap shrink-0"
          >
            {isAudioOn ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#fde2c4]" />
                <span>Sound on</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#d4c4be]/80" />
                <span>Play music</span>
              </>
            )}
          </button>
        </div>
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
          ) : isWalking ? (
            <>
              <p className="font-display italic text-[22px] sm:text-[26px] font-medium tracking-[0.015em] text-[#fff8f2] leading-tight [text-shadow:0_2px_18px_rgba(0,0,0,0.85)]">
                Walking softly inside {RECIPIENT_NAME}&apos;s garden.
              </p>
              <p className="mt-0.5 text-xs sm:text-[13px] tracking-wide text-[#f0dfd6]/85 [text-shadow:0_1px_12px_rgba(0,0,0,0.85)]">
                Drag anywhere to look around · Click any flower to send a breeze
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
  );
}
