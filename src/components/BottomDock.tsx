import { AnimatePresence, motion } from 'motion/react';
import {
  Armchair,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Church,
  CloudRain,
  Flame,
  Mic,
  Music,
  Pause,
  Play,
  Timer,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VocalLanguageMode } from '../audio/AudioEngine';
import {
  TAIZE_CHANTS,
  type DisplayLanguage,
  type SanctuaryConfig,
  type SanctuaryId,
  type TaizeChant,
} from '../data/prayers';

export type DockPopover = 'none' | 'audio' | 'timer';

interface BottomDockProps {
  sanctuary: SanctuaryConfig;
  sanctuaries: SanctuaryConfig[];
  showSanctuarySwitcher?: boolean;
  soloChurchSeated?: boolean;
  onSitOnPew?: () => void;
  onSelectSanctuary: (id: SanctuaryId) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  zenMode: boolean;
  activePopover: DockPopover;
  onSetPopover: (p: DockPopover) => void;
  onOpenCandleModal: () => void;
  onOpenScripture: () => void;
  onOpenSchedule: () => void;
  onOpenCharacter: () => void;
  followingSchedule: boolean;
  // Audio controls
  musicPlaying: boolean;
  onToggleMusic: () => void;
  naturePlaying: boolean;
  onToggleNature: () => void;
  vocalLang: VocalLanguageMode;
  onChangeVocalLang: (m: VocalLanguageMode) => void;
  displayLang: DisplayLanguage;
  onChangeDisplayLang: (l: DisplayLanguage) => void;
  volume: number;
  onChangeVolume: (v: number) => void;
  activeChant: TaizeChant;
  onSelectChant: (chantId: string) => void;
  showLyrics: boolean;
  onToggleLyrics: () => void;
  // Timer controls
  timerActive: boolean;
  selectedMinutes: number;
  onStartTimer: (minutes: number) => void;
}

const TIMER_OPTIONS = [5, 10, 15];

export function BottomDock({
  sanctuary,
  sanctuaries,
  showSanctuarySwitcher = true,
  soloChurchSeated = true,
  onSitOnPew,
  onSelectSanctuary,
  collapsed,
  onToggleCollapsed,
  zenMode,
  activePopover,
  onSetPopover,
  onOpenCandleModal,
  onOpenScripture,
  onOpenSchedule,
  onOpenCharacter,
  followingSchedule,
  musicPlaying,
  onToggleMusic,
  naturePlaying,
  onToggleNature,
  vocalLang,
  onChangeVocalLang,
  displayLang,
  onChangeDisplayLang,
  volume,
  onChangeVolume,
  activeChant,
  onSelectChant,
  showLyrics,
  onToggleLyrics,
  timerActive,
  selectedMinutes,
  onStartTimer,
}: BottomDockProps) {
  return (
    <motion.div
      initial={false}
      animate={{
        opacity: zenMode ? 0 : 1,
        y: zenMode ? 48 : 0,
      }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(1040px,96vw)] ${
        zenMode ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Upward Popovers (Audio / Timer) */}
      <AnimatePresence>
        {!collapsed && activePopover === 'audio' && (
          <motion.div
            key="audio-popover"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 w-full max-w-lg rounded-2xl border border-[#F5F0E6]/12 bg-[#120E0C]/95 p-5 shadow-[0_20px_56px_rgba(0,0,0,0.72)]"
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-[#F5F0E6]/8">
              <div>
                <h3 className="font-serif text-xl text-[#F5F0E6]">
                  Hợp Xướng & Lời Hát · Choir & Vocals
                </h3>
                <p className="text-[11px] text-[#F5F0E6]/52">
                  Hợp xướng 4 bè hòa âm đàn organ + giọng hát dẫn tiếng Việt / Anh
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleMusic}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  musicPlaying
                    ? 'border-[#F59E0B]/50 bg-[#F59E0B]/18 text-[#F5F0E6]'
                    : 'border-[#F5F0E6]/15 bg-[#F5F0E6]/5 text-[#F5F0E6]/75 hover:text-[#F5F0E6]'
                }`}
              >
                {musicPlaying ? <Pause className="h-3.5 w-3.5 text-[#F59E0B]" /> : <Play className="h-3.5 w-3.5" />}
                <span>{musicPlaying ? 'Đang phát' : 'Phát nhạc'}</span>
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              {/* Volume Slider */}
              <div className="flex items-center gap-3">
                <span className="text-[#F5F0E6]/60 shrink-0">
                  {volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={volume}
                  onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
                  aria-label="Âm lượng"
                  className="taize-slider flex-1"
                />
                <span className="w-8 text-right text-[11px] tabular-nums text-[#F5F0E6]/55">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              {/* Sung Vocal Voice Selector (Vietnamese / English / Choir Only) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] text-[#F5F0E6]/55 mb-1.5">
                    <Mic className="h-3 w-3 text-[#F59E0B]" />
                    <span>Giọng hát dẫn / Vocal Voice</span>
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/80 p-1">
                    {(
                      [
                        { id: 'vi', label: 'Tiếng Việt' },
                        { id: 'en', label: 'English' },
                        { id: 'off', label: 'Hợp xướng' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeVocalLang(opt.id)}
                        className={`rounded-lg py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          vocalLang === opt.id
                            ? 'bg-[#F59E0B]/22 text-[#FDE68A]'
                            : 'text-[#F5F0E6]/60 hover:text-[#F5F0E6]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Display Language Selector (Vietnamese & English only) */}
                <div>
                  <p className="text-[11px] text-[#F5F0E6]/55 mb-1.5">
                    Hiển thị lời / Lyrics Display
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/80 p-1">
                    {(
                      [
                        { id: 'both', label: 'Việt · Eng' },
                        { id: 'vi', label: 'Việt' },
                        { id: 'en', label: 'English' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeDisplayLang(opt.id)}
                        className={`rounded-lg py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          displayLang === opt.id
                            ? 'bg-[#F59E0B]/22 text-[#FDE68A]'
                            : 'text-[#F5F0E6]/60 hover:text-[#F5F0E6]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Nature & Lyrics Toggles */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleNature}
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    naturePlaying
                      ? 'border-[#F59E0B]/45 bg-[#F59E0B]/14 text-[#F5F0E6]'
                      : 'border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.03] text-[#F5F0E6]/70 hover:text-[#F5F0E6]'
                  }`}
                >
                  <CloudRain className="h-3.5 w-3.5 text-[#F59E0B]/90" />
                  <span className="truncate">{sanctuary.atmosphereLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleLyrics}
                  className={`inline-flex items-center justify-center rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showLyrics
                      ? 'border-[#F59E0B]/45 bg-[#F59E0B]/14 text-[#F5F0E6]'
                      : 'border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.03] text-[#F5F0E6]/70 hover:text-[#F5F0E6]'
                  }`}
                >
                  {showLyrics ? 'Ẩn lời ca' : 'Hiện lời ca'}
                </button>
              </div>
            </div>

            {/* Bilingual Chant List (Vietnamese & English Only) */}
            <div className="mt-4 pt-3.5 border-t border-[#F5F0E6]/8">
              <p className="text-[11px] text-[#F5F0E6]/50 mb-2">
                Chọn thánh ca Taizé · Select Chant
              </p>
              <div className="grid grid-cols-1 gap-1 max-h-36 overflow-y-auto pr-1">
                {TAIZE_CHANTS.map((chant) => {
                  const isSelected = chant.id === activeChant.id;
                  return (
                    <button
                      key={chant.id}
                      type="button"
                      onClick={() => onSelectChant(chant.id)}
                      className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#F59E0B]/16 text-[#F5F0E6]'
                          : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{chant.titleVi}</p>
                        <p className="text-[11px] text-[#CBD5E1]/60 truncate">{chant.titleEn}</p>
                      </div>
                      {isSelected && (
                        <span className="text-[11px] text-[#F59E0B] shrink-0">Đang phát</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {!collapsed && activePopover === 'timer' && (
          <motion.div
            key="timer-popover"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 w-full max-w-sm rounded-2xl border border-[#F5F0E6]/12 bg-[#120E0C]/95 p-5 shadow-[0_20px_56px_rgba(0,0,0,0.72)]"
          >
            <div className="mb-4">
              <h3 className="font-serif text-xl text-[#F5F0E6]">Bộ đếm tĩnh tâm · Prayer Timer</h3>
              <p className="text-xs text-[#F5F0E6]/55 mt-0.5">
                Chọn thời lượng cầu nguyện trong thinh lặng cùng vòng nhịp thở
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {TIMER_OPTIONS.map((mins) => {
                const activeOpt = timerActive && selectedMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onStartTimer(mins)}
                    className={`flex flex-col items-center justify-center rounded-xl border py-3 transition-colors cursor-pointer ${
                      activeOpt
                        ? 'border-[#F59E0B]/60 bg-[#F59E0B]/18 text-[#F5F0E6]'
                        : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.03] text-[#F5F0E6]/80 hover:border-[#F59E0B]/40 hover:text-[#F5F0E6]'
                    }`}
                  >
                    <span className="font-serif text-2xl tabular-nums">{mins}</span>
                    <span className="text-[11px] text-[#F5F0E6]/55">phút / min</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapse Handle Tab */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#F5F0E6]/12 bg-[#120E0C]/82 px-3.5 py-1 text-[11px] text-[#F5F0E6]/65 transition-colors hover:border-[#F5F0E6]/28 hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
        title="Ẩn / Hiện bảng điều khiển (H)"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Mở bảng điều khiển</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Ẩn bảng điều khiển</span>
          </>
        )}
      </button>

      {/* Unified Glassmorphic Bottom Control Dock */}
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.nav
            key="main-bottom-dock"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Điều khiển không gian cầu nguyện"
            className="w-full rounded-2xl border border-[#F5F0E6]/12 bg-[#120E0C]/88 px-3 py-2.5 sm:px-4 shadow-[0_18px_54px_rgba(0,0,0,0.65)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Show 4 Sanctuary Maps ONLY in Admin/Community Prayer; in Solo Church show Church Seated status */}
              {showSanctuarySwitcher ? (
                <div
                  role="tablist"
                  aria-label="Địa điểm cầu nguyện"
                  className="flex items-center gap-1 rounded-xl bg-[#0D0B0A]/78 p-1 border border-[#F5F0E6]/8 overflow-x-auto max-w-full"
                >
                  {sanctuaries.map((s) => {
                    const isActive = s.id === sanctuary.id;
                    return (
                      <button
                        key={s.id}
                        role="tab"
                        aria-selected={isActive}
                        type="button"
                        onClick={() => onSelectSanctuary(s.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-[#F5F0E6]/15 text-[#F5F0E6] shadow-sm'
                            : 'text-[#F5F0E6]/58 hover:text-[#F5F0E6]/92'
                        }`}
                      >
                        {s.shortName}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-[#0D0B0A]/78 px-3 py-1.5 border border-[#F5F0E6]/10">
                  <Church className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                  <span className="text-xs font-medium text-[#F5F0E6]/90 whitespace-nowrap">
                    Nhà Thờ Bình An
                  </span>
                  {!soloChurchSeated && onSitOnPew && (
                    <button
                      type="button"
                      onClick={onSitOnPew}
                      className="ml-1 inline-flex items-center gap-1 rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/18 px-2.5 py-1 text-[11px] font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Armchair className="h-3 w-3" />
                      <span>Ngồi vào ghế</span>
                    </button>
                  )}
                </div>
              )}

              {/* Action Controls */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Schedule Panel */}
                <button
                  type="button"
                  onClick={() => {
                    onSetPopover('none');
                    onOpenSchedule();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    followingSchedule
                      ? 'border-[#F59E0B]/50 bg-[#F59E0B]/16 text-[#FDE68A]'
                      : 'border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/85 hover:border-[#F5F0E6]/25'
                  }`}
                >
                  <CalendarClock className="h-3.5 w-3.5 text-[#F59E0B]/85" />
                  <span>Lịch Cầu Nguyện</span>
                </button>

                {/* Character Studio */}
                <button
                  type="button"
                  onClick={() => {
                    onSetPopover('none');
                    onOpenCharacter();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.04] px-3 py-2 text-xs text-[#F5F0E6]/85 transition-colors hover:border-[#F5F0E6]/25 hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <User className="h-3.5 w-3.5 text-[#F5F0E6]/70" />
                  <span>Nhân Vật</span>
                </button>

                {/* Primary CTA: Light a Candle */}
                <button
                  type="button"
                  onClick={() => {
                    onSetPopover('none');
                    onOpenCandleModal();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/20 px-3.5 py-2 text-xs font-medium text-[#F5F0E6] transition-colors hover:bg-[#F59E0B]/30 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>Thắp Nến</span>
                </button>

                {/* Scripture */}
                <button
                  type="button"
                  onClick={() => {
                    onSetPopover('none');
                    onOpenScripture();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.04] px-3 py-2 text-xs text-[#F5F0E6]/82 transition-colors hover:border-[#F5F0E6]/25 hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#F5F0E6]/65" />
                  <span>Lời Chúa</span>
                </button>

                {/* Timer */}
                <button
                  type="button"
                  onClick={() => onSetPopover(activePopover === 'timer' ? 'none' : 'timer')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activePopover === 'timer' || timerActive
                      ? 'border-[#F59E0B]/45 bg-[#F59E0B]/14 text-[#F5F0E6]'
                      : 'border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/82 hover:border-[#F5F0E6]/25'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5 text-[#F59E0B]/85" />
                  <span>Hẹn Giờ</span>
                </button>

                {/* Audio & Sung Vocals */}
                <button
                  type="button"
                  onClick={() => onSetPopover(activePopover === 'audio' ? 'none' : 'audio')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activePopover === 'audio'
                      ? 'border-[#F59E0B]/45 bg-[#F59E0B]/14 text-[#F5F0E6]'
                      : 'border-[#F5F0E6]/10 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/82 hover:border-[#F5F0E6]/25'
                  }`}
                >
                  <Music className="h-3.5 w-3.5 text-[#F5F0E6]/70" />
                  <span>Âm Thanh</span>
                </button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
