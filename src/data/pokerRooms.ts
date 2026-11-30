import dealerRubyUrl from '../assets/images/vip_cocktail_dealer_1795793170365.jpg';
import dealerEmeraldUrl from '../assets/images/poker_dealer_emerald_1795855960030.jpg';
import dealerObsidianUrl from '../assets/images/poker_dealer_obsidian_1795855960646.jpg';
import dealerGoldUrl from '../assets/images/poker_dealer_gold_1795855960108.jpg';
import dealerSapphireUrl from '../assets/images/poker_dealer_sapphire_1795855960768.jpg';

export type PokerRoomId = 'room_1' | 'room_2' | 'room_3' | 'room_4' | 'room_5';
export type PokerBlindTier = 'low' | 'medium' | 'high';

export interface PokerRoomConfig {
  id: PokerRoomId;
  roomCode: string;
  nameVi: string;
  tier: PokerBlindTier;
  tierLabelVi: string;
  taglineVi: string;
  dealerName: string;
  dealerStyleVi: string;
  dealerImageUrl: string;
  maxPlayers: number;
  smallBlind: number;
  bigBlind: number;
  minBuyIn: number;
  defaultBuyIn: number;
  accentHex: string;
  glowRgba: string;
  feltGradient: string;
  railBorderHex: string;
}

export const POKER_ROOMS: PokerRoomConfig[] = [
  {
    id: 'room_1',
    roomCode: 'Phòng 01',
    nameVi: 'Ruby Hoàng Gia',
    tier: 'low',
    tierLabelVi: 'Thấp',
    taglineVi: 'Cược thấp · Nhập môn',
    dealerName: 'Dealer Linh Chi',
    dealerStyleVi: 'Sảnh Đỏ Ruby',
    dealerImageUrl: dealerRubyUrl,
    maxPlayers: 10,
    smallBlind: 100,
    bigBlind: 200,
    minBuyIn: 2000,
    defaultBuyIn: 10000,
    accentHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.38)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #16653E 0%, #0F5132 52%, #093520 100%)',
    railBorderHex: '#432018',
  },
  {
    id: 'room_2',
    roomCode: 'Phòng 02',
    nameVi: 'Ngọc Lục Bảo',
    tier: 'low',
    tierLabelVi: 'Thấp',
    taglineVi: 'Cược thấp · Giao lưu',
    dealerName: 'Dealer Ngọc Hân',
    dealerStyleVi: 'Sảnh Monte Carlo',
    dealerImageUrl: dealerEmeraldUrl,
    maxPlayers: 10,
    smallBlind: 250,
    bigBlind: 500,
    minBuyIn: 5000,
    defaultBuyIn: 25000,
    accentHex: '#10B981',
    glowRgba: 'rgba(16, 185, 129, 0.36)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #0F6B4E 0%, #0A4D38 54%, #062D21 100%)',
    railBorderHex: '#352216',
  },
  {
    id: 'room_3',
    roomCode: 'Phòng 03',
    nameVi: 'Kim Cương Đen',
    tier: 'medium',
    tierLabelVi: 'Vừa',
    taglineVi: 'Cược vừa · Cân bằng',
    dealerName: 'Dealer Minh Thư',
    dealerStyleVi: 'Phòng Private',
    dealerImageUrl: dealerObsidianUrl,
    maxPlayers: 10,
    smallBlind: 500,
    bigBlind: 1000,
    minBuyIn: 10000,
    defaultBuyIn: 50000,
    accentHex: '#F59E0B',
    glowRgba: 'rgba(245, 158, 11, 0.38)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #1D443D 0%, #112D28 54%, #081A17 100%)',
    railBorderHex: '#2C1E1B',
  },
  {
    id: 'room_4',
    roomCode: 'Phòng 04',
    nameVi: 'Hoàng Kim VIP',
    tier: 'medium',
    tierLabelVi: 'Vừa',
    taglineVi: 'Cược vừa · Sôi động',
    dealerName: 'Dealer Bảo Ngọc',
    dealerStyleVi: 'Đại Sảnh Ánh Kim',
    dealerImageUrl: dealerGoldUrl,
    maxPlayers: 10,
    smallBlind: 1000,
    bigBlind: 2000,
    minBuyIn: 20000,
    defaultBuyIn: 100000,
    accentHex: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.4)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #17613E 0%, #0D442B 54%, #08291A 100%)',
    railBorderHex: '#462815',
  },
  {
    id: 'room_5',
    roomCode: 'Phòng 05',
    nameVi: 'Sapphire Đại Dương',
    tier: 'high',
    tierLabelVi: 'Cao',
    taglineVi: 'Cược cao · Đỉnh cao',
    dealerName: 'Dealer Khánh Vy',
    dealerStyleVi: 'Penthouse Macau',
    dealerImageUrl: dealerSapphireUrl,
    maxPlayers: 10,
    smallBlind: 2500,
    bigBlind: 5000,
    minBuyIn: 50000,
    defaultBuyIn: 250000,
    accentHex: '#38BDF8',
    glowRgba: 'rgba(56, 189, 248, 0.36)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #124A5E 0%, #0B3342 54%, #061D26 100%)',
    railBorderHex: '#2A1F24',
  },
];

export function getPokerRoomById(id: PokerRoomId): PokerRoomConfig {
  return POKER_ROOMS.find((r) => r.id === id) ?? POKER_ROOMS[0];
}
