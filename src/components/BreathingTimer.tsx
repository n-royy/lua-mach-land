import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';

interface BreathingTimerProps {
  active: boolean;
  running: boolean;
  remainingSeconds: number;
  totalSeconds: number;
  onToggleRun: () => void;
  onReset: () => void;
  onStop: () => void;
  zenMode: boolean;
}

type BreathPhase = 'inhale' | 'hold' | 'exhale';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BreathingTimer({
  active,
  running,
  remainingSeconds,
  totalSeconds,
  onToggleRun,
  onReset,
  onStop,
  zenMode,
}: BreathingTimerProps) {
  // 12-second calm contemplative breath cycle: 4s inhale, 2s hold, 6s exhale
  const [phase, setPhase] = useState<BreathPhase>('inhale');

  useEffect(() => {
    if (!active || !running) return;
    let tick = 0;
    const interval = window.setInterval(() => {
      tick = (tick + 1) % 12;
      if (tick < 4) setPhase('inhale');
      else if (tick < 6) setPhase('hold');
      else setPhase('exhale');
    }, 1000);
    return () => clearInterval(interval);
  }, [active, running]);

  if (!active) return null;

  const progress = totalSeconds > 0 ? 1 - remainingSeconds / totalSeconds : 0;
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const phaseLabel =
    !running && remainingSeconds === 0
      ? 'Hoàn tất giờ tĩnh tâm'
      : !running
        ? 'Tạm dừng'
        : phase === 'inhale'
          ? 'Hít vào bình an'
          : phase === 'hold'
            ? 'Giữ sự thinh lặng'
            : 'Thở ra âu lo';

  const ringScale = !running ? 1 : phase === 'inhale' ? 1.12 : phase === 'hold' ? 1.12 : 0.92;

  return (
    <AnimatePresence>
      <motion.div
        key="breathing-timer-hud"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed left-1/2 -translate-x-1/2 z-20 transition-all duration-500 ${
          zenMode ? 'top-6' : 'top-16 sm:top-20'
        }`}
      >
        <div className="flex items-center gap-4 rounded-2xl border border-[#F5F0E6]/12 bg-[#120E0C]/84 px-4 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.5)]">
          {/* Breathing progress ring */}
          <div className="relative flex h-14 w-14 items-center justify-center shrink-0">
            <motion.div
              animate={{ scale: ringScale }}
              transition={{ duration: phase === 'exhale' ? 5.5 : 3.6, ease: 'easeInOut' }}
              className="absolute inset-1 rounded-full border border-[#F59E0B]/28 bg-[#F59E0B]/[0.06]"
            />
            <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke="rgba(245,240,230,0.1)"
                strokeWidth="2"
              />
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700"
              />
            </svg>
            <span className="absolute text-[11px] font-medium tabular-nums text-[#F5F0E6]">
              {formatClock(remainingSeconds)}
            </span>
          </div>

          {/* Breath guidance copy */}
          <div className="min-w-[132px]">
            <AnimatePresence mode="wait">
              <motion.p
                key={phaseLabel}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.45 }}
                className="font-serif text-lg text-[#F5F0E6] leading-tight whitespace-nowrap"
              >
                {phaseLabel}
              </motion.p>
            </AnimatePresence>
            <p className="text-[11px] text-[#F5F0E6]/50 mt-0.5 whitespace-nowrap">
              Bộ đếm tĩnh tâm · Nhịp thở chậm
            </p>
          </div>

          {/* Controls */}
          {!zenMode && (
            <div className="flex items-center gap-1 pl-2 border-l border-[#F5F0E6]/10">
              <button
                type="button"
                onClick={onToggleRun}
                aria-label={running ? 'Tạm dừng' : 'Tiếp tục'}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F0E6]/80 transition-colors hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={onReset}
                aria-label="Đặt lại"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F0E6]/65 transition-colors hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onStop}
                aria-label="Đóng bộ đếm"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F0E6]/50 transition-colors hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
