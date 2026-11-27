import { motion } from 'motion/react';
import { ArrowLeft, BookOpen, SlidersHorizontal } from 'lucide-react';
import type { ChurchPosture } from '../data/prayers';

interface SoloChurchBarProps {
  posture: ChurchPosture;
  onChangePosture: (posture: ChurchPosture) => void;
  onOpenTodayScripture: () => void;
  onOpenCharacter: () => void;
  onReturnHub: () => void;
}

const POSTURE_OPTIONS: { id: ChurchPosture; label: string }[] = [
  { id: 'kneel', label: 'Quỳ' },
  { id: 'sit', label: 'Ngồi' },
  { id: 'stand', label: 'Đứng' },
];

/**
 * Ultra-minimal Solo Church overlay:
 * - Zero control dock clutter, zero lyrics/vocal guide overlay.
 * - Quiet top-left Return button, quiet top-right Customize button, and 4 serene actions at bottom-center:
 *   Quỳ · Ngồi · Đứng · Lời Chúa hôm nay.
 */
export function SoloChurchBar({
  posture,
  onChangePosture,
  onOpenTodayScripture,
  onOpenCharacter,
  onReturnHub,
}: SoloChurchBarProps) {
  return (
    <>
      {/* Quiet Top-Left Return to Crossroads Hub */}
      <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 sm:top-5 sm:left-5 z-20">
        <button
          type="button"
          onClick={onReturnHub}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-full border border-[#F5F0E6]/16 bg-[#120E0C]/88 px-3 sm:px-3.5 py-2 text-xs text-[#F5F0E6]/88 transition-colors hover:border-[#F59E0B]/48 hover:text-[#FDE68A] active:scale-95 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại Ngã Rẽ</span>
        </button>
      </div>

      {/* Quiet Top-Right User Customization Button */}
      <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 sm:top-5 sm:right-5 z-20">
        <button
          type="button"
          onClick={onOpenCharacter}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-full border border-[#F5F0E6]/16 bg-[#120E0C]/88 px-3 sm:px-3.5 py-2 text-xs text-[#F5F0E6]/88 transition-colors hover:border-[#F59E0B]/48 hover:text-[#FDE68A] active:scale-95 cursor-pointer whitespace-nowrap"
          title="Tùy chỉnh nhân vật của bạn"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#F59E0B]" />
          <span>Tùy chỉnh</span>
        </button>
      </div>

      {/* Minimal Bottom-Center 4-Button Prayer Bar (Mobile Safe-Area & Touch-Ready) */}
      <motion.nav
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Tư thế cầu nguyện và Lời Chúa hôm nay"
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 sm:gap-2 max-w-[96vw] rounded-2xl border border-[#F5F0E6]/14 bg-[#120E0C]/90 p-1.5 sm:p-2 shadow-[0_18px_48px_rgba(0,0,0,0.68)]"
      >
        <div
          role="group"
          aria-label="Chọn tư thế"
          className="flex items-center gap-1 rounded-xl bg-[#0D0B0A]/80 p-1 border border-[#F5F0E6]/8"
        >
          {POSTURE_OPTIONS.map((opt) => {
            const active = posture === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangePosture(opt.id)}
                className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F59E0B]/24 text-[#FDE68A] border border-[#F59E0B]/45'
                    : 'text-[#F5F0E6]/74 hover:text-[#F5F0E6] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenTodayScripture}
          className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/16 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-[#F5F0E6] transition-colors hover:bg-[#F59E0B]/28 active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-4 w-4 text-[#F59E0B]" />
          <span>Lời Chúa hôm nay</span>
        </button>
      </motion.nav>
    </>
  );
}
