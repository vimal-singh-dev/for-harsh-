import { Heart, X } from 'lucide-react';
import { LOVE_CONFIG } from '../config/loveConfig';

interface LoveLetterModalProps {
  open: boolean;
  onClose: () => void;
}

export function LoveLetterModal({ open, onClose }: LoveLetterModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050308]/84 p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="love-letter-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[400px] rounded-3xl border border-white/15 bg-[#0d0815]/96 px-7 py-8 shadow-2xl shadow-black/80 phrase-bloom"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close love letter"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="mb-5 flex items-center gap-2 text-[#ff9ec8]">
          <Heart className="h-4 w-4 fill-current" />
          <span
            id="love-letter-title"
            className="font-display text-[26px] font-medium italic tracking-[0.01em] text-white"
          >
            {LOVE_CONFIG.loveLetterTitle}
          </span>
        </div>

        <div className="space-y-4 font-display text-[20px] leading-[1.58] text-white/90">
          {LOVE_CONFIG.loveLetterParagraphs.map((para, i) => (
            <p
              key={i}
              className={
                i === LOVE_CONFIG.loveLetterParagraphs.length - 1
                  ? 'pt-1 text-[22px] italic text-[#ffd9e8]'
                  : ''
              }
            >
              {para}
            </p>
          ))}
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-full border border-white/18 bg-white/[0.08] px-6 text-xs font-medium tracking-[0.04em] text-white transition-transform active:scale-95 hover:bg-white/[0.14]"
          >
            Back to portrait
          </button>
        </div>
      </div>
    </div>
  );
}
