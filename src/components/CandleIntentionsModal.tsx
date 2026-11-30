import { AnimatePresence, motion } from 'motion/react';
import { Clock, Flame, Sparkles, X } from 'lucide-react';
import {
  CANDLE_INTENTION_COST,
  CURRENCY_SHORT_VI,
  formatCoins,
  formatRelativeTimeVi,
  formatRemainingExpiryVi,
  INTENTION_TTL_DAYS,
} from '../data/currency';
import type { FirestoreIntentionDoc } from '../firebase/firestoreService';

interface CandleIntentionsModalProps {
  open: boolean;
  intentions: FirestoreIntentionDoc[];
  userCoins: number;
  onClose: () => void;
  onOpenLightCandle: () => void;
}

export function CandleIntentionsModal({
  open,
  intentions,
  userCoins,
  onClose,
  onOpenLightCandle,
}: CandleIntentionsModalProps) {
  const nowMs = Date.now();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="candle-wall-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0908]/78 p-3 sm:p-6"
        >
          <motion.div
            key="candle-wall-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="candle-wall-title"
            className="relative flex flex-col w-full max-w-2xl max-h-[88dvh] overflow-hidden rounded-2xl border border-[#F59E0B]/32 bg-[#14100E] text-[#F5F0E6] shadow-[0_28px_72px_rgba(0,0,0,0.78)]"
          >
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 border-b border-[#F5F0E6]/10 bg-[#18120F] px-5 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#F59E0B] shrink-0">
                  <Flame className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="candle-wall-title"
                    className="font-serif text-xl sm:text-2xl text-[#F5F0E6] leading-tight"
                  >
                    Lời Nguyện Đài Đức Mẹ
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/62 mt-0.5">
                    <span className="font-semibold text-[#FDE68A] tabular-nums">{intentions.length}</span> lời nguyện · Lưu {INTENTION_TTL_DAYS} ngày
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng danh sách lời nguyện"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#F5F0E6]/58 hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Retention Notice Banner */}
            <div className="shrink-0 border-b border-[#F5F0E6]/8 bg-[#120E0C] px-5 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F5F0E6]/65">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                Tự động xóa sau {INTENTION_TTL_DAYS} ngày.
              </span>
              <span className="text-[#FDE68A] font-medium tabular-nums">
                Số dư: {formatCoins(userCoins)} {CURRENCY_SHORT_VI}
              </span>
            </div>

            {/* Intentions Scroll List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-3">
              {intentions.length === 0 ? (
                <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#100D0B] p-8 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="font-serif text-lg text-[#F5F0E6]">
                    Chưa có lời nguyện nào
                  </p>
                  <p className="text-xs text-[#F5F0E6]/60 max-w-sm mx-auto leading-relaxed">
                    Thắp ngọn nến đầu tiên tại Đài Đức Mẹ.
                  </p>
                </div>
              ) : (
                intentions.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#F5F0E6]/12 bg-[#181310] p-4 space-y-2.5 hover:border-[#F59E0B]/35 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F59E0B]/15 text-[#F59E0B] shrink-0">
                          <Flame className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-semibold text-[#FDE68A] truncate">
                          {item.characterName}
                        </span>
                        <span className="text-[11px] text-[#F5F0E6]/45 whitespace-nowrap shrink-0">
                          · {formatRelativeTimeVi(item.createdAtMs, nowMs)}
                        </span>
                      </div>
                      <span className="rounded-md border border-[#F59E0B]/28 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-medium text-[#FDE68A] whitespace-nowrap shrink-0 tabular-nums">
                        {formatRemainingExpiryVi(item.createdAtMs, nowMs)}
                      </span>
                    </div>

                    <p className="font-serif text-base sm:text-[17px] text-[#F5F0E6]/92 leading-relaxed pl-8">
                      “{item.text}”
                    </p>
                  </article>
                ))
              )}
            </div>

            {/* Footer Primary CTA */}
            <div className="shrink-0 border-t border-[#F5F0E6]/10 bg-[#16110E] px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#F5F0E6]/60">
                Phí thắp nến:{' '}
                <strong className="text-[#FDE68A] tabular-nums">
                  {formatCoins(CANDLE_INTENTION_COST)} {CURRENCY_SHORT_VI}
                </strong>
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#F5F0E6]/14 px-4 py-2.5 text-xs font-medium text-[#F5F0E6]/75 hover:text-[#F5F0E6] cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLightCandle();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-bold text-[#0D0A08] hover:bg-[#FBBF24] active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Flame className="h-4 w-4" />
                  <span>
                    Thắp nến ({formatCoins(CANDLE_INTENTION_COST)} {CURRENCY_SHORT_VI})
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
