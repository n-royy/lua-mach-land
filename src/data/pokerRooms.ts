import dealerRubyUrl from '../assets/images/vip_cocktail_dealer_1795793170365.jpg';
import dealerEmeraldUrl from '../assets/images/poker_dealer_emerald_1795855960030.jpg';
import dealerObsidianUrl from '../assets/images/poker_dealer_obsidian_1795855960646.jpg';
import dealerGoldUrl from '../assets/images/poker_dealer_gold_1795855960108.jpg';
import dealerSapphireUrl from '../assets/images/poker_dealer_sapphire_1795855960768.jpg';
import { ADMIN_STARTING_CHIPS, BIG_BLIND, SMALL_BLIND } from '../game/pokerEngine';

export type PokerRoomId = 'room_1' | 'room_2' | 'room_3' | 'room_4' | 'room_5';

export interface PokerRoomConfig {
  id: PokerRoomId;
  roomCode: string;
  nameVi: string;
  taglineVi: string;
  dealerName: string;
  dealerStyleVi: string;
  dealerImageUrl: string;
  maxPlayers: number;
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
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
    taglineVi: 'Sảnh VIP Đỏ Thẫm · Đèn chùm pha lê cổ điển',
    dealerName: 'Dealer Linh Chi',
    dealerStyleVi: 'Đầm dạ hội lụa đỏ Ruby quyến rũ',
    dealerImageUrl: dealerRubyUrl,
    maxPlayers: 10,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    startingChips: ADMIN_STARTING_CHIPS,
    accentHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.38)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #16653E 0%, #0F5132 52%, #093520 100%)',
    railBorderHex: '#432018',
  },
  {
    id: 'room_2',
    roomCode: 'Phòng 02',
    nameVi: 'Ngọc Lục Bảo',
    taglineVi: 'Bàn lụa xanh Monte Carlo · Không gian sang trọng',
    dealerName: 'Dealer Ngọc Hân',
    dealerStyleVi: 'Đầm cúp ngực lụa xanh Ngọc Lục Bảo',
    dealerImageUrl: dealerEmeraldUrl,
    maxPlayers: 10,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    startingChips: ADMIN_STARTING_CHIPS,
    accentHex: '#10B981',
    glowRgba: 'rgba(16, 185, 129, 0.36)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #0F6B4E 0%, #0A4D38 54%, #062D21 100%)',
    railBorderHex: '#352216',
  },
  {
    id: 'room_3',
    roomCode: 'Phòng 03',
    nameVi: 'Kim Cương Đen',
    taglineVi: 'Phòng Private Ánh Nến · Đẳng cấp quý phái',
    dealerName: 'Dealer Minh Thư',
    dealerStyleVi: 'Đầm nhung đen viền ánh kim huyền bí',
    dealerImageUrl: dealerObsidianUrl,
    maxPlayers: 10,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    startingChips: ADMIN_STARTING_CHIPS,
    accentHex: '#F59E0B',
    glowRgba: 'rgba(245, 158, 11, 0.38)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #1D443D 0%, #112D28 54%, #081A17 100%)',
    railBorderHex: '#2C1E1B',
  },
  {
    id: 'room_4',
    roomCode: 'Phòng 04',
    nameVi: 'Hoàng Kim VIP',
    taglineVi: 'Đại Sảnh Ánh Kim · Không khí sôi động cuốn hút',
    dealerName: 'Dealer Bảo Ngọc',
    dealerStyleVi: 'Đầm trễ vai ánh vàng Champagne lấp lánh',
    dealerImageUrl: dealerGoldUrl,
    maxPlayers: 10,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    startingChips: ADMIN_STARTING_CHIPS,
    accentHex: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.4)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #17613E 0%, #0D442B 54%, #08291A 100%)',
    railBorderHex: '#462815',
  },
  {
    id: 'room_5',
    roomCode: 'Phòng 05',
    nameVi: 'Sapphire Đại Dương',
    taglineVi: 'Penthouse Đêm Macau · Tầm nhìn phồn hoa',
    dealerName: 'Dealer Khánh Vy',
    dealerStyleVi: 'Đầm cổ yếm Satin xanh Sapphire kiêu sa',
    dealerImageUrl: dealerSapphireUrl,
    maxPlayers: 10,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    startingChips: ADMIN_STARTING_CHIPS,
    accentHex: '#38BDF8',
    glowRgba: 'rgba(56, 189, 248, 0.36)',
    feltGradient: 'radial-gradient(ellipse at 50% 45%, #124A5E 0%, #0B3342 54%, #061D26 100%)',
    railBorderHex: '#2A1F24',
  },
];

export function getPokerRoomById(id: PokerRoomId): PokerRoomConfig {
  return POKER_ROOMS.find((r) => r.id === id) ?? POKER_ROOMS[0];
}
