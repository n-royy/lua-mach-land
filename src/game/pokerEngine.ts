// Authentic 10-Seat Real-Player No-Limit Texas Hold'em Poker Engine (Zero Bots)
// Starting chips funded by Admin: 10,000 | Blinds: 50 / 100
// Includes 52-card Fisher-Yates deck, exact 7-card best-5 evaluator,
// rotating Dealer/SB/BB blinds, heads-up blind rule, min-raise tracking,
// and main + side-pot showdown distribution.

export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: string;
  rank: Rank;
  suit: Suit;
}

export type PokerPhase = 'WAITING' | 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER' | 'SHOWDOWN';

export type PlayerActionType = 'fold' | 'check' | 'call' | 'raise' | 'allin';

export interface EvaluatedHand {
  category: number; // 0 High Card .. 9 Royal Flush
  score: number;    // Strictly comparable integer
  categoryName: string;
  label: string;
  bestCardIds: string[];
}

export interface PokerPlayer {
  seatIndex: number;
  uid: string; // Empty string '' when seat is unoccupied
  name: string;
  initials: string;
  avatarColor: string;
  chips: number;
  holeCards: Card[];
  betThisStreet: number;
  totalContribution: number;
  folded: boolean;
  isAllIn: boolean;
  hasActedThisStreet: boolean;
  isSittingOut: boolean;
  lastActionLabel: string | null;
  lastActionKind: 'fold' | 'check' | 'call' | 'raise' | 'allin' | 'blind' | null;
  showdownHand: EvaluatedHand | null;
  wonAmount: number;
}

export interface PotSlice {
  name: string;
  amount: number;
  eligibleSeatIndices: number[];
}

export interface WinnerSummary {
  seatIndex: number;
  playerName: string;
  amount: number;
  handLabel: string;
  potName: string;
}

export interface PokerGameState {
  phase: PokerPhase;
  handNumber: number;
  smallBlind: number;
  bigBlind: number;
  players: PokerPlayer[];
  deck: Card[];
  communityCards: Card[];
  pot: number;
  potSlices: PotSlice[];
  dealerIndex: number;
  sbIndex: number;
  bbIndex: number;
  activeSeatIndex: number; // -1 if waiting, auto-runout, or showdown
  currentBet: number;
  minRaise: number;
  autoRunout: boolean;
  wonByFold: boolean;
  winners: WinnerSummary[];
  winningCardIds: string[];
  dealerMessage: string;
  actionLog: string[];
}

export interface LegalActions {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canRaise: boolean;
  minRaiseTo: number;
  maxRaiseTo: number;
  isBet: boolean;
}

export const ADMIN_STARTING_CHIPS = 10000;
export const SMALL_BLIND = 100;
export const BIG_BLIND = 200;

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const SEAT_AVATAR_COLORS = [
  '#F59E0B',
  '#0EA5E9',
  '#EC4899',
  '#F97316',
  '#8B5CF6',
  '#14B8A6',
  '#E11D48',
  '#D97706',
  '#6366F1',
  '#10B981',
];

export function formatRank(rank: Rank): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function formatRankVi(rank: Rank): string {
  if (rank === 14) return 'Át';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function formatSuitSymbol(suit: Suit): string {
  switch (suit) {
    case 'S': return '♠';
    case 'H': return '♥';
    case 'D': return '♦';
    case 'C': return '♣';
  }
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

export function formatChips(amount: number): string {
  return Math.max(0, Math.floor(amount)).toLocaleString('vi-VN');
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${rank}${suit}`, rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function encodeScore(category: number, tiebreakers: number[]): number {
  let score = category;
  for (let i = 0; i < 5; i++) {
    score = score * 15 + (tiebreakers[i] ?? 0);
  }
  return score;
}

/** Exact 5-card Texas Hold'em evaluator */
function evaluateFiveCards(cards: Card[]): EvaluatedHand {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  let isStraight = false;
  let straightHigh = 0;
  const uniqueRanks = Array.from(new Set(ranks));
  if (uniqueRanks.length === 5) {
    if (ranks[0] - ranks[4] === 4) {
      isStraight = true;
      straightHigh = ranks[0];
    } else if (ranks[0] === 14 && ranks[1] === 5 && ranks[2] === 4 && ranks[3] === 3 && ranks[4] === 2) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  const counts = new Map<Rank, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  const bestCardIds = sorted.map((c) => c.id);

  if (isFlush && isStraight) {
    if (straightHigh === 14) {
      return {
        category: 9,
        score: encodeScore(9, [14]),
        categoryName: 'Sảnh Chúa',
        label: 'Sảnh Chúa (Royal Flush)',
        bestCardIds,
      };
    }
    return {
      category: 8,
      score: encodeScore(8, [straightHigh]),
      categoryName: 'Thùng Phá Sảnh',
      label: `Thùng Phá Sảnh cao ${formatRankVi(straightHigh as Rank)}`,
      bestCardIds,
    };
  }

  if (groups[0][1] === 4) {
    const quad = groups[0][0];
    const kicker = groups[1][0];
    return {
      category: 7,
      score: encodeScore(7, [quad, kicker]),
      categoryName: 'Tứ Quý',
      label: `Tứ Quý ${formatRankVi(quad)}`,
      bestCardIds,
    };
  }

  if (groups[0][1] === 3 && groups[1][1] === 2) {
    const trips = groups[0][0];
    const pair = groups[1][0];
    return {
      category: 6,
      score: encodeScore(6, [trips, pair]),
      categoryName: 'Cù Lũ',
      label: `Cù Lũ ${formatRankVi(trips)} & ${formatRankVi(pair)}`,
      bestCardIds,
    };
  }

  if (isFlush) {
    return {
      category: 5,
      score: encodeScore(5, ranks),
      categoryName: 'Thùng',
      label: `Thùng cao ${formatRankVi(ranks[0])}`,
      bestCardIds,
    };
  }

  if (isStraight) {
    return {
      category: 4,
      score: encodeScore(4, [straightHigh]),
      categoryName: 'Sảnh',
      label: `Sảnh cao ${formatRankVi(straightHigh as Rank)}`,
      bestCardIds,
    };
  }

  if (groups[0][1] === 3) {
    const trips = groups[0][0];
    const kickers = groups.slice(1).map((g) => g[0]);
    return {
      category: 3,
      score: encodeScore(3, [trips, ...kickers]),
      categoryName: 'Sám Cô',
      label: `Sám Cô ${formatRankVi(trips)}`,
      bestCardIds,
    };
  }

  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const highPair = groups[0][0];
    const lowPair = groups[1][0];
    const kicker = groups[2][0];
    return {
      category: 2,
      score: encodeScore(2, [highPair, lowPair, kicker]),
      categoryName: 'Hai Đôi',
      label: `Hai Đôi ${formatRankVi(highPair)} & ${formatRankVi(lowPair)}`,
      bestCardIds,
    };
  }

  if (groups[0][1] === 2) {
    const pair = groups[0][0];
    const kickers = groups.slice(1).map((g) => g[0]);
    return {
      category: 1,
      score: encodeScore(1, [pair, ...kickers]),
      categoryName: 'Một Đôi',
      label: `Đôi ${formatRankVi(pair)}`,
      bestCardIds,
    };
  }

  return {
    category: 0,
    score: encodeScore(0, ranks),
    categoryName: 'Mậu Thầu',
    label: `Mậu Thầu ${formatRankVi(ranks[0])}`,
    bestCardIds,
  };
}

/** Evaluates best 5-card Texas Hold'em hand out of 5 to 7 cards */
export function evaluateBestHand(cards: Card[]): EvaluatedHand | null {
  if (cards.length < 5) return null;
  if (cards.length === 5) return evaluateFiveCards(cards);

  let best: EvaluatedHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || candidate.score > best.score) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best;
}

/** Friendly pre-flop or post-flop live hand badge for seated player */
export function getHeroHandBadge(holeCards: Card[], communityCards: Card[]): string | null {
  if (holeCards.length < 2) return null;
  if (communityCards.length >= 3) {
    const best = evaluateBestHand([...holeCards, ...communityCards]);
    return best ? best.label : null;
  }
  const [c1, c2] = [...holeCards].sort((a, b) => b.rank - a.rank);
  if (c1.rank === c2.rank) {
    return `Đôi ${formatRankVi(c1.rank)}`;
  }
  const suited = c1.suit === c2.suit ? ' đồng chất' : '';
  return `Bài tẩy ${formatRank(c1.rank)}-${formatRank(c2.rank)}${suited}`;
}

export function createEmptySeat(seatIndex: number): PokerPlayer {
  return {
    seatIndex,
    uid: '',
    name: '',
    initials: '',
    avatarColor: SEAT_AVATAR_COLORS[seatIndex % SEAT_AVATAR_COLORS.length],
    chips: 0,
    holeCards: [],
    betThisStreet: 0,
    totalContribution: 0,
    folded: true,
    isAllIn: false,
    hasActedThisStreet: false,
    isSittingOut: true,
    lastActionLabel: null,
    lastActionKind: null,
    showdownHand: null,
    wonAmount: 0,
  };
}

/** Create a clean 10-seat real-player table with ZERO simulated bots */
export function createEmptyPokerTableState(
  smallBlind = SMALL_BLIND,
  bigBlind = BIG_BLIND
): PokerGameState {
  const players: PokerPlayer[] = Array.from({ length: 10 }, (_, idx) => createEmptySeat(idx));
  return {
    phase: 'WAITING',
    handNumber: 0,
    smallBlind,
    bigBlind,
    players,
    deck: [],
    communityCards: [],
    pot: 0,
    potSlices: [],
    dealerIndex: -1,
    sbIndex: -1,
    bbIndex: -1,
    activeSeatIndex: -1,
    currentBet: 0,
    minRaise: bigBlind,
    autoRunout: false,
    wonByFold: false,
    winners: [],
    winningCardIds: [],
    dealerMessage: `Blinds ${formatChips(smallBlind)}/${formatChips(bigBlind)} · Chạm ghế trống để ngồi.`,
    actionLog: [],
  };
}

function appendLog(log: string[], entry: string): string[] {
  const next = [entry, ...log];
  return next.slice(0, 14);
}

/** Seat a real authenticated player into an empty seat */
export function seatRealPlayer(
  state: PokerGameState,
  seatIndex: number,
  uid: string,
  name: string,
  buyInChips: number
): PokerGameState {
  if (seatIndex < 0 || seatIndex >= 10) return state;
  if (state.players.some((p) => p.uid === uid)) return state;
  if (state.players[seatIndex].uid !== '') return state;

  const cleanName = name.trim().slice(0, 40) || 'Người chơi';
  const handInProgress = state.phase !== 'WAITING' && state.phase !== 'SHOWDOWN';

  const players = state.players.map((p, idx) =>
    idx === seatIndex
      ? {
          ...createEmptySeat(seatIndex),
          uid,
          name: cleanName,
          initials: getPlayerInitials(cleanName),
          chips: Math.max(0, Math.floor(buyInChips)),
          folded: handInProgress,
          isSittingOut: handInProgress,
          lastActionLabel: handInProgress ? 'Chờ ván sau' : null,
        }
      : p
  );

  const readyCount = players.filter((p) => p.uid !== '' && p.chips >= state.bigBlind).length;

  return {
    ...state,
    players,
    dealerMessage:
      handInProgress
        ? `${cleanName} vào Ghế ${seatIndex + 1} (chờ ván sau).`
        : readyCount >= 2
          ? `${cleanName} vào bàn (${readyCount}/10) · Sẵn sàng chia bài.`
          : `${cleanName} vào Ghế ${seatIndex + 1} · Cần từ 2 người.`,
    actionLog: appendLog(
      state.actionLog,
      `${cleanName} ngồi Ghế ${seatIndex + 1} (${formatChips(buyInChips)})`
    ),
  };
}

/** Remove a real player from their seat and return remaining chips to their wallet */
export function unseatRealPlayer(
  state: PokerGameState,
  seatIndex: number
): { nextState: PokerGameState; refundedChips: number } {
  const seat = state.players[seatIndex];
  if (!seat || seat.uid === '') {
    return { nextState: state, refundedChips: 0 };
  }

  // If hand is active and player is still in hand, fold them first cleanly
  let working = state;
  if (
    working.phase !== 'WAITING' &&
    working.phase !== 'SHOWDOWN' &&
    !seat.folded &&
    working.activeSeatIndex === seatIndex
  ) {
    working = applyPlayerAction(working, seatIndex, 'fold');
  }

  const latestSeat = working.players[seatIndex];
  const refundedChips = latestSeat.chips;
  const leavingName = latestSeat.name;

  const players = working.players.map((p, idx) =>
    idx === seatIndex ? createEmptySeat(seatIndex) : p
  );

  const seatedCount = players.filter((p) => p.uid !== '').length;
  const nextPhase = seatedCount < 2 && working.phase === 'SHOWDOWN' ? 'WAITING' : working.phase;

  return {
    refundedChips,
    nextState: {
      ...working,
      phase: nextPhase,
      players,
      dealerMessage: `${leavingName} rời bàn (+${formatChips(refundedChips)} về ví).`,
      actionLog: appendLog(working.actionLog, `${leavingName} rời Ghế ${seatIndex + 1}`),
    },
  };
}

/** Add chips from player's Admin-funded wallet onto their seated stack */
export function topUpSeatedPlayer(
  state: PokerGameState,
  seatIndex: number,
  addChips: number
): PokerGameState {
  const seat = state.players[seatIndex];
  if (!seat || seat.uid === '' || addChips <= 0) return state;

  const players = state.players.map((p, idx) =>
    idx === seatIndex ? { ...p, chips: p.chips + Math.floor(addChips) } : p
  );

  return {
    ...state,
    players,
    dealerMessage: `${seat.name} thêm +${formatChips(addChips)} chip.`,
    actionLog: appendLog(state.actionLog, `${seat.name} +${formatChips(addChips)} chip`),
  };
}

function findNextSeat(
  players: PokerPlayer[],
  fromSeat: number,
  predicate: (p: PokerPlayer) => boolean
): number {
  const n = players.length;
  const start = fromSeat < 0 ? n - 1 : fromSeat;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (start + offset) % n;
    if (predicate(players[idx])) return idx;
  }
  return -1;
}

/** Calculate main pot & side pots accurately from players' totalContribution */
export function computePotSlices(players: PokerPlayer[]): PotSlice[] {
  const contributions = Array.from(
    new Set(players.filter((p) => p.totalContribution > 0).map((p) => p.totalContribution))
  ).sort((a, b) => a - b);

  if (contributions.length === 0) return [];

  const rawSlices: Array<{ amount: number; eligible: number[] }> = [];
  let prev = 0;

  for (const level of contributions) {
    let sliceAmount = 0;
    for (const p of players) {
      if (p.totalContribution > prev) {
        sliceAmount += Math.min(p.totalContribution, level) - prev;
      }
    }
    const eligible = players
      .filter((p) => p.uid !== '' && !p.folded && !p.isSittingOut && p.totalContribution >= level)
      .map((p) => p.seatIndex);

    if (sliceAmount > 0) {
      const last = rawSlices[rawSlices.length - 1];
      if (
        last &&
        last.eligible.length === eligible.length &&
        last.eligible.every((s, idx) => s === eligible[idx])
      ) {
        last.amount += sliceAmount;
      } else {
        rawSlices.push({ amount: sliceAmount, eligible });
      }
    }
    prev = level;
  }

  return rawSlices.map((s, idx) => ({
    name: idx === 0 ? 'Pot Chính' : `Pot Phụ ${idx}`,
    amount: s.amount,
    eligibleSeatIndices: s.eligible,
  }));
}

/** Start a brand new Texas Hold'em hand among occupied real players (min 2 players with chips > 0) */
export function startNewHand(
  prevState: PokerGameState,
  blinds?: { smallBlind: number; bigBlind: number }
): PokerGameState {
  const sb = blinds?.smallBlind ?? prevState.smallBlind ?? SMALL_BLIND;
  const bb = blinds?.bigBlind ?? prevState.bigBlind ?? BIG_BLIND;

  const players: PokerPlayer[] = prevState.players.map((p) => {
    const occupied = p.uid !== '';
    const canPlay = occupied && p.chips > 0;
    return {
      ...p,
      holeCards: [],
      betThisStreet: 0,
      totalContribution: 0,
      folded: !canPlay,
      isAllIn: false,
      hasActedThisStreet: false,
      isSittingOut: !canPlay,
      lastActionLabel: occupied && !canPlay ? 'Hết chip' : null,
      lastActionKind: null,
      showdownHand: null,
      wonAmount: 0,
    };
  });

  const activePlayers = players.filter((p) => !p.isSittingOut);
  if (activePlayers.length < 2) {
    return {
      ...prevState,
      smallBlind: sb,
      bigBlind: bb,
      minRaise: bb,
      players,
      phase: 'WAITING',
      communityCards: [],
      pot: 0,
      potSlices: [],
      activeSeatIndex: -1,
      dealerMessage: 'Cần từ 2 người có chip để chia bài.',
    };
  }

  const deck = createShuffledDeck();
  const handNumber = prevState.handNumber + 1;

  const dealerIndex = findNextSeat(players, prevState.dealerIndex, (p) => !p.isSittingOut);
  const isHeadsUp = activePlayers.length === 2;
  const sbIndex = isHeadsUp
    ? dealerIndex
    : findNextSeat(players, dealerIndex, (p) => !p.isSittingOut);
  const bbIndex = findNextSeat(players, sbIndex, (p) => !p.isSittingOut);

  // Deal 2 hole cards clockwise starting from SB
  for (let round = 0; round < 2; round++) {
    let seat = sbIndex;
    for (let i = 0; i < players.length; i++) {
      const p = players[seat];
      if (!p.isSittingOut) {
        const card = deck.pop()!;
        p.holeCards = [...p.holeCards, card];
      }
      seat = (seat + 1) % players.length;
    }
  }

  const postBlind = (seatIdx: number, amount: number, label: string) => {
    const p = players[seatIdx];
    const posted = Math.min(p.chips, amount);
    p.chips -= posted;
    p.betThisStreet += posted;
    p.totalContribution += posted;
    if (p.chips === 0) p.isAllIn = true;
    p.lastActionLabel = `${label} ${formatChips(posted)}`;
    p.lastActionKind = 'blind';
    return posted;
  };

  const sbPosted = postBlind(sbIndex, sb, 'SB');
  const bbPosted = postBlind(bbIndex, bb, 'BB');
  const pot = sbPosted + bbPosted;
  const currentBet = Math.max(sbPosted, bbPosted);

  const firstActor = findNextSeat(players, bbIndex, (p) => !p.folded && !p.isAllIn && p.chips > 0);
  const nonFoldedNotAllIn = players.filter((p) => !p.folded && !p.isAllIn);
  const needsCallAfterBlinds = nonFoldedNotAllIn.some((p) => p.betThisStreet < currentBet);
  const autoRunout =
    nonFoldedNotAllIn.length === 0 || (nonFoldedNotAllIn.length === 1 && !needsCallAfterBlinds);

  const dealerName = players[dealerIndex].name;
  const sbName = players[sbIndex].name;
  const bbName = players[bbIndex].name;

  return {
    phase: 'PREFLOP',
    handNumber,
    smallBlind: sb,
    bigBlind: bb,
    players,
    deck,
    communityCards: [],
    pot,
    potSlices: computePotSlices(players),
    dealerIndex,
    sbIndex,
    bbIndex,
    activeSeatIndex: autoRunout ? -1 : firstActor,
    currentBet,
    minRaise: bb,
    autoRunout,
    wonByFold: false,
    winners: [],
    winningCardIds: [],
    dealerMessage: `Ván #${handNumber} · SB ${sbName} (${formatChips(sbPosted)}) · BB ${bbName} (${formatChips(bbPosted)})`,
    actionLog: [
      `Ván #${handNumber}: D ${dealerName} · SB ${sbName} (${formatChips(sbPosted)}) · BB ${bbName} (${formatChips(bbPosted)})`,
    ],
  };
}

/** Legal actions for the currently active seat */
export function getLegalActions(state: PokerGameState): LegalActions {
  const empty: LegalActions = {
    canFold: false,
    canCheck: false,
    canCall: false,
    callAmount: 0,
    canRaise: false,
    minRaiseTo: 0,
    maxRaiseTo: 0,
    isBet: false,
  };

  if (state.activeSeatIndex < 0 || state.phase === 'WAITING' || state.phase === 'SHOWDOWN') {
    return empty;
  }

  const player = state.players[state.activeSeatIndex];
  if (!player || player.uid === '' || player.folded || player.isAllIn || player.chips <= 0) {
    return empty;
  }

  const toCall = Math.max(0, state.currentBet - player.betThisStreet);
  const canCheck = toCall === 0;
  const canCall = toCall > 0;
  const callAmount = Math.min(toCall, player.chips);

  const maxRaiseTo = player.betThisStreet + player.chips;
  const othersCanAct = state.players.some(
    (p) => p.seatIndex !== player.seatIndex && p.uid !== '' && !p.folded && !p.isAllIn && p.chips > 0
  );
  const canRaise = player.chips > toCall && othersCanAct;
  const minRaiseTarget =
    state.currentBet === 0 ? state.bigBlind : state.currentBet + state.minRaise;
  const minRaiseTo = Math.min(maxRaiseTo, minRaiseTarget);

  return {
    canFold: true,
    canCheck,
    canCall,
    callAmount,
    canRaise,
    minRaiseTo,
    maxRaiseTo,
    isBet: state.currentBet === 0,
  };
}

/** Resolve Showdown (both fold-win and multi-way / side-pot showdown) */
function resolveShowdown(state: PokerGameState, wonByFold: boolean): PokerGameState {
  const players = state.players.map((p) => ({ ...p }));
  const potSlices = computePotSlices(players);
  const winners: WinnerSummary[] = [];
  const winningCardSet = new Set<string>();

  if (wonByFold) {
    const survivor = players.find((p) => p.uid !== '' && !p.folded && !p.isSittingOut);
    if (survivor) {
      survivor.chips += state.pot;
      survivor.wonAmount += state.pot;
      winners.push({
        seatIndex: survivor.seatIndex,
        playerName: survivor.name,
        amount: state.pot,
        handLabel: 'Thắng do đối thủ bỏ bài',
        potName: 'Pot Chính',
      });
    }
    const winnerName = survivor ? survivor.name : 'Người thắng';
    return {
      ...state,
      phase: 'SHOWDOWN',
      players,
      potSlices,
      activeSeatIndex: -1,
      autoRunout: false,
      wonByFold: true,
      winners,
      winningCardIds: [],
      dealerMessage: `${winnerName} thắng ${formatChips(state.pot)} chip (đối thủ bỏ bài).`,
      actionLog: appendLog(
        state.actionLog,
        `🏆 ${winnerName} +${formatChips(state.pot)} chip (đối thủ bỏ bài)`
      ),
    };
  }

  for (const p of players) {
    if (p.uid !== '' && !p.folded && !p.isSittingOut && p.holeCards.length === 2) {
      p.showdownHand = evaluateBestHand([...p.holeCards, ...state.communityCards]);
    }
  }

  for (const slice of potSlices) {
    const eligiblePlayers = slice.eligibleSeatIndices
      .map((idx) => players[idx])
      .filter((p) => p && p.uid !== '' && !p.folded && p.showdownHand);

    if (eligiblePlayers.length === 0) continue;

    let bestScore = -1;
    for (const p of eligiblePlayers) {
      if (p.showdownHand!.score > bestScore) {
        bestScore = p.showdownHand!.score;
      }
    }

    const sliceWinners = eligiblePlayers.filter((p) => p.showdownHand!.score === bestScore);
    sliceWinners.sort((a, b) => {
      const distA = (a.seatIndex - state.dealerIndex - 1 + players.length) % players.length;
      const distB = (b.seatIndex - state.dealerIndex - 1 + players.length) % players.length;
      return distA - distB;
    });

    const baseShare = Math.floor(slice.amount / sliceWinners.length);
    let remainder = slice.amount - baseShare * sliceWinners.length;

    for (const w of sliceWinners) {
      const share = baseShare + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      w.chips += share;
      w.wonAmount += share;
      w.showdownHand!.bestCardIds.forEach((id) => winningCardSet.add(id));

      winners.push({
        seatIndex: w.seatIndex,
        playerName: w.name,
        amount: share,
        handLabel: w.showdownHand!.label,
        potName: slice.name,
      });
    }
  }

  const mainWinners = winners.filter((w) => w.potName === 'Pot Chính');
  const displayWinners = mainWinners.length > 0 ? mainWinners : winners;
  const summaryText =
    displayWinners.length === 1
      ? `${displayWinners[0].playerName} thắng ${formatChips(displayWinners[0].amount)} chip với ${displayWinners[0].handLabel}!`
      : displayWinners.length > 1
        ? `Chia Pot: ${displayWinners.map((w) => `${w.playerName} (+${formatChips(w.amount)})`).join(' & ')} với ${displayWinners[0].handLabel}!`
        : 'Ván bài kết thúc!';

  return {
    ...state,
    phase: 'SHOWDOWN',
    players,
    potSlices,
    activeSeatIndex: -1,
    autoRunout: false,
    wonByFold: false,
    winners,
    winningCardIds: Array.from(winningCardSet),
    dealerMessage: `Showdown · ${summaryText}`,
    actionLog: appendLog(state.actionLog, `🏆 ${summaryText}`),
  };
}

/** Advance from current street to the next community street or Showdown */
export function advanceStreet(state: PokerGameState): PokerGameState {
  const deck = [...state.deck];
  const communityCards = [...state.communityCards];
  let nextPhase: PokerPhase = state.phase;
  let dealMsg = '';

  if (state.phase === 'PREFLOP') {
    nextPhase = 'FLOP';
    deck.pop();
    communityCards.push(deck.pop()!, deck.pop()!, deck.pop()!);
    dealMsg = `Dealer lật Flop (${communityCards.map((c) => `${formatRank(c.rank)}${formatSuitSymbol(c.suit)}`).join(' ')})`;
  } else if (state.phase === 'FLOP') {
    nextPhase = 'TURN';
    deck.pop();
    const turnCard = deck.pop()!;
    communityCards.push(turnCard);
    dealMsg = `Dealer lật Turn (${formatRank(turnCard.rank)}${formatSuitSymbol(turnCard.suit)})`;
  } else if (state.phase === 'TURN') {
    nextPhase = 'RIVER';
    deck.pop();
    const riverCard = deck.pop()!;
    communityCards.push(riverCard);
    dealMsg = `Dealer lật River (${formatRank(riverCard.rank)}${formatSuitSymbol(riverCard.suit)})`;
  } else if (state.phase === 'RIVER') {
    return resolveShowdown(state, false);
  }

  const players = state.players.map((p) => ({
    ...p,
    betThisStreet: 0,
    hasActedThisStreet: false,
    lastActionLabel:
      p.uid === '' ? null : p.folded ? 'Bỏ bài' : p.isAllIn ? 'All-In' : null,
    lastActionKind:
      p.uid === '' ? null : p.folded ? ('fold' as const) : p.isAllIn ? ('allin' as const) : null,
  }));

  const playersWhoCanBet = players.filter((p) => p.uid !== '' && !p.folded && !p.isAllIn && p.chips > 0);
  const autoRunout = playersWhoCanBet.length <= 1;

  const firstActor = autoRunout
    ? -1
    : findNextSeat(players, state.dealerIndex, (p) => p.uid !== '' && !p.folded && !p.isAllIn && p.chips > 0);

  return {
    ...state,
    phase: nextPhase,
    deck,
    communityCards,
    players,
    currentBet: 0,
    minRaise: state.bigBlind,
    activeSeatIndex: firstActor,
    autoRunout,
    dealerMessage: autoRunout ? `${dealMsg} · All-In, mở bài...` : dealMsg,
    actionLog: appendLog(state.actionLog, dealMsg),
  };
}

/** Apply a seated player's betting action and transition turn / street / showdown */
export function applyPlayerAction(
  state: PokerGameState,
  seatIndex: number,
  action: PlayerActionType,
  raiseToAmount?: number
): PokerGameState {
  if (state.activeSeatIndex !== seatIndex || state.phase === 'SHOWDOWN' || state.phase === 'WAITING') {
    return state;
  }

  const legal = getLegalActions(state);
  const players = state.players.map((p) => ({ ...p }));
  const actor = players[seatIndex];
  if (!actor || actor.uid === '') return state;

  let currentBet = state.currentBet;
  let minRaise = state.minRaise;
  let pot = state.pot;
  let logText = '';
  let dealerMsg = '';

  if (action === 'fold') {
    actor.folded = true;
    actor.hasActedThisStreet = true;
    actor.lastActionLabel = 'Bỏ bài';
    actor.lastActionKind = 'fold';
    logText = `${actor.name} bỏ bài (Fold)`;
    dealerMsg = `${actor.name} bỏ bài.`;
  } else if (action === 'check' && legal.canCheck) {
    actor.hasActedThisStreet = true;
    actor.lastActionLabel = 'Xem bài';
    actor.lastActionKind = 'check';
    logText = `${actor.name} xem bài (Check)`;
    dealerMsg = `${actor.name} xem bài.`;
  } else if (action === 'call' && legal.canCall) {
    const paid = Math.min(legal.callAmount, actor.chips);
    actor.chips -= paid;
    actor.betThisStreet += paid;
    actor.totalContribution += paid;
    pot += paid;
    actor.hasActedThisStreet = true;
    if (actor.chips === 0) {
      actor.isAllIn = true;
      actor.lastActionLabel = `All-In ${formatChips(actor.betThisStreet)}`;
      actor.lastActionKind = 'allin';
      logText = `${actor.name} theo All-In (${formatChips(paid)})`;
      dealerMsg = `${actor.name} theo All-In ${formatChips(paid)} chip!`;
    } else {
      actor.lastActionLabel = `Theo ${formatChips(paid)}`;
      actor.lastActionKind = 'call';
      logText = `${actor.name} theo ${formatChips(paid)} (Call)`;
      dealerMsg = `${actor.name} theo ${formatChips(paid)} chip.`;
    }
  } else if (action === 'raise' || action === 'allin') {
    const targetBet =
      action === 'allin'
        ? legal.maxRaiseTo
        : Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, Math.round(raiseToAmount ?? legal.minRaiseTo)));

    const deltaToPay = Math.max(0, targetBet - actor.betThisStreet);
    const paid = Math.min(deltaToPay, actor.chips);
    const prevCurrentBet = currentBet;

    actor.chips -= paid;
    actor.betThisStreet += paid;
    actor.totalContribution += paid;
    pot += paid;
    actor.hasActedThisStreet = true;

    const isAllIn = actor.chips === 0;
    if (isAllIn) actor.isAllIn = true;

    if (actor.betThisStreet > prevCurrentBet) {
      const raiseIncrease = actor.betThisStreet - prevCurrentBet;
      if (raiseIncrease >= minRaise) {
        minRaise = raiseIncrease;
      }
      currentBet = actor.betThisStreet;
      for (const other of players) {
        if (other.seatIndex !== seatIndex && other.uid !== '' && !other.folded && !other.isAllIn) {
          other.hasActedThisStreet = false;
        }
      }
    }

    if (isAllIn) {
      actor.lastActionLabel = `All-In ${formatChips(actor.betThisStreet)}`;
      actor.lastActionKind = 'allin';
      logText = `${actor.name} ALL-IN lên ${formatChips(actor.betThisStreet)}!`;
      dealerMsg = `${actor.name} đẩy ALL-IN ${formatChips(actor.betThisStreet)} chip!`;
    } else if (prevCurrentBet === 0) {
      actor.lastActionLabel = `Cược ${formatChips(actor.betThisStreet)}`;
      actor.lastActionKind = 'raise';
      logText = `${actor.name} cược ${formatChips(actor.betThisStreet)} (Bet)`;
      dealerMsg = `${actor.name} mở cược ${formatChips(actor.betThisStreet)} chip.`;
    } else {
      actor.lastActionLabel = `Tố ${formatChips(actor.betThisStreet)}`;
      actor.lastActionKind = 'raise';
      logText = `${actor.name} tố lên ${formatChips(actor.betThisStreet)} (Raise)`;
      dealerMsg = `${actor.name} tố lên ${formatChips(actor.betThisStreet)} chip.`;
    }
  } else {
    if (legal.canCheck) return applyPlayerAction(state, seatIndex, 'check');
    return applyPlayerAction(state, seatIndex, 'fold');
  }

  const nextState: PokerGameState = {
    ...state,
    players,
    pot,
    potSlices: computePotSlices(players),
    currentBet,
    minRaise,
    dealerMessage: dealerMsg,
    actionLog: appendLog(state.actionLog, logText),
  };

  const remaining = players.filter((p) => p.uid !== '' && !p.folded && !p.isSittingOut);
  if (remaining.length === 1) {
    return resolveShowdown(nextState, true);
  }

  const canActPlayers = players.filter((p) => p.uid !== '' && !p.folded && !p.isAllIn && p.chips > 0);
  const allMatchedAndActed = canActPlayers.every(
    (p) => p.hasActedThisStreet && p.betThisStreet === currentBet
  );
  const singlePlayerMatched =
    canActPlayers.length <= 1 && canActPlayers.every((p) => p.betThisStreet >= currentBet);

  if (allMatchedAndActed || singlePlayerMatched) {
    return advanceStreet(nextState);
  }

  const nextActor = findNextSeat(
    players,
    seatIndex,
    (p) => p.uid !== '' && !p.folded && !p.isAllIn && p.chips > 0 && (!p.hasActedThisStreet || p.betThisStreet < currentBet)
  );

  if (nextActor === -1) {
    return advanceStreet(nextState);
  }

  return {
    ...nextState,
    activeSeatIndex: nextActor,
  };
}
