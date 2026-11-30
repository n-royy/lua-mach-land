import { useEffect, useState, type MutableRefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Beer,
  BookOpen,
  CalendarClock,
  ChevronRight,
  Church,
  Coins,
  Eye,
  Flame,
  Gamepad2,
  Gift,
  Landmark,
  LogIn,
  LogOut,
  Moon,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  Sun,
  Sunrise,
  Sunset,
  Trophy,
  User,
  Wheat,
} from 'lucide-react';
import { CURRENCY_SHORT_VI, formatCoins } from '../data/currency';
import type { ChurchPosture, HubPortalId } from '../data/prayers';
import type {
  CharacterDoc,
  PrayerScheduleDoc,
  UserProfileDoc,
} from '../firebase/firestoreService';
import { getVietnamTimePhase } from '../three/dayNightCycle';
import {
  getScheduleAvailability,
  sortSchedulesByDateTime,
} from '../utils/scheduleTime';
import type { LuaMachNearbyArea } from '../three/luaMachZone';
import { MobileJoystick, type JoystickVector } from './MobileJoystick';
import type { CameraPerspective } from './SceneCanvas';

interface UserHubOverlayProps {
  schedules: PrayerScheduleDoc[];
  userProfile: UserProfileDoc | null;
  userCharacter: CharacterDoc | null;
  userCoins: number;
  canClaimDailyReward: boolean;
  nearbyPortal: HubPortalId | null;
  inLaVangZone: boolean;
  luaMachArea: LuaMachNearbyArea;
  hubGrottoPosture: ChurchPosture | null;
  hubBenchZone: 'lavang' | 'garden' | null;
  joystickVectorRef: MutableRefObject<JoystickVector>;
  isTouchViewport: boolean;
  cameraPerspective: CameraPerspective;
  onToggleCameraPerspective: () => void;
  onOpenScheduleModal: () => void;
  onWalkToDestination: (dest: HubPortalId | 'la_vang' | 'lua_mach') => void;
  onEnterPortalNow: (portalId: HubPortalId) => void;
  onChangeHubGrottoPosture: (posture: ChurchPosture) => void;
  onResetCamera: () => void;
  onOpenScripture: () => void;
  onOpenCandleModal: () => void;
  onOpenCandleWall: () => void;
  onOpenTrophyGallery: () => void;
  onOpenBeerVouchers: () => void;
  onOpenDailyReward: () => void;
  onOpenTopUpStore: () => void;
  onOpenCharacter: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function UserHubOverlay({
  schedules,
  userProfile,
  userCharacter,
  userCoins,
  canClaimDailyReward,
  nearbyPortal,
  inLaVangZone,
  luaMachArea,
  hubGrottoPosture,
  hubBenchZone,
  joystickVectorRef,
  isTouchViewport,
  cameraPerspective,
  onToggleCameraPerspective,
  onOpenScheduleModal,
  onWalkToDestination,
  onEnterPortalNow,
  onChangeHubGrottoPosture,
  onResetCamera,
  onOpenScripture,
  onOpenCandleModal,
  onOpenCandleWall,
  onOpenTrophyGallery,
  onOpenBeerVouchers,
  onOpenDailyReward,
  onOpenTopUpStore,
  onOpenCharacter,
  onOpenAuth,
  onSignOut,
}: UserHubOverlayProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Show ONLY upcoming & open schedules sorted by exact date/time
  const activeOrUpcomingSchedules = sortSchedulesByDateTime(schedules, now).filter(
    (s) => getScheduleAvailability(s, now).state !== 'ended'
  );

  const primarySchedule = activeOrUpcomingSchedules[0] ?? null;
  const primaryAvail = primarySchedule
    ? getScheduleAvailability(primarySchedule, now)
    : null;
  const hasOpenSchedule = primaryAvail?.state === 'open';
  const extraUpcomingCount = Math.max(0, activeOrUpcomingSchedules.length - 1);

  const showPrayerBar = inLaVangZone || hubGrottoPosture !== null;
  const isLaVangContext = inLaVangZone || hubBenchZone === 'lavang';
  const seatZoneTitle = isLaVangContext ? 'Đài Đức Mẹ' : 'Ghế Đá Nghỉ Chân';
  const activePosture: ChurchPosture = hubGrottoPosture ?? 'stand';
  const timePhase = getVietnamTimePhase(now);
  const PhaseIcon =
    timePhase.phase === 'morning'
      ? Sunrise
      : timePhase.phase === 'noon'
        ? Sun
        : timePhase.phase === 'afternoon'
          ? Sunset
          : Moon;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:p-5">
      {/* Top Area: Row 1 Clean Header (Brand Left + Organized Icons Right), Row 2 Standalone Prayer Notification Below Brand */}
      <div className="flex flex-col items-start gap-2">
        {/* Row 1: Header Bar — Project Name ALWAYS Clear Left + Compact Uniform Controls Right */}
        <div className="w-full flex items-center justify-between gap-2">
          {/* Left: Clear Brand Title + Subtle Real-Time Clock */}
          <div className="pointer-events-auto flex items-center gap-2 min-w-0 rounded-2xl border border-[#F5F0E6]/14 bg-[#110E0D]/90 px-3 sm:px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.52)]">
            <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2">
              <span className="font-serif text-[15px] sm:text-base font-medium tracking-wide text-[#FDE68A] leading-none whitespace-nowrap">
                Lúa Mạch Land
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:inline h-3.5 w-px bg-[#F5F0E6]/18 shrink-0"
              />
              <span className="mt-1 sm:mt-0 inline-flex items-center gap-1 text-[10px] sm:text-xs text-[#F5F0E6]/78 tabular-nums leading-none whitespace-nowrap">
                <PhaseIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#F59E0B] shrink-0" />
                <span>{timePhase.labelVi}</span>
                <span aria-hidden="true" className="text-[#F5F0E6]/45">
                  ·
                </span>
                <span className="text-[#FDE68A]/90">{timePhase.clockText}</span>
              </span>
            </div>
          </div>

          {/* Right: Neatly Grouped Uniform Header Icon Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Daily Check-In Reward Button */}
            <button
              type="button"
              onClick={onOpenDailyReward}
              className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:h-9 sm:w-auto sm:px-3 rounded-xl border text-xs font-semibold active:scale-95 transition-colors cursor-pointer whitespace-nowrap ${
                canClaimDailyReward
                  ? 'border-[#F59E0B] bg-[#F59E0B] text-[#0D0A08] hover:bg-[#FBBF24]'
                  : 'border-[#F5F0E6]/16 bg-[#120E0C]/92 text-[#F5F0E6]/85 hover:border-[#F59E0B]/48 hover:text-[#FDE68A]'
              }`}
              title="Điểm danh hằng ngày (+100 Xu)"
              aria-label="Điểm danh hằng ngày"
            >
              <Gift
                className={`h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 ${
                  canClaimDailyReward ? 'text-[#0D0A08]' : 'text-[#F59E0B]'
                }`}
              />
              <span className="hidden sm:inline">Điểm danh</span>
            </button>

            {/* Universal Xu Lúa Mạch Wallet & Top-Up Store Button */}
            <button
              type="button"
              onClick={onOpenTopUpStore}
              className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 rounded-xl border border-[#F59E0B]/55 bg-[#1B130B]/94 px-2.5 sm:px-3 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/24 active:scale-95 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              title="Ví Xu Lúa Mạch · Xem gói nạp & đổi chip"
            >
              <Coins className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#F59E0B] shrink-0" />
              <span>{formatCoins(userCoins)}</span>
              <span className="hidden sm:inline text-[#F59E0B]">{CURRENCY_SHORT_VI}</span>
            </button>

            {/* FPP / TPP Camera Perspective Switch */}
            <button
              type="button"
              onClick={onToggleCameraPerspective}
              aria-pressed={cameraPerspective === 'fpp'}
              className={`inline-flex items-center justify-center gap-1 h-10 sm:h-9 rounded-xl border px-2.5 sm:px-3 text-xs font-semibold transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                cameraPerspective === 'fpp'
                  ? 'border-[#F59E0B]/80 bg-[#F59E0B]/24 text-[#FDE68A] hover:bg-[#F59E0B]/32 shadow-[0_0_16px_rgba(245,158,11,0.24)]'
                  : 'border-[#F5F0E6]/18 bg-[#120E0C]/92 text-[#F5F0E6]/90 hover:border-[#F59E0B]/48 hover:text-[#FDE68A]'
              }`}
              title={
                cameraPerspective === 'fpp'
                  ? 'Đang ở Góc nhìn thứ 1 (FPP) · Nhấn hoặc bấm phím V để đổi sang Góc nhìn thứ 3 (TPP)'
                  : 'Đang ở Góc nhìn thứ 3 (TPP) · Nhấn hoặc bấm phím V để đổi sang Góc nhìn thứ 1 (FPP)'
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
              <span className="text-[11px] sm:text-xs">{cameraPerspective === 'fpp' ? 'FPP' : 'TPP'}</span>
              <kbd className="hidden lg:inline rounded border border-current/25 px-1 py-0.2 text-[10px] font-mono opacity-80">
                V
              </kbd>
            </button>

            {isTouchViewport && (
              <button
                type="button"
                onClick={onResetCamera}
                className="inline-flex items-center justify-center h-10 w-10 sm:h-9 sm:w-9 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/92 text-[#F5F0E6]/85 hover:border-[#F59E0B]/45 active:scale-95 transition-colors cursor-pointer"
                title="Đặt lại góc nhìn"
                aria-label="Đặt lại góc nhìn"
              >
                <RotateCcw className="h-4 w-4 text-[#FDE68A]" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCharacter}
              className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:h-9 sm:w-auto sm:px-3 rounded-xl border border-[#F59E0B]/45 bg-[#120E0C]/92 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/20 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
              title="Tùy chỉnh nhân vật của bạn"
              aria-label="Tùy chỉnh nhân vật"
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#F59E0B] shrink-0" />
              <span className="hidden sm:inline">Tùy chỉnh</span>
            </button>

            {userProfile ? (
              <div className="flex items-center gap-1 h-10 sm:h-9 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/92 px-1.5 sm:px-2.5 text-xs text-[#F5F0E6]/88">
                <button
                  type="button"
                  onClick={onOpenCharacter}
                  className="hidden sm:inline max-w-[104px] truncate hover:text-[#FDE68A] transition-colors cursor-pointer"
                  title="Nhấn để tinh chỉnh nhân vật"
                >
                  {userCharacter?.characterName || userProfile.displayName}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                  className="inline-flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-[#F5F0E6]/75 hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
                >
                  <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                aria-label="Đăng nhập"
                title="Đăng nhập tài khoản Google"
                className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:h-9 sm:w-auto sm:px-3 rounded-xl border border-[#F5F0E6]/18 bg-[#120E0C]/92 text-xs font-medium text-[#F5F0E6] hover:border-[#F59E0B]/45 hover:bg-[#F59E0B]/16 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#F59E0B] shrink-0" />
                <span className="hidden sm:inline">Đăng nhập</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Compact Upcoming Prayer Notification (Dedicated Row Below Brand — Never Squished on Mobile) */}
        <button
          type="button"
          onClick={onOpenScheduleModal}
          aria-label="Mở chi tiết lịch cầu nguyện sắp tới"
          className={`group pointer-events-auto flex items-center gap-2.5 w-full max-w-[min(320px,calc(100vw-1.5rem))] sm:max-w-[310px] min-h-[46px] rounded-xl border px-3 py-2 text-left bg-[#110E0D]/92 shadow-[0_8px_24px_rgba(0,0,0,0.52)] transition-colors active:scale-[0.98] cursor-pointer ${
            hasOpenSchedule
              ? 'border-emerald-400/45 hover:border-emerald-300/70'
              : primarySchedule
                ? 'border-[#F59E0B]/38 hover:border-[#F59E0B]/65'
                : 'border-[#F5F0E6]/14 hover:border-[#F59E0B]/45'
          }`}
        >
          <CalendarClock
            className={`h-4 w-4 shrink-0 ${
              hasOpenSchedule ? 'text-emerald-300' : 'text-[#F59E0B]'
            }`}
          />

          <div className="min-w-0 flex-1">
            {primarySchedule && primaryAvail ? (
              <>
                <div className="flex items-center gap-1.5 text-[11px] leading-tight tabular-nums min-w-0">
                  <span
                    className={`font-semibold whitespace-nowrap shrink-0 ${
                      hasOpenSchedule ? 'text-emerald-300' : 'text-[#F59E0B]'
                    }`}
                  >
                    {hasOpenSchedule ? 'Đang mở giờ' : 'Cầu nguyện sắp tới'}
                  </span>
                  <span aria-hidden="true" className="text-[#F5F0E6]/35 shrink-0">
                    ·
                  </span>
                  <span className="text-[#FDE68A]/90 truncate">
                    {primaryAvail.countdownLabel ?? primaryAvail.dateTimeLabel}
                  </span>
                  {extraUpcomingCount > 0 && (
                    <span className="rounded bg-[#F59E0B]/18 px-1 py-0.2 text-[10px] font-medium text-[#FDE68A] shrink-0">
                      +{extraUpcomingCount}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#F5F0E6] leading-tight truncate">
                  {primarySchedule.title}
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] font-semibold text-[#F59E0B] leading-tight truncate">
                  Lịch cầu nguyện
                </p>
                <p className="mt-0.5 text-xs text-[#F5F0E6]/72 leading-tight truncate">
                  Xem khung giờ lễ
                </p>
              </>
            )}
          </div>

          <ChevronRight className="h-4 w-4 text-[#F5F0E6]/50 group-hover:text-[#FDE68A] shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {/* Bottom Area: Ergonomic 2-Thumb Mobile Game Layout + Desktop Bar */}
      <div className="relative flex flex-col items-center gap-2 pb-0.5">
        {/* Left-Thumb Virtual Joystick for Touch / Mobile Users (cleanly spaced above bottom nav) */}
        {isTouchViewport && (
          <div className="pointer-events-none fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.9rem))] left-3.5 z-20">
            <MobileJoystick vectorRef={joystickVectorRef} visible={true} />
          </div>
        )}

        {/* Contextual Portal CTA: On mobile, sits ergonomically in right-thumb zone; on desktop, centered above dock */}
        <AnimatePresence>
          {nearbyPortal && !showPrayerBar && (
            <motion.button
              key={nearbyPortal}
              type="button"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              onClick={() => onEnterPortalNow(nearbyPortal)}
              className={`pointer-events-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-2xl border px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-[0_14px_38px_rgba(0,0,0,0.72)] active:scale-95 cursor-pointer whitespace-nowrap ${
                isTouchViewport
                  ? 'fixed bottom-[max(6.4rem,calc(env(safe-area-inset-bottom)+5.8rem))] right-3.5 z-20'
                  : ''
              } ${
                nearbyPortal === 'solo_chapel'
                  ? 'border-[#F59E0B]/70 bg-[#1F150B]/95 text-[#FDE68A] hover:bg-[#2C1E0E]'
                  : 'border-teal-300/65 bg-[#0C1D1D]/95 text-teal-100 hover:bg-[#122929]'
              }`}
            >
              <kbd className="hidden sm:inline rounded border border-current/35 px-1.5 py-0.5 text-[11px] font-mono">
                E
              </kbd>
              <span>
                {nearbyPortal === 'solo_chapel'
                  ? 'Vào Nhà Thờ'
                  : 'Vào Khu Vui Chơi'}
              </span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Contextual Prayer / Stone Bench Controls (La Vang or Garden Bench) */}
        <AnimatePresence>
          {showPrayerBar && (
            <motion.div
              key="grotto-prayer-bar"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-300/40 bg-[#121018]/95 px-2.5 sm:px-3 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.72)] ${
                isTouchViewport
                  ? 'fixed bottom-[max(5.6rem,calc(env(safe-area-inset-bottom)+5.0rem))] right-3 z-20 max-w-[calc(100vw-9.2rem)]'
                  : 'max-w-[96vw]'
              }`}
            >
              <span className="hidden sm:inline px-1.5 text-[11px] font-medium text-[#FDE68A] whitespace-nowrap">
                {seatZoneTitle}
              </span>

              <div
                role="group"
                aria-label="Tư thế tại Đài Đức Mẹ"
                className="flex items-center gap-1 rounded-xl bg-[#0B0910]/85 p-0.5 border border-[#F5F0E6]/10"
              >
                <button
                  type="button"
                  aria-pressed={activePosture === 'kneel'}
                  onClick={() => onChangeHubGrottoPosture('kneel')}
                  className={`min-h-[42px] sm:min-h-[36px] rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                    activePosture === 'kneel'
                      ? 'bg-amber-400/24 border border-amber-300/55 text-[#FDE68A]'
                      : 'text-[#F5F0E6]/78 hover:bg-[#F5F0E6]/8 border border-transparent'
                  }`}
                >
                  Quỳ
                </button>
                <button
                  type="button"
                  aria-pressed={activePosture === 'sit'}
                  onClick={() => onChangeHubGrottoPosture('sit')}
                  className={`min-h-[42px] sm:min-h-[36px] rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                    activePosture === 'sit'
                      ? 'bg-amber-400/24 border border-amber-300/55 text-[#FDE68A]'
                      : 'text-[#F5F0E6]/78 hover:bg-[#F5F0E6]/8 border border-transparent'
                  }`}
                >
                  Ngồi
                </button>
                <button
                  type="button"
                  aria-pressed={activePosture === 'stand'}
                  onClick={() => onChangeHubGrottoPosture('stand')}
                  className={`min-h-[42px] sm:min-h-[36px] rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                    activePosture === 'stand'
                      ? 'bg-amber-400/24 border border-amber-300/55 text-[#FDE68A]'
                      : 'text-[#F5F0E6]/78 hover:bg-[#F5F0E6]/8 border border-transparent'
                  }`}
                >
                  Đứng
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenScripture}
                className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[36px] rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Lời Chúa</span>
              </button>

              {isLaVangContext && (
                <>
                  <button
                    type="button"
                    onClick={onOpenCandleWall}
                    className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[36px] rounded-xl border border-amber-300/40 bg-amber-500/14 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#FDE68A] hover:bg-amber-500/24 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ScrollText className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Lời nguyện</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCandleModal}
                    className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[36px] rounded-xl border border-sky-300/40 bg-sky-500/16 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Flame className="h-3.5 w-3.5 text-amber-300" />
                    <span>Thắp nến</span>
                  </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Contextual Khu Lúa Mạch Controls (auto-appears inside Khu Lúa Mạch per station) */}
        <AnimatePresence>
          {luaMachArea !== null && !showPrayerBar && !nearbyPortal && (
            <motion.div
              key={`lua-mach-zone-${luaMachArea}`}
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#F59E0B]/50 bg-[#17110B]/95 px-2.5 sm:px-3.5 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.75)] ${
                isTouchViewport
                  ? 'fixed bottom-[max(5.6rem,calc(env(safe-area-inset-bottom)+5.0rem))] right-3 z-20 max-w-[calc(100vw-9.2rem)]'
                  : 'max-w-[96vw]'
              }`}
            >
              <span className="hidden sm:inline-flex items-center gap-1.5 px-1.5 text-[11px] font-semibold text-[#FDE68A] whitespace-nowrap">
                <Wheat className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>
                  {luaMachArea === 'trophies'
                    ? 'Khu Kỷ niệm chương'
                    : luaMachArea === 'vouchers'
                      ? 'Quầy đổi bia'
                      : 'Khu Lúa Mạch'}
                </span>
              </span>

              {(luaMachArea === 'trophies' || luaMachArea === 'both') && (
                <button
                  type="button"
                  onClick={onOpenTrophyGallery}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                    luaMachArea === 'trophies'
                      ? 'bg-[#F59E0B] font-bold text-[#0D0A08] hover:bg-[#FBBF24]'
                      : 'border border-[#F59E0B]/50 bg-[#F59E0B]/18 font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28'
                  }`}
                >
                  <Trophy
                    className={`h-3.5 w-3.5 ${
                      luaMachArea === 'trophies' ? 'text-[#0D0A08]' : 'text-[#F59E0B]'
                    }`}
                  />
                  <span>Kỷ niệm chương</span>
                </button>
              )}

              {(luaMachArea === 'vouchers' || luaMachArea === 'both') && (
                <button
                  type="button"
                  onClick={onOpenBeerVouchers}
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-xl bg-[#F59E0B] px-3.5 py-1.5 text-xs font-bold text-[#0D0A08] hover:bg-[#FBBF24] active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Beer className="h-3.5 w-3.5" />
                  <span>Quầy đổi bia</span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Streamlined 4-Destination Navigation Bar (2x2 or 4-col Touch Grid on Mobile, Centered Bar on Desktop) */}
        <div className="pointer-events-auto w-full sm:w-auto grid grid-cols-4 sm:flex items-center justify-center gap-1 sm:gap-2 rounded-2xl border border-[#F5F0E6]/14 bg-[#110E0D]/92 p-1.5 sm:px-3 sm:py-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
          <button
            type="button"
            onClick={() => onWalkToDestination('la_vang')}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[46px] sm:min-h-[42px] rounded-xl border border-sky-300/45 bg-sky-500/16 px-1.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-medium text-sky-100 hover:bg-sky-500/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Landmark className="h-3.5 w-3.5 text-sky-300 shrink-0" />
            <span className="truncate">Đài Mẹ</span>
          </button>

          <button
            type="button"
            onClick={() => onWalkToDestination('solo_chapel')}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[46px] sm:min-h-[42px] rounded-xl border border-[#F59E0B]/48 bg-[#F59E0B]/18 px-1.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Church className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Nhà Thờ</span>
          </button>

          <button
            type="button"
            onClick={() => onWalkToDestination('lua_mach')}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[46px] sm:min-h-[42px] rounded-xl border border-amber-400/55 bg-amber-600/22 px-1.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-medium text-amber-100 hover:bg-amber-600/34 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wheat className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span className="truncate">Lúa Mạch</span>
          </button>

          <span className="hidden xl:inline px-2 text-[11px] text-[#F5F0E6]/58 whitespace-nowrap">
            Phím V: FPP/TPP
          </span>

          <button
            type="button"
            onClick={() => onWalkToDestination('recreation')}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[46px] sm:min-h-[42px] rounded-xl border border-teal-400/45 bg-teal-500/16 px-1.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-medium text-teal-200 hover:bg-teal-500/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Vui Chơi</span>
          </button>
        </div>
      </div>
    </div>
  );
}
