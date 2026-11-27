import type { PrayerScheduleDoc } from '../firebase/firestoreService';

export type ScheduleLiveState = 'upcoming' | 'open' | 'ended';

export interface ScheduleAvailability {
  state: ScheduleLiveState;
  canJoin: boolean;
  statusLabel: string;
  dateTimeLabel: string;
  countdownLabel: string | null;
  startDate: Date;
  endDate: Date;
}

const VI_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

/** Returns local YYYY-MM-DD string for a Date */
export function toLocalDateInputValue(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseTimeParts(timeStr: string): { h: number; m: number } {
  const [hRaw, mRaw] = (timeStr || '00:00').split(':');
  const h = Math.max(0, Math.min(23, Number(hRaw) || 0));
  const m = Math.max(0, Math.min(59, Number(mRaw) || 0));
  return { h, m };
}

function parseScheduledDateParts(dateStr?: string): { y: number; mo: number; d: number } {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, mo, d] = dateStr.split('-').map(Number);
    return { y, mo, d };
  }
  const now = new Date();
  return { y: now.getFullYear(), mo: now.getMonth() + 1, d: now.getDate() };
}

function formatCountdown(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `Còn ${days} ngày ${hours} giờ` : `Còn ${days} ngày`;
  }
  if (hours > 0) {
    return mins > 0 ? `Còn ${hours} giờ ${mins} phút` : `Còn ${hours} giờ`;
  }
  return `Còn ${mins} phút`;
}

export function formatScheduleDateVi(dateStr?: string): string {
  const { y, mo, d } = parseScheduledDateParts(dateStr);
  const dateObj = new Date(y, mo - 1, d);
  const weekday = VI_WEEKDAYS[dateObj.getDay()] ?? '';
  const dd = String(d).padStart(2, '0');
  const mm = String(mo).padStart(2, '0');
  return `${weekday}, ${dd}/${mm}/${y}`;
}

/**
 * Computes exact availability for a prayer schedule against `now`.
 * Strictly enforces: if current date/time has NOT reached `scheduledDate + startTime`,
 * `canJoin` is `false` so the Join button is disabled.
 */
export function getScheduleAvailability(
  sched: Pick<PrayerScheduleDoc, 'scheduledDate' | 'startTime' | 'endTime' | 'status'>,
  now: Date = new Date()
): ScheduleAvailability {
  const { y, mo, d } = parseScheduledDateParts(sched.scheduledDate);
  const startParts = parseTimeParts(sched.startTime);
  const endParts = parseTimeParts(sched.endTime);

  const startDate = new Date(y, mo - 1, d, startParts.h, startParts.m, 0, 0);
  const endDate = new Date(y, mo - 1, d, endParts.h, endParts.m, 0, 0);
  if (endDate.getTime() <= startDate.getTime()) {
    endDate.setDate(endDate.getDate() + 1);
  }

  const dateLabel = formatScheduleDateVi(sched.scheduledDate);
  const dateTimeLabel = `${dateLabel} · ${sched.startTime} – ${sched.endTime}`;

  if (sched.status === 'ended' || now.getTime() >= endDate.getTime()) {
    return {
      state: 'ended',
      canJoin: false,
      statusLabel: 'Đã kết thúc',
      dateTimeLabel,
      countdownLabel: null,
      startDate,
      endDate,
    };
  }

  if (now.getTime() < startDate.getTime()) {
    return {
      state: 'upcoming',
      canJoin: false,
      statusLabel: 'Chưa tới giờ',
      dateTimeLabel,
      countdownLabel: formatCountdown(startDate.getTime() - now.getTime()),
      startDate,
      endDate,
    };
  }

  return {
    state: 'open',
    canJoin: true,
    statusLabel: 'Đang diễn ra',
    dateTimeLabel,
    countdownLabel: null,
    startDate,
    endDate,
  };
}

/** Sort schedules so open/live come first, then nearest upcoming, then ended */
export function sortSchedulesByDateTime(
  schedules: PrayerScheduleDoc[],
  now: Date = new Date()
): PrayerScheduleDoc[] {
  return [...schedules].sort((a, b) => {
    const avA = getScheduleAvailability(a, now);
    const avB = getScheduleAvailability(b, now);
    const rank = (s: ScheduleLiveState) => (s === 'open' ? 0 : s === 'upcoming' ? 1 : 2);
    if (rank(avA.state) !== rank(avB.state)) {
      return rank(avA.state) - rank(avB.state);
    }
    return avA.startDate.getTime() - avB.startDate.getTime();
  });
}
