import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Coins,
  History,
  LayoutGrid,
  LogIn,
  LogOut as StandUpIcon,
  Play,
  Send,
  ShieldCheck,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { CURRENCY_SHORT_VI, formatCoins } from '../data/currency';
import {
  getPokerRoomById,
  POKER_ROOMS,
  type PokerRoomId,
} from '../data/pokerRooms';
import {
  advanceStreet,
  applyPlayerAction,
  createEmptyPokerTableState,
  formatChips,
  formatRank,
  formatSuitSymbol,
  getHeroHandBadge,
  getLegalActions,
  isRedSuit,
  seatRealPlayer,
  startNewHand,
  topUpSeatedPlayer,
  unseatRealPlayer,
  type Card,
  type PlayerActionType,
  type PokerGameState,
  type PokerPlayer,
} from '../game/pokerEngine';
import { pokerSfx } from '../game/pokerSfx';
import {
  ensurePokerWallet,
  requestAdminChips,
  savePokerTableState,
  subscribePokerTable,
  subscribePokerWallet,
  updateOwnPokerWalletChips,
  type PokerWalletDoc,
} from '../firebase/firestoreService';
import { Dealer3DStage } from './Dealer3DStage';
import { PokerHallView, type PokerRoomSummary } from './PokerHallView';

interface PokerRoomProps {
  currentUserUid: string | null;
  userCoins: number;
  heroName: string;
  initialRoomId?: PokerRoomId | null;
  onOpenAuth: () => void;
  onOpenTopUpStore: (tab?: 'packages' | 'exchange') => void;
  onExitRoom: () => void;
}

const PHASE_LABELS: Record<PokerGameState['phase'], string> = {
  WAITING: 'Đang chờ',
  PREFLOP: 'Pre-Flop',
  FLOP: 'Flop',
  TURN: 'Turn',
  RIVER: 'River',
  SHOWDOWN: 'Mở bài',
};

// Symmetrical 10-Max oval seat coordinates (leaving generous center space for 3D Dealer & Community Cards)
const DESKTOP_SEAT_POSITIONS: Array<{ left: string; top: string; betOffset: string }> = [
  { left: '50%', top: '91%', betOffset: '-top-9 left-1/2 -translate-x-1/2' },      // Ghế 1 (Bottom Center)
  { left: '22%', top: '87%', betOffset: '-top-8 left-1/2 -translate-x-1/2' },      // Ghế 2 (Bottom Left)
  { left: '7.5%', top: '65%', betOffset: 'top-1/2 -right-16 -translate-y-1/2' },   // Ghế 3 (Lower Left)
  { left: '7.5%', top: '35%', betOffset: 'top-1/2 -right-16 -translate-y-1/2' },   // Ghế 4 (Upper Left)
  { left: '22%', top: '12%', betOffset: '-bottom-8 left-1/2 -translate-x-1/2' },   // Ghế 5 (Top Left)
  { left: '50%', top: '8.5%', betOffset: '-bottom-8 left-1/2 -translate-x-1/2' },  // Ghế 6 (Top Center)
  { left: '78%', top: '12%', betOffset: '-bottom-8 left-1/2 -translate-x-1/2' },   // Ghế 7 (Top Right)
  { left: '92.5%', top: '35%', betOffset: 'top-1/2 -left-16 -translate-y-1/2' },   // Ghế 8 (Upper Right)
  { left: '92.5%', top: '65%', betOffset: 'top-1/2 -left-16 -translate-y-1/2' },   // Ghế 9 (Lower Right)
  { left: '78%', top: '87%', betOffset: '-top-8 left-1/2 -translate-x-1/2' },      // Ghế 10 (Bottom Right)
];

const HAND_RANKINGS_GUIDE = [
  { rank: '1', name: 'Sảnh Chúa (Royal Flush)', example: 'A♠ K♠ Q♠ J♠ 10♠', desc: '10-J-Q-K-A cùng chất' },
  { rank: '2', name: 'Thùng Phá Sảnh', example: '9♥ 8♥ 7♥ 6♥ 5♥', desc: '5 lá liên tiếp cùng chất' },
  { rank: '3', name: 'Tứ Quý', example: 'K♠ K♥ K♦ K♣ 7♠', desc: '4 lá cùng số' },
  { rank: '4', name: 'Cù Lũ', example: 'Q♠ Q♥ Q♦ 9♣ 9♠', desc: '1 Sám + 1 Đôi' },
  { rank: '5', name: 'Thùng (Flush)', example: 'A♦ J♦ 8♦ 5♦ 2♦', desc: '5 lá cùng chất' },
  { rank: '6', name: 'Sảnh (Straight)', example: '10♠ 9♦ 8♣ 7♥ 6♠', desc: '5 lá liên tiếp' },
  { rank: '7', name: 'Sám Cô', example: 'J♠ J♥ J♦ A♣ 4♠', desc: '3 lá cùng số' },
  { rank: '8', name: 'Hai Đôi', example: 'A♠ A♦ 8♥ 8♣ K♠', desc: '2 đôi khác nhau' },
  { rank: '9', name: 'Một Đôi', example: '10♥ 10♣ A♠ 9♦ 4♣', desc: '2 lá cùng số' },
  { rank: '10', name: 'Mậu Thầu', example: 'A♠ Q♦ 9♣ 6♥ 2♠', desc: 'So lá cao nhất' },
];

function PlayingCard({
  card,
  faceDown = false,
  size = 'md',
  highlighted = false,
  dimmed = false,
  delay = 0,
}: {
  card?: Card;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  dimmed?: boolean;
  delay?: number;
}) {
  const sizeClasses =
    size === 'xs'
      ? 'w-7 h-10 rounded text-[10px]'
      : size === 'sm'
        ? 'w-9 h-12 rounded-md text-xs'
        : size === 'lg'
          ? 'w-14 h-20 sm:w-16 sm:h-[92px] rounded-lg text-base sm:text-lg'
          : 'w-11 h-[62px] sm:w-13 sm:h-[74px] rounded-lg text-sm sm:text-base';

  if (faceDown || !card) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -14, scale: 0.85 }}
        animate={{ opacity: dimmed ? 0.45 : 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, delay }}
        className={`${sizeClasses} relative shrink-0 select-none overflow-hidden border border-[#F59E0B]/45 bg-[#6E1717] shadow-md`}
      >
        <div
          className="absolute inset-[3px] rounded-[4px] border border-[#F59E0B]/40"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(245,158,11,0.16) 0px, rgba(245,158,11,0.16) 2px, transparent 2px, transparent 6px)',
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[#F59E0B]/75 text-[10px] font-serif">♦</span>
        </div>
      </motion.div>
    );
  }

  const red = isRedSuit(card.suit);
  const rankStr = formatRank(card.rank);
  const suitSym = formatSuitSymbol(card.suit);

  return (
    <motion.div
      initial={{ opacity: 0, y: -16, rotateY: 75, scale: 0.9 }}
      animate={{
        opacity: dimmed ? 0.48 : 1,
        y: highlighted ? -4 : 0,
        rotateY: 0,
        scale: highlighted ? 1.04 : 1,
      }}
      transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`${sizeClasses} relative shrink-0 select-none bg-[#FFFFFF] flex flex-col justify-between p-1 sm:p-1.5 shadow-lg border ${
        highlighted
          ? 'border-[#F59E0B] ring-2 ring-[#F59E0B] shadow-[#F59E0B]/35'
          : 'border-[#CBD5E1]'
      } ${red ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}
    >
      <div className="leading-none font-bold flex flex-col items-start">
        <span>{rankStr}</span>
        {size !== 'xs' && <span className="text-[0.72em] -mt-0.5">{suitSym}</span>}
      </div>
      <div
        className={`self-center leading-none ${
          size === 'xs' ? 'text-xs' : size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
        }`}
      >
        {suitSym}
      </div>
      {size !== 'xs' && size !== 'sm' && (
        <div className="leading-none font-bold self-end rotate-180 flex flex-col items-start opacity-90">
          <span>{rankStr}</span>
        </div>
      )}
    </motion.div>
  );
}

function actionColorClass(kind: PokerPlayer['lastActionKind']): string {
  switch (kind) {
    case 'fold':
      return 'bg-[#334155]/90 text-[#CBD5E1] border-[#475569]';
    case 'check':
      return 'bg-[#0F766E]/90 text-[#CCFBF1] border-[#14B8A6]/60';
    case 'call':
      return 'bg-[#047857]/95 text-[#D1FAE5] border-[#10B981]/60';
    case 'raise':
      return 'bg-[#B45309]/95 text-[#FEF3C7] border-[#F59E0B]/70';
    case 'allin':
      return 'bg-[#B91C1C]/95 text-[#FEE2E2] border-[#EF4444]/80';
    case 'blind':
      return 'bg-[#1E293B]/90 text-[#FDE68A] border-[#F59E0B]/40';
    default:
      return 'bg-[#1E293B]/80 text-[#E2E8F0] border-[#334155]';
  }
}

export function PokerRoom({
  currentUserUid,
  userCoins,
  heroName,
  initialRoomId = null,
  onOpenAuth,
  onOpenTopUpStore,
  onExitRoom,
}: PokerRoomProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<PokerRoomId | null>(initialRoomId);
  const [roomSummaries, setRoomSummaries] = useState<Partial<Record<PokerRoomId, PokerRoomSummary>>>({});
  const activeRoomConfig = useMemo(
    () => getPokerRoomById(selectedRoomId ?? 'room_1'),
    [selectedRoomId]
  );

  const [game, setGame] = useState<PokerGameState>(() =>
    createEmptyPokerTableState(activeRoomConfig.smallBlind, activeRoomConfig.bigBlind)
  );
  const [tableExistsInCloud, setTableExistsInCloud] = useState(false);
  const [wallet, setWallet] = useState<PokerWalletDoc | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState<number>(activeRoomConfig.bigBlind * 2);
  const [dealingPulse, setDealingPulse] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const prevPhaseRef = useRef(game.phase);
  const prevHandRef = useRef(game.handNumber);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  // Subscribe to user's Admin-funded chip wallet whenever signed in
  useEffect(() => {
    if (!currentUserUid) return;

    void ensurePokerWallet(currentUserUid, heroName).then((w) => {
      setWallet(w);
    });

    const unsubWallet = subscribePokerWallet(currentUserUid, (w) => {
      setWallet(w);
    });

    return () => {
      unsubWallet();
    };
  }, [currentUserUid, heroName]);

  // Subscribe to live 10-seat occupancy across all 5 rooms when browsing the Poker Hall
  useEffect(() => {
    if (!currentUserUid || selectedRoomId !== null) return;

    const unsubs = POKER_ROOMS.map((room) =>
      subscribePokerTable(room.id, (cloudState) => {
        const occupiedCount = cloudState.players.filter((p) => p.uid !== '').length;
        setRoomSummaries((prev) => ({
          ...prev,
          [room.id]: { occupiedCount, phase: cloudState.phase },
        }));
      })
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [currentUserUid, selectedRoomId]);

  // Subscribe to the currently entered Poker room table (room_1 .. room_5)
  useEffect(() => {
    if (!selectedRoomId) return;
    const roomCfg = getPokerRoomById(selectedRoomId);
    setGame(createEmptyPokerTableState(roomCfg.smallBlind, roomCfg.bigBlind));
    setRaiseAmount(roomCfg.bigBlind * 2);
    setTableExistsInCloud(false);

    if (!currentUserUid) return;

    const unsubTable = subscribePokerTable(selectedRoomId, (cloudState, exists) => {
      setGame(cloudState);
      setTableExistsInCloud(exists);
    });

    return () => {
      unsubTable();
    };
  }, [currentUserUid, selectedRoomId]);

  const mySeatIndex = useMemo(
    () => (currentUserUid ? game.players.findIndex((p) => p.uid === currentUserUid) : -1),
    [game.players, currentUserUid]
  );
  const mySeat = mySeatIndex >= 0 ? game.players[mySeatIndex] : null;
  const isMyTurn =
    mySeatIndex >= 0 &&
    game.activeSeatIndex === mySeatIndex &&
    game.phase !== 'SHOWDOWN' &&
    game.phase !== 'WAITING';

  const legalActions = useMemo(() => getLegalActions(game), [game]);
  const myHandBadge = useMemo(
    () =>
      mySeat && !mySeat.folded
        ? getHeroHandBadge(mySeat.holeCards, game.communityCards)
        : null,
    [mySeat, game.communityCards]
  );

  const winningCardSet = useMemo(() => new Set(game.winningCardIds), [game.winningCardIds]);

  const occupiedPlayers = useMemo(
    () => game.players.filter((p) => p.uid !== ''),
    [game.players]
  );
  const readyPlayersCount = useMemo(
    () => occupiedPlayers.filter((p) => p.chips > 0).length,
    [occupiedPlayers]
  );

  const walletChips = wallet?.chips ?? 0;

  // Keep raise slider inside legal range on hero's turn
  useEffect(() => {
    if (isMyTurn && legalActions.canRaise) {
      setRaiseAmount(legalActions.minRaiseTo);
    }
  }, [isMyTurn, legalActions.canRaise, legalActions.minRaiseTo, game.activeSeatIndex, game.currentBet]);

  // Trigger 3D Dealer dealing animation & SFX when hand or street changes
  useEffect(() => {
    if (game.handNumber > prevHandRef.current) {
      prevHandRef.current = game.handNumber;
      setDealingPulse((n) => n + 1);
      pokerSfx.playCardDeal();
      const t1 = window.setTimeout(() => pokerSfx.playCardDeal(), 120);
      const t2 = window.setTimeout(() => pokerSfx.playCardDeal(), 240);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [game.handNumber]);

  useEffect(() => {
    if (game.phase !== prevPhaseRef.current) {
      if (game.phase === 'FLOP' || game.phase === 'TURN' || game.phase === 'RIVER') {
        setDealingPulse((n) => n + 1);
        pokerSfx.playCardDeal();
      } else if (game.phase === 'SHOWDOWN') {
        const myWin = mySeatIndex >= 0 && game.winners.some((w) => w.seatIndex === mySeatIndex);
        pokerSfx.playWinPot(myWin);
      }
      prevPhaseRef.current = game.phase;
    }
  }, [game.phase, game.winners, mySeatIndex]);

  useEffect(() => {
    if (isMyTurn) {
      pokerSfx.playYourTurn();
    }
  }, [isMyTurn, game.phase, game.currentBet]);

  // Auto-runout when all active real players are All-In (driven by first occupied seat to prevent write races)
  useEffect(() => {
    if (
      !currentUserUid ||
      !selectedRoomId ||
      !game.autoRunout ||
      game.phase === 'WAITING' ||
      game.phase === 'SHOWDOWN'
    ) {
      return;
    }
    const leadSeat = occupiedPlayers[0];
    if (!leadSeat || leadSeat.uid !== currentUserUid) return;

    const timer = window.setTimeout(() => {
      const next = advanceStreet(game);
      setGame(next);
      void savePokerTableState(selectedRoomId, currentUserUid, next, tableExistsInCloud);
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [game, currentUserUid, selectedRoomId, occupiedPlayers, tableExistsInCloud]);

  const commitTableState = useCallback(
    async (nextState: PokerGameState) => {
      if (!currentUserUid || !selectedRoomId) return;
      setGame(nextState);
      await savePokerTableState(selectedRoomId, currentUserUid, nextState, tableExistsInCloud);
    },
    [currentUserUid, selectedRoomId, tableExistsInCloud]
  );

  const handleToggleSound = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev;
      pokerSfx.setMuted(next);
      return next;
    });
  }, []);

  const handleRequestAdminChips = useCallback(async () => {
    if (!currentUserUid) {
      onOpenAuth();
      return;
    }
    setBusyAction(true);
    try {
      await requestAdminChips(currentUserUid, heroName);
      showNotice('Đã gửi yêu cầu nạp chip đến Admin.');
    } finally {
      setBusyAction(false);
    }
  }, [currentUserUid, heroName, onOpenAuth, showNotice]);

  const handleSitDown = useCallback(
    async (seatIndex: number) => {
      if (!currentUserUid) {
        onOpenAuth();
        return;
      }
      if (mySeatIndex >= 0) {
        showNotice(`Bạn đang ngồi Ghế ${mySeatIndex + 1}.`);
        return;
      }
      if (walletChips < activeRoomConfig.minBuyIn) {
        showNotice(
          `Cần tối thiểu ${formatChips(activeRoomConfig.minBuyIn)} chip (ví còn ${formatChips(walletChips)}).`
        );
        return;
      }

      setBusyAction(true);
      try {
        const buyIn = Math.min(walletChips, activeRoomConfig.defaultBuyIn);
        const remainingWallet = walletChips - buyIn;
        const baseTable =
          game.phase === 'WAITING'
            ? {
                ...game,
                smallBlind: activeRoomConfig.smallBlind,
                bigBlind: activeRoomConfig.bigBlind,
                minRaise: activeRoomConfig.bigBlind,
              }
            : game;
        const nextTable = seatRealPlayer(baseTable, seatIndex, currentUserUid, heroName, buyIn);
        await updateOwnPokerWalletChips(currentUserUid, heroName, remainingWallet);
        await commitTableState(nextTable);
        pokerSfx.playChipClink(true);
        showNotice(`Đã ngồi Ghế ${seatIndex + 1} (${formatChips(buyIn)} chip).`);
      } finally {
        setBusyAction(false);
      }
    },
    [
      currentUserUid,
      mySeatIndex,
      walletChips,
      activeRoomConfig,
      game,
      heroName,
      commitTableState,
      onOpenAuth,
      showNotice,
    ]
  );

  const handleStandUp = useCallback(async () => {
    if (!currentUserUid || mySeatIndex < 0) return;
    setBusyAction(true);
    try {
      const { nextState, refundedChips } = unseatRealPlayer(game, mySeatIndex);
      await commitTableState(nextState);
      if (refundedChips > 0) {
        await updateOwnPokerWalletChips(currentUserUid, heroName, walletChips + refundedChips);
      }
      showNotice(`Hoàn ${formatChips(refundedChips)} chip về ví.`);
    } finally {
      setBusyAction(false);
    }
  }, [currentUserUid, mySeatIndex, game, commitTableState, heroName, walletChips, showNotice]);

  const handleTopUpFromWallet = useCallback(async () => {
    if (!currentUserUid || mySeatIndex < 0 || walletChips <= 0) return;
    if (game.phase !== 'WAITING' && game.phase !== 'SHOWDOWN') {
      showNotice('Chờ hết ván để thêm chip.');
      return;
    }
    setBusyAction(true);
    try {
      const addAmount = Math.min(walletChips, activeRoomConfig.defaultBuyIn);
      const nextTable = topUpSeatedPlayer(game, mySeatIndex, addAmount);
      await updateOwnPokerWalletChips(currentUserUid, heroName, walletChips - addAmount);
      await commitTableState(nextTable);
      pokerSfx.playChipClink(true);
      showNotice(`Đã thêm +${formatChips(addAmount)} chip.`);
    } finally {
      setBusyAction(false);
    }
  }, [
    currentUserUid,
    mySeatIndex,
    walletChips,
    activeRoomConfig.defaultBuyIn,
    game,
    heroName,
    commitTableState,
    showNotice,
  ]);

  const handleDealNewHand = useCallback(async () => {
    if (!currentUserUid) return;
    if (readyPlayersCount < 2) {
      showNotice('Cần tối thiểu 2 người có chip.');
      return;
    }
    setBusyAction(true);
    try {
      const next = startNewHand(game, {
        smallBlind: activeRoomConfig.smallBlind,
        bigBlind: activeRoomConfig.bigBlind,
      });
      setDealingPulse((n) => n + 1);
      await commitTableState(next);
    } finally {
      setBusyAction(false);
    }
  }, [
    currentUserUid,
    readyPlayersCount,
    game,
    activeRoomConfig.smallBlind,
    activeRoomConfig.bigBlind,
    commitTableState,
    showNotice,
  ]);

  const handleHeroAction = useCallback(
    async (action: PlayerActionType, customAmount?: number) => {
      if (!isMyTurn || mySeatIndex < 0 || busyAction) return;
      if (action === 'fold') pokerSfx.playFold();
      else if (action === 'check') pokerSfx.playCheckTap();
      else pokerSfx.playChipClink(action === 'raise' || action === 'allin');

      setBusyAction(true);
      try {
        const next = applyPlayerAction(game, mySeatIndex, action, customAmount);
        await commitTableState(next);
      } finally {
        setBusyAction(false);
      }
    },
    [isMyTurn, mySeatIndex, busyAction, game, commitTableState]
  );

  const setRaisePreset = useCallback(
    (target: number) => {
      const step = Math.max(1, activeRoomConfig.smallBlind);
      const rounded = Math.round(target / step) * step;
      const clamped = Math.max(legalActions.minRaiseTo, Math.min(legalActions.maxRaiseTo, rounded));
      setRaiseAmount(clamped);
    },
    [activeRoomConfig.smallBlind, legalActions.minRaiseTo, legalActions.maxRaiseTo]
  );

  const shouldRevealSeatCards = (p: PokerPlayer) => {
    if (p.uid === '') return false;
    if (currentUserUid && p.uid === currentUserUid) return p.holeCards.length > 0;
    return game.phase === 'SHOWDOWN' && !game.wonByFold && !p.folded && p.holeCards.length > 0;
  };

  const activePlayerName =
    game.activeSeatIndex >= 0 ? game.players[game.activeSeatIndex]?.name : null;

  const canDealNow =
    mySeatIndex >= 0 &&
    readyPlayersCount >= 2 &&
    (game.phase === 'WAITING' || game.phase === 'SHOWDOWN');

  const handleOpenRoomPicker = useCallback(() => {
    if (mySeatIndex >= 0) {
      showNotice('Nhấn "Đứng dậy" trước khi đổi phòng.');
      return;
    }
    setShowHistoryDrawer(false);
    setSelectedRoomId(null);
  }, [mySeatIndex, showNotice]);

  // 5-Room Poker Hall Picker View when no specific table is active
  if (selectedRoomId === null) {
    return (
      <PokerHallView
        roomSummaries={roomSummaries}
        walletChips={walletChips}
        userCoins={userCoins}
        isSignedIn={Boolean(currentUserUid)}
        onSelectRoom={(rid) => {
          setSelectedRoomId(rid);
          setDealingPulse(0);
        }}
        onOpenAuth={onOpenAuth}
        onOpenTopUpStore={onOpenTopUpStore}
        onExitHall={onExitRoom}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex flex-col bg-[#070D0B] text-[#F5F0E6] select-none overflow-hidden"
    >
      {/* Compact Room Control Bar */}
      <header className="shrink-0 min-h-[56px] pt-[max(0.45rem,env(safe-area-inset-top))] pb-2 px-3 sm:px-5 border-b border-[#F5F0E6]/10 bg-[#0A1310] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleOpenRoomPicker}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-2.5 sm:px-3 py-2 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/22 active:scale-95 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            title="Chọn 1 trong 5 phòng Poker VIP"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>5 Phòng</span>
          </button>

          <button
            type="button"
            onClick={onExitRoom}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.05] px-2.5 sm:px-3 py-2 text-xs font-medium text-[#F5F0E6] hover:bg-[#F5F0E6]/12 active:scale-95 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden md:inline">Thoát</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#F5F0E6] truncate">
              <span style={{ color: activeRoomConfig.accentHex }}>♠</span>
              <span className="truncate">
                {activeRoomConfig.roomCode} · {activeRoomConfig.nameVi}
              </span>
            </div>
            <div className="text-[11px] text-[#94A3B8] flex items-center gap-1.5 tabular-nums truncate">
              <span className="text-[#FDE68A]/90 truncate">Mức {activeRoomConfig.tierLabelVi}</span>
              <span>·</span>
              <span>
                {formatChips(activeRoomConfig.smallBlind)}/{formatChips(activeRoomConfig.bigBlind)}
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">{occupiedPlayers.length}/10 ghế</span>
              <span className="hidden lg:inline">·</span>
              <span className="hidden lg:inline text-[#10B981]">{PHASE_LABELS[game.phase]}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Player Wallet Chip Indicator + Quick Exchange from Xu Lúa Mạch */}
          {currentUserUid ? (
            <>
              <button
                type="button"
                onClick={() => onOpenTopUpStore('exchange')}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/14 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/24 cursor-pointer whitespace-nowrap tabular-nums"
                title="Đổi Xu Lúa Mạch sang Chip Poker"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                <span className="hidden md:inline">
                  {formatCoins(userCoins)} {CURRENCY_SHORT_VI} →
                </span>
                <span>Đổi chip</span>
              </button>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#18140C] px-2.5 py-1.5 text-xs tabular-nums">
                <Wallet className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                <span className="text-[#CBD5E1] hidden sm:inline">Ví:</span>
                <span className="font-bold text-[#FDE68A]">{formatChips(walletChips)}</span>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/55 bg-[#F59E0B]/20 px-3 py-1.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/30 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Đăng nhập</span>
            </button>
          )}

          {mySeatIndex >= 0 && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleStandUp()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.04] px-2.5 py-2 text-xs text-[#CBD5E1] hover:border-rose-400/50 hover:text-rose-200 cursor-pointer disabled:opacity-45"
              title="Đứng dậy và hoàn chip về ví"
            >
              <StandUpIcon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Đứng dậy</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowHistoryDrawer((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              showHistoryDrawer
                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/20 text-[#FDE68A]'
                : 'border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04] text-[#CBD5E1] hover:bg-[#F5F0E6]/10'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Nhật ký</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04] px-2.5 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#F5F0E6]/10 transition-colors cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span className="hidden sm:inline">Luật bài</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="inline-flex items-center justify-center rounded-lg border border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.04] p-2 text-[#CBD5E1] hover:bg-[#F5F0E6]/10 transition-colors cursor-pointer"
          >
            {soundMuted ? (
              <VolumeX className="h-4 w-4 text-[#94A3B8]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#10B981]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Felt Arena */}
      <main className="relative flex-1 min-h-0 flex flex-col justify-between overflow-y-auto md:overflow-hidden bg-[radial-gradient(ellipse_at_center,_#11241B_0%,_#070D0B_72%)]">
        {/* Inline Toast Banner */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-full border border-[#F59E0B]/50 bg-[#121916]/95 px-4 py-1.5 text-xs text-[#FDE68A] shadow-xl whitespace-nowrap max-w-[92vw] truncate"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ================= MOBILE LAYOUT (< md) ================= */}
        <div className="md:hidden flex-1 flex flex-col gap-2.5 p-2.5 pb-4">
          {/* Center Felt with Room-Specific Glamorous Female Dealer */}
          <div
            className="rounded-[28px] border-[5px] px-3 pt-1 pb-3.5 shadow-inner flex flex-col items-center gap-2"
            style={{
              borderColor: activeRoomConfig.railBorderHex,
              background: activeRoomConfig.feltGradient,
            }}
          >
            {/* Glamorous Female Casino Dealer Centered */}
            <div className="relative w-full flex flex-col items-center">
              <Dealer3DStage
                dealingPulse={dealingPulse}
                activeSeatIndex={game.activeSeatIndex}
                dealerImageUrl={activeRoomConfig.dealerImageUrl}
                dealerName={activeRoomConfig.dealerName}
                accentGlow={activeRoomConfig.glowRgba}
                className="w-[136px] h-[176px] -mb-2.5"
              />
              <div className="relative z-10 rounded-full bg-[#081A12]/92 border border-[#F59E0B]/50 px-3 py-0.5 text-[11px] font-medium text-[#FDE68A] max-w-full truncate shadow">
                {game.dealerMessage}
              </div>
            </div>

            {/* Pot Display */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#081C13]/85 border border-[#F59E0B]/50 px-3 py-1 text-xs font-bold text-[#FDE68A] tabular-nums">
                <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Pot: {formatChips(game.pot)}</span>
              </div>
              {game.potSlices.length > 1 &&
                game.potSlices.map((s) => (
                  <span
                    key={s.name}
                    className="text-[10px] text-[#CBD5E1] bg-[#081C13]/70 rounded-full px-2 py-0.5 tabular-nums"
                  >
                    {s.name}: {formatChips(s.amount)}
                  </span>
                ))}
            </div>

            {/* 5 Community Card Slots */}
            <div className="flex items-center justify-center gap-1.5 pt-0.5">
              {[0, 1, 2, 3, 4].map((idx) => {
                const card = game.communityCards[idx];
                return card ? (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    size="sm"
                    highlighted={game.phase === 'SHOWDOWN' && winningCardSet.has(card.id)}
                    dimmed={
                      game.phase === 'SHOWDOWN' &&
                      winningCardSet.size > 0 &&
                      !winningCardSet.has(card.id)
                    }
                    delay={idx < 3 ? idx * 0.08 : 0.05}
                  />
                ) : (
                  <div
                    key={idx}
                    className="w-9 h-12 rounded-md border border-dashed border-[#F5F0E6]/22 bg-[#072617]/35"
                  />
                );
              })}
            </div>
          </div>

          {/* 10 Real-Player Seats Grid (2 columns on mobile, click empty seat to sit) */}
          <div className="grid grid-cols-2 gap-2">
            {game.players.map((p) => {
              const occupied = p.uid !== '';
              const isMe = Boolean(currentUserUid && p.uid === currentUserUid);
              const isTurn = game.activeSeatIndex === p.seatIndex;
              const isDealer = game.dealerIndex === p.seatIndex;
              const isWinner = game.phase === 'SHOWDOWN' && p.wonAmount > 0;
              const reveal = shouldRevealSeatCards(p);

              if (!occupied) {
                return (
                  <button
                    key={p.seatIndex}
                    type="button"
                    disabled={busyAction || mySeatIndex >= 0}
                    onClick={() => void handleSitDown(p.seatIndex)}
                    className="min-h-[64px] rounded-xl border border-dashed border-[#F5F0E6]/18 bg-[#0E1714]/70 px-3 py-2 flex items-center justify-center gap-1.5 text-xs text-[#94A3B8] hover:border-[#10B981]/60 hover:text-[#34D399] disabled:opacity-55 disabled:cursor-default transition-colors cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Ghế {p.seatIndex + 1} · {mySeatIndex >= 0 ? 'Trống' : 'Ngồi vào'}
                    </span>
                  </button>
                );
              }

              return (
                <div
                  key={p.seatIndex}
                  className={`rounded-xl border px-2.5 py-2 transition-all ${
                    isWinner
                      ? 'border-[#F59E0B] bg-[#2C210B]'
                      : isTurn
                        ? 'border-[#10B981] bg-[#0D281E]'
                        : isMe
                          ? 'border-[#F59E0B]/45 bg-[#15201B]'
                          : 'border-[#F5F0E6]/14 bg-[#101916]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-5 w-5 rounded-full text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: p.avatarColor }}
                      >
                        {p.initials}
                      </span>
                      <span className="text-xs font-semibold truncate text-[#F5F0E6]">
                        {p.name}
                      </span>
                    </div>
                    {isDealer && (
                      <span className="h-4 w-4 rounded-full bg-[#F59E0B] text-[#090D0B] text-[9px] font-black flex items-center justify-center shrink-0">
                        D
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span className="text-xs font-bold tabular-nums text-[#FDE68A]">
                      {formatChips(p.chips)}
                    </span>
                    <div className="flex items-center -space-x-1">
                      {p.holeCards.length > 0 && !p.folded && (
                        <>
                          <PlayingCard
                            card={p.holeCards[0]}
                            faceDown={!reveal}
                            size="xs"
                            highlighted={reveal && winningCardSet.has(p.holeCards[0].id)}
                          />
                          <PlayingCard
                            card={p.holeCards[1]}
                            faceDown={!reveal}
                            size="xs"
                            highlighted={reveal && winningCardSet.has(p.holeCards[1].id)}
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {(isMe && myHandBadge) ? (
                    <div className="mt-1 text-[10px] font-medium text-[#34D399] truncate">
                      {myHandBadge}
                    </div>
                  ) : p.lastActionLabel ? (
                    <div
                      className={`mt-1 truncate rounded px-1.5 py-0.5 text-[9px] font-medium border text-center ${actionColorClass(
                        p.lastActionKind
                      )}`}
                    >
                      {isWinner ? `+${formatChips(p.wonAmount)}` : p.lastActionLabel}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* ================= DESKTOP 10-MAX OVAL TABLE WITH CENTER 3D FEMALE DEALER (>= md) ================= */}
        <div className="hidden md:flex flex-1 min-h-0 items-center justify-center px-8 py-4">
          <div className="relative w-full max-w-[1160px] h-full min-h-[500px] max-h-[670px]">
            {/* Mahogany Casino Rail & Room-Themed Felt */}
            <div
              className="absolute inset-x-[9%] inset-y-[12%] rounded-[240px] border-[14px] shadow-[0_24px_70px_rgba(0,0,0,0.78),inset_0_0_0_2px_rgba(245,158,11,0.35)]"
              style={{
                borderColor: activeRoomConfig.railBorderHex,
                background: activeRoomConfig.feltGradient,
              }}
            >
              {/* Inner Gold Felt Ring */}
              <div className="pointer-events-none absolute inset-4 rounded-[210px] border border-[#F59E0B]/20" />

              {/* CENTER STAGE: Room-Specific Glamorous Female Casino Dealer + Community Cards + Pot */}
              <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none">
                {/* Glamorous Female Dealer Portrait centered on the felt */}
                <div className="relative -mt-10 flex flex-col items-center">
                  <Dealer3DStage
                    dealingPulse={dealingPulse}
                    activeSeatIndex={game.activeSeatIndex}
                    dealerImageUrl={activeRoomConfig.dealerImageUrl}
                    dealerName={activeRoomConfig.dealerName}
                    accentGlow={activeRoomConfig.glowRgba}
                    className="w-[158px] h-[202px]"
                  />
                  <div className="relative z-10 -mt-3 rounded-full border border-[#F59E0B]/50 bg-[#081A12]/92 px-4 py-1 text-xs text-[#FDE68A] shadow-lg max-w-[500px] truncate">
                    {game.dealerMessage}
                  </div>
                </div>

                {/* 5 Community Cards right in front of the 3D Dealer */}
                <div className="mt-2.5 flex items-center justify-center gap-2">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const card = game.communityCards[idx];
                    return card ? (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        size="md"
                        highlighted={game.phase === 'SHOWDOWN' && winningCardSet.has(card.id)}
                        dimmed={
                          game.phase === 'SHOWDOWN' &&
                          winningCardSet.size > 0 &&
                          !winningCardSet.has(card.id)
                        }
                        delay={idx < 3 ? idx * 0.08 : 0.05}
                      />
                    ) : (
                      <div
                        key={idx}
                        className="w-11 h-[62px] sm:w-13 sm:h-[74px] rounded-lg border border-dashed border-[#F5F0E6]/20 bg-[#062415]/35 flex items-center justify-center"
                      >
                        <span className="text-[10px] uppercase tracking-wider text-[#F5F0E6]/18 font-serif">
                          {idx < 3 ? 'Flop' : idx === 3 ? 'Turn' : 'River'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Pot & Side Pots Strip */}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/55 bg-[#081B12]/92 px-4 py-1 text-xs sm:text-sm font-bold text-[#FDE68A] tabular-nums shadow-lg">
                    <Coins className="h-4 w-4 text-[#F59E0B]" />
                    <span>Tổng Pot: {formatChips(game.pot)}</span>
                  </div>
                  {game.potSlices.length > 1 &&
                    game.potSlices.map((slice) => (
                      <span
                        key={slice.name}
                        className="rounded-full border border-[#F5F0E6]/15 bg-[#081B12]/80 px-2.5 py-1 text-[11px] text-[#CBD5E1] tabular-nums"
                      >
                        {slice.name}: {formatChips(slice.amount)}
                      </span>
                    ))}
                </div>
              </div>
            </div>

            {/* 10 Real-Player Seats Around the Oval (Zero Bots!) */}
            {game.players.map((p, idx) => {
              const pos = DESKTOP_SEAT_POSITIONS[idx];
              const occupied = p.uid !== '';
              const isMe = Boolean(currentUserUid && p.uid === currentUserUid);
              const isTurn = game.activeSeatIndex === p.seatIndex;
              const isDealer = game.dealerIndex === p.seatIndex;
              const isSB = game.sbIndex === p.seatIndex && game.phase === 'PREFLOP';
              const isBB = game.bbIndex === p.seatIndex && game.phase === 'PREFLOP';
              const isWinner = game.phase === 'SHOWDOWN' && p.wonAmount > 0;
              const reveal = shouldRevealSeatCards(p);

              if (!occupied) {
                return (
                  <div
                    key={p.seatIndex}
                    style={{ left: pos.left, top: pos.top }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                  >
                    <button
                      type="button"
                      disabled={busyAction || mySeatIndex >= 0}
                      onClick={() => void handleSitDown(p.seatIndex)}
                      className={`w-[126px] rounded-xl border border-dashed px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-center transition-all ${
                        mySeatIndex >= 0
                          ? 'border-[#F5F0E6]/14 bg-[#0C1512]/72 text-[#64748B] cursor-default'
                          : 'border-[#10B981]/45 bg-[#0C1C16]/88 text-[#A7F3D0] hover:border-[#34D399] hover:bg-[#102B21] hover:scale-105 cursor-pointer shadow-lg'
                      }`}
                    >
                      <UserPlus className="h-4 w-4" />
                      <span className="text-[11px] font-semibold">
                        {mySeatIndex >= 0 ? `Ghế ${idx + 1} trống` : `Ngồi Ghế ${idx + 1}`}
                      </span>
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={p.seatIndex}
                  style={{ left: pos.left, top: pos.top }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
                >
                  {/* Bet chip badge pushed toward center pot */}
                  {p.betThisStreet > 0 && (
                    <div
                      className={`absolute ${pos.betOffset} whitespace-nowrap inline-flex items-center gap-1 rounded-full bg-[#091811]/95 border border-[#F59E0B]/60 px-2.5 py-0.5 text-[10px] font-bold text-[#FDE68A] tabular-nums shadow z-30`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                      {formatChips(p.betThisStreet)}
                    </div>
                  )}

                  {/* Hole Cards tucked above seat plate */}
                  <div className="flex items-center -space-x-2 mb-[-10px] z-10 h-12">
                    {p.holeCards.length > 0 && !p.folded && (
                      <>
                        <PlayingCard
                          card={p.holeCards[0]}
                          faceDown={!reveal}
                          size={isMe ? 'md' : 'sm'}
                          highlighted={reveal && winningCardSet.has(p.holeCards[0].id)}
                          dimmed={
                            reveal &&
                            winningCardSet.size > 0 &&
                            !winningCardSet.has(p.holeCards[0].id)
                          }
                        />
                        <PlayingCard
                          card={p.holeCards[1]}
                          faceDown={!reveal}
                          size={isMe ? 'md' : 'sm'}
                          highlighted={reveal && winningCardSet.has(p.holeCards[1].id)}
                          dimmed={
                            reveal &&
                            winningCardSet.size > 0 &&
                            !winningCardSet.has(p.holeCards[1].id)
                          }
                        />
                      </>
                    )}
                  </div>

                  {/* Occupied Player Plate */}
                  <div
                    className={`relative z-20 w-[144px] rounded-xl border px-2.5 py-1.5 shadow-xl transition-all ${
                      isWinner
                        ? 'border-[#F59E0B] bg-[#2D220A] ring-2 ring-[#F59E0B]/65'
                        : isTurn
                          ? 'border-[#10B981] bg-[#0D2A20] ring-2 ring-[#10B981]/50'
                          : isMe
                            ? 'border-[#F59E0B]/55 bg-[#121F1A]/95'
                            : p.folded
                              ? 'border-[#F5F0E6]/10 bg-[#0D1411]/85 opacity-55'
                              : 'border-[#F5F0E6]/16 bg-[#101916]/95'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="h-5 w-5 rounded-full text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: p.avatarColor }}
                        >
                          {p.initials}
                        </span>
                        <span className="text-[11px] font-semibold text-[#F5F0E6] truncate">
                          {p.name}
                          {isMe ? ' (Bạn)' : ''}
                        </span>
                      </div>

                      {isDealer ? (
                        <span className="h-4 w-4 rounded-full bg-[#F59E0B] text-[#090D0B] text-[9px] font-black flex items-center justify-center shrink-0">
                          D
                        </span>
                      ) : isSB || isBB ? (
                        <span className="rounded bg-[#1E293B] border border-[#F59E0B]/35 px-1 text-[8px] font-bold text-[#FDE68A] shrink-0">
                          {isSB ? 'SB' : 'BB'}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-0.5 flex items-center justify-between text-[10px]">
                      <span className="tabular-nums font-bold text-[#FDE68A]">
                        {formatChips(p.chips)} chip
                      </span>
                      {isTurn && <span className="text-[#34D399] font-medium">Tới lượt</span>}
                    </div>

                    {isMe && myHandBadge && !isWinner ? (
                      <div className="mt-1 truncate rounded bg-[#0A261B] border border-[#10B981]/35 px-1.5 py-0.5 text-[10px] font-medium text-[#34D399] text-center">
                        {myHandBadge}
                      </div>
                    ) : isWinner || p.lastActionLabel || (reveal && p.showdownHand) ? (
                      <div
                        className={`mt-1 truncate rounded px-1.5 py-0.5 text-[10px] font-semibold border text-center ${
                          isWinner
                            ? 'bg-[#F59E0B] text-[#0B0F0D] border-[#FDE68A]'
                            : actionColorClass(p.lastActionKind)
                        }`}
                      >
                        {isWinner
                          ? `🏆 +${formatChips(p.wonAmount)}`
                          : reveal && p.showdownHand
                            ? p.showdownHand.categoryName
                            : p.lastActionLabel}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Action History Drawer */}
        <AnimatePresence>
          {showHistoryDrawer && (
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              className="absolute right-3 top-3 bottom-3 z-30 w-72 rounded-2xl border border-[#F5F0E6]/15 bg-[#0C1411]/95 p-4 shadow-2xl flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#F5F0E6]/10">
                <span className="text-xs font-semibold text-[#FDE68A] flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-[#F59E0B]" />
                  Nhật ký bàn (Ván #{game.handNumber})
                </span>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="p-1 text-[#94A3B8] hover:text-[#F5F0E6] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
                {game.actionLog.length === 0 ? (
                  <p className="text-[#94A3B8]">Chưa có lịch sử ván bài.</p>
                ) : (
                  game.actionLog.map((entry, idx) => (
                    <div
                      key={`${idx}-${entry}`}
                      className="rounded-lg bg-[#131F1B] border border-[#F5F0E6]/8 px-2.5 py-2 text-[#CBD5E1] leading-snug"
                    >
                      {entry}
                    </div>
                  ))
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Interactive Control Dock (Safe-Area & Thumb-Zone Friendly on Mobile) */}
      <footer className="shrink-0 border-t border-[#F5F0E6]/12 bg-[#0A1310] px-3 sm:px-6 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-5xl">
          {/* Mobile Prominent Hero Hand Strip (so player sees their 2 cards large & clear on phones) */}
          {mySeat && mySeat.holeCards.length === 2 && !mySeat.folded && (
            <div className="md:hidden mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/35 bg-[#101C17] px-3 py-2">
              <div className="flex items-center gap-2">
                <PlayingCard
                  card={mySeat.holeCards[0]}
                  size="sm"
                  highlighted={winningCardSet.has(mySeat.holeCards[0].id)}
                />
                <PlayingCard
                  card={mySeat.holeCards[1]}
                  size="sm"
                  highlighted={winningCardSet.has(mySeat.holeCards[1].id)}
                />
                <div className="ml-1 min-w-0">
                  <div className="text-[11px] text-[#94A3B8]">Bài của bạn</div>
                  <div className="text-xs font-bold text-[#34D399] truncate">
                    {myHandBadge || 'Đang chờ lật bài'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] text-[#94A3B8]">Chip trên bàn</div>
                <div className="text-sm font-bold tabular-nums text-[#FDE68A]">
                  {formatChips(mySeat.chips)}
                </div>
              </div>
            </div>
          )}

          {/* Case A: Guest needs to sign in */}
          {!currentUserUid ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#CBD5E1] text-center sm:text-left">
                Đăng nhập để ngồi vào bàn chơi.
              </div>
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2 text-xs sm:text-sm font-bold text-[#090D0B] hover:bg-[#FBBF24] active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <LogIn className="h-4 w-4" />
                <span>Đăng nhập</span>
              </button>
            </div>
          ) : isMyTurn ? (
            /* Case B: Active Turn Betting Controls */
            <div className="flex flex-col gap-2.5">
              {legalActions.canRaise && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1.5 border-b border-[#F5F0E6]/8">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setRaisePreset(legalActions.minRaiseTo)}
                      className="min-h-[38px] shrink-0 rounded-lg border border-[#F5F0E6]/16 bg-[#15221D] px-3 py-1 text-xs font-medium text-[#E2E8F0] hover:border-[#F59E0B]/60 active:scale-95 cursor-pointer"
                    >
                      Min ({formatChips(legalActions.minRaiseTo)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRaisePreset(game.currentBet + Math.round(game.pot * 0.5))}
                      className="min-h-[38px] shrink-0 rounded-lg border border-[#F5F0E6]/16 bg-[#15221D] px-3 py-1 text-xs font-medium text-[#E2E8F0] hover:border-[#F59E0B]/60 active:scale-95 cursor-pointer"
                    >
                      1/2 Pot
                    </button>
                    <button
                      type="button"
                      onClick={() => setRaisePreset(game.currentBet + game.pot)}
                      className="min-h-[38px] shrink-0 rounded-lg border border-[#F5F0E6]/16 bg-[#15221D] px-3 py-1 text-xs font-medium text-[#E2E8F0] hover:border-[#F59E0B]/60 active:scale-95 cursor-pointer"
                    >
                      Pot
                    </button>
                    <button
                      type="button"
                      onClick={() => setRaiseAmount(legalActions.maxRaiseTo)}
                      className="min-h-[38px] shrink-0 rounded-lg border border-[#EF4444]/45 bg-[#7F1D1D]/50 px-3 py-1 text-xs font-semibold text-[#FECACA] hover:bg-[#991B1B]/65 active:scale-95 cursor-pointer"
                    >
                      All-In ({formatChips(legalActions.maxRaiseTo)})
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5 flex-1 min-w-[180px] sm:max-w-xs">
                    <input
                      type="range"
                      min={legalActions.minRaiseTo}
                      max={legalActions.maxRaiseTo}
                      step={activeRoomConfig.smallBlind}
                      value={raiseAmount}
                      onChange={(e) => setRaiseAmount(Number(e.target.value))}
                      className="w-full h-2 accent-[#F59E0B] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#FDE68A] tabular-nums w-20 text-right shrink-0">
                      {formatChips(raiseAmount)}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleHeroAction('fold')}
                  className="min-h-[48px] rounded-xl border border-[#EF4444]/45 bg-[#451414] px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-bold text-[#FECACA] hover:bg-[#5E1A1A] active:scale-95 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Bỏ bài
                </button>

                {legalActions.canCheck ? (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleHeroAction('check')}
                    className="min-h-[48px] rounded-xl border border-[#10B981]/55 bg-[#0D4A35] px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-bold text-[#D1FAE5] hover:bg-[#116347] active:scale-95 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Xem bài
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleHeroAction('call')}
                    className="min-h-[48px] rounded-xl border border-[#10B981]/60 bg-[#047857] px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#059669] active:scale-95 disabled:opacity-50 transition-colors cursor-pointer tabular-nums"
                  >
                    {mySeat && legalActions.callAmount >= mySeat.chips
                      ? `All-In (${formatChips(legalActions.callAmount)})`
                      : `Theo (${formatChips(legalActions.callAmount)})`}
                  </button>
                )}

                {legalActions.canRaise ? (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() =>
                      void handleHeroAction(
                        raiseAmount >= legalActions.maxRaiseTo ? 'allin' : 'raise',
                        raiseAmount
                      )
                    }
                    className="min-h-[48px] rounded-xl border border-[#F59E0B]/70 bg-[#D97706] px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-bold text-[#090D0B] hover:bg-[#F59E0B] active:scale-95 disabled:opacity-50 transition-colors cursor-pointer tabular-nums"
                  >
                    {raiseAmount >= legalActions.maxRaiseTo
                      ? `ALL-IN (${formatChips(legalActions.maxRaiseTo)})`
                      : legalActions.isBet
                        ? `Cược ${formatChips(raiseAmount)}`
                        : `Tố ${formatChips(raiseAmount)}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="min-h-[48px] rounded-xl border border-[#F5F0E6]/10 bg-[#141E1A] px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-medium text-[#64748B] cursor-not-allowed"
                  >
                    Hết tố
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Case C: Lobby / Waiting / Request Admin Chips / Deal Next Hand */
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#CBD5E1] min-w-0">
                {game.phase === 'SHOWDOWN' ? (
                  <Trophy className="h-4 w-4 text-[#F59E0B] shrink-0" />
                ) : (
                  <Users className="h-4 w-4 text-[#10B981] shrink-0" />
                )}
                <span className="truncate">
                  {game.phase === 'SHOWDOWN' && game.winners.length > 0
                    ? `Thắng: ${game.winners
                        .map((w) => `${w.playerName} (+${formatChips(w.amount)})`)
                        .join(' · ')}`
                    : game.autoRunout
                      ? 'All-In · Đang mở bài...'
                      : activePlayerName
                        ? `Lượt ${activePlayerName}...`
                        : mySeatIndex < 0
                          ? walletChips < activeRoomConfig.minBuyIn
                            ? `Cần tối thiểu ${formatChips(activeRoomConfig.minBuyIn)} chip để ngồi.`
                            : 'Chạm ghế trống để ngồi.'
                          : readyPlayersCount < 2
                            ? `Đang chờ thêm người (${readyPlayersCount}/10).`
                            : 'Sẵn sàng chia bài!'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Exchange Xu Lúa Mạch to Poker Chips OR request Admin chips when balance is low */}
                {walletChips < activeRoomConfig.minBuyIn &&
                  (!mySeat || mySeat.chips < activeRoomConfig.bigBlind) && (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenTopUpStore(userCoins > 0 ? 'exchange' : 'packages')}
                        className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-[#041B12] hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        <span>{userCoins > 0 ? 'Đổi Xu → Chip' : 'Nạp Xu'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction || Boolean(wallet?.chipRequestPending)}
                        onClick={() => void handleRequestAdminChips()}
                        className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-3.5 py-2 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/28 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{wallet?.chipRequestPending ? 'Đã gửi' : 'Xin chip'}</span>
                      </button>
                    </>
                  )}

                {/* Bring wallet chips onto table between hands */}
                {mySeatIndex >= 0 &&
                  walletChips > 0 &&
                  (game.phase === 'WAITING' || game.phase === 'SHOWDOWN') && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleTopUpFromWallet()}
                      className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/45 bg-[#1B170D] px-3.5 py-2 text-xs font-medium text-[#FDE68A] hover:bg-[#2A2211] cursor-pointer whitespace-nowrap tabular-nums"
                    >
                      <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                      <span>+{formatChips(Math.min(walletChips, activeRoomConfig.defaultBuyIn))} chip</span>
                    </button>
                  )}

                {/* Deal Hand Button when >= 2 real players are seated */}
                {canDealNow && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleDealNewHand()}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#041B12] hover:bg-[#34D399] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Chia bài</span>
                  </button>
                )}

                {!canDealNow && mySeatIndex >= 0 && game.phase === 'WAITING' && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] tabular-nums">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    <span>
                      Blinds {formatChips(activeRoomConfig.smallBlind)}/
                      {formatChips(activeRoomConfig.bigBlind)}
                    </span>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </footer>

      {/* Texas Hold'em Rules & Hand Rankings Modal */}
      <AnimatePresence>
        {showRulesModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRulesModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-[#F5F0E6]/15 bg-[#101815] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#F5F0E6]/10 flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-xl text-[#F5F0E6]">Luật Texas Hold&apos;em</h2>
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {activeRoomConfig.roomCode} · Mức {activeRoomConfig.tierLabelVi} · Blinds{' '}
                    {formatChips(activeRoomConfig.smallBlind)}/
                    {formatChips(activeRoomConfig.bigBlind)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(false)}
                  className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#F5F0E6]/10 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 text-xs sm:text-sm text-[#CBD5E1]">
                <div className="rounded-xl border border-[#F59E0B]/25 bg-[#18231E] p-3.5 space-y-1.5 tabular-nums">
                  <p>
                    • Mức phòng: <strong>Mức {activeRoomConfig.tierLabelVi}</strong> · SB{' '}
                    <strong>{formatChips(activeRoomConfig.smallBlind)}</strong> / BB{' '}
                    <strong>{formatChips(activeRoomConfig.bigBlind)}</strong> · Tối thiểu{' '}
                    <strong>{formatChips(activeRoomConfig.minBuyIn)} chip</strong>.
                  </p>
                  <p>• 4 vòng: Pre-Flop → Flop → Turn → River → Showdown.</p>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-[#F5F0E6]">Thứ tự bộ bài (mạnh → yếu)</div>
                  <div className="divide-y divide-[#F5F0E6]/8 rounded-xl border border-[#F5F0E6]/10 bg-[#0C1310] overflow-hidden">
                    {HAND_RANKINGS_GUIDE.map((item) => (
                      <div
                        key={item.rank}
                        className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                      >
                        <div>
                          <span className="font-bold text-[#F59E0B] mr-2">#{item.rank}</span>
                          <span className="font-semibold text-[#F5F0E6]">{item.name}</span>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5">{item.desc}</p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#FDE68A] bg-[#16231D] px-2.5 py-1 rounded-md shrink-0 self-start sm:self-center">
                          {item.example}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
