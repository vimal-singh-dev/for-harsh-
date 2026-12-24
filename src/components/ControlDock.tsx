import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Hand,
  Heart,
  Move,
  Orbit,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PALETTES, PaletteTheme } from '../lib/phrases';
import { InteractionMode } from './LovePortraitScene';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ControlDockProps {
  mode: InteractionMode;
  onModeChange: (mode: InteractionMode) => void;
  palette: PaletteTheme;
  onPaletteChange: (p: PaletteTheme) => void;
  audioOn: boolean;
  onToggleAudio: () => void;
  onOpenLetter: () => void;
  onReplay: () => void;
  onReset: () => void;
  onEnableGyro: () => void;
  gyroActive: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function ControlDock({
  mode,
  onModeChange,
  palette,
  onPaletteChange,
  audioOn,
  onToggleAudio,
  onOpenLetter,
  onReplay,
  onReset,
  onEnableGyro,
  gyroActive,
  collapsed,
  onToggleCollapse,
}: ControlDockProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <>
      <div className="fixed bottom-0 left-0 right-0 z-30 flex flex-col items-center px-3 pb-safe pointer-events-none">
        {/* Collapse / expand handle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Show controls' : 'Hide controls'}
          className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-t-xl rounded-b-md border border-white/14 bg-[#0a0810]/88 px-3.5 py-1 text-[11px] font-medium tracking-[0.04em] text-white/75 transition-colors hover:text-white active:scale-[0.98]"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Hide</span>
            </>
          )}
        </button>

        {/* Minimal translucent obsidian bar (zero backdrop-filter over WebGL) */}
        <div
          className={`pointer-events-auto w-full max-w-[520px] rounded-2xl border border-white/12 bg-[#0a0810]/90 px-2.5 py-2 shadow-2xl shadow-black/70 transition-all duration-200 ${
            collapsed
              ? 'translate-y-[120%] opacity-0 pointer-events-none h-0 overflow-hidden py-0 border-0'
              : 'translate-y-0 opacity-100'
          }`}
        >
          {/* Row 1: Modes + Heart letter + Replay + Reset + Sound */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.05] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onModeChange('bloom')}
                className={`flex min-h-[38px] items-center gap-1 rounded-[10px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  mode === 'bloom' ? 'bg-white/15 text-white' : 'text-white/62 hover:text-white'
                }`}
              >
                <Hand className="h-3.5 w-3.5 shrink-0" />
                <span>Bloom</span>
              </button>
              <button
                type="button"
                onClick={() => onModeChange('pick')}
                className={`flex min-h-[38px] items-center gap-1 rounded-[10px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  mode === 'pick' ? 'bg-white/15 text-white' : 'text-white/62 hover:text-white'
                }`}
              >
                <Move className="h-3.5 w-3.5 shrink-0" />
                <span>Drag</span>
              </button>
              <button
                type="button"
                onClick={() => onModeChange('orbit')}
                className={`flex min-h-[38px] items-center gap-1 rounded-[10px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  mode === 'orbit' ? 'bg-white/15 text-white' : 'text-white/62 hover:text-white'
                }`}
              >
                <Orbit className="h-3.5 w-3.5 shrink-0" />
                <span>Tilt</span>
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenLetter}
                aria-label="Open love letter"
                title="Personal love letter"
                className="flex h-[38px] w-[36px] items-center justify-center rounded-xl border border-[#ff9ec8]/35 bg-[#ff75b2]/14 text-[#ffb6d6] transition-transform active:scale-95 hover:bg-[#ff75b2]/24"
              >
                <Heart className="h-3.5 w-3.5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onReplay}
                aria-label="Replay opening sequence"
                title="Replay intro"
                className="flex h-[38px] w-[34px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/80 transition-transform active:scale-95 hover:bg-white/[0.1] hover:text-white"
              >
                <Play className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onReset}
                aria-label="Reset portrait view"
                title="Reset"
                className="flex h-[38px] w-[34px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/75 transition-transform active:scale-95 hover:bg-white/[0.1] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleAudio}
                aria-label={audioOn ? 'Mute chimes' : 'Enable chimes'}
                title={audioOn ? 'Mute chimes' : 'Enable chimes'}
                className={`flex h-[38px] w-[34px] items-center justify-center rounded-xl border transition-transform active:scale-95 ${
                  audioOn
                    ? 'border-white/25 bg-white/15 text-white'
                    : 'border-white/10 bg-white/[0.04] text-white/68 hover:text-white'
                }`}
              >
                {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Row 2: Color palette swatches + optional Gyro + optional PWA install */}
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2 px-1">
            <div className="flex items-center gap-2.5" role="group" aria-label="Color palette">
              {PALETTES.map((p) => {
                const active = p.id === palette.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-label={`${p.name} palette`}
                    aria-pressed={active}
                    onClick={() => onPaletteChange(p)}
                    className={`h-5 w-5 rounded-full transition-transform active:scale-90 ${
                      active
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0a0810] scale-110'
                        : 'opacity-72 hover:opacity-100'
                    }`}
                    style={{ background: p.swatch }}
                  />
                );
              })}
              <span className="ml-1 hidden sm:inline text-[11px] font-medium text-white/55 whitespace-nowrap">
                {palette.name}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onEnableGyro}
                aria-label="Enable gentle gyroscope parallax"
                className={`flex items-center gap-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  gyroActive ? 'text-[#ffd58f]' : 'text-white/58 hover:text-white'
                }`}
              >
                <Compass className="h-3 w-3" />
                <span>Gyro</span>
              </button>

              {!isInstalled && (isInstallable || isIOS) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) install();
                    else setShowIOSGuide(true);
                  }}
                  aria-label="Install app"
                  className="flex items-center gap-1 text-[11px] font-medium text-white/75 hover:text-white whitespace-nowrap"
                >
                  <Download className="h-3 w-3" />
                  <span>Install</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Guided iOS Safari Add to Home Screen instructions */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="relative w-full max-w-xs rounded-2xl border border-white/15 bg-[#0e0916] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Close instructions"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-white/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-2xl font-medium italic">Save to Home Screen</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/78">
              1. Tap the <strong>Share</strong> button in Safari.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-white/12 text-xs font-medium text-white hover:bg-white/20"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
