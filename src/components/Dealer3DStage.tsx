import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import dealerPortraitUrl from '../assets/images/vip_cocktail_dealer_1795793170365.jpg';

interface Dealer3DStageProps {
  /** Incremented whenever the dealer deals hole cards or Flop/Turn/River */
  dealingPulse: number;
  /** Currently active seat index (0..9) for subtle directional spotlight cues */
  activeSeatIndex: number;
  className?: string;
}

/**
 * Photorealistic VIP Female Casino Dealer centerpiece for the Poker table.
 * Replaces the procedural 3D mesh with a sharp editorial portrait framed in a
 * luxury gold-rimmed medallion with subtle animated card-dealing effects.
 */
export function Dealer3DStage({
  dealingPulse,
  activeSeatIndex,
  className = '',
}: Dealer3DStageProps) {
  const [dealBurstKey, setDealBurstKey] = useState(0);

  useEffect(() => {
    if (dealingPulse > 0) {
      setDealBurstKey(dealingPulse);
    }
  }, [dealingPulse]);

  // Subtle horizontal spotlight bias toward the currently acting seat
  const biasPercent =
    activeSeatIndex >= 0
      ? 50 + Math.sin(((activeSeatIndex - 4.5) / 5) * Math.PI * 0.65) * 18
      : 50;

  return (
    <div
      className={`relative select-none pointer-events-none flex items-center justify-center ${className}`}
      aria-label="Nữ Dealer chia bài Poker"
    >
      {/* Warm golden halo behind the portrait */}
      <div
        aria-hidden="true"
        className="absolute -inset-2 rounded-[26px] opacity-70 blur-xl transition-all duration-500"
        style={{
          background: `radial-gradient(circle at ${biasPercent}% 35%, rgba(245, 158, 11, 0.42), rgba(153, 27, 27, 0.22) 55%, transparent 78%)`,
        }}
      />

      {/* Luxury Gold-Rimmed Portrait Frame */}
      <motion.div
        animate={
          dealBurstKey > 0
            ? { scale: [1, 1.028, 1] }
            : { scale: 1 }
        }
        transition={{ duration: 0.48, ease: 'easeOut' }}
        className="relative h-full w-full overflow-hidden rounded-[22px] border-2 border-[#F59E0B]/70 bg-[#140B09] shadow-[0_14px_38px_rgba(0,0,0,0.72),0_0_0_1px_rgba(253,230,138,0.22)_inset]"
      >
        <img
          src={dealerPortraitUrl}
          alt="Nữ Dealer VIP chia bài Poker"
          referrerPolicy="no-referrer"
          draggable={false}
          className="h-full w-full object-cover object-top"
        />

        {/* Soft bottom vignette so the dealer message pill blends seamlessly */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#081A12]/85 via-[#081A12]/25 to-transparent"
        />

        {/* Subtle golden sheen across the glass border when dealing */}
        <AnimatePresence>
          {dealBurstKey > 0 && (
            <motion.div
              key={`sheen-${dealBurstKey}`}
              initial={{ x: '-120%', opacity: 0 }}
              animate={{ x: '130%', opacity: [0, 0.55, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#FDE68A]/35 to-transparent"
            />
          )}
        </AnimatePresence>
      </motion.div>

      {/* Animated Flying Dealt Cards triggered on every deal / street reveal */}
      <AnimatePresence>
        {dealBurstKey > 0 && (
          <motion.div
            key={`card-flight-${dealBurstKey}`}
            initial={{ opacity: 0, y: 12, x: 0, rotate: -14, scale: 0.72 }}
            animate={{ opacity: [0, 1, 1, 0], y: [12, 46, 68], x: [0, 18, 30], rotate: [-14, 8, 22], scale: [0.72, 1, 0.85] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.62, ease: 'easeOut' }}
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20"
          >
            <div className="h-10 w-7 rounded-md border border-[#FDE68A]/80 bg-gradient-to-br from-[#991B1B] via-[#7F1D1D] to-[#450A0A] shadow-[0_6px_16px_rgba(0,0,0,0.65)] flex items-center justify-center">
              <div className="h-7 w-4 rounded-sm border border-[#F59E0B]/55" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
