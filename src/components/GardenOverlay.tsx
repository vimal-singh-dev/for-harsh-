import {
  ChevronDown,
  ChevronUp,
  Compass,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GARDEN_CHAPTERS,
  PORTRAIT_PHOTOS,
  RECIPIENT_NAME,
  TOTAL_DURATION_SECONDS,
  getActiveChapter,
} from '../scene/constants';

interface GardenOverlayProps {
  timelineT: number;
  isPlaying: boolean;
  mode: 'cinema' | 'walk' | 'orbit';
  isAudioOn: boolean;
  controlsOpen: boolean;
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onReplay: () => void;
  onStartWalk: () => void;
  onToggleMode: () => void;
  onToggleAudio: () => void;
  onTriggerRipple: () => void;
  onToggleControls: () => void;
}

function formatTime(t: number): string {
  const secs = Math.round(t * TOTAL_DURATION_SECONDS);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function GardenOverlay({
  timelineT,
  isPlaying,
  mode,
  isAudioOn,
  controlsOpen,
  onTogglePlay,
  onSeek,
  onReplay,
  onStartWalk,
  onToggleMode,
  onToggleAudio,
  onTriggerRipple,
  onToggleControls,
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

      {/* Bottom Area: Poetic Caption + Collapsible Control Dock */}
      <div className="flex flex-col items-center px-4 pb-4 sm:pb-5">
        <div
          className="pointer-events-none mb-2.5 max-w-2xl text-center px-5 py-2 rounded-xl"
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

        {/* Collapse / Expand toggle button */}
        <button
          type="button"
          onClick={onToggleControls}
          aria-expanded={controlsOpen}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-[#0c0a18]/86 px-3.5 py-1 text-[11px] font-medium tracking-wide text-[#e8d9d2] transition-colors duration-150 hover:bg-[#1a152e]/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70 whitespace-nowrap"
        >
          {controlsOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide controls</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show controls</span>
            </>
          )}
        </button>

        {/* Unified Collapsible Bottom Dock */}
        <div
          className={`pointer-events-auto w-full max-w-[940px] overflow-hidden rounded-2xl border border-white/14 bg-[#0c0a18]/86 px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.55)] transition-all duration-200 ${
            controlsOpen
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-6 opacity-0 h-0 py-0 border-transparent'
          }`}
        >
          {/* Row 1: Playback + Timeline scrubber */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fde2c4] text-[#140e1f] transition-colors duration-150 hover:bg-[#ffe9cf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onReplay}
              aria-label="Replay journey"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/14 bg-white/5 text-[#f3e6de] transition-colors duration-150 hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="flex flex-1 items-center gap-2.5 min-w-0">
              <span className="text-[11px] font-medium tabular-nums text-[#e6d6ce]/85 whitespace-nowrap shrink-0">
                {formatTime(timelineT)}
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.002}
                value={timelineT}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Journey timeline"
                className="garden-scrubber w-full min-w-0"
              />
              <span className="text-[11px] font-medium tabular-nums text-[#c4b4ae]/70 whitespace-nowrap shrink-0">
                {formatTime(1)}
              </span>
            </div>
          </div>

          {/* Row 2: Chapters + Actions */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-2.5">
            <div className="flex items-center gap-1 overflow-x-auto">
              {GARDEN_CHAPTERS.map((ch) => {
                const active = chapter.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSeek(ch.targetT)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70 ${
                      active
                        ? 'bg-[#fde2c4]/18 text-[#ffe9cf] border border-[#fde2c4]/35'
                        : 'text-[#d8c8c0]/80 border border-transparent hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onStartWalk}
                aria-pressed={isWalking}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70 ${
                  isWalking
                    ? 'border-[#fde2c4]/45 bg-[#fde2c4]/20 text-[#ffe9cf]'
                    : 'border-white/12 bg-white/5 text-[#f5e8e0] hover:bg-white/12'
                }`}
              >
                <Footprints className="h-3.5 w-3.5 text-[#f9c993]" />
                <span>Walk inside</span>
              </button>

              <button
                type="button"
                onClick={onTriggerRipple}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#f5e8e0] transition-colors duration-150 hover:bg-white/12 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#f9c993]" />
                <span>Ripple</span>
              </button>

              <button
                type="button"
                onClick={onToggleMode}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde2c4]/70 ${
                  mode === 'orbit'
                    ? 'border-[#fde2c4]/40 bg-[#fde2c4]/18 text-[#ffe9cf]'
                    : 'border-white/12 bg-white/5 text-[#f5e8e0] hover:bg-white/12'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>{mode === 'orbit' ? 'Free orbit' : 'Auto tour'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
