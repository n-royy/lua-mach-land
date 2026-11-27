import { useEffect, useState, type MutableRefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Church,
  Flame,
  Gamepad2,
  Landmark,
  Lock,
  LogIn,
  LogOut,
  SlidersHorizontal,
} from 'lucide-react';
import type { ChurchPosture, HubPortalId, SanctuaryConfig } from '../data/prayers';
import type {
  CharacterDoc,
  PrayerScheduleDoc,
  UserProfileDoc,
} from '../firebase/firestoreService';
import {
  getScheduleAvailability,
  sortSchedulesByDateTime,
} from '../utils/scheduleTime';
import { MobileJoystick, type JoystickVector } from './MobileJoystick';

interface UserHubOverlayProps {
  schedules: PrayerScheduleDoc[];
  resolvedSanctuaries: SanctuaryConfig[];
  userProfile: UserProfileDoc | null;
  userCharacter: CharacterDoc | null;
  nearbyPortal: HubPortalId | null;
  inLaVangZone: boolean;
  hubGrottoPosture: ChurchPosture | null;
  hubBenchZone: 'lavang' | 'garden' | null;
  joystickVectorRef: MutableRefObject<JoystickVector>;
  isTouchViewport: boolean;
  onJoinSchedule: (schedule: PrayerScheduleDoc) => void;
  onWalkToDestination: (dest: HubPortalId | 'la_vang') => void;
  onEnterPortalNow: (portalId: HubPortalId) => void;
  onChangeHubGrottoPosture: (posture: ChurchPosture) => void;
  onOpenScripture: () => void;
  onOpenCandleModal: () => void;
  onOpenCharacter: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function UserHubOverlay({
  schedules,
  resolvedSanctuaries,
  userProfile,
  userCharacter,
  nearbyPortal,
  inLaVangZone,
  hubGrottoPosture,
  hubBenchZone,
  joystickVectorRef,
  isTouchViewport,
  onJoinSchedule,
  onWalkToDestination,
  onEnterPortalNow,
  onChangeHubGrottoPosture,
  onOpenScripture,
  onOpenCandleModal,
  onOpenCharacter,
  onOpenAuth,
  onSignOut,
}: UserHubOverlayProps) {
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Show ONLY upcoming & open schedules sorted by exact date/time
  const activeOrUpcomingSchedules = sortSchedulesByDateTime(schedules, now)
    .filter((s) => getScheduleAvailability(s, now).state !== 'ended')
    .slice(0, 4);

  const primarySchedule = activeOrUpcomingSchedules[0] ?? null;
  const visibleSchedules = scheduleExpanded
    ? activeOrUpcomingSchedules
    : primarySchedule
      ? [primarySchedule]
      : [];

  const showPrayerBar = inLaVangZone || hubGrottoPosture !== null;
  const isLaVangContext = inLaVangZone || hubBenchZone === 'lavang';
  const seatZoneTitle = isLaVangContext ? 'Thánh Địa La Vang' : 'Ghế Đá Nghỉ Chân';
  const activePosture: ChurchPosture = hubGrottoPosture ?? 'stand';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-3 pt-[max(0.65rem,env(safe-area-inset-top))] pb-[max(0.65rem,env(safe-area-inset-bottom))] sm:p-5">
      {/* Top Row: Ultra-Compact Mobile Bar (keeps >=85% viewport open) & Desktop Top-Center Schedule */}
      <div className="relative flex items-start justify-between sm:justify-center gap-2 min-h-[44px]">
        {/* Desktop Brand Mark (Top-Left, keeps mobile clean) */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 absolute left-0 top-0 rounded-2xl border border-[#F5F0E6]/14 bg-[#110E0D]/88 px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.52)]">
          <span className="font-serif text-base font-medium tracking-wide text-[#FDE68A] whitespace-nowrap">
            Lúa Mạch Land
          </span>
        </div>

        {/* Mobile Compact Schedule Chip + Expandable Drawer / Desktop Schedule Card */}
        <section
          aria-label="Lịch cầu nguyện sắp tới"
          className="pointer-events-auto max-w-[58vw] sm:max-w-[420px] sm:w-full rounded-2xl border border-[#F5F0E6]/14 bg-[#110E0D]/90 px-2.5 sm:px-3.5 py-2 sm:py-2.5 shadow-[0_12px_34px_rgba(0,0,0,0.6)]"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setScheduleExpanded((v) => !v)}
              className="flex items-center gap-1.5 min-h-[28px] text-[11px] font-medium text-[#F59E0B] cursor-pointer whitespace-nowrap"
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                <span className="sm:hidden">Lịch Cầu Nguyện</span>
                <span className="hidden sm:inline">Lịch Cầu Nguyện Sắp Tới</span>
              </span>
              <span className="sm:hidden text-[#F5F0E6]/65">
                {scheduleExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {activeOrUpcomingSchedules.length > 1 && (
              <button
                type="button"
                onClick={() => setScheduleExpanded((v) => !v)}
                className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#F5F0E6]/65 hover:text-[#F5F0E6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {scheduleExpanded
                    ? 'Thu gọn'
                    : `+${activeOrUpcomingSchedules.length - 1} giờ khác`}
                </span>
                {scheduleExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          {/* On mobile: collapsed by default so top bar stays minimal; always shows 1st item on sm+ */}
          <div className={scheduleExpanded ? 'block' : 'hidden sm:block'}>
            {visibleSchedules.length === 0 ? (
              <p className="pt-1.5 text-[11px] text-[#F5F0E6]/60 leading-snug">
                Chưa có giờ cộng đoàn sắp tới. Bạn có thể thăm Nhà Thờ hoặc Thánh Địa La Vang.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-[#F5F0E6]/10">
                {visibleSchedules.map((sched) => {
                  const sanc = resolvedSanctuaries.find((x) => x.id === sched.sanctuaryId);
                  const av = getScheduleAvailability(sched, now);
                  return (
                    <div
                      key={sched.id}
                      className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                          <span className="font-medium text-[#F59E0B] truncate">
                            {av.dateTimeLabel}
                          </span>
                          <span aria-hidden="true" className="text-[#F5F0E6]/30">
                            ·
                          </span>
                          <span
                            className={
                              av.state === 'open' ? 'text-emerald-400' : 'text-[#CBD5E1]/80'
                            }
                          >
                            {av.countdownLabel ?? av.statusLabel}
                          </span>
                        </div>
                        <p className="font-serif text-xs sm:text-sm text-[#F5F0E6] leading-tight truncate">
                          {sched.title}
                          <span className="font-sans text-[11px] text-[#F5F0E6]/50">
                            {' '}
                            · {sanc?.shortName ?? sched.sanctuaryId}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!av.canJoin}
                        onClick={() => onJoinSchedule(sched)}
                        className={`min-h-[36px] inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          av.canJoin
                            ? 'border-[#F59E0B]/50 bg-[#F59E0B]/18 text-[#FDE68A] hover:bg-[#F59E0B]/30 active:scale-95 cursor-pointer'
                            : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04] text-[#94A3B8] cursor-not-allowed opacity-65'
                        }`}
                      >
                        {!av.canJoin && <Lock className="h-3 w-3" />}
                        <span>{av.canJoin ? 'Tham dự' : 'Chưa tới giờ'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Top-Right Controls: User Customization & Account (>=44px mobile touch targets) */}
        <div className="pointer-events-auto sm:absolute sm:top-0 sm:right-0 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCharacter}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-[38px] rounded-full border border-[#F59E0B]/45 bg-[#120E0C]/90 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/20 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
            title="Tùy chỉnh nhân vật & hồ sơ của bạn"
            aria-label="Tùy chỉnh nhân vật"
          >
            <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#F59E0B]" />
            <span className="hidden xs:inline sm:inline">Tùy chỉnh</span>
          </button>

          {userProfile ? (
            <div className="flex items-center gap-1.5 sm:gap-2 min-h-[44px] sm:min-h-[38px] rounded-full border border-[#F5F0E6]/12 bg-[#120E0C]/88 px-2.5 sm:px-3 py-1.5 text-xs text-[#F5F0E6]/85">
              <button
                type="button"
                onClick={onOpenCharacter}
                className="max-w-[74px] sm:max-w-[104px] truncate hover:text-[#FDE68A] transition-colors cursor-pointer"
                title="Nhấn để tinh chỉnh nhân vật"
              >
                {userCharacter?.characterName || userProfile.displayName}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#F5F0E6]/65 hover:text-[#F5F0E6] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-full border border-[#F5F0E6]/16 bg-[#120E0C]/90 px-3 py-1.5 text-xs text-[#F5F0E6] hover:border-[#F59E0B]/45 hover:bg-[#F59E0B]/16 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Area: Ergonomic Mobile Thumb Joystick + Prayer Strip / Portal Prompt + 3-Destination Bar */}
      <div className="relative flex flex-col items-center gap-2 pb-0.5">
        {/* Left-Thumb Virtual Joystick for Touch / Mobile Users */}
        {isTouchViewport && (
          <div className="pointer-events-none fixed bottom-[max(4.8rem,calc(env(safe-area-inset-bottom)+4.35rem))] left-3 z-20">
            <MobileJoystick vectorRef={joystickVectorRef} visible={true} />
          </div>
        )}

        <AnimatePresence>
          {showPrayerBar && (
            <motion.div
              key="grotto-prayer-bar"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-[96vw] rounded-2xl border border-amber-300/40 bg-[#121018]/94 px-2.5 sm:px-3 py-1.5 sm:py-2 shadow-[0_14px_38px_rgba(0,0,0,0.68)]"
            >
              <span className="hidden sm:inline px-1.5 text-[11px] font-medium text-[#FDE68A] whitespace-nowrap">
                {seatZoneTitle}
              </span>

              <div
                role="group"
                aria-label="Tư thế tại Thánh Địa La Vang"
                className="flex items-center gap-1 rounded-xl bg-[#0B0910]/85 p-0.5 border border-[#F5F0E6]/10"
              >
                <button
                  type="button"
                  aria-pressed={activePosture === 'kneel'}
                  onClick={() => onChangeHubGrottoPosture('kneel')}
                  className={`min-h-[40px] sm:min-h-[36px] rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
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
                  className={`min-h-[40px] sm:min-h-[36px] rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                    activePosture === 'sit'
                      ? 'bg-amber-400/24 border border-amber-300/55 text-[#FDE68A]'
                      : 'text-[#F5F0E6]/78 hover:bg-[#F5F0E6]/8 border border-transparent'
                  }`}
                >
                  Ngồi ghế đá
                </button>
                <button
                  type="button"
                  aria-pressed={activePosture === 'stand'}
                  onClick={() => onChangeHubGrottoPosture('stand')}
                  className={`min-h-[40px] sm:min-h-[36px] rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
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
                className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Lời Chúa</span>
              </button>

              {isLaVangContext && (
                <button
                  type="button"
                  onClick={onOpenCandleModal}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-xl border border-sky-300/40 bg-sky-500/16 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  <span>Thắp nến</span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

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
              className={`pointer-events-auto inline-flex items-center gap-2.5 min-h-[46px] rounded-xl border px-5 py-2.5 text-xs sm:text-sm font-medium shadow-[0_14px_38px_rgba(0,0,0,0.65)] active:scale-95 cursor-pointer whitespace-nowrap ${
                nearbyPortal === 'solo_chapel'
                  ? 'border-[#F59E0B]/65 bg-[#1B130B]/95 text-[#FDE68A] hover:bg-[#291C0E]'
                  : 'border-teal-300/60 bg-[#0D1A1A]/95 text-teal-200 hover:bg-[#122626]'
              }`}
            >
              <kbd className="hidden sm:inline rounded border border-current/35 px-1.5 py-0.5 text-[11px] font-mono">
                E
              </kbd>
              <span>
                {nearbyPortal === 'solo_chapel'
                  ? 'Bước vào Nhà Thờ'
                  : 'Bước vào Khu Vui Chơi'}
              </span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Streamlined 3-Destination Navigation Bar (>=44px Touch Targets, Fits Cleanly on 360px Phones) */}
        <div className="pointer-events-auto flex items-center justify-center gap-1.5 sm:gap-2 max-w-[98vw] rounded-2xl border border-[#F5F0E6]/12 bg-[#110E0D]/90 px-2 sm:px-3 py-1.5 sm:py-2 shadow-[0_14px_40px_rgba(0,0,0,0.62)]">
          <button
            type="button"
            onClick={() => onWalkToDestination('la_vang')}
            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-sky-300/45 bg-sky-500/16 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-sky-100 hover:bg-sky-500/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Landmark className="h-3.5 w-3.5 text-sky-300 shrink-0" />
            <span>La Vang</span>
          </button>

          <button
            type="button"
            onClick={() => onWalkToDestination('solo_chapel')}
            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Church className="h-3.5 w-3.5 shrink-0" />
            <span>Nhà Thờ</span>
          </button>

          <span className="hidden lg:inline px-2 text-[11px] text-[#F5F0E6]/58 whitespace-nowrap">
            Chạm ghế đá để ngồi · Chạm chó mèo để vuốt ve
          </span>

          <button
            type="button"
            onClick={() => onWalkToDestination('recreation')}
            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-teal-400/45 bg-teal-500/16 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-teal-200 hover:bg-teal-500/28 active:scale-95 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span>Vui Chơi</span>
          </button>
        </div>
      </div>
    </div>
  );
}
