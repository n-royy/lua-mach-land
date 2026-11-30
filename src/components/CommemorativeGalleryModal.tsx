import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Trophy, X } from 'lucide-react';
import {
  DEFAULT_COMMEMORATIVE_AWARDS,
  type CommemorativeAwardItem,
  type CommemorativeMedalStyle,
} from '../data/currency';
import type { CommemorativeAwardDoc } from '../firebase/firestoreService';

interface CommemorativeGalleryModalProps {
  open: boolean;
  cloudAwards: CommemorativeAwardDoc[];
  onClose: () => void;
}

function MedalEmblemSvg({ style, size = 64 }: { style: CommemorativeMedalStyle; size?: number }) {
  const palette: Record<
    CommemorativeMedalStyle,
    { rim: string; fillA: string; fillB: string; accent: string }
  > = {
    gold_cup: { rim: '#FDE68A', fillA: '#F59E0B', fillB: '#92400E', accent: '#FEF3C7' },
    wheat_crest: { rim: '#FBBF24', fillA: '#D97706', fillB: '#78350F', accent: '#FEF08A' },
    platinum_star: { rim: '#E2E8F0', fillA: '#94A3B8', fillB: '#334155', accent: '#F8FAFC' },
    candle_shield: { rim: '#93C5FD', fillA: '#2563EB', fillB: '#1E3A8A', accent: '#FDE68A' },
    crown_laurel: { rim: '#6EE7B7', fillA: '#059669', fillB: '#064E3B', accent: '#FEF3C7' },
  };
  const p = palette[style];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`med_${style}_${size}`} x1="12" y1="8" x2="68" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.fillA} />
          <stop offset="100%" stopColor={p.fillB} />
        </linearGradient>
      </defs>
      <path d="M26 52 L20 74 L32 67 L40 75 L48 67 L60 74 L54 52 Z" fill={p.fillB} opacity="0.85" />
      <circle cx="40" cy="36" r="26" fill={`url(#med_${style}_${size})`} stroke={p.rim} strokeWidth="2.5" />
      <circle cx="40" cy="36" r="20.5" stroke={p.accent} strokeWidth="1" strokeDasharray="3 2.5" opacity="0.7" />
      {style === 'gold_cup' && (
        <g stroke={p.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 25 H50 V34 C50 40 45.5 44 40 44 C34.5 44 30 40 30 34 Z" fill={p.accent} fillOpacity="0.22" />
          <path d="M30 28 H25 C25 33 27 36 30 36" />
          <path d="M50 28 H55 C55 33 53 36 50 36" />
          <path d="M40 44 V50 M33 50 H47" />
        </g>
      )}
      {style === 'wheat_crest' && (
        <g stroke={p.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 50 V22" />
          <path d="M40 42 C34 40 32 36 33 32 C37 33 39 36 40 42 Z" fill={p.accent} fillOpacity="0.3" />
          <path d="M40 42 C46 40 48 36 47 32 C43 33 41 36 40 42 Z" fill={p.accent} fillOpacity="0.3" />
          <path d="M40 33 C35 31 33 27 34 24 C37 25 39 28 40 33 Z" fill={p.accent} fillOpacity="0.3" />
          <path d="M40 33 C45 31 47 27 46 24 C43 25 41 28 40 33 Z" fill={p.accent} fillOpacity="0.3" />
        </g>
      )}
      {style === 'platinum_star' && (
        <path
          d="M40 20 L44.6 30.2 L55.6 31.4 L47.2 38.8 L49.6 49.8 L40 44.1 L30.4 49.8 L32.8 38.8 L24.4 31.4 L35.4 30.2 Z"
          fill={p.accent}
          fillOpacity="0.28"
          stroke={p.accent}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {style === 'candle_shield' && (
        <g stroke={p.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 21 C43 25 43 28 40 31 C37 28 37 25 40 21 Z" fill={p.accent} />
          <rect x="35.5" y="33" width="9" height="16" rx="2" fill={p.accent} fillOpacity="0.25" />
          <path d="M31 49 H49" />
        </g>
      )}
      {style === 'crown_laurel' && (
        <g stroke={p.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 44 L29 29 L35.5 35 L40 25 L44.5 35 L51 29 L53 44 Z" fill={p.accent} fillOpacity="0.25" />
          <path d="M27 47 H53" />
        </g>
      )}
    </svg>
  );
}

const MEDAL_STYLE_LABELS: Record<CommemorativeMedalStyle, string> = {
  gold_cup: 'Cúp Vàng Giải Đấu',
  wheat_crest: 'Huy Chương Lúa Mạch',
  platinum_star: 'Ngôi Sao Bạch Kim',
  candle_shield: 'Huy Hiệu Ánh Nến',
  crown_laurel: 'Vương Miện Lễ Hội',
};

export function CommemorativeGalleryModal({
  open,
  cloudAwards,
  onClose,
}: CommemorativeGalleryModalProps) {
  const [selectedAwardId, setSelectedAwardId] = useState<string>('');

  const combinedAwards: CommemorativeAwardItem[] = useMemo(() => {
    const custom: CommemorativeAwardItem[] = cloudAwards.map((a) => ({
      id: a.id,
      title: a.title,
      eventName: a.eventName,
      seasonLabel: a.seasonLabel,
      recipientName: a.recipientName,
      description: a.description,
      medalStyle: a.medalStyle,
    }));
    return [...custom, ...DEFAULT_COMMEMORATIVE_AWARDS];
  }, [cloudAwards]);

  useEffect(() => {
    if (!selectedAwardId && combinedAwards.length > 0) {
      setSelectedAwardId(combinedAwards[0].id);
    }
  }, [selectedAwardId, combinedAwards]);

  const selectedAward =
    combinedAwards.find((a) => a.id === selectedAwardId) ?? combinedAwards[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="trophy-gallery-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/84 p-2.5 sm:p-5"
        >
          <motion.div
            key="trophy-gallery-panel"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="trophy-gallery-title"
            className="relative flex flex-col w-full max-w-4xl max-h-[90dvh] overflow-hidden rounded-2xl border border-[#F59E0B]/35 bg-[#120E0B] text-[#F5F0E6] shadow-[0_28px_84px_rgba(0,0,0,0.82)]"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#F5F0E6]/10 bg-[#18120D] px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 text-[#F59E0B] shrink-0">
                  <Trophy className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="trophy-gallery-title"
                    className="font-serif text-xl sm:text-2xl text-[#FDE68A] leading-tight truncate"
                  >
                    Kỷ Niệm Chương
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/62 mt-0.5 truncate tabular-nums">
                    Khu trưng bày sự kiện · {combinedAwards.length} hiện vật
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng Kỷ Niệm Chương"
                className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#F5F0E6]/12 bg-[#0D0A08]/85 text-[#F5F0E6]/65 hover:text-[#F5F0E6] hover:border-[#F5F0E6]/30 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6">
              {/* Featured Selected Award Spotlight */}
              {selectedAward && (
                <div className="rounded-2xl border border-[#F59E0B]/35 bg-[#18120D] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-[#F59E0B]/35 bg-[#0E0B08] shrink-0">
                    <MedalEmblemSvg style={selectedAward.medalStyle} size={78} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#F59E0B]">
                      <span>{selectedAward.eventName}</span>
                      <span aria-hidden="true" className="text-[#F5F0E6]/30">·</span>
                      <span className="text-[#FDE68A]">{selectedAward.seasonLabel}</span>
                      <span aria-hidden="true" className="text-[#F5F0E6]/30">·</span>
                      <span className="text-[#F5F0E6]/62">
                        {MEDAL_STYLE_LABELS[selectedAward.medalStyle]}
                      </span>
                    </div>
                    <h3 className="font-serif text-2xl sm:text-3xl text-[#F5F0E6] leading-snug">
                      {selectedAward.title}
                    </h3>
                    <p className="text-sm text-[#F5F0E6]/74 leading-relaxed">
                      {selectedAward.description}
                    </p>
                    <p className="text-xs text-[#F5F0E6]/58 pt-1">
                      Vinh danh:{' '}
                      <span className="font-semibold text-[#FDE68A]">
                        {selectedAward.recipientName}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* Exhibition Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg text-[#F5F0E6]">
                    Bộ sưu tập
                  </h3>
                  <span className="text-xs text-[#F5F0E6]/52">
                    Chọn để xem
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {combinedAwards.map((award) => {
                    const isSelected = award.id === selectedAward?.id;
                    return (
                      <button
                        key={award.id}
                        type="button"
                        onClick={() => setSelectedAwardId(award.id)}
                        className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#F59E0B] bg-[#F59E0B]/12'
                            : 'border-[#F5F0E6]/12 bg-[#16110E] hover:border-[#F59E0B]/45'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <MedalEmblemSvg style={award.medalStyle} size={56} />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] text-[#F59E0B] truncate">
                              {award.seasonLabel}
                            </p>
                            <p className="mt-1 font-serif text-base font-medium text-[#F5F0E6] leading-snug">
                              {award.title}
                            </p>
                            <p className="mt-1 text-xs text-[#F5F0E6]/60 line-clamp-2">
                              {award.eventName}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3.5 pt-2.5 border-t border-[#F5F0E6]/10 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#F5F0E6]/62 truncate">
                            {award.recipientName}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#FDE68A] shrink-0">
                            <Award className="h-3.5 w-3.5 text-[#F59E0B]" />
                            {isSelected ? 'Đang xem' : 'Xem'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
