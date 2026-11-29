import { AnimatePresence, motion } from 'motion/react';
import { Check, Flame, Loader2, Volume2, VolumeX } from 'lucide-react';

export interface GameLoadingScreenProps {
  visible: boolean;
  progress: number;
  statusLabel: string;
  accountDone: boolean;
  sceneDone: boolean;
  audioDone: boolean;
  readyToEnter: boolean;
  needsAudioTap: boolean;
  onEnterWithSound: () => void;
  onEnterMuted: () => void;
}

export function GameLoadingScreen({
  visible,
  progress,
  statusLabel,
  accountDone,
  sceneDone,
  audioDone,
  readyToEnter,
  needsAudioTap,
  onEnterWithSound,
  onEnterMuted,
}: GameLoadingScreenProps) {
  const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));

  const steps = [
    { label: 'Đồng bộ tài khoản & lịch cầu nguyện', done: accountDone },
    { label: 'Dựng không gian 3D Nhà Thờ & Đài Đức Mẹ', done: sceneDone },
    { label: 'Khởi tạo âm thanh & giao diện trải nghiệm', done: audioDone },
  ];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="game-loading-screen"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-[65] flex flex-col items-center justify-center bg-[#0D0B0A] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none overflow-hidden"
        >
          {/* Warm breathing candlelight halo */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed w-[460px] h-[460px] sm:w-[540px] sm:h-[540px] rounded-full animate-sacred-breath"
            style={{
              background:
                'radial-gradient(circle, rgba(245,158,11,0.18) 0%, rgba(217,119,6,0.06) 46%, rgba(13,11,10,0) 74%)',
            }}
          />

          <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#F59E0B] shadow-[0_0_32px_rgba(245,158,11,0.2)]">
              <Flame className="h-6 w-6" strokeWidth={1.6} />
            </div>

            <p className="text-[11px] tracking-[0.2em] uppercase text-[#F5F0E6]/50">
              Đang chuẩn bị không gian bình an
            </p>

            <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-normal text-[#F5F0E6] leading-tight">
              Lúa Mạch Land
            </h1>

            {/* Progress bar + percentage */}
            <div className="mt-7 w-full rounded-2xl border border-[#F5F0E6]/12 bg-[#14100E] p-5 shadow-[0_20px_56px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="text-[#F5F0E6]/82 font-medium text-left truncate pr-2">
                  {statusLabel}
                </span>
                <span className="font-mono text-[#FDE68A] tabular-nums shrink-0 font-semibold">
                  {clampedProgress}%
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5F0E6]/10">
                <motion.div
                  initial={{ width: '6%' }}
                  animate={{ width: `${clampedProgress}%` }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full bg-gradient-to-r from-[#B45309] via-[#F59E0B] to-[#FDE68A]"
                />
              </div>

              {/* Staged readiness checklist */}
              <ul className="mt-4 space-y-2.5 text-left">
                {steps.map((step) => (
                  <li
                    key={step.label}
                    className="flex items-center gap-2.5 text-xs transition-colors"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        step.done
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                          : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
                      }`}
                    >
                      {step.done ? (
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      ) : (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                    </span>
                    <span className={step.done ? 'text-[#F5F0E6]/90' : 'text-[#F5F0E6]/58'}>
                      {step.label}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Mobile / Auto-login Audio Unlock CTA once 100% loaded */}
              {readyToEnter && needsAudioTap && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                  className="mt-5 pt-4 border-t border-[#F5F0E6]/10 space-y-2"
                >
                  <button
                    type="button"
                    onClick={onEnterWithSound}
                    className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/65 bg-[#F59E0B]/24 px-5 py-3 text-sm font-semibold text-[#F5F0E6] transition-all hover:bg-[#F59E0B]/34 active:scale-[0.98] cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4 text-[#FDE68A]" />
                    <span>Bắt đầu trải nghiệm</span>
                  </button>
                  <button
                    type="button"
                    onClick={onEnterMuted}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs text-[#F5F0E6]/58 hover:text-[#F5F0E6]/85 transition-colors cursor-pointer"
                  >
                    <VolumeX className="h-3.5 w-3.5" />
                    <span>Vào không bật âm thanh</span>
                  </button>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
