import { ArrowLeft, Coins, Play, Users, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { POKER_ROOMS, type PokerRoomConfig, type PokerRoomId } from '../data/pokerRooms';
import { formatChips, type PokerGameState } from '../game/pokerEngine';

export interface PokerRoomSummary {
  occupiedCount: number;
  phase: PokerGameState['phase'];
}

interface PokerHallViewProps {
  roomSummaries: Partial<Record<PokerRoomId, PokerRoomSummary>>;
  walletChips: number;
  isSignedIn: boolean;
  onSelectRoom: (roomId: PokerRoomId) => void;
  onOpenAuth: () => void;
  onExitHall: () => void;
}

const PHASE_SHORT: Record<PokerGameState['phase'], string> = {
  WAITING: 'Đang chờ',
  PREFLOP: 'Đang chia bài',
  FLOP: 'Đang đấu',
  TURN: 'Đang đấu',
  RIVER: 'Đang đấu',
  SHOWDOWN: 'Mở bài',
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

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#F5F0E6]/14 bg-[#101815] shadow-[0_18px_44px_rgba(0,0,0,0.62)] hover:border-[#F59E0B]/55 transition-colors"
    >
      {/* 3:4 Glamorous Female Dealer Editorial Portrait */}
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

        {/* Measured Contrast Scrim for Crisp Readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#09120F] via-[#09120F]/30 to-transparent"
        />

        {/* Top Room Number & Live Occupancy (Unboxed Clean Overlay Text) */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 text-[11px] font-semibold">
          <span className="rounded-lg bg-[#09120F]/82 border border-[#F59E0B]/40 px-2.5 py-1 text-[#FDE68A] tracking-wide">
            {room.roomCode}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 tabular-nums border ${
              isFull
                ? 'bg-rose-950/85 border-rose-400/45 text-rose-200'
                : 'bg-[#09120F]/82 border-[#10B981]/40 text-[#A7F3D0]'
            }`}
          >
            {occupied}/{room.maxPlayers} người
          </span>
        </div>

        {/* Bottom Editorial Title Lockup over Scrim */}
        <div className="absolute inset-x-3.5 bottom-3 space-y-0.5">
          <p className="text-[11px] font-medium text-[#F59E0B]">{room.dealerName}</p>
          <h3 className="font-serif text-xl text-[#F5F0E6] leading-tight">{room.nameVi}</h3>
          <p className="text-[11px] text-[#CBD5E1]/85 line-clamp-1">{room.dealerStyleVi}</p>
        </div>
      </button>

      {/* Clean Room Specs & Single Primary Enter Action */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#CBD5E1]/80 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Coins className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
            <span>
              Blinds {room.smallBlind}/{room.bigBlind}
            </span>
          </span>
          <span className="text-[#94A3B8]">
            {isFull ? 'Đầy bàn' : PHASE_SHORT[phase]}
          </span>
        </div>

        <button
          type="button"
          onClick={onSelect}
          className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#041B12] hover:bg-[#34D399] active:scale-[0.98] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{isFull ? 'Vào Xem Bàn' : `Vào ${room.roomCode}`}</span>
        </button>
      </div>
    </motion.article>
  );
}

export function PokerHallView({
  roomSummaries,
  walletChips,
  isSignedIn,
  onSelectRoom,
  onOpenAuth,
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
            <span>Khu Vui Chơi</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-serif text-base sm:text-xl text-[#F5F0E6] truncate leading-tight">
              Sảnh Poker Texas Hold&apos;em · 5 Phòng VIP
            </h1>
            <p className="text-[11px] text-[#94A3B8] tabular-nums truncate">
              Mỗi phòng tối đa 10 người thật · Blinds 50/100 · Đang ngồi: {totalOnline}/50
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {isSignedIn ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#18140C] px-3 py-2 text-xs tabular-nums whitespace-nowrap">
              <Wallet className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
              <span className="hidden sm:inline text-[#CBD5E1]">Ví chip:</span>
              <span className="font-bold text-[#FDE68A]">{formatChips(walletChips)}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#090D0B] hover:bg-[#FBBF24] active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Đăng nhập chơi</span>
            </button>
          )}
        </div>
      </header>

      {/* Scrollable 5-Room VIP Dealer Showcase Grid */}
      <main className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] bg-[radial-gradient(ellipse_at_top,_#12271E_0%,_#070D0B_65%)]">
        <div className="mx-auto max-w-7xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#F59E0B]">
                Chọn bàn yêu thích cùng 5 Nữ Dealer riêng biệt
              </p>
              <h2
                className="mt-0.5 font-serif text-2xl sm:text-3xl text-[#F5F0E6]"
                style={{ textWrap: 'balance' }}
              >
                5 Phòng Poker Trực Tuyến (Tối Đa 10 Người / Phòng)
              </h2>
            </div>
            <p className="text-xs text-[#CBD5E1]/70">
              100% người chơi thật · Không bot mô phỏng · Chip khởi điểm 10.000 do Admin nạp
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
