import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Moon,
  Shuffle,
  Sun,
  X,
} from 'lucide-react';
import type { DisplayLanguage, ScriptureVerse } from '../data/prayers';

interface ScriptureModalProps {
  open: boolean;
  verses: ScriptureVerse[];
  verseIndex: number;
  displayLang: DisplayLanguage;
  onClose: () => void;
  onSelectVerse: (index: number) => void;
  onNextVerse: () => void;
}

type ReadingTheme = 'candle' | 'parchment';
type FontScale = 0 | 1 | 2;

const BOOKMARKS_KEY = 'taize_saved_scriptures_v1';

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function ScriptureModal({
  open,
  verses,
  verseIndex,
  displayLang,
  onClose,
  onSelectVerse,
  onNextVerse,
}: ScriptureModalProps) {
  const [theme, setTheme] = useState<ReadingTheme>('candle');
  const [localLang, setLocalLang] = useState<DisplayLanguage>(displayLang);
  const [fontScale, setFontScale] = useState<FontScale>(1);
  const [savedIds, setSavedIds] = useState<string[]>(loadSavedIds);
  const [copied, setCopied] = useState(false);

  const safeIndex = ((verseIndex % verses.length) + verses.length) % Math.max(1, verses.length);
  const verse = verses[safeIndex] ?? verses[0];
  const isSaved = verse ? savedIds.includes(verse.id) : false;

  useEffect(() => {
    setLocalLang(displayLang);
  }, [displayLang]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSelectVerse((safeIndex - 1 + verses.length) % verses.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSelectVerse((safeIndex + 1) % verses.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, safeIndex, verses.length, onSelectVerse]);

  const handleToggleSave = () => {
    if (!verse) return;
    setSavedIds((prev) => {
      const next = prev.includes(verse.id)
        ? prev.filter((id) => id !== verse.id)
        : [...prev, verse.id];
      try {
        window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleCopy = async () => {
    if (!verse) return;
    const parts: string[] = [];
    if (localLang === 'both' || localLang === 'vi') parts.push(`“${verse.textVi}”`);
    if (localLang === 'both' || localLang === 'en') parts.push(`“${verse.textEn}”`);
    parts.push(`— ${verse.referenceVi} (${verse.referenceEn})`);
    try {
      await navigator.clipboard.writeText(parts.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard permission errors
    }
  };

  const todayFormatted = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  const isPaper = theme === 'parchment';

  const primaryQuoteSize =
    fontScale === 0
      ? 'text-xl sm:text-2xl leading-[1.52]'
      : fontScale === 2
        ? 'text-[26px] sm:text-[34px] leading-[1.36]'
        : 'text-2xl sm:text-[30px] leading-[1.44]';

  const secondaryQuoteSize =
    fontScale === 0
      ? 'text-base leading-relaxed'
      : fontScale === 2
        ? 'text-xl leading-relaxed'
        : 'text-lg leading-relaxed';

  const indexLabel = `${String(safeIndex + 1).padStart(2, '0')} / ${String(verses.length).padStart(2, '0')}`;

  return (
    <AnimatePresence>
      {open && verse && (
        <motion.div
          key="scripture-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#090706]/82 p-3.5 sm:p-6 overflow-y-auto"
        >
          <motion.div
            key="scripture-sheet"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="scripture-title"
            className={`relative w-full max-w-2xl rounded-2xl border shadow-[0_28px_80px_rgba(0,0,0,0.72)] transition-colors duration-300 overflow-hidden ${
              isPaper
                ? 'border-[#D6CEBE] bg-[#FBF8F1] text-[#241F1B]'
                : 'border-[#F5F0E6]/14 bg-[#14100E] text-[#F5F0E6]'
            }`}
          >
            {/* Subtle warm top accent hairline */}
            <div
              aria-hidden="true"
              className={`h-[2px] w-full ${
                isPaper
                  ? 'bg-gradient-to-r from-transparent via-[#B4701E]/65 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-[#F59E0B]/70 to-transparent'
              }`}
            />

            {/* Header Utility Bar: Editorial Metadata + Reading Preferences */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 px-6 sm:px-10 pt-5 pb-4 border-b ${
                isPaper ? 'border-[#E6DEC8]' : 'border-[#F5F0E6]/10'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                <BookOpen
                  className={`h-4 w-4 shrink-0 ${isPaper ? 'text-[#9A5B13]' : 'text-[#F59E0B]'}`}
                  strokeWidth={1.6}
                />
                <span
                  id="scripture-title"
                  className={`font-medium whitespace-nowrap ${
                    isPaper ? 'text-[#241F1B]' : 'text-[#F5F0E6]'
                  }`}
                >
                  Lời Chúa Hôm Nay
                </span>
                <span aria-hidden="true" className={isPaper ? 'text-[#B5A996]' : 'text-[#F5F0E6]/30'}>
                  ·
                </span>
                <span
                  className={`capitalize truncate ${
                    isPaper ? 'text-[#6B6156]' : 'text-[#F5F0E6]/62'
                  }`}
                >
                  {todayFormatted}
                </span>
                <span aria-hidden="true" className={isPaper ? 'text-[#B5A996]' : 'text-[#F5F0E6]/30'}>
                  ·
                </span>
                <span
                  className={`tabular-nums font-medium ${
                    isPaper ? 'text-[#9A5B13]' : 'text-[#F59E0B]/90'
                  }`}
                >
                  {indexLabel}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Reading Surface Toggle: Candlelit Dark / Warm Parchment */}
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'candle' ? 'parchment' : 'candle'))}
                  title={isPaper ? 'Chuyển sang nền Ánh Nến tối' : 'Chuyển sang nền Giấy Kem dịu'}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isPaper
                      ? 'border-[#DDD4C2] bg-[#F2ECE0] text-[#443B32] hover:bg-[#EAE1D0]'
                      : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.05] text-[#F5F0E6]/78 hover:bg-[#F5F0E6]/10'
                  }`}
                >
                  {isPaper ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-[#F59E0B]" />}
                  <span className="hidden sm:inline">{isPaper ? 'Ánh nến' : 'Giấy kem'}</span>
                </button>

                {/* Typography Size Stepper */}
                <div
                  className={`inline-flex h-8 items-center rounded-lg border p-0.5 ${
                    isPaper
                      ? 'border-[#DDD4C2] bg-[#F2ECE0]'
                      : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setFontScale((s) => (s > 0 ? ((s - 1) as FontScale) : 0))}
                    disabled={fontScale === 0}
                    aria-label="Giảm cỡ chữ"
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer disabled:opacity-35 ${
                      isPaper
                        ? 'text-[#3D352D] hover:bg-[#E7DEC9]'
                        : 'text-[#F5F0E6]/80 hover:bg-[#F5F0E6]/10'
                    }`}
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontScale((s) => (s < 2 ? ((s + 1) as FontScale) : 2))}
                    disabled={fontScale === 2}
                    aria-label="Tăng cỡ chữ"
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer disabled:opacity-35 ${
                      isPaper
                        ? 'text-[#3D352D] hover:bg-[#E7DEC9]'
                        : 'text-[#F5F0E6]/80 hover:bg-[#F5F0E6]/10'
                    }`}
                  >
                    A+
                  </button>
                </div>

                {/* Close button */}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    isPaper
                      ? 'text-[#6B6156] hover:bg-[#ECE4D4] hover:text-[#241F1B]'
                      : 'text-[#F5F0E6]/55 hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6]'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Sub-bar: Language Focus Segmented Tabs + Copy & Bookmark Actions */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 px-6 sm:px-10 py-3 ${
                isPaper ? 'bg-[#F5EFE3]/75' : 'bg-[#0F0C0A]/70'
              }`}
            >
              <div
                className={`inline-flex items-center gap-0.5 rounded-lg p-0.5 ${
                  isPaper ? 'bg-[#E9E0CE]' : 'bg-[#F5F0E6]/[0.06]'
                }`}
              >
                {(
                  [
                    { id: 'both', label: 'Song ngữ' },
                    { id: 'vi', label: 'Tiếng Việt' },
                    { id: 'en', label: 'English' },
                  ] as const
                ).map((opt) => {
                  const active = localLang === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLocalLang(opt.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? isPaper
                            ? 'bg-[#FBF8F1] text-[#241F1B] shadow-xs'
                            : 'bg-[#F59E0B]/22 text-[#FDE68A]'
                          : isPaper
                            ? 'text-[#6B6156] hover:text-[#241F1B]'
                            : 'text-[#F5F0E6]/58 hover:text-[#F5F0E6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isPaper
                      ? 'text-[#5C5248] hover:bg-[#E9E0CE] hover:text-[#241F1B]'
                      : 'text-[#F5F0E6]/68 hover:bg-[#F5F0E6]/8 hover:text-[#F5F0E6]'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleSave}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSaved
                      ? isPaper
                        ? 'text-[#9A5B13] bg-[#EFE3CC]'
                        : 'text-[#FBBF24] bg-[#F59E0B]/16'
                      : isPaper
                        ? 'text-[#5C5248] hover:bg-[#E9E0CE] hover:text-[#241F1B]'
                        : 'text-[#F5F0E6]/68 hover:bg-[#F5F0E6]/8 hover:text-[#F5F0E6]'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                  <span>{isSaved ? 'Đã lưu' : 'Lưu câu này'}</span>
                </button>
              </div>
            </div>

            {/* Main Contemplative Reading Body */}
            <div className="px-6 sm:px-12 py-8 sm:py-10">
              {/* Quiet Classical Cross Ornament */}
              <div className="mb-6 flex items-center justify-center gap-3" aria-hidden="true">
                <span
                  className={`h-px w-12 ${isPaper ? 'bg-[#D5C9B3]' : 'bg-[#F59E0B]/28'}`}
                />
                <svg
                  width="14"
                  height="18"
                  viewBox="0 0 14 18"
                  fill="none"
                  className={isPaper ? 'text-[#9A5B13]/80' : 'text-[#F59E0B]/75'}
                >
                  <path
                    d="M7 1V17M2.5 6H11.5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className={`h-px w-12 ${isPaper ? 'bg-[#D5C9B3]' : 'bg-[#F59E0B]/28'}`}
                />
              </div>

              <AnimatePresence mode="wait">
                <motion.article
                  key={verse.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5 text-center"
                >
                  {(localLang === 'both' || localLang === 'vi') && (
                    <blockquote
                      className={`font-serif font-normal tracking-[0.005em] mx-auto max-w-xl ${primaryQuoteSize} ${
                        isPaper ? 'text-[#1F1A17]' : 'text-[#FAF5EC]'
                      }`}
                      style={{ textWrap: 'balance' }}
                    >
                      “{verse.textVi}”
                    </blockquote>
                  )}

                  {(localLang === 'both' || localLang === 'en') && (
                    <p
                      className={`mx-auto max-w-xl ${
                        localLang === 'en'
                          ? `font-serif font-normal ${primaryQuoteSize} ${
                              isPaper ? 'text-[#1F1A17]' : 'text-[#FAF5EC]'
                            }`
                          : `font-serif italic ${secondaryQuoteSize} ${
                              isPaper ? 'text-[#5C5349]' : 'text-[#CBD5E1]/80'
                            }`
                      }`}
                      style={{ textWrap: 'balance' }}
                    >
                      “{verse.textEn}”
                    </p>
                  )}

                  {/* Citation */}
                  <div className="pt-1 flex items-center justify-center gap-2 text-xs tracking-wide font-medium">
                    <span className={isPaper ? 'text-[#9A5B13]' : 'text-[#F59E0B]'}>
                      — {verse.referenceVi}
                    </span>
                    <span
                      aria-hidden="true"
                      className={isPaper ? 'text-[#C2B6A3]' : 'text-[#F5F0E6]/28'}
                    >
                      ·
                    </span>
                    <span className={isPaper ? 'text-[#786D61]' : 'text-[#F5F0E6]/65'}>
                      {verse.referenceEn}
                    </span>
                  </div>

                  {/* Contemplative Reflection Section (clean hairline divider, zero thick left border) */}
                  <div
                    className={`mt-7 pt-6 border-t text-left sm:text-center max-w-lg mx-auto space-y-2 ${
                      isPaper ? 'border-[#E6DEC8]' : 'border-[#F5F0E6]/10'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-medium tracking-wider ${
                        isPaper ? 'text-[#9A5B13]' : 'text-[#F59E0B]/85'
                      }`}
                    >
                      Gợi ý suy niệm trong thinh lặng
                    </p>
                    <p
                      className={`text-sm leading-[1.7] ${
                        isPaper ? 'text-[#4D443B]' : 'text-[#F5F0E6]/72'
                      }`}
                    >
                      {verse.reflectionVi}
                    </p>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>

            {/* Footer Reading Navigation & Index */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 px-6 sm:px-10 py-4 border-t ${
                isPaper
                  ? 'border-[#E6DEC8] bg-[#F5EFE3]/65'
                  : 'border-[#F5F0E6]/10 bg-[#0F0C0A]/75'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectVerse((safeIndex - 1 + verses.length) % verses.length)}
                  aria-label="Câu trước"
                  className={`inline-flex h-9 items-center gap-1 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isPaper
                      ? 'border-[#DDD4C2] bg-[#FBF8F1] text-[#3D352D] hover:border-[#9A5B13]/50'
                      : 'border-[#F5F0E6]/14 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/85 hover:border-[#F59E0B]/45'
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Trước</span>
                </button>

                {/* Quick clickable verse index indicators */}
                <div className="flex items-center gap-1 px-1.5">
                  {verses.map((item, idx) => {
                    const active = idx === safeIndex;
                    const bookmarked = savedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectVerse(idx)}
                        aria-label={`Xem đoạn ${idx + 1}: ${item.referenceVi}`}
                        title={item.referenceVi}
                        className={`h-7 min-w-7 rounded-lg px-1.5 text-[11px] tabular-nums font-medium transition-colors cursor-pointer ${
                          active
                            ? isPaper
                              ? 'bg-[#9A5B13] text-[#FBF8F1]'
                              : 'bg-[#F59E0B]/25 text-[#FDE68A] border border-[#F59E0B]/55'
                            : bookmarked
                              ? isPaper
                                ? 'text-[#9A5B13] bg-[#EFE3CC] hover:bg-[#E7D6B6]'
                                : 'text-[#FBBF24] bg-[#F59E0B]/10 hover:bg-[#F59E0B]/18'
                              : isPaper
                                ? 'text-[#786D61] hover:bg-[#E9E0CE]'
                                : 'text-[#F5F0E6]/50 hover:bg-[#F5F0E6]/8 hover:text-[#F5F0E6]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectVerse((safeIndex + 1) % verses.length)}
                  aria-label="Câu tiếp theo"
                  className={`inline-flex h-9 items-center gap-1 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isPaper
                      ? 'border-[#DDD4C2] bg-[#FBF8F1] text-[#3D352D] hover:border-[#9A5B13]/50'
                      : 'border-[#F5F0E6]/14 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/85 hover:border-[#F59E0B]/45'
                  }`}
                >
                  <span className="hidden sm:inline">Tiếp</span>
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onNextVerse}
                  title="Chọn ngẫu nhiên một câu Lời Chúa"
                  aria-label="Câu ngẫu nhiên"
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    isPaper
                      ? 'border-[#DDD4C2] bg-[#FBF8F1] text-[#9A5B13] hover:border-[#9A5B13]/55'
                      : 'border-[#F5F0E6]/14 bg-[#F5F0E6]/[0.04] text-[#F59E0B] hover:border-[#F59E0B]/45'
                  }`}
                >
                  <Shuffle className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className={`rounded-xl px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isPaper
                    ? 'bg-[#241F1B] text-[#FBF8F1] hover:bg-[#3A322C]'
                    : 'bg-[#F59E0B]/18 border border-[#F59E0B]/45 text-[#FDE68A] hover:bg-[#F59E0B]/28'
                }`}
              >
                Ở lại trong thinh lặng
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
