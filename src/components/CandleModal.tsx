import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Coins, Flame, LogIn, Wallet, X } from 'lucide-react';
import {
  CANDLE_INTENTION_COST,
  CURRENCY_NAME_VI,
  CURRENCY_SHORT_VI,
  formatCoins,
  INTENTION_TTL_DAYS,
} from '../data/currency';
import { PRAYER_SUGGESTIONS } from '../data/prayers';

interface CandleModalProps {
  open: boolean;
  isSignedIn: boolean;
  userCoins: number;
  defaultAuthor?: string;
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenTopUp: () => void;
  onSubmitPrayer: (text: string, author: string) => Promise<void>;
}

export function CandleModal({
  open,
  isSignedIn,
  userCoins,
  defaultAuthor = '',
  onClose,
  onOpenAuth,
  onOpenTopUp,
  onSubmitPrayer,
}: CandleModalProps) {
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasEnoughCoins = isSignedIn && userCoins >= CANDLE_INTENTION_COST;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isSignedIn) {
      onClose();
      onOpenAuth();
      return;
    }
    if (userCoins < CANDLE_INTENTION_COST) {
      setErrorMsg(
        `Cần ${formatCoins(CANDLE_INTENTION_COST)} ${CURRENCY_SHORT_VI} (hiện có ${formatCoins(userCoins)} ${CURRENCY_SHORT_VI}).`
      );
      return;
    }

    const cleaned = text.trim();
    if (cleaned.length < 2) {
      setErrorMsg('Nhập tối thiểu 2 ký tự.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitPrayer(cleaned, author.trim() || defaultAuthor || 'Một tâm hồn');
      setText('');
      setAuthor('');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'INSUFFICIENT_COINS') {
        setErrorMsg(
          `Không đủ ${formatCoins(CANDLE_INTENTION_COST)} ${CURRENCY_SHORT_VI}.`
        );
      } else {
        setErrorMsg(msg || 'Không thể gửi lời nguyện. Thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="candle-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D0B0A]/76 p-4 sm:p-6"
        >
          <motion.div
            key="candle-modal-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="candle-modal-title"
            className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/96 p-5 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.72)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full text-[#F5F0E6]/55 transition-colors hover:bg-[#F5F0E6]/8 hover:text-[#F5F0E6] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 flex items-center gap-3 pr-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B] shrink-0">
                <Flame className="h-5 w-5" strokeWidth={1.7} />
              </div>
              <div>
                <h2
                  id="candle-modal-title"
                  className="font-serif text-2xl sm:text-[26px] font-normal text-[#F5F0E6] leading-tight"
                >
                  Thắp nến &amp; Lời nguyện
                </h2>
                <p className="text-xs text-[#F5F0E6]/58 mt-0.5">
                  Lưu tại Đài Đức Mẹ {INTENTION_TTL_DAYS} ngày
                </p>
              </div>
            </div>

            {/* Universal Currency Fee & Balance Strip */}
            <div className="mb-4 rounded-xl border border-[#F59E0B]/32 bg-[#1A130F] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-[#F59E0B] shrink-0" />
                <span className="text-[#F5F0E6]/78">
                  Phí dâng nến:{' '}
                  <strong className="text-[#FDE68A] tabular-nums">
                    {formatCoins(CANDLE_INTENTION_COST)} {CURRENCY_NAME_VI}
                  </strong>
                </span>
              </div>
              {isSignedIn ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`font-semibold tabular-nums ${
                      hasEnoughCoins ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    Số dư: {formatCoins(userCoins)} {CURRENCY_SHORT_VI}
                  </span>
                  {!hasEnoughCoins && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTopUp();
                      }}
                      className="rounded-lg bg-[#F59E0B] px-2.5 py-1 text-[11px] font-bold text-[#0D0A08] hover:bg-[#FBBF24] cursor-pointer"
                    >
                      Nạp Xu
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/18 px-2.5 py-1 text-[11px] font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/28 cursor-pointer"
                >
                  <LogIn className="h-3 w-3" />
                  <span>Đăng nhập</span>
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="prayer-text" className="block text-xs text-[#F5F0E6]/70 mb-2">
                  Lời cầu nguyện của bạn
                </label>
                <textarea
                  id="prayer-text"
                  rows={3}
                  maxLength={180}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Nhập lời cầu nguyện của bạn..."
                  className="w-full resize-none rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-4 py-3 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none transition-colors"
                  autoFocus
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#F5F0E6]/45">
                  <span>Tự động xóa sau {INTENTION_TTL_DAYS} ngày</span>
                  <span className="tabular-nums">{text.length}/180</span>
                </div>
              </div>

              {/* Quiet quick inspiration prompts */}
              <div>
                <p className="text-[11px] text-[#F5F0E6]/50 mb-2">Gợi ý nhanh</p>
                <div className="flex flex-wrap gap-2">
                  {PRAYER_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setText(s)}
                      className="rounded-lg border border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.03] px-2.5 py-1.5 text-left text-xs text-[#F5F0E6]/72 transition-colors hover:border-[#F59E0B]/40 hover:text-[#F5F0E6] cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="prayer-author" className="block text-xs text-[#F5F0E6]/70 mb-2">
                  Tên người dâng (tùy chọn)
                </label>
                <input
                  id="prayer-author"
                  type="text"
                  maxLength={32}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder={defaultAuthor || 'Ẩn danh · Một tâm hồn'}
                  className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-4 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none transition-colors"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#F5F0E6]/8">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2.5 text-xs font-medium text-[#F5F0E6]/65 transition-colors hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Hủy
                </button>

                {!isSignedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-bold text-[#0D0A08] hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Đăng nhập</span>
                  </button>
                ) : !hasEnoughCoins ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTopUp();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-bold text-[#0D0A08] hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    <span>Nạp Xu</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || text.trim().length < 2}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/65 bg-[#F59E0B]/24 px-5 py-2.5 text-xs font-semibold text-[#FDE68A] transition-all duration-200 hover:bg-[#F59E0B]/35 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>
                      {submitting
                        ? 'Đang thắp nến...'
                        : `Thắp nến (${formatCoins(CANDLE_INTENTION_COST)} ${CURRENCY_SHORT_VI})`}
                    </span>
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
