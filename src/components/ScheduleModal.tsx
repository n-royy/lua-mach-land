import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, Clock, Compass, Lock, MapPin, Music, Users, X } from 'lucide-react';
import {
  SANCTUARIES,
  TAIZE_CHANTS,
  type SanctuaryConfig,
} from '../data/prayers';
import type { CharacterDoc, PrayerScheduleDoc } from '../firebase/firestoreService';
import {
  getScheduleAvailability,
  sortSchedulesByDateTime,
} from '../utils/scheduleTime';

interface ScheduleModalProps {
  open: boolean;
  isAuthenticated: boolean;
  schedules: PrayerScheduleDoc[];
  schedulesLoaded?: boolean;
  resolvedSanctuaries?: SanctuaryConfig[];
  activeScheduleId: string;
  attendees: CharacterDoc[];
  showFreePrayerOption?: boolean;
  onClose: () => void;
  onJoinSchedule: (schedule: PrayerScheduleDoc, isRealFirestoreDoc: boolean) => void;
  onSwitchFreePrayer: () => void;
}

export function ScheduleModal({
  open,
  isAuthenticated,
  schedules,
  schedulesLoaded = true,
  resolvedSanctuaries,
  activeScheduleId,
  attendees,
  showFreePrayerOption = true,
  onClose,
  onJoinSchedule,
  onSwitchFreePrayer,
}: ScheduleModalProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, [open]);

  const sanctuaryList = resolvedSanctuaries ?? SANCTUARIES;
  const displaySchedules: { doc: PrayerScheduleDoc; isReal: boolean }[] = sortSchedulesByDateTime(
    schedules,
    now
  ).map((s) => ({ doc: s, isReal: true }));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="schedule-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D0B0A]/78 p-3 sm:p-6 overflow-y-auto"
        >
          <motion.div
            key="schedule-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-modal-title"
            className="relative w-full max-w-2xl rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/96 p-5 sm:p-7 shadow-[0_28px_72px_rgba(0,0,0,0.82)] my-auto max-h-[88vh] flex flex-col"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full text-[#F5F0E6]/65 transition-colors hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Header */}
            <div className="pr-12 pb-4 border-b border-[#F5F0E6]/10">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F59E0B]">
                <CalendarClock className="h-4 w-4 shrink-0" />
                <span>Lịch cầu nguyện cộng đoàn</span>
              </div>
              <h2
                id="schedule-modal-title"
                className="mt-1 font-serif text-xl sm:text-3xl font-normal text-[#F5F0E6]"
              >
                Chi tiết các giờ cầu nguyện sắp tới
              </h2>
            </div>

            {/* Body */}
            <div className="mt-4 overflow-y-auto pr-1 space-y-3.5 flex-1">
              {/* Free Prayer Banner Option (shown when inside Community Prayer) */}
              {showFreePrayerOption && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/65 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F5F0E6]">
                      Cầu nguyện tự do
                    </p>
                    <p className="text-xs text-[#F5F0E6]/58 mt-0.5">
                      Tự chọn bất kỳ thánh địa 3D và thánh ca nào theo nhịp riêng của bạn.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchFreePrayer();
                      onClose();
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[42px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeScheduleId === ''
                        ? 'border-[#F59E0B]/55 bg-[#F59E0B]/18 text-[#FDE68A]'
                        : 'border-[#F5F0E6]/14 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/80 hover:border-[#F5F0E6]/30'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>{activeScheduleId === '' ? 'Đang ở chế độ Tự do' : 'Chuyển sang Tự do'}</span>
                  </button>
                </div>
              )}

              {/* Schedule Cards */}
              <div className="space-y-3">
                {displaySchedules.length === 0 ? (
                  <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/65 px-5 py-8 text-center space-y-1.5">
                    <p className="text-sm font-medium text-[#F5F0E6]/85">
                      {schedulesLoaded
                        ? 'Hiện chưa có khung giờ cầu nguyện cộng đoàn nào.'
                        : 'Đang tải lịch cầu nguyện từ hệ thống...'}
                    </p>
                    {schedulesLoaded && (
                      <p className="text-xs text-[#F5F0E6]/55">
                        Bạn có thể ghé Nhà Thờ hoặc Đài Đức Mẹ để cầu nguyện riêng bất cứ lúc nào.
                      </p>
                    )}
                  </div>
                ) : (
                  displaySchedules.map(({ doc: sched, isReal }) => {
                    const landmark =
                      sanctuaryList.find((s) => s.id === sched.sanctuaryId) ?? sanctuaryList[0];
                    const chant =
                      TAIZE_CHANTS.find((c) => c.id === sched.chantId) ?? TAIZE_CHANTS[0];
                    const isJoined = activeScheduleId === sched.id;
                    const av = getScheduleAvailability(sched, now);
                    const attendeeCount = attendees.filter(
                      (a) =>
                        a.isAttending &&
                        (isReal
                          ? a.activeScheduleId === sched.id
                          : a.sanctuaryId === sched.sanctuaryId)
                    ).length;

                  return (
                    <div
                      key={sched.id}
                      className={`rounded-xl border p-4 transition-colors ${
                        isJoined
                          ? 'border-[#F59E0B]/55 bg-[#F59E0B]/[0.08]'
                          : av.state === 'open'
                            ? 'border-emerald-400/35 bg-emerald-500/[0.05]'
                            : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/65 hover:border-[#F5F0E6]/22'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5F0E6]/65">
                            <span className="font-semibold tabular-nums text-[#F59E0B]">
                              {av.dateTimeLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                av.state === 'open'
                                  ? 'text-emerald-300 font-medium'
                                  : av.state === 'ended'
                                    ? 'text-[#F5F0E6]/45'
                                    : 'text-[#FDE68A]'
                              }
                            >
                              {av.countdownLabel
                                ? `${av.statusLabel} (${av.countdownLabel})`
                                : av.statusLabel}
                            </span>
                          </div>

                          <h3 className="font-serif text-lg sm:text-xl text-[#F5F0E6] leading-snug">
                            {sched.title}
                          </h3>

                          <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#F5F0E6]/68">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#F59E0B]/85 shrink-0" />
                              {landmark.name}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[#F5F0E6]/50 shrink-0" />
                              {Math.max(
                                1,
                                Math.round((av.endDate.getTime() - av.startDate.getTime()) / 60000)
                              )}{' '}
                              phút
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Music className="h-3.5 w-3.5 text-[#F5F0E6]/50 shrink-0" />
                              {chant.titleVi}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="h-3.5 w-3.5 text-[#F5F0E6]/50 shrink-0" />
                              {attendeeCount} đang tham dự
                            </span>
                          </div>

                          {sched.hostNote && (
                            <p className="pt-1 text-xs font-light italic text-[#F5F0E6]/60">
                              “{sched.hostNote}”
                            </p>
                          )}
                        </div>

                        <div className="flex sm:flex-col items-stretch sm:items-end justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={!av.canJoin}
                            onClick={() => {
                              onJoinSchedule(sched, isReal);
                              onClose();
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-xl border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                              isJoined
                                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/24 text-[#FDE68A] cursor-pointer'
                                : av.canJoin
                                  ? 'border-[#F59E0B]/50 bg-[#F59E0B]/18 text-[#FDE68A] hover:bg-[#F59E0B]/30 active:scale-95 cursor-pointer'
                                  : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04] text-[#94A3B8]'
                            }`}
                          >
                            {!av.canJoin && <Lock className="h-3.5 w-3.5" />}
                            <span>
                              {isJoined
                                ? 'Đang tham dự'
                                : !av.canJoin
                                  ? av.state === 'upcoming'
                                    ? 'Chưa tới giờ'
                                    : 'Đã kết thúc'
                                  : isAuthenticated
                                    ? 'Tham dự cùng nhân vật'
                                    : 'Tham dự giờ này'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
