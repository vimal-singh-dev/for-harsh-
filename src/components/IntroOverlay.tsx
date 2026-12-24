import { LOVE_CONFIG } from '../config/loveConfig';

export type IntroPhase = 'waiting' | 'opening' | 'build' | 'quote' | 'done';

interface IntroOverlayProps {
  phase: IntroPhase;
  onStart: () => void;
  onSkip: () => void;
}

export function IntroOverlay({ phase, onStart, onSkip }: IntroOverlayProps) {
  if (phase === 'done') return null;

  // Complete blank calm page with ONLY "My Love, it's for you" and the Open button
  if (phase === 'waiting') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#07050b] px-6 text-center">
        <div className="flex flex-col items-center gap-7 phrase-bloom">
          <h1
            className="font-display text-[36px] sm:text-[46px] font-medium italic leading-[1.18] tracking-[0.01em] text-white/95 text-balance"
            style={{
              textShadow: '0 0 28px rgba(255, 146, 194, 0.34)',
            }}
          >
            My Love, it&apos;s for you
          </h1>

          <button
            type="button"
            onClick={onStart}
            className="min-h-[48px] rounded-full border border-white/25 bg-white/[0.08] px-10 text-[14px] font-medium tracking-[0.06em] text-white transition-all duration-200 hover:border-[#ffb6d6]/60 hover:bg-[#ff75b2]/18 active:scale-95"
            style={{
              boxShadow: '0 0 32px rgba(255, 118, 174, 0.22)',
            }}
          >
            Open
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center px-6 text-center">
      {/* Beat 1: Soft first sentence right as the music begins */}
      {phase === 'opening' && (
        <div className="phrase-bloom">
          <p
            className="font-display text-[30px] sm:text-[38px] font-medium italic tracking-[0.02em] text-white"
            style={{
              textShadow: '0 0 28px rgba(255, 134, 186, 0.72), 0 0 6px rgba(255,255,255,0.65)',
            }}
          >
            I love you, Gauri.
          </p>
        </div>
      )}

      {/* Beat 3: Subtle poetic closing quote over the newly constructed portrait */}
      {phase === 'quote' && (
        <div className="fixed inset-x-0 bottom-24 flex justify-center px-7 phrase-bloom">
          <p
            className="max-w-[360px] text-balance font-display text-[21px] sm:text-[24px] italic leading-[1.45] text-white/95"
            style={{
              textShadow: '0 2px 18px rgba(5, 3, 10, 0.95), 0 0 14px rgba(255, 154, 198, 0.45)',
            }}
          >
            “{LOVE_CONFIG.openingQuote}”
          </p>
        </div>
      )}

      {/* Subtle Skip button while portrait constructs bit by bit */}
      <button
        type="button"
        onClick={onSkip}
        className="pointer-events-auto fixed bottom-8 right-5 min-h-[44px] rounded-full px-4 text-[12px] font-medium tracking-[0.04em] text-white/65 transition-colors hover:text-white active:scale-95"
      >
        Skip
      </button>
    </div>
  );
}
