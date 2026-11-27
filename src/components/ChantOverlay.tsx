import { AnimatePresence, motion } from 'motion/react';
import type { DisplayLanguage, TaizeChant } from '../data/prayers';

interface ChantOverlayProps {
  chant: TaizeChant;
  lineIndex: number;
  visible: boolean;
  displayLang: DisplayLanguage;
  dockCollapsed: boolean;
  zenMode: boolean;
}

export function ChantOverlay({
  chant,
  lineIndex,
  visible,
  displayLang,
  dockCollapsed,
  zenMode,
}: ChantOverlayProps) {
  if (!visible) return null;

  const line = chant.lines[lineIndex % chant.lines.length];
  const bottomOffset = zenMode ? 'bottom-10' : dockCollapsed ? 'bottom-16' : 'bottom-30 sm:bottom-32';

  return (
    <div
      className={`pointer-events-none fixed left-0 right-0 z-10 flex justify-center px-6 transition-all duration-500 ${bottomOffset}`}
    >
      <div
        className="max-w-2xl text-center px-6 py-3 rounded-2xl"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(13,11,10,0.66) 0%, rgba(13,11,10,0.24) 68%, rgba(13,11,10,0) 100%)',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`${chant.id}-${lineIndex}-${displayLang}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-1.5"
          >
            {(displayLang === 'both' || displayLang === 'vi') && (
              <p
                className="font-serif text-xl sm:text-2xl md:text-[28px] font-normal leading-snug text-[#F5F0E6] drop-shadow-[0_2px_12px_rgba(0,0,0,0.88)]"
                style={{ textWrap: 'balance' }}
              >
                {line.vietnamese}
              </p>
            )}

            {(displayLang === 'both' || displayLang === 'en') && (
              <p
                className={
                  displayLang === 'en'
                    ? 'font-serif text-xl sm:text-2xl md:text-[28px] font-normal leading-snug text-[#F5F0E6] drop-shadow-[0_2px_12px_rgba(0,0,0,0.88)]'
                    : 'font-serif italic text-sm sm:text-base tracking-wide text-[#CBD5E1]/82'
                }
                style={{ textWrap: 'balance' }}
              >
                {line.english}
              </p>
            )}

            {!zenMode && (
              <p className="pt-1 text-[11px] tracking-wider text-[#F5F0E6]/48">
                {displayLang === 'en'
                  ? chant.titleEn
                  : displayLang === 'vi'
                    ? chant.titleVi
                    : `${chant.titleVi} · ${chant.titleEn}`}
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
