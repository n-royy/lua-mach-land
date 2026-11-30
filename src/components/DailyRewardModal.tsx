import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CalendarCheck,
  Check,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CURRENCY_SHORT_VI,
  DAILY_REWARD_BASE_COINS,
  DAILY_REWARD_MILESTONES,
  formatCoins,
  getDailyRewardCoinsForDay,
  getMilestoneForDay,
  getVietnamDateKey,
} from '../data/currency';
import type { DailyRewardDoc } from '../firebase/firestoreService';

export interface DailyRewardClaimResult {
  totalDays: number;
  currentStreak: number;
  rewardCoins: number;
  milestoneDay: number | null;
  milestoneBadge: string | null;
}

interface DailyRewardModalProps {
  open: boolean;
  isSignedIn: boolean;
  dailyReward: DailyRewardDoc | null;
  userCoins: number;
  onClose: () => void;
  onOpenAuth: () => void;
  onClaimDailyReward: () => Promise<DailyRewardClaimResult>;
}

function getCountdownToVietnamMidnight(now: Date): string {
  const vnNowMs = now.getTime() + 7 * 3600 * 1000;
  const msInDay = 24 * 3600 * 1000;
  const remainingMs = msInDay - (vnNowMs % msInDay);
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DailyRewardModal({
  open,
  isSignedIn,
  dailyReward,
  userCoins,
  onClose,
  onOpenAuth,
  onClaimDailyReward,
}: DailyRewardModalProps) {
  const [now, setNow] = useState(() => new Date());
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<DailyRewardClaimResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setClaimError(null);
    setLastResult(null);
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const todayKey = getVietnamDateKey(now);
  const totalDays = dailyReward?.totalDays ?? 0;
  const currentStreak = dailyReward?.currentStreak ?? 0;
  const totalEarned = dailyReward?.totalEarnedCoins ?? 0;
  const claimedToday = Boolean(dailyReward && dailyReward.lastClaimDate === todayKey);
  const nextClaimDay = totalDays + 1;
  const todayRewardCoins = getDailyRewardCoinsForDay(nextClaimDay);
  const todayMilestone = getMilestoneForDay(nextClaimDay);
  const countdownText = getCountdownToVietnamMidnight(now);

  // Rolling 7-day preview window centered near current progress
  const windowStartDay = claimedToday
    ? Math.max(1, totalDays - 2)
    : Math.max(1, nextClaimDay - 2);
  const previewDays = Array.from({ length: 7 }, (_, i) => windowStartDay + i);

  const handleClaim = async () => {
    setClaimError(null);
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (claimedToday || claiming) return;

    setClaiming(true);
    try {
      const res = await onClaimDailyReward();
      setLastResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ALREADY_CLAIMED_TODAY') {
        setClaimError('Hôm nay bạn đã điểm danh rồi.');
      } else {
        setClaimError(msg || 'Không thể điểm danh lúc này. Thử lại.');
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="daily-reward-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/84 p-2.5 sm:p-5"
        >
          <motion.div
            key="daily-reward-panel"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-reward-title"
            className="relative flex flex-col w-full max-w-3xl max-h-[92dvh] overflow-hidden rounded-2xl border border-[#F59E0B]/40 bg-[#120E0B] text-[#F5F0E6] shadow-[0_28px_84px_rgba(0,0,0,0.82)]"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#F5F0E6]/10 bg-[#18120D] px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 text-[#F59E0B] shrink-0">
                  <Gift className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="daily-reward-title"
                    className="font-serif text-xl sm:text-2xl text-[#FDE68A] leading-tight truncate"
                  >
                    Điểm Danh Hằng Ngày
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/62 mt-0.5 truncate tabular-nums">
                    +{formatCoins(DAILY_REWARD_BASE_COINS)} {CURRENCY_SHORT_VI}/ngày · Thưởng mốc 10, 30, 100 ngày
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/35 bg-[#0D0A08] px-3 py-1.5 text-xs font-bold text-[#FDE68A] tabular-nums">
                  <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>
                    {formatCoins(userCoins)} {CURRENCY_SHORT_VI}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng Điểm Danh"
                  className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#F5F0E6]/12 bg-[#0D0A08]/85 text-[#F5F0E6]/65 hover:text-[#F5F0E6] hover:border-[#F5F0E6]/30 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
              {/* Compact KPI Strip */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 tabular-nums">
                <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#17120E] px-3.5 py-3">
                  <p className="text-[11px] text-[#F5F0E6]/58 flex items-center gap-1">
                    <CalendarCheck className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Đã điểm danh</span>
                  </p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[#FDE68A]">
                    {totalDays} <span className="text-xs font-sans font-normal text-[#F5F0E6]/55">ngày</span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#17120E] px-3.5 py-3">
                  <p className="text-[11px] text-[#F5F0E6]/58 flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    <span>Chuỗi liên tiếp</span>
                  </p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-amber-300">
                    {currentStreak} <span className="text-xs font-sans font-normal text-[#F5F0E6]/55">ngày</span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#17120E] px-3.5 py-3">
                  <p className="text-[11px] text-[#F5F0E6]/58 flex items-center gap-1">
                    <Coins className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Tổng đã nhận</span>
                  </p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-emerald-300">
                    {formatCoins(totalEarned)}{' '}
                    <span className="text-xs font-sans font-normal text-[#F5F0E6]/55">{CURRENCY_SHORT_VI}</span>
                  </p>
                </div>
              </div>

              {/* Today's Claim Action Panel */}
              <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#1A130C] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#F59E0B] font-semibold">
                    <span>
                      {claimedToday ? `Đã hoàn thành Ngày ${totalDays}` : `Quà Ngày ${nextClaimDay}`}
                    </span>
                    {todayMilestone && !claimedToday && (
                      <span className="rounded-md bg-[#F59E0B]/20 border border-[#F59E0B]/45 px-2 py-0.5 text-[11px] text-[#FDE68A]">
                        Mốc đặc biệt · {todayMilestone.badgeTitleVi}
                      </span>
                    )}
                  </div>

                  {claimedToday ? (
                    <div className="space-y-1">
                      <p className="font-serif text-xl text-emerald-300">
                        Hôm nay đã nhận +{formatCoins(dailyReward?.lastRewardCoins ?? DAILY_REWARD_BASE_COINS)} {CURRENCY_SHORT_VI}
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#F5F0E6]/62 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                        <span>Lượt kế tiếp sau {countdownText}</span>
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="font-serif text-2xl sm:text-3xl font-semibold text-[#FDE68A] tabular-nums">
                        +{formatCoins(todayRewardCoins)} {CURRENCY_SHORT_VI}
                      </p>
                      {todayMilestone ? (
                        <p className="text-xs text-[#F5F0E6]/74">
                          Gồm +{formatCoins(DAILY_REWARD_BASE_COINS)} Xu ngày + thưởng mốc {todayMilestone.day} ngày (+{formatCoins(todayMilestone.bonusCoins)} Xu)
                        </p>
                      ) : (
                        <p className="text-xs text-[#F5F0E6]/65">
                          Cộng trực tiếp vào ví Xu Lúa Mạch.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="shrink-0">
                  {!isSignedIn ? (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] cursor-pointer whitespace-nowrap"
                    >
                      <span>Đăng nhập để nhận</span>
                    </button>
                  ) : claimedToday ? (
                    <div className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/14 px-5 py-2.5 text-sm font-semibold text-emerald-200 whitespace-nowrap">
                      <Check className="h-4 w-4" />
                      <span>Đã điểm danh</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => void handleClaim()}
                      className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-6 py-2.5 text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] disabled:opacity-50 active:scale-[0.98] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                    >
                      <Gift className="h-4 w-4" />
                      <span>
                        {claiming
                          ? 'Đang nhận...'
                          : `Nhận +${formatCoins(todayRewardCoins)} ${CURRENCY_SHORT_VI}`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {claimError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
                  {claimError}
                </div>
              )}

              {lastResult && (
                <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/45 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-[#FDE68A] shrink-0" />
                  <span>
                    Điểm danh Ngày {lastResult.totalDays} thành công: +{formatCoins(lastResult.rewardCoins)} {CURRENCY_SHORT_VI}
                    {lastResult.milestoneBadge ? ` · Mở khóa ${lastResult.milestoneBadge}` : ''}
                  </span>
                </div>
              )}

              {/* 7-Day Rolling Progress Strip */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-base sm:text-lg text-[#F5F0E6]">
                    Lịch 7 ngày gần nhất
                  </h3>
                  <span className="text-xs text-[#F5F0E6]/52 tabular-nums">
                    Mỗi ngày +{formatCoins(DAILY_REWARD_BASE_COINS)} {CURRENCY_SHORT_VI}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5 sm:gap-2 tabular-nums">
                  {previewDays.map((day) => {
                    const isDone = day <= totalDays;
                    const isTodayTarget = !claimedToday && day === nextClaimDay;
                    const milestone = getMilestoneForDay(day);
                    const coinsForDay = getDailyRewardCoinsForDay(day);
                    return (
                      <div
                        key={day}
                        className={`rounded-xl border px-1.5 py-2.5 text-center flex flex-col items-center justify-between gap-1 ${
                          isDone
                            ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                            : isTodayTarget
                              ? 'border-[#F59E0B] bg-[#F59E0B]/18 text-[#FDE68A]'
                              : milestone
                                ? 'border-amber-400/45 bg-[#1B140C] text-[#FDE68A]'
                                : 'border-[#F5F0E6]/10 bg-[#15110E] text-[#F5F0E6]/65'
                        }`}
                      >
                        <span className="text-[10px] sm:text-[11px] font-medium opacity-80">
                          N.{day}
                        </span>
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D0A08]/60">
                          {isDone ? (
                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                          ) : milestone ? (
                            <Crown className="h-3.5 w-3.5 text-[#F59E0B]" />
                          ) : (
                            <Coins className="h-3.5 w-3.5 text-[#F59E0B]/85" />
                          )}
                        </div>
                        <span className="text-[10px] sm:text-xs font-bold leading-none">
                          +{formatCoins(coinsForDay)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Special Milestones: 10, 30, 100 Days */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-base sm:text-lg text-[#F5F0E6]">
                    Mốc thưởng đặc biệt
                  </h3>
                  <span className="text-xs text-[#F5F0E6]/52">
                    Tính theo tổng số ngày điểm danh
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                  {DAILY_REWARD_MILESTONES.map((m) => {
                    const reached = totalDays >= m.day;
                    const remaining = Math.max(0, m.day - totalDays);
                    const pct = Math.min(100, Math.round((totalDays / m.day) * 100));
                    const isLegendary = m.day === 100;
                    return (
                      <div
                        key={m.day}
                        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                          reached
                            ? 'border-emerald-400/45 bg-emerald-950/25'
                            : isLegendary
                              ? 'border-[#F59E0B]/45 bg-[#1B130B]'
                              : 'border-[#F5F0E6]/12 bg-[#16110E]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F59E0B]">
                              {isLegendary ? (
                                <Crown className="h-3.5 w-3.5" />
                              ) : (
                                <Award className="h-3.5 w-3.5" />
                              )}
                              <span>Mốc {m.day} ngày</span>
                            </span>
                            {reached ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                                <Check className="h-3 w-3" />
                                Đã nhận
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#F5F0E6]/50">
                                <Lock className="h-3 w-3" />
                                Còn {remaining} ngày
                              </span>
                            )}
                          </div>

                          <p className="font-serif text-xl font-semibold text-[#FDE68A]">
                            +{formatCoins(m.bonusCoins)} {CURRENCY_SHORT_VI}
                          </p>
                          <p className="text-xs font-medium text-[#F5F0E6]">
                            {m.badgeTitleVi}
                          </p>
                          <p className="text-[11px] text-[#F5F0E6]/58 leading-relaxed">
                            {m.rewardSummaryVi}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-[#F5F0E6]/58">
                            <span>
                              {Math.min(totalDays, m.day)}/{m.day} ngày
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0D0A08]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                reached ? 'bg-emerald-400' : 'bg-[#F59E0B]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
