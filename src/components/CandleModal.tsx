import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, X } from 'lucide-react';
import { PRAYER_SUGGESTIONS } from '../data/prayers';

interface CandleModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitPrayer: (text: string, author: string) => void;
}

export function CandleModal({ open, onClose, onSubmitPrayer }: CandleModalProps) {
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    onSubmitPrayer(cleaned, author.trim() || 'Một tâm hồn');
    setText('');
    setAuthor('');
    onClose();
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
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D0B0A]/72 p-4 sm:p-6"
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
            className="relative w-full max-w-lg rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/96 p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.72)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-full text-[#F5F0E6]/55 transition-colors hover:bg-[#F5F0E6]/8 hover:text-[#F5F0E6] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B] shrink-0">
                <Flame className="h-5 w-5" strokeWidth={1.7} />
              </div>
              <div>
                <h2
                  id="candle-modal-title"
                  className="font-serif text-2xl sm:text-[28px] font-normal text-[#F5F0E6] leading-tight"
                >
                  Thắp nến & Dâng lời cầu nguyện
                </h2>
                <p className="text-xs text-[#F5F0E6]/55 mt-0.5">
                  Một ngọn nến mới sẽ tỏa sáng trong không gian 3D cùng ý nguyện của bạn
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="prayer-text" className="block text-xs text-[#F5F0E6]/70 mb-2">
                  Lời cầu nguyện của bạn
                </label>
                <textarea
                  id="prayer-text"
                  rows={3}
                  maxLength={180}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Ví dụ: Cầu bình an cho gia đình và những người đang cần nâng đỡ..."
                  className="w-full resize-none rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-4 py-3 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none transition-colors"
                  autoFocus
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#F5F0E6]/40">
                  <span>Lời nguyện sẽ hiệp thông cùng ý nguyện cộng đoàn</span>
                  <span className="tabular-nums">{text.length}/180</span>
                </div>
              </div>

              {/* Quiet quick inspiration prompts */}
              <div>
                <p className="text-[11px] text-[#F5F0E6]/50 mb-2">Gợi ý lời nguyện</p>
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
                  Tên người dâng (không bắt buộc)
                </label>
                <input
                  id="prayer-author"
                  type="text"
                  maxLength={32}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Ẩn danh · Một tâm hồn"
                  className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-4 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F5F0E6]/8">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2.5 text-xs font-medium text-[#F5F0E6]/65 transition-colors hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/20 px-5 py-2.5 text-xs font-medium text-[#F5F0E6] transition-all duration-200 hover:bg-[#F59E0B]/32 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>Thắp sáng ngọn nến</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
