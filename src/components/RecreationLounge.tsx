import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  Clock,
  Coins,
  Lock,
  Play,
  Spade,
} from 'lucide-react';
import { CURRENCY_SHORT_VI, formatCoins } from '../data/currency';
import {
  SACRED_CENTERPIECES,
  SANCTUARIES,
  type SacredCenterpieceId,
  type SanctuaryConfig,
  type SanctuaryId,
} from '../data/prayers';
import { POKER_ROOMS, type PokerRoomId } from '../data/pokerRooms';
import type { CharacterDoc, PrayerScheduleDoc } from '../firebase/firestoreService';
import {
  getScheduleAvailability,
  sortSchedulesByDateTime,
} from '../utils/scheduleTime';
import { PokerRoom } from './PokerRoom';

interface RecreationLoungeProps {
  currentUserUid: string | null;
  userCoins: number;
  schedules: PrayerScheduleDoc[];
  resolvedSanctuaries: SanctuaryConfig[];
  sanctuaryCenterpieces: Record<SanctuaryId, SacredCenterpieceId>;
  userCharacter: CharacterDoc | null;
  onOpenAuth: () => void;
  onOpenTopUpStore: (tab?: 'packages' | 'exchange') => void;
  onEnterCommunityPrayer: (schedule?: PrayerScheduleDoc) => void;
  onReturnHub: () => void;
}

interface GameRoomMeta {
  id: 'room-1' | 'room-2' | 'room-3' | 'room-4';
  roomNumber: string;
  titleVi: string;
  subtitleEn: string;
  playersLabel: string;
  descriptionVi: string;
  detailsLine: string;
  status: 'active' | 'pending';
}

const GAME_ROOMS: GameRoomMeta[] = [
  {
    id: 'room-1',
    roomNumber: 'Phòng 01',
    titleVi: 'Poker Texas Hold’em',
    subtitleEn: '5 phòng · Thấp / Vừa / Cao',
    playersLabel: '10 ghế / phòng',
    descriptionVi: 'Chọn phòng theo mức blind từ 100/200 đến 2.500/5.000.',
    detailsLine: 'Blinds 100/200 → 2.500/5.000',
    status: 'active',
  },
  {
    id: 'room-2',
    roomNumber: 'Phòng 02',
    titleVi: 'Trò Chơi Mới 2',
    subtitleEn: 'Sắp ra mắt',
    playersLabel: 'Sắp mở',
    descriptionVi: 'Đang phát triển.',
    detailsLine: 'Pending',
    status: 'pending',
  },
  {
    id: 'room-3',
    roomNumber: 'Phòng 03',
    titleVi: 'Trò Chơi Mới 3',
    subtitleEn: 'Sắp ra mắt',
    playersLabel: 'Sắp mở',
    descriptionVi: 'Đang phát triển.',
    detailsLine: 'Pending',
    status: 'pending',
  },
  {
    id: 'room-4',
    roomNumber: 'Phòng 04',
    titleVi: 'Trò Chơi Mới 4',
    subtitleEn: 'Sắp ra mắt',
    playersLabel: 'Sắp mở',
    descriptionVi: 'Đang phát triển.',
    detailsLine: 'Pending',
    status: 'pending',
  },
];

export function RecreationLounge({
  currentUserUid,
  userCoins,
  schedules,
  resolvedSanctuaries,
  sanctuaryCenterpieces,
  userCharacter,
  onOpenAuth,
  onOpenTopUpStore,
  onEnterCommunityPrayer,
  onReturnHub,
}: RecreationLoungeProps) {
  const [activeRoom, setActiveRoom] = useState<'lobby' | 'poker'>('lobby');
  const [selectedPokerRoomId, setSelectedPokerRoomId] = useState<PokerRoomId | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const sortedSchedules = sortSchedulesByDateTime(schedules, now);
  const upcomingSchedules = sortedSchedules
    .filter((s) => getScheduleAvailability(s, now).state !== 'ended')
    .slice(0, 3);

  const primarySchedule = upcomingSchedules[0] ?? sortedSchedules[0] ?? null;

  return (
    <>
      <motion.main
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-0 z-10 overflow-y-auto overscroll-contain bg-[#0D0B0A] text-[#F5F0E6] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:py-10 px-4 sm:px-8"
      >
        <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
          {/* Minimal Back Link Only (No Top Header Bar) */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onReturnHub}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5F0E6]/14 bg-[#14100E] px-3.5 py-2 text-xs font-medium text-[#F5F0E6]/88 hover:border-[#F5F0E6]/32 hover:text-[#F5F0E6] active:scale-95 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span>Quay lại</span>
            </button>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => onOpenTopUpStore('packages')}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/55 bg-[#1B130B] px-3 py-2 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/22 active:scale-95 transition-colors cursor-pointer tabular-nums"
              >
                <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>
                  {formatCoins(userCoins)} {CURRENCY_SHORT_VI}
                </span>
                <span className="hidden sm:inline text-[#F59E0B]">· Nạp Xu</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenTopUpStore('exchange')}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/14 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/24 active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-300" />
                <span>Đổi Chip</span>
              </button>

              <span className="hidden sm:inline-flex text-xs tabular-nums text-[#F5F0E6]/55 items-center gap-1.5 pl-1">
                <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>

          {/* 1. ONLY 4 Separate Game Rooms */}
          <section aria-label="4 Phòng chơi Khu Vui Chơi" className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {GAME_ROOMS.map((room) => {
              const isActive = room.status === 'active';
              return (
                <div
                  key={room.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-5 sm:p-6 transition-all ${
                    isActive
                      ? 'border-[#10B981]/50 bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.16),_rgba(15,28,22,0.96)_65%)] shadow-xl shadow-black/40'
                      : 'border-[#F5F0E6]/10 bg-[#14100E]/90 opacity-80'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span
                        className={`font-semibold tracking-wide uppercase ${
                          isActive ? 'text-[#34D399]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {room.roomNumber} · {isActive ? 'Đang mở cửa' : 'Pending'}
                      </span>
                      <span
                        className={
                          isActive ? 'text-[#FDE68A] font-medium' : 'text-[#94A3B8]/80'
                        }
                      >
                        {room.playersLabel}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div
                        className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? 'border-[#10B981]/50 bg-[#0D4A35] text-[#FDE68A]'
                            : 'border-[#F5F0E6]/10 bg-[#1B1715] text-[#94A3B8]'
                        }`}
                      >
                        {isActive ? (
                          <Spade className="h-5 w-5" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-serif text-xl sm:text-2xl text-[#F5F0E6] leading-snug">
                          {room.titleVi}
                        </h2>
                        <p className="text-xs text-[#CBD5E1]/60">{room.subtitleEn}</p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#F5F0E6]/72 leading-relaxed">
                      {room.descriptionVi}
                    </p>

                    {/* 5 Glamorous VIP Poker Room Dealer Previews (Tap any dealer to jump straight to that room) */}
                    {isActive && (
                      <div className="pt-1">
                        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                          {POKER_ROOMS.map((pr) => (
                            <button
                              key={pr.id}
                              type="button"
                              onClick={() => {
                                setSelectedPokerRoomId(pr.id);
                                setActiveRoom('poker');
                              }}
                              title={`Vào ${pr.roomCode} · ${pr.nameVi} (${pr.dealerName})`}
                              className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-[#F59E0B]/35 bg-[#120D0B] hover:border-[#F59E0B] active:scale-95 transition-all cursor-pointer"
                            >
                              <img
                                src={pr.dealerImageUrl}
                                alt={pr.dealerName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 to-transparent"
                              />
                                <span className="absolute inset-x-1 bottom-1 text-[9px] font-semibold text-[#FDE68A] truncate text-center">
                                  {pr.tierLabelVi}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#F5F0E6]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-[11px] text-[#CBD5E1]/68 tabular-nums">{room.detailsLine}</span>

                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPokerRoomId(null);
                            setActiveRoom('poker');
                          }}
                          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#041B12] hover:bg-[#34D399] transition-colors cursor-pointer whitespace-nowrap shadow-md"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>Vào sảnh Poker</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.03] px-4 py-2 text-xs font-medium text-[#94A3B8] cursor-not-allowed whitespace-nowrap"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Sắp mở</span>
                        </button>
                      )}
                    </div>
                </div>
              );
            })}
          </section>

          {/* 2. ONLY Upcoming Prayer Schedule Card(s) with Clear Date/Time & Disabled Join Before Time */}
          <section aria-label="Khung giờ cầu nguyện sắp tới" className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#F59E0B]">
              <CalendarClock className="h-4 w-4" />
              <span>Khung Giờ Cầu Nguyện Sắp Tới</span>
            </div>

            {!primarySchedule ? (
              <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-6 text-sm text-[#F5F0E6]/60">
                Chưa có lịch cầu nguyện.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {(upcomingSchedules.length > 0 ? upcomingSchedules : [primarySchedule]).map(
                  (sched) => {
                    const availability = getScheduleAvailability(sched, now);
                    const targetSanctuary =
                      resolvedSanctuaries.find((s) => s.id === sched.sanctuaryId) ??
                      SANCTUARIES[0];
                    const centerpieceId =
                      sanctuaryCenterpieces[targetSanctuary.id] ??
                      targetSanctuary.defaultCenterpieceId;
                    const artwork =
                      SACRED_CENTERPIECES.find((c) => c.id === centerpieceId) ??
                      SACRED_CENTERPIECES[0];

                    return (
                      <div
                        key={sched.id}
                        className="rounded-2xl border border-[#F5F0E6]/12 bg-[#14100E] overflow-hidden flex flex-col sm:flex-row items-stretch"
                      >
                        <div className="sm:w-44 relative min-h-[140px] bg-[#0B0908] shrink-0 overflow-hidden">
                          <img
                            src={artwork.imageUrl}
                            alt={artwork.nameVi}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top"
                          />
                        </div>

                        <div className="flex-1 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={
                                  availability.state === 'open'
                                    ? 'font-semibold text-emerald-400'
                                    : availability.state === 'upcoming'
                                      ? 'font-semibold text-[#F59E0B]'
                                      : 'text-[#94A3B8]'
                                }
                              >
                                {availability.statusLabel}
                              </span>
                              {availability.countdownLabel && (
                                <>
                                  <span aria-hidden="true" className="text-[#F5F0E6]/25">
                                    ·
                                  </span>
                                  <span className="text-[#FDE68A] tabular-nums">
                                    {availability.countdownLabel}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="font-serif text-xl sm:text-2xl text-[#F5F0E6] leading-snug">
                              {sched.title}
                            </h3>

                            <p className="text-xs sm:text-sm font-medium tabular-nums text-[#F5F0E6]/88">
                              {availability.dateTimeLabel}
                            </p>

                            <p className="text-xs text-[#CBD5E1]/68">
                              {targetSanctuary.name} · {artwork.nameVi}
                            </p>

                            {sched.hostNote && (
                              <p className="text-xs text-[#F5F0E6]/55 leading-relaxed pt-0.5">
                                {sched.hostNote}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0">
                            <button
                              type="button"
                              disabled={!availability.canJoin}
                              onClick={() => onEnterCommunityPrayer(sched)}
                              className={`min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                                availability.canJoin
                                  ? 'border-[#F59E0B]/60 bg-[#F59E0B]/22 text-[#F5F0E6] hover:bg-[#F59E0B]/32 cursor-pointer'
                                  : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04] text-[#94A3B8] cursor-not-allowed opacity-65'
                              }`}
                            >
                              {availability.canJoin ? (
                                <>
                                  <span>Tham dự ngay</span>
                                  <ArrowRight className="h-4 w-4" />
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>
                                    {availability.state === 'upcoming'
                                      ? 'Chưa tới giờ tham dự'
                                      : 'Đã kết thúc'}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            )}
          </section>
        </div>
      </motion.main>

      {/* Active Full-Screen Poker Hall / Room Overlay (5 Rooms x 10 Players) */}
      <AnimatePresence>
        {activeRoom === 'poker' && (
          <PokerRoom
            currentUserUid={currentUserUid}
            userCoins={userCoins}
            heroName={userCharacter?.characterName || 'Người chơi'}
            initialRoomId={selectedPokerRoomId}
            onOpenAuth={onOpenAuth}
            onOpenTopUpStore={onOpenTopUpStore}
            onExitRoom={() => {
              setActiveRoom('lobby');
              setSelectedPokerRoomId(null);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
