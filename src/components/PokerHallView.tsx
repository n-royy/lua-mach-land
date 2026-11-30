import { ArrowLeft, ArrowLeftRight, Coins, Play, Users, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { CURRENCY_SHORT_VI, formatCoins } from '../data/currency';
import {
  POKER_ROOMS,
  type PokerBlindTier,
  type PokerRoomConfig,
  type PokerRoomId,
} from '../data/pokerRooms';
import { formatChips, type PokerGameState } from '../game/pokerEngine';

export interface PokerRoomSummary {
  occupiedCount: number;
  phase: PokerGameState['phase'];
}

interface PokerHallViewProps {
  roomSummaries: Partial<Record<PokerRoomId, PokerRoomSummary>>;
  walletChips: number;
  userCoins: number;
  isSignedIn: boolean;
  onSelectRoom: (roomId: PokerRoomId) => void;
  onOpenAuth: () => void;
  onOpenTopUpStore: (tab?: 'packages' | 'exchange') => void;
  onExitHall: () => void;
}

const PHASE_SHORT: Record<PokerGameState['phase'], string> = {
  WAITING: 'Đang chờ',
  PREFLOP: 'Đang chia',
  FLOP: 'Đang đấu',
  TURN: 'Đang đấu',
  RIVER: 'Đang đấu',
  SHOWDOWN: 'Mở bài',
};

const TIER_STYLES: Record<PokerBlindTier, { text: string; badge: string }> = {
  low: {
    text: 'text-emerald-300',
    badge: 'bg-emerald-950/85 border-emerald-400/45 text-emerald-200',
  },
  medium: {
    text: 'text-[#FDE68A]',
    badge: 'bg-amber-950/85 border-[#F59E0B]/50 text-[#FDE68A]',
  },
  high: {
    text: 'text-rose-300',
    badge: 'bg-rose-950/85 border-rose-400/50 text-rose-200',
  },
};

function RoomDealerCard({
  room,
  summary,
  onSelect,
}: {
  room: PokerRoomConfig;
  summary?: PokerRoomSummary;
  onSelect: () => void;
}) {
  const occupied = summary?.occupiedCount ?? 0;
  const isFull = occupied >= room.maxPlayers;
  const phase = summary?.phase ?? 'WAITING';
  const tierStyle = TIER_STYLES[room.tier];

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#F5F0E6]/14 bg-[#101815] shadow-[0_18px_44px_rgba(0,0,0,0.62)] hover:border-[#F59E0B]/55 transition-colors"
    >
      {/* 3:4 Female Dealer Portrait */}
      <button
        type="button"
        onClick={onSelect}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#140D0B] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
      >
        <img
          src={room.dealerImageUrl}
          alt={`${room.dealerName} — ${room.roomCode} ${room.nameVi}`}
          referrerPolicy="no-referrer"
          draggable={false}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#09120F] via-[#09120F]/32 to-transparent"
        />

        {/* Top Tier Label & Occupancy */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 text-[11px] font-semibold">
          <span className={`rounded-lg border px-2.5 py-1 tracking-wide ${tierStyle.badge}`}>
            Mức {room.tierLabelVi}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 tabular-nums border ${
              isFull
                ? 'bg-rose-950/85 border-rose-400/45 text-rose-200'
                : 'bg-[#09120F]/82 border-[#F5F0E6]/22 text-[#F5F0E6]/90'
            }`}
          >
            {occupied}/{room.maxPlayers}
          </span>
        </div>

        {/* Bottom Title Lockup */}
        <div className="absolute inset-x-3.5 bottom-3 space-y-0.5">
          <p className="text-[11px] font-medium text-[#F59E0B]">
            {room.roomCode} · {room.dealerName}
          </p>
          <h3 className="font-serif text-xl text-[#F5F0E6] leading-tight">{room.nameVi}</h3>
        </div>
      </button>

      {/* Compact Blind Specs & Enter Action */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
        <div className="space-y-1 text-xs tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-[#FDE68A]">
              <Coins className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
              <span>
                {formatChips(room.smallBlind)}/{formatChips(room.bigBlind)}
              </span>
            </span>
            <span className={`font-medium ${tierStyle.text}`}>
              {isFull ? 'Đầy bàn' : PHASE_SHORT[phase]}
            </span>
          </div>
          <p className="text-[11px] text-[#94A3B8]">
            Tối thiểu {formatChips(room.minBuyIn)} chip
          </p>
        </div>

        <button
          type="button"
          onClick={onSelect}
          className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#041B12] hover:bg-[#34D399] active:scale-[0.98] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{isFull ? 'Xem bàn' : 'Vào bàn'}</span>
        </button>
      </div>
    </motion.article>
  );
}

export function PokerHallView({
  roomSummaries,
  walletChips,
  userCoins,
  isSignedIn,
  onSelectRoom,
  onOpenAuth,
  onOpenTopUpStore,
  onExitHall,
}: PokerHallViewProps) {
  const totalOnline = POKER_ROOMS.reduce(
    (sum, r) => sum + (roomSummaries[r.id]?.occupiedCount ?? 0),
    0
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex flex-col bg-[#070D0B] text-[#F5F0E6] select-none overflow-hidden"
    >
      {/* Compact Top Bar */}
      <header className="shrink-0 min-h-[58px] pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 px-3 sm:px-6 border-b border-[#F5F0E6]/10 bg-[#0A1310] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitHall}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.05] px-3 py-2 text-xs font-medium text-[#F5F0E6] hover:bg-[#F5F0E6]/12 active:scale-95 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-serif text-base sm:text-xl text-[#F5F0E6] truncate leading-tight">
              Sảnh Poker
            </h1>
            <p className="text-[11px] text-[#94A3B8] tabular-nums truncate">
              5 phòng · Thấp / Vừa / Cao · {totalOnline}/50 người
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isSignedIn ? (
            <>
              <button
                type="button"
                onClick={() => onOpenTopUpStore('exchange')}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/14 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/24 active:scale-95 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                title="Đổi Xu sang Chip"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                <span>
                  {formatCoins(userCoins)} {CURRENCY_SHORT_VI}
                </span>
                <span className="hidden md:inline text-emerald-300">→ Chip</span>
              </button>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#18140C] px-3 py-2 text-xs tabular-nums whitespace-nowrap">
                <Wallet className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                <span className="font-bold text-[#FDE68A]">{formatChips(walletChips)}</span>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#090D0B] hover:bg-[#FBBF24] active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </header>

      {/* 5-Room Tiered Grid */}
      <main className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] bg-[radial-gradient(ellipse_at_top,_#12271E_0%,_#070D0B_65%)]">
        <div className="mx-auto max-w-7xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <h2
              className="font-serif text-2xl sm:text-3xl text-[#F5F0E6]"
              style={{ textWrap: 'balance' }}
            >
              Chọn Phòng Poker
            </h2>
            <p className="text-xs text-[#CBD5E1]/70 tabular-nums">
              Thấp 100/200 · Vừa 500/1.000 · Cao 2.500/5.000
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
            {POKER_ROOMS.map((room) => (
              <RoomDealerCard
                key={room.id}
                room={room}
                summary={roomSummaries[room.id]}
                onSelect={() => onSelectRoom(room.id)}
              />
            ))}
          </div>
        </div>
      </main>
    </motion.div>
  );
}
