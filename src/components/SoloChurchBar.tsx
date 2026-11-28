import type { MutableRefObject } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, BookOpen, Eye, RotateCcw, SlidersHorizontal, User } from 'lucide-react';
import type { ChurchPosture } from '../data/prayers';
import { MobileJoystick, type JoystickVector } from './MobileJoystick';
import type { CameraPerspective } from './SceneCanvas';

interface SoloChurchBarProps {
  posture: ChurchPosture;
  isTouchViewport: boolean;
  joystickVectorRef: MutableRefObject<JoystickVector>;
  cameraPerspective: CameraPerspective;
  onToggleCameraPerspective: () => void;
  onChangePosture: (posture: ChurchPosture) => void;
  onResetCamera: () => void;
  onOpenTodayScripture: () => void;
  onOpenCharacter: () => void;
  onReturnHub: () => void;
}

const POSTURE_OPTIONS: { id: ChurchPosture; label: string }[] = [
  { id: 'kneel', label: 'Quỳ' },
  { id: 'sit', label: 'Ngồi' },
  { id: 'stand', label: 'Đứng' },
];

/**
 * Ultra-minimal Solo Church overlay optimized for both mobile touch and desktop:
 * - Single-row non-wrapping mobile bottom prayer bar with >=44px touch targets & safe-area padding.
 * - Optional left-thumb joystick when standing so mobile players can walk naturally down the nave.
 */
export function SoloChurchBar({
  posture,
  isTouchViewport,
  joystickVectorRef,
  cameraPerspective,
  onToggleCameraPerspective,
  onChangePosture,
  onResetCamera,
  onOpenTodayScripture,
  onOpenCharacter,
  onReturnHub,
}: SoloChurchBarProps) {
  return (
    <>
      {/* Quiet Top-Left Return to Crossroads Hub */}
      <div className="fixed top-[max(0.65rem,env(safe-area-inset-top))] left-3 sm:top-5 sm:left-5 z-20">
        <button
          type="button"
          onClick={onReturnHub}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-full border border-[#F5F0E6]/16 bg-[#120E0C]/90 px-3.5 py-2 text-xs font-medium text-[#F5F0E6]/90 transition-colors hover:border-[#F59E0B]/48 hover:text-[#FDE68A] active:scale-95 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại</span>
        </button>
      </div>

      {/* Quiet Top-Right PUBG FPP/TPP Toggle + Camera Recenter (Touch) + User Customization Button */}
      <div className="fixed top-[max(0.65rem,env(safe-area-inset-top))] right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleCameraPerspective}
          aria-pressed={cameraPerspective === 'fpp'}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-full border px-3 py-2 text-xs font-semibold transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
            cameraPerspective === 'fpp'
              ? 'border-[#F59E0B]/80 bg-[#F59E0B]/24 text-[#FDE68A] hover:bg-[#F59E0B]/32 shadow-[0_0_18px_rgba(245,158,11,0.28)]'
              : 'border-[#F5F0E6]/16 bg-[#120E0C]/90 text-[#F5F0E6]/90 hover:border-[#F59E0B]/48 hover:text-[#FDE68A]'
          }`}
          title={
            cameraPerspective === 'fpp'
              ? 'Đang ở Góc nhìn thứ 1 (FPP) · Phím V để chuyển sang TPP'
              : 'Đang ở Góc nhìn thứ 3 (TPP) · Phím V để chuyển sang FPP'
          }
          aria-label={
            cameraPerspective === 'fpp'
              ? 'Chuyển sang góc nhìn thứ 3 (TPP)'
              : 'Chuyển sang góc nhìn thứ 1 (FPP)'
          }
        >
          {cameraPerspective === 'fpp' ? (
            <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#FDE68A] shrink-0" />
          ) : (
            <User className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#F59E0B] shrink-0" />
          )}
          <span>{cameraPerspective === 'fpp' ? 'FPP' : 'TPP'}</span>
          <kbd className="hidden lg:inline rounded border border-current/25 px-1 text-[10px] font-mono opacity-80">
            V
          </kbd>
        </button>

        {isTouchViewport && (
          <button
            type="button"
            onClick={onResetCamera}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full border border-[#F5F0E6]/16 bg-[#120E0C]/90 text-[#FDE68A] active:scale-95 transition-colors cursor-pointer"
            title="Đặt lại góc nhìn"
            aria-label="Đặt lại góc nhìn"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenCharacter}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-full border border-[#F5F0E6]/16 bg-[#120E0C]/90 px-3 sm:px-3.5 py-2 text-xs font-medium text-[#F5F0E6]/90 transition-colors hover:border-[#F59E0B]/48 hover:text-[#FDE68A] active:scale-95 cursor-pointer whitespace-nowrap"
          title="Tùy chỉnh nhân vật của bạn"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#F59E0B]" />
          <span className="hidden sm:inline">Tùy chỉnh</span>
        </button>
      </div>

      {/* Left-Thumb Joystick on Mobile when standing so players can stroll down the church aisle */}
      {isTouchViewport && posture === 'stand' && (
        <div className="pointer-events-none fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.9rem))] left-3.5 z-20">
          <MobileJoystick vectorRef={joystickVectorRef} visible={true} />
        </div>
      )}

      {/* Minimal Single-Row Bottom-Center 4-Button Prayer Bar (Mobile Safe-Area & Touch-Ready) */}
      <motion.nav
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Tư thế cầu nguyện và Lời Chúa hôm nay"
        className="fixed bottom-[max(0.65rem,env(safe-area-inset-bottom))] sm:bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-nowrap items-center justify-center gap-1.5 sm:gap-2 max-w-[calc(100vw-1rem)] rounded-2xl border border-[#F5F0E6]/14 bg-[#120E0C]/92 p-1.5 sm:p-2 shadow-[0_18px_48px_rgba(0,0,0,0.68)]"
      >
        <div
          role="group"
          aria-label="Chọn tư thế"
          className="flex items-center gap-0.5 sm:gap-1 rounded-xl bg-[#0D0B0A]/80 p-1 border border-[#F5F0E6]/8"
        >
          {POSTURE_OPTIONS.map((opt) => {
            const active = posture === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangePosture(opt.id)}
                className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F59E0B]/24 text-[#FDE68A] border border-[#F59E0B]/45'
                    : 'text-[#F5F0E6]/74 hover:text-[#F5F0E6] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenTodayScripture}
          className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/18 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-[#F5F0E6] transition-colors hover:bg-[#F59E0B]/28 active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-4 w-4 text-[#F59E0B] shrink-0" />
          <span className="sm:hidden">Lời Chúa</span>
          <span className="hidden sm:inline">Lời Chúa hôm nay</span>
        </button>
      </motion.nav>
    </>
  );
}
