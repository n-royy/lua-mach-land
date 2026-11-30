export interface TopUpPackage {
  id: string;
  code: string;
  nameVi: string;
  taglineVi: string;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  priceVnd: number;
  priceLabel: string;
  badge?: string;
  featured?: boolean;
}

export interface BeerVoucherOption {
  id: string;
  codePrefix: string;
  titleVi: string;
  subtitleVi: string;
  vndValue: number;
  costCoins: number;
  valueLabel: string;
  tierLabel: string;
  featured?: boolean;
}

export type CommemorativeMedalStyle =
  | 'gold_cup'
  | 'wheat_crest'
  | 'platinum_star'
  | 'candle_shield'
  | 'crown_laurel';

export interface CommemorativeAwardItem {
  id: string;
  title: string;
  eventName: string;
  seasonLabel: string;
  recipientName: string;
  description: string;
  medalStyle: CommemorativeMedalStyle;
  isDefault?: boolean;
}

export const CURRENCY_NAME_VI = 'Xu Lúa Mạch';
export const CURRENCY_SHORT_VI = 'Xu';

/**
 * Exact 1:1:1 transparent parity so players can convert effortlessly:
 *   1.000 VNĐ = 1.000 Xu Lúa Mạch = 1.000 Chip Poker = 1.000 VNĐ Voucher Bia
 */
export const VND_PER_COIN = 1;
export const POKER_CHIPS_PER_COIN = 1;

/** Small symbolic fee to light a prayer candle & post a 7-day intention (2.000 Xu = 2.000đ) */
export const CANDLE_INTENTION_COST = 2000;

/** Prayer intentions remain visible at Đài Đức Mẹ for 7 days before automatic deletion */
export const INTENTION_TTL_DAYS = 7;
export const INTENTION_TTL_MS = INTENTION_TTL_DAYS * 24 * 60 * 60 * 1000;

/** Daily Reward System: +100 Xu/ngày + special milestones at 10, 30, 100 days */
export const DAILY_REWARD_BASE_COINS = 100;

export interface DailyRewardMilestone {
  day: 10 | 30 | 100;
  bonusCoins: number;
  titleVi: string;
  badgeTitleVi: string;
  rewardSummaryVi: string;
}

export const DAILY_REWARD_MILESTONES: DailyRewardMilestone[] = [
  {
    day: 10,
    bonusCoins: 1000,
    titleVi: 'Mốc 10 ngày',
    badgeTitleVi: 'Người Đồng Hành',
    rewardSummaryVi: '+1.000 Xu & Huy hiệu Đồng Hành',
  },
  {
    day: 30,
    bonusCoins: 5000,
    titleVi: 'Mốc 30 ngày',
    badgeTitleVi: 'Hiệp Sĩ Lúa Mạch',
    rewardSummaryVi: '+5.000 Xu & Huy hiệu Hiệp Sĩ',
  },
  {
    day: 100,
    bonusCoins: 20000,
    titleVi: 'Mốc 100 ngày',
    badgeTitleVi: 'Huyền Thoại Lúa Mạch',
    rewardSummaryVi: '+20.000 Xu & Huy hiệu Huyền Thoại',
  },
];

export function getMilestoneForDay(day: number): DailyRewardMilestone | null {
  return DAILY_REWARD_MILESTONES.find((m) => m.day === day) ?? null;
}

export function getDailyRewardCoinsForDay(day: number): number {
  const milestone = getMilestoneForDay(day);
  return DAILY_REWARD_BASE_COINS + (milestone ? milestone.bonusCoins : 0);
}

/** Returns current calendar date string YYYY-MM-DD in Vietnam time (UTC+7) */
export function getVietnamDateKey(now = new Date()): string {
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(vnMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Returns previous calendar date string YYYY-MM-DD in Vietnam time (UTC+7) */
export function getVietnamYesterdayKey(now = new Date()): string {
  const prevMs = now.getTime() + 7 * 60 * 60 * 1000 - 24 * 60 * 60 * 1000;
  const d = new Date(prevMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ADMIN_CONTACT_EMAIL = 'nhatnam18496@gmail.com';
export const ADMIN_CONTACT_NAME = 'Quản trị viên Lúa Mạch Land';

export const TOP_UP_PACKAGES: TopUpPackage[] = [
  {
    id: 'pkg_10k',
    code: 'LM10K',
    nameVi: 'Gói 10.000 Xu',
    taglineVi: '10.000 chip · Voucher 10k',
    baseCoins: 10000,
    bonusCoins: 0,
    totalCoins: 10000,
    priceVnd: 10000,
    priceLabel: '10.000đ',
    badge: '1:1',
  },
  {
    id: 'pkg_50k',
    code: 'LM50K',
    nameVi: 'Gói 50.000 Xu',
    taglineVi: '50.000 chip · Voucher 50k',
    baseCoins: 50000,
    bonusCoins: 0,
    totalCoins: 50000,
    priceVnd: 50000,
    priceLabel: '50.000đ',
  },
  {
    id: 'pkg_100k',
    code: 'LM100K',
    nameVi: 'Gói 100.000 Xu',
    taglineVi: '100.000 chip · Voucher 100k',
    baseCoins: 100000,
    bonusCoins: 0,
    totalCoins: 100000,
    priceVnd: 100000,
    priceLabel: '100.000đ',
    badge: 'Phổ biến',
    featured: true,
  },
  {
    id: 'pkg_200k',
    code: 'LM200K',
    nameVi: 'Gói 200.000 Xu',
    taglineVi: '200.000 chip · Voucher 200k',
    baseCoins: 200000,
    bonusCoins: 0,
    totalCoins: 200000,
    priceVnd: 200000,
    priceLabel: '200.000đ',
  },
  {
    id: 'pkg_500k',
    code: 'LM500K',
    nameVi: 'Gói 500.000 Xu',
    taglineVi: '500.000 chip · Voucher 500k',
    baseCoins: 500000,
    bonusCoins: 0,
    totalCoins: 500000,
    priceVnd: 500000,
    priceLabel: '500.000đ',
    badge: 'Hội nhóm',
  },
  {
    id: 'pkg_1m',
    code: 'LM1M',
    nameVi: 'Gói 1.000.000 Xu',
    taglineVi: '1.000.000 chip · Voucher 1M',
    baseCoins: 1000000,
    bonusCoins: 0,
    totalCoins: 1000000,
    priceVnd: 1000000,
    priceLabel: '1.000.000đ',
    badge: 'VIP',
  },
];

export const CHIP_EXCHANGE_PRESETS: Array<{ coins: number; label: string }> = [
  { coins: 10000, label: '10.000' },
  { coins: 50000, label: '50.000' },
  { coins: 100000, label: '100.000' },
  { coins: 200000, label: '200.000' },
];

export const BEER_VOUCHERS: BeerVoucherOption[] = [
  {
    id: 'voucher_beer_10k',
    codePrefix: 'BIA10K',
    titleVi: 'Voucher Bia 10.000đ',
    subtitleVi: 'Giảm 10.000đ bia Lúa Mạch',
    vndValue: 10000,
    costCoins: 10000,
    valueLabel: '10.000 VNĐ',
    tierLabel: 'Khởi vị',
  },
  {
    id: 'voucher_beer_50k',
    codePrefix: 'BIA50K',
    titleVi: 'Voucher Bia 50.000đ',
    subtitleVi: 'Combo bia thủ công ướp lạnh',
    vndValue: 50000,
    costCoins: 50000,
    valueLabel: '50.000 VNĐ',
    tierLabel: 'Thư giãn',
  },
  {
    id: 'voucher_beer_100k',
    codePrefix: 'BIA100K',
    titleVi: 'Voucher Bia 100.000đ',
    subtitleVi: 'Tháp bia giao lưu',
    vndValue: 100000,
    costCoins: 100000,
    valueLabel: '100.000 VNĐ',
    tierLabel: 'Phổ biến',
    featured: true,
  },
  {
    id: 'voucher_beer_200k',
    codePrefix: 'BIA200K',
    titleVi: 'Voucher Bia 200.000đ',
    subtitleVi: 'Bàn bia nhóm bạn',
    vndValue: 200000,
    costCoins: 200000,
    valueLabel: '200.000 VNĐ',
    tierLabel: 'Giao lưu',
  },
  {
    id: 'voucher_beer_500k',
    codePrefix: 'BIA500K',
    titleVi: 'Voucher Bia 500.000đ',
    subtitleVi: 'Tiệc bia cho hội nhóm',
    vndValue: 500000,
    costCoins: 500000,
    valueLabel: '500.000 VNĐ',
    tierLabel: 'Đại tiệc',
  },
  {
    id: 'voucher_beer_1m',
    codePrefix: 'BIA1M',
    titleVi: 'Voucher Bia 1.000.000đ',
    subtitleVi: 'Voucher bia sự kiện VIP',
    vndValue: 1000000,
    costCoins: 1000000,
    valueLabel: '1.000.000 VNĐ',
    tierLabel: 'VIP',
  },
];

export const DEFAULT_COMMEMORATIVE_AWARDS: CommemorativeAwardItem[] = [
  {
    id: 'award_opening_s1',
    title: 'Kỷ Niệm Chương Khai Mở',
    eventName: 'Khai Trương Lúa Mạch Land',
    seasonLabel: 'Mùa 1 · 2026',
    recipientName: 'Thành Viên Sáng Lập',
    description: 'Vinh danh những thành viên đầu tiên của Lúa Mạch Land.',
    medalStyle: 'wheat_crest',
    isDefault: true,
  },
  {
    id: 'award_poker_champ_s1',
    title: 'Cúp Vàng Poker Lúa Mạch',
    eventName: 'Giải Texas Hold’em',
    seasonLabel: 'Mùa 1 · 2026',
    recipientName: 'Vô Địch Chung Kết',
    description: 'Nhà vô địch giải đấu Poker cộng đồng mùa 1.',
    medalStyle: 'gold_cup',
    isDefault: true,
  },
  {
    id: 'award_candle_vigil',
    title: 'Huy Hiệu Đêm Ánh Nến',
    eventName: 'Đêm Cầu Nguyện Đài Đức Mẹ',
    seasonLabel: 'Mùa Vọng · 2026',
    recipientName: 'Cộng Đoàn Hiệp Thông',
    description: 'Dấu ấn đêm thắp nến cầu nguyện bình an.',
    medalStyle: 'candle_shield',
    isDefault: true,
  },
  {
    id: 'award_harvest_fest',
    title: 'Huy Chương Mùa Vàng',
    eventName: 'Lễ Hội Giao Lưu Lúa Mạch',
    seasonLabel: 'Thường Niên · 2026',
    recipientName: 'Hội Nhóm Tiêu Biểu',
    description: 'Tri ân tinh thần gắn kết tại Khu Lúa Mạch.',
    medalStyle: 'crown_laurel',
    isDefault: true,
  },
  {
    id: 'award_patron_star',
    title: 'Ngôi Sao Bạch Kim',
    eventName: 'Vinh Danh Thành Viên',
    seasonLabel: 'Danh Dự · 2026',
    recipientName: 'Thành Viên Tâm Huyết',
    description: 'Ghi nhận đóng góp xây dựng cộng đồng Lúa Mạch Land.',
    medalStyle: 'platinum_star',
    isDefault: true,
  },
];

export function getTopUpPackageById(id?: string | null): TopUpPackage | null {
  if (!id) return null;
  return TOP_UP_PACKAGES.find((p) => p.id === id) ?? null;
}

export function getBeerVoucherById(id?: string | null): BeerVoucherOption | null {
  if (!id) return null;
  return BEER_VOUCHERS.find((v) => v.id === id) ?? null;
}

export function formatCoins(amount: number): string {
  return Math.max(0, Math.floor(amount)).toLocaleString('vi-VN');
}

export function formatVnd(amount: number): string {
  return `${Math.max(0, Math.floor(amount)).toLocaleString('vi-VN')} VNĐ`;
}

export function formatRelativeTimeVi(createdAtMs: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ngày trước`;
}

export function formatRemainingExpiryVi(createdAtMs: number, nowMs = Date.now()): string {
  const remainingMs = Math.max(0, createdAtMs + INTENTION_TTL_MS - nowMs);
  const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  if (remainingHours <= 1) return 'Sắp hết hạn (< 1 giờ)';
  if (remainingHours < 24) return `Còn ${remainingHours} giờ`;
  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  return `Còn ${remainingDays} ngày`;
}
