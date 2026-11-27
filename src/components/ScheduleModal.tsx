import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, Compass, Lock, MapPin, Users, X } from 'lucide-react';
import {
  SAMPLE_SCHEDULES,
  SANCTUARIES,
  TAIZE_CHANTS,
  type SanctuaryConfig,
} from '../data/prayers';
import type { CharacterDoc, PrayerScheduleDoc } from '../firebase/firestoreService';
import { getScheduleAvailability, toLocalDateInputValue } from '../utils/scheduleTime';

interface ScheduleModalProps {
  open: boolean;
  isAuthenticated: boolean;
  schedules: PrayerScheduleDoc[];
  resolvedSanctuaries?: SanctuaryConfig[];
  activeScheduleId: string;
  attendees: CharacterDoc[];
  onClose: () => void;
  onJoinSchedule: (schedule: PrayerScheduleDoc, isRealFirestoreDoc: boolean) => void;
  onSwitchFreePrayer: () => void;
}

export function ScheduleModal({
  open,
  isAuthenticated,
  schedules,
  resolvedSanctuaries,
  activeScheduleId,
  attendees,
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
  const hasFirestoreSchedules = schedules.length > 0;
  const todayStr = toLocalDateInputValue(now);
  const displaySchedules: { doc: PrayerScheduleDoc; isReal: boolean }[] = hasFirestoreSchedules
    ? schedules.map((s) => ({ doc: s, isReal: true }))
    : SAMPLE_SCHEDULES.map((s, idx) => ({
        doc: {
          ...s,
          scheduledDate: todayStr,
          id: `sample-${idx}`,
          createdBy: 'system',
        },
        isReal: false,
      }));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="schedule-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D0B0A]/76 p-4 sm:p-6 overflow-y-auto"
        >
          <motion.div
            key="schedule-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-modal-title"
            className="relative w-full max-w-2xl rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/96 p-6 sm:p-8 shadow-[0_28px_72px_rgba(0,0,0,0.8)] my-auto max-h-[88vh] flex flex-col"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-full text-[#F5F0E6]/55 transition-colors hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Header */}
            <div className="pr-10 pb-4 border-b border-[#F5F0E6]/10">
              <div className="flex items-center gap-2 text-xs text-[#F59E0B]/85">
                <CalendarClock className="h-4 w-4" />
                <span>Lịch cầu nguyện · Prayer Schedule</span>
              </div>
              <h2
                id="schedule-modal-title"
                className="mt-1 font-serif text-2xl sm:text-3xl font-normal text-[#F5F0E6]"
              >
                Tham dự theo khung giờ hoặc cầu nguyện tự do
              </h2>
            </div>

            {/* Body */}
            <div className="mt-5 overflow-y-auto pr-1 space-y-4 flex-1">
              {/* Free Prayer Banner Option */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/65 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F5F0E6]">
                    Cầu nguyện tự do · Free Contemplation
                  </p>
                  <p className="text-xs text-[#F5F0E6]/55 mt-0.5">
                    Tự chọn bất kỳ thánh địa 3D và thánh ca nào theo nhịp riêng của bạn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchFreePrayer();
                    onClose();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeScheduleId === ''
                      ? 'border-[#F59E0B]/55 bg-[#F59E0B]/18 text-[#FDE68A]'
                      : 'border-[#F5F0E6]/14 bg-[#F5F0E6]/[0.04] text-[#F5F0E6]/80 hover:border-[#F5F0E6]/30'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>{activeScheduleId === '' ? 'Đang ở chế độ Tự do' : 'Chuyển sang Tự do'}</span>
                </button>
              </div>

              {/* Schedule Cards */}
              <div className="space-y-3">
                {displaySchedules.map(({ doc: sched, isReal }) => {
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
                          : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/60 hover:border-[#F5F0E6]/22'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5F0E6]/60">
                            <span className="font-medium tabular-nums text-[#F59E0B]">
                              {av.dateTimeLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                av.state === 'open'
                                  ? 'text-emerald-300 font-medium'
                                  : av.state === 'ended'
                                    ? 'text-[#F5F0E6]/40'
                                    : 'text-[#FDE68A]'
                              }
                            >
                              {av.countdownLabel
                                ? `${av.statusLabel} (${av.countdownLabel})`
                                : av.statusLabel}
                            </span>
                          </div>

                          <h3 className="font-serif text-xl text-[#F5F0E6] leading-snug">
                            {sched.title}
                          </h3>
                          <p className="text-xs text-[#CBD5E1]/70">{sched.titleEn}</p>

                          <div className="pt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#F5F0E6]/62">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#F59E0B]/80" />
                              {landmark.name}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Thánh ca: {chant.titleVi}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="h-3.5 w-3.5 text-[#F5F0E6]/50" />
                              {attendeeCount} đang tham dự
                            </span>
                          </div>

                          {sched.hostNote && (
                            <p className="pt-1 text-xs font-light italic text-[#F5F0E6]/55">
                              “{sched.hostNote}”
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={!av.canJoin}
                            onClick={() => {
                              onJoinSchedule(sched, isReal);
                              onClose();
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                              isJoined
                                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/24 text-[#FDE68A] cursor-pointer'
                                : av.canJoin
                                  ? 'border-[#F59E0B]/45 bg-[#F59E0B]/14 text-[#F5F0E6] hover:bg-[#F59E0B]/26 cursor-pointer'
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
                                    : 'Vào khung giờ này'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
