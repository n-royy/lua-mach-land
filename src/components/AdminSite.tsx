import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Beer,
  CalendarClock,
  Check,
  Coins,
  Eye,
  EyeOff,
  Flame,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogIn,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Spade,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Wallet,
  Wheat,
} from 'lucide-react';
import {
  CURRENCY_NAME_VI,
  CURRENCY_SHORT_VI,
  formatCoins,
  formatRelativeTimeVi,
  formatVnd,
  getTopUpPackageById,
  POKER_CHIPS_PER_COIN,
  TOP_UP_PACKAGES,
  type CommemorativeMedalStyle,
} from '../data/currency';
import {
  LIGHTING_MOODS,
  SACRED_CENTERPIECES,
  SANCTUARIES,
  TAIZE_CHANTS,
  type LightingMoodId,
  type SacredCenterpieceId,
  type SanctuaryConfig,
  type SanctuaryId,
} from '../data/prayers';
import type {
  CharacterDoc,
  CommemorativeAwardDoc,
  FirestoreIntentionDoc,
  GameWalletDoc,
  PokerWalletDoc,
  PrayerScheduleDoc,
  SanctuaryConfigFirestoreDoc,
  ScheduleStatus,
  UserProfileDoc,
  VoucherRedemptionDoc,
} from '../firebase/firestoreService';
import { ADMIN_STARTING_CHIPS } from '../game/pokerEngine';
import {
  formatScheduleDateVi,
  getScheduleAvailability,
  toLocalDateInputValue,
} from '../utils/scheduleTime';

type AdminSection = 'schedules' | 'sanctuaries' | 'currency' | 'luamach' | 'poker' | 'community';

interface AdminSiteProps {
  isAdmin: boolean;
  isAuthenticated: boolean;
  userProfile: UserProfileDoc | null;
  schedules: PrayerScheduleDoc[];
  resolvedSanctuaries: SanctuaryConfig[];
  savedSanctuaryDocs: Partial<Record<SanctuaryId, SanctuaryConfigFirestoreDoc>>;
  attendees: CharacterDoc[];
  intentions: FirestoreIntentionDoc[];
  gameWallets: GameWalletDoc[];
  pokerWallets: PokerWalletDoc[];
  voucherRedemptions: VoucherRedemptionDoc[];
  commemorativeAwards: CommemorativeAwardDoc[];
  onSwitchToUserSite: (previewSanctuaryId?: SanctuaryId) => void;
  onOpenAuth: () => void;
  onCreateSchedule: (
    data: Omit<PrayerScheduleDoc, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateScheduleStatus: (id: string, status: ScheduleStatus) => Promise<void>;
  onUpdateScheduleDateTime: (
    id: string,
    patch: { scheduledDate: string; startTime: string; endTime: string }
  ) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onSeedSampleSchedules: () => Promise<void>;
  onSaveSanctuaryConfig: (
    sanctuaryId: SanctuaryId,
    input: {
      name: string;
      nameEn: string;
      subtitle: string;
      subtitleEn: string;
      centerpieceId: SacredCenterpieceId;
      lightingMood: LightingMoodId;
    }
  ) => Promise<void>;
  onDeleteIntention: (intentionId: string) => Promise<void>;
  onAdminGrantGameCoins: (
    targetUid: string,
    characterName: string,
    amount: number,
    mode?: 'add' | 'set'
  ) => Promise<void>;
  onAdminGrantPokerChips: (
    targetUid: string,
    characterName: string,
    amount: number,
    mode?: 'add' | 'set'
  ) => Promise<void>;
  onAdminUpdateVoucherRedemption: (
    redemption: VoucherRedemptionDoc,
    nextStatus: 'delivered' | 'refunded',
    adminNote: string
  ) => Promise<void>;
  onCreateCommemorativeAward: (input: {
    title: string;
    eventName: string;
    seasonLabel: string;
    recipientName: string;
    description: string;
    medalStyle: CommemorativeMedalStyle;
  }) => Promise<void>;
  onDeleteCommemorativeAward: (awardId: string) => Promise<void>;
}

const STATUS_META: Record<ScheduleStatus, { label: string; color: string }> = {
  live: { label: 'Đang diễn ra', color: 'text-emerald-400' },
  scheduled: { label: 'Sắp tới', color: 'text-[#F59E0B]' },
  ended: { label: 'Đã kết thúc', color: 'text-[#F5F0E6]/45' },
};

const MEDAL_STYLE_OPTIONS: { id: CommemorativeMedalStyle; label: string }[] = [
  { id: 'gold_cup', label: 'Cúp Vàng Vô Địch' },
  { id: 'wheat_crest', label: 'Huy Hiệu Bông Lúa Mạch' },
  { id: 'platinum_star', label: 'Ngôi Sao Bạch Kim' },
  { id: 'candle_shield', label: 'Khiên Nến Ánh Sáng' },
  { id: 'crown_laurel', label: 'Vương Miện Nguyệt Quế' },
];

export function AdminSite({
  isAdmin,
  isAuthenticated,
  userProfile,
  schedules,
  resolvedSanctuaries,
  savedSanctuaryDocs,
  attendees,
  intentions,
  gameWallets,
  pokerWallets,
  voucherRedemptions,
  commemorativeAwards,
  onSwitchToUserSite,
  onOpenAuth,
  onCreateSchedule,
  onUpdateScheduleStatus,
  onUpdateScheduleDateTime,
  onDeleteSchedule,
  onSeedSampleSchedules,
  onSaveSanctuaryConfig,
  onDeleteIntention,
  onAdminGrantGameCoins,
  onAdminGrantPokerChips,
  onAdminUpdateVoucherRedemption,
  onCreateCommemorativeAward,
  onDeleteCommemorativeAward,
}: AdminSiteProps) {
  const [section, setSection] = useState<AdminSection>('sanctuaries');

  // --- Server-Verified Admin Password Gate State (Bearer token held strictly in memory) ---
  const [gateSource, setGateSource] = useState<'loading' | 'env' | 'claimed' | 'unclaimed'>('loading');
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [gateToken, setGateToken] = useState<string | null>(null);
  const [gatePassword, setGatePassword] = useState('');
  const [gateConfirmPassword, setGateConfirmPassword] = useState('');
  const [showGatePassword, setShowGatePassword] = useState(false);
  const [gateSubmitting, setGateSubmitting] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/admin-gate/status', {
          headers: gateToken ? { Authorization: `Bearer ${gateToken}` } : undefined,
        });
        if (!res.ok) throw new Error('status_failed');
        const data = (await res.json()) as {
          source?: 'env' | 'claimed' | 'unclaimed';
          unlocked?: boolean;
        };
        if (cancelled) return;
        setGateSource(data.source ?? 'env');
        setGateUnlocked(Boolean(data.unlocked));
      } catch {
        if (cancelled) return;
        setGateSource('env');
        setGateUnlocked(false);
      }
    };
    void checkStatus();
    return () => {
      cancelled = true;
    };
  }, [gateToken]);

  const handleGateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGateError(null);

    if (gateSource === 'unclaimed') {
      if (gatePassword.length < 6) {
        setGateError('Mật khẩu quản trị cần tối thiểu 6 ký tự.');
        return;
      }
      if (gatePassword !== gateConfirmPassword) {
        setGateError('Mật khẩu xác nhận không khớp.');
        return;
      }
      setGateSubmitting(true);
      try {
        const res = await fetch('/api/admin-gate/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: gatePassword }),
        });
        const data = (await res.json()) as {
          token?: string;
          source?: 'claimed' | 'env';
          unlocked?: boolean;
          error?: string;
        };
        if (!res.ok || !data.token) {
          setGateError(data.error || 'Không thể thiết lập mật khẩu. Vui lòng thử lại.');
          return;
        }
        setGateToken(data.token);
        setGateSource(data.source ?? 'claimed');
        setGateUnlocked(true);
        setGatePassword('');
        setGateConfirmPassword('');
      } catch {
        setGateError('Lỗi kết nối máy chủ xác thực. Vui lòng thử lại.');
      } finally {
        setGateSubmitting(false);
      }
      return;
    }

    if (!gatePassword) {
      setGateError('Vui lòng nhập mật khẩu quản trị.');
      return;
    }
    setGateSubmitting(true);
    try {
      const res = await fetch('/api/admin-gate/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: gatePassword }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: 'env' | 'claimed';
        unlocked?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setGateError(data.error || 'Mật khẩu quản trị không chính xác.');
        return;
      }
      setGateToken(data.token);
      setGateSource(data.source ?? 'env');
      setGateUnlocked(true);
      setGatePassword('');
    } catch {
      setGateError('Lỗi kết nối máy chủ xác thực. Vui lòng thử lại.');
    } finally {
      setGateSubmitting(false);
    }
  };

  const handleLockAdminGate = async () => {
    try {
      if (gateToken) {
        await fetch('/api/admin-gate/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${gateToken}` },
        });
      }
    } catch {
      // ignore network error on lock
    } finally {
      setGateToken(null);
      setGateUnlocked(false);
      setGatePassword('');
      setGateConfirmPassword('');
      setGateError(null);
    }
  };

  // --- Sanctuary & High-Res Centerpiece Editor State ---
  const [selectedSanctuaryId, setSelectedSanctuaryId] = useState<SanctuaryId>('taize');
  const [editName, setEditName] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editSubtitleEn, setEditSubtitleEn] = useState('');
  const [editCenterpieceId, setEditCenterpieceId] = useState<SacredCenterpieceId>('jesus_grace');
  const [editLightingMood, setEditLightingMood] = useState<LightingMoodId>('warm');
  const [savingSanctuary, setSavingSanctuary] = useState(false);

  // Sync editor form whenever selected sanctuary or Firestore config updates
  useEffect(() => {
    const base =
      resolvedSanctuaries.find((s) => s.id === selectedSanctuaryId) ?? SANCTUARIES[0];
    const cloud = savedSanctuaryDocs[selectedSanctuaryId];
    setEditName(cloud?.name ?? base.name);
    setEditNameEn(cloud?.nameEn ?? base.nameEn);
    setEditSubtitle(cloud?.subtitle ?? base.subtitle);
    setEditSubtitleEn(cloud?.subtitleEn ?? base.subtitleEn);
    setEditCenterpieceId(cloud?.centerpieceId ?? base.defaultCenterpieceId);
    setEditLightingMood(cloud?.lightingMood ?? base.defaultLightingMood);
  }, [selectedSanctuaryId, savedSanctuaryDocs, resolvedSanctuaries]);

  // --- Schedule Creation Form State ---
  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [schedSanctuaryId, setSchedSanctuaryId] = useState<SanctuaryId>('taize');
  const [chantId, setChantId] = useState(TAIZE_CHANTS[0].id);
  const [scheduledDate, setScheduledDate] = useState<string>(() => toLocalDateInputValue());
  const [startTime, setStartTime] = useState('20:00');
  const [endTime, setEndTime] = useState('20:45');
  const [daysLabel, setDaysLabel] = useState('Theo ngày đã đặt');
  const [hostNote, setHostNote] = useState('');
  const [status, setStatus] = useState<ScheduleStatus>('scheduled');
  const [creatingSched, setCreatingSched] = useState(false);

  // --- Universal Game Currency (Xu Lúa Mạch) Funding State ---
  const [customCoinInputs, setCustomCoinInputs] = useState<Record<string, string>>({});
  const [grantingCoinUid, setGrantingCoinUid] = useState<string | null>(null);
  const [manualCoinUid, setManualCoinUid] = useState('');
  const [manualCoinName, setManualCoinName] = useState('');
  const [manualCoinAmount, setManualCoinAmount] = useState('50000');

  // --- Khu Lúa Mạch: Beer Voucher & Commemorative Awards Management State ---
  const [voucherNotes, setVoucherNotes] = useState<Record<string, string>>({});
  const [updatingVoucherId, setUpdatingVoucherId] = useState<string | null>(null);
  const [awardTitle, setAwardTitle] = useState('');
  const [awardEvent, setAwardEvent] = useState('');
  const [awardSeason, setAwardSeason] = useState('Mùa Hè 2026');
  const [awardRecipient, setAwardRecipient] = useState('');
  const [awardStyle, setAwardStyle] = useState<CommemorativeMedalStyle>('gold_cup');
  const [awardDesc, setAwardDesc] = useState('');
  const [creatingAward, setCreatingAward] = useState(false);

  // --- Poker Chip Funding State ---
  const [customChipInputs, setCustomChipInputs] = useState<Record<string, string>>({});
  const [grantingUid, setGrantingUid] = useState<string | null>(null);
  const [manualUid, setManualUid] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualAmount, setManualAmount] = useState(String(ADMIN_STARTING_CHIPS));

  const pendingCoinRequestsCount = gameWallets.filter((w) => w.topUpRequestPending).length;
  const pendingVoucherCount = voucherRedemptions.filter((v) => v.status === 'pending').length;
  const pendingChipRequestsCount = pokerWallets.filter((w) => w.chipRequestPending).length;

  const selectedArtwork =
    SACRED_CENTERPIECES.find((c) => c.id === editCenterpieceId) ?? SACRED_CENTERPIECES[0];

  const handleSanctuarySave = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingSanctuary(true);
    try {
      await onSaveSanctuaryConfig(selectedSanctuaryId, {
        name: editName,
        nameEn: editNameEn,
        subtitle: editSubtitle,
        subtitleEn: editSubtitleEn,
        centerpieceId: editCenterpieceId,
        lightingMood: editLightingMood,
      });
    } finally {
      setSavingSanctuary(false);
    }
  };

  const handleScheduleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || title.trim().length < 2) return;
    setCreatingSched(true);
    try {
      await onCreateSchedule({
        title: title.trim(),
        titleEn: titleEn.trim().length >= 2 ? titleEn.trim() : title.trim(),
        sanctuaryId: schedSanctuaryId,
        chantId,
        scheduledDate: scheduledDate || toLocalDateInputValue(),
        startTime,
        endTime,
        daysLabel: daysLabel.trim() || `Ngày ${formatScheduleDateVi(scheduledDate)}`,
        hostNote: hostNote.trim(),
        status,
      });
      setTitle('');
      setTitleEn('');
      setHostNote('');
    } finally {
      setCreatingSched(false);
    }
  };

  const handleGrantChips = async (
    targetUid: string,
    characterName: string,
    amount: number,
    mode: 'add' | 'set' = 'add'
  ) => {
    if (!isAdmin || !targetUid.trim()) return;
    setGrantingUid(targetUid);
    try {
      await onAdminGrantPokerChips(targetUid.trim(), characterName.trim() || 'Người chơi', amount, mode);
    } finally {
      setGrantingUid(null);
    }
  };

  const handleGrantCoins = async (
    targetUid: string,
    characterName: string,
    amount: number,
    mode: 'add' | 'set' = 'add'
  ) => {
    if (!isAdmin || !targetUid.trim()) return;
    setGrantingCoinUid(targetUid);
    try {
      await onAdminGrantGameCoins(
        targetUid.trim(),
        characterName.trim() || 'Người chơi',
        amount,
        mode
      );
    } finally {
      setGrantingCoinUid(null);
    }
  };

  const handleManualCoinGrantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Math.floor(Number(manualCoinAmount) || 0));
    if (!manualCoinUid.trim() || amt <= 0) return;
    await handleGrantCoins(
      manualCoinUid.trim(),
      manualCoinName.trim() || 'Người chơi',
      amt,
      'add'
    );
    setManualCoinUid('');
    setManualCoinName('');
    setManualCoinAmount('50000');
  };

  const handleVoucherAction = async (
    redemption: VoucherRedemptionDoc,
    nextStatus: 'delivered' | 'refunded'
  ) => {
    if (!isAdmin) return;
    setUpdatingVoucherId(redemption.id);
    try {
      await onAdminUpdateVoucherRedemption(
        redemption,
        nextStatus,
        voucherNotes[redemption.id] ?? ''
      );
    } finally {
      setUpdatingVoucherId(null);
    }
  };

  const handleCreateAwardSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || awardTitle.trim().length < 2 || awardEvent.trim().length < 2) return;
    setCreatingAward(true);
    try {
      await onCreateCommemorativeAward({
        title: awardTitle.trim(),
        eventName: awardEvent.trim(),
        seasonLabel: awardSeason.trim() || 'Mùa 2026',
        recipientName: awardRecipient.trim() || 'Thành viên Lúa Mạch',
        description: awardDesc.trim() || 'Kỷ niệm chương vinh danh sự kiện tại Lúa Mạch Land.',
        medalStyle: awardStyle,
      });
      setAwardTitle('');
      setAwardEvent('');
      setAwardRecipient('');
      setAwardDesc('');
    } finally {
      setCreatingAward(false);
    }
  };

  const handleManualGrantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Math.floor(Number(manualAmount) || 0));
    if (!manualUid.trim() || amt <= 0) return;
    await handleGrantChips(manualUid.trim(), manualName.trim() || 'Người chơi', amt, 'add');
    setManualUid('');
    setManualName('');
    setManualAmount(String(ADMIN_STARTING_CHIPS));
  };

  // Step 1: Mandatory Server-Verified Password Gate before accessing Admin Site
  if (gateSource === 'loading') {
    return (
      <div className="h-full w-full overflow-y-auto bg-[#0D0B0A] text-[#F5F0E6] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#F5F0E6]/12 bg-[#14100E] p-6 sm:p-8 text-center space-y-3 my-auto">
          <Lock className="h-6 w-6 text-[#F59E0B] mx-auto" />
          <p className="font-serif text-xl text-[#F5F0E6]">Lúa Mạch Land · Cổng Quản Trị</p>
          <p className="text-xs text-[#F5F0E6]/55">Đang kiểm tra trạng thái bảo mật...</p>
        </div>
      </div>
    );
  }

  if (!gateUnlocked) {
    const isFirstRunSetup = gateSource === 'unclaimed';
    return (
      <div className="h-full w-full overflow-y-auto bg-[#0D0B0A] text-[#F5F0E6] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#F59E0B]/25 bg-[#14100E] p-6 sm:p-8 space-y-6 shadow-[0_24px_64px_rgba(0,0,0,0.72)] my-auto">
          <div className="flex items-center gap-2 text-xs text-[#F59E0B]">
            <KeyRound className="h-4 w-4" />
            <span>Cổng Quản Trị · Lúa Mạch Land</span>
          </div>

          <div className="space-y-2">
            <h1 className="font-serif text-3xl text-[#F5F0E6]">
              {isFirstRunSetup ? 'Thiết Lập Mật Khẩu Admin' : 'Nhập Mật Khẩu Quản Trị'}
            </h1>
            <p className="text-xs text-[#F5F0E6]/65 leading-relaxed">
              {isFirstRunSetup
                ? 'Lần đầu mở Cổng Quản Trị trên môi trường này. Hãy nhập mật khẩu bạn muốn sử dụng để khóa cổng Admin (hoặc cấu hình biến ADMIN_SITE_PASSCODE trong Settings → Secrets).'
                : 'Vui lòng nhập mật khẩu bảo vệ để truy cập trang quản trị Lúa Mạch Land.'}
            </p>
          </div>

          <form onSubmit={handleGateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-gate-password" className="block text-xs text-[#F5F0E6]/75">
                {isFirstRunSetup ? 'Mật khẩu quản trị mới' : 'Mật khẩu quản trị'}
              </label>
              <div className="relative">
                <input
                  id="admin-gate-password"
                  type={showGatePassword ? 'text' : 'password'}
                  autoFocus
                  autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                  required
                  minLength={isFirstRunSetup ? 6 : 1}
                  maxLength={128}
                  value={gatePassword}
                  onChange={(e) => setGatePassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full rounded-xl border border-[#F5F0E6]/16 bg-[#0D0B0A] pl-3.5 pr-10 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/65 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowGatePassword((v) => !v)}
                  aria-label={showGatePassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#F5F0E6]/50 hover:text-[#F5F0E6] cursor-pointer"
                >
                  {showGatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {isFirstRunSetup && (
              <div className="space-y-1.5">
                <label htmlFor="admin-gate-confirm" className="block text-xs text-[#F5F0E6]/75">
                  Xác nhận mật khẩu
                </label>
                <input
                  id="admin-gate-confirm"
                  type={showGatePassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={gateConfirmPassword}
                  onChange={(e) => setGateConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu..."
                  className="w-full rounded-xl border border-[#F5F0E6]/16 bg-[#0D0B0A] px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/65 focus:outline-none"
                />
              </div>
            )}

            {gateError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200">
                {gateError}
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                disabled={gateSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/22 px-4 py-2.5 text-xs font-medium text-[#F5F0E6] hover:bg-[#F59E0B]/32 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Lock className="h-4 w-4 text-[#F59E0B]" />
                <span>
                  {gateSubmitting
                    ? 'Đang xác thực...'
                    : isFirstRunSetup
                      ? 'Lưu Mật Khẩu & Vào Quản Trị'
                      : 'Mở Khóa Cổng Quản Trị'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSwitchToUserSite()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.04] px-4 py-2.5 text-xs text-[#F5F0E6]/80 hover:text-[#F5F0E6] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Quay lại Lúa Mạch Land</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Step 2: Firebase Admin account verification for Firestore admin mutations
  if (!isAdmin) {
    return (
      <div className="h-full w-full overflow-y-auto bg-[#0D0B0A] text-[#F5F0E6] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#F5F0E6]/12 bg-[#14100E] p-6 sm:p-8 space-y-6 my-auto">
          <div className="flex items-center gap-2 text-xs text-[#F59E0B]">
            <ShieldCheck className="h-4 w-4" />
            <span>Cổng Quản Trị · Lúa Mạch Land</span>
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-3xl text-[#F5F0E6]">
              Xác Nhận Tài Khoản Quản Trị Viên
            </h1>
            <p className="text-sm text-[#F5F0E6]/65 leading-relaxed">
              {isAuthenticated
                ? `Tài khoản ${userProfile?.email || ''} hiện có quyền thành viên. Vui lòng đăng nhập bằng tài khoản Quản trị viên để lưu thay đổi vào cơ sở dữ liệu.`
                : 'Mật khẩu cổng quản trị đã hợp lệ. Vui lòng đăng nhập bằng tài khoản Google Quản trị viên để thao tác dữ liệu.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/20 px-4 py-2.5 text-xs font-medium text-[#F5F0E6] hover:bg-[#F59E0B]/30 transition-colors cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-[#F59E0B]" />
                <span>Đăng nhập Quản trị</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLockAdminGate()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.04] px-3.5 py-2.5 text-xs text-[#F5F0E6]/75 hover:text-[#F5F0E6] transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Khóa lại</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchToUserSite()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.05] px-4 py-2.5 text-xs text-[#F5F0E6]/85 hover:text-[#F5F0E6] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại Lúa Mạch Land</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-[#0D0B0A] text-[#F5F0E6] flex flex-col lg:flex-row overflow-hidden">
      {/* Left Admin Sidebar (264px on desktop, compact top nav on mobile/tablet) */}
      <aside className="w-full lg:w-[264px] lg:h-full shrink-0 border-b lg:border-b-0 lg:border-r border-[#F5F0E6]/10 bg-[#110D0B] flex flex-col justify-between p-4 lg:p-5 lg:overflow-y-auto">
        <div className="space-y-3.5 lg:space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#F59E0B] shrink-0" />
                <span className="font-serif text-xl lg:text-2xl text-[#F5F0E6] tracking-wide truncate">
                  Lúa Mạch Land
                </span>
              </div>
              <p className="hidden sm:block text-xs text-[#F5F0E6]/50">
                Cổng quản trị không gian, lịch cầu nguyện & chip Poker
              </p>
            </div>

            {/* Mobile quick actions (Lock + Return to 3D) */}
            <div className="flex lg:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleLockAdminGate()}
                title="Khóa Cổng Quản Trị"
                aria-label="Khóa Cổng Quản Trị"
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onSwitchToUserSite(section === 'sanctuaries' ? selectedSanctuaryId : undefined)
                }
                className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-3 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 cursor-pointer whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Xem 3D</span>
              </button>
            </div>
          </div>

          <nav
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 -mx-1 px-1"
            aria-label="Menu quản trị"
          >
            <button
              type="button"
              onClick={() => setSection('sanctuaries')}
              className={`flex items-center gap-2 rounded-xl px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'sanctuaries'
                  ? 'bg-[#F59E0B]/18 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6] border border-transparent'
              }`}
            >
              <ImageIcon className="h-4 w-4 shrink-0" />
              <span>Địa Điểm & Tượng 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('schedules')}
              className={`flex items-center gap-2 rounded-xl px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'schedules'
                  ? 'bg-[#F59E0B]/18 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6] border border-transparent'
              }`}
            >
              <CalendarClock className="h-4 w-4 shrink-0" />
              <span>Lịch Giờ Cầu Nguyện</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('currency')}
              className={`flex items-center justify-between gap-2 rounded-xl px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'currency'
                  ? 'bg-[#F59E0B]/18 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <Wallet className="h-4 w-4 shrink-0" />
                <span>Nạp Xu Lúa Mạch</span>
              </span>
              {pendingCoinRequestsCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-rose-500/85 px-1.5 text-[10px] font-bold tabular-nums text-white">
                  {pendingCoinRequestsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection('luamach')}
              className={`flex items-center justify-between gap-2 rounded-xl px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'luamach'
                  ? 'bg-[#F59E0B]/18 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <Wheat className="h-4 w-4 shrink-0" />
                <span>Voucher &amp; Kỷ Niệm</span>
              </span>
              {pendingVoucherCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-rose-500/85 px-1.5 text-[10px] font-bold tabular-nums text-white">
                  {pendingVoucherCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection('poker')}
              className={`flex items-center justify-between gap-2 rounded-xl px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'poker'
                  ? 'bg-[#F59E0B]/18 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <Coins className="h-4 w-4 shrink-0" />
                <span>Chip Poker</span>
              </span>
              {pendingChipRequestsCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-rose-500/85 px-1.5 text-[10px] font-bold tabular-nums text-white">
                  {pendingChipRequestsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection('community')}
              className={`flex items-center gap-2 rounded-xl px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'community'
                  ? 'bg-[#F59E0B]/18 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'text-[#F5F0E6]/70 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6] border border-transparent'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>Cộng Đoàn & Ý Nguyện</span>
            </button>
          </nav>
        </div>

        {/* Bottom Admin Account Summary (Desktop) */}
        <div className="hidden lg:block pt-5 mt-6 border-t border-[#F5F0E6]/10 space-y-3">
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-[#F5F0E6] truncate">
              {userProfile?.displayName || 'Quản trị viên'}
            </p>
            <p className="text-[11px] text-[#F5F0E6]/50 truncate">{userProfile?.email}</p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void handleLockAdminGate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Khóa Cổng Quản Trị</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchToUserSite()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.04] px-3.5 py-2 text-xs text-[#F5F0E6]/85 hover:border-[#F59E0B]/45 hover:text-[#F5F0E6] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Mở Lúa Mạch Land</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Desktop Top Bar: Breadcrumb Left + 1 Primary Action Right */}
        <header className="hidden lg:flex shrink-0 items-center justify-between gap-4 border-b border-[#F5F0E6]/10 bg-[#0D0B0A]/95 px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs text-[#F5F0E6]/55 min-w-0 truncate">
            <span className="shrink-0">Lúa Mạch Land Admin</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#F5F0E6] font-medium truncate">
              {section === 'sanctuaries'
                ? 'Chỉnh Sửa Địa Điểm & Tượng Thờ'
                : section === 'schedules'
                  ? 'Quản Lý Giờ Cầu Nguyện'
                  : section === 'currency'
                    ? `Quản Lý Nạp ${CURRENCY_NAME_VI} (1:1 VNĐ)`
                    : section === 'luamach'
                      ? 'Khu Lúa Mạch · Voucher Bia & Kỷ Niệm Chương'
                      : section === 'poker'
                        ? 'Quản Lý Chip Poker (1 Xu = 1 Chip = 1 VNĐ)'
                        : 'Cộng Đoàn & Ý Nguyện'}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              onSwitchToUserSite(section === 'sanctuaries' ? selectedSanctuaryId : undefined)
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-4 py-2 text-xs font-medium text-[#F5F0E6] hover:bg-[#F59E0B]/28 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Eye className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span>Xem Site Người Dùng 3D</span>
          </button>
        </header>

        {/* Scrollable Content Body */}
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl w-full mx-auto space-y-6 sm:space-y-8 pb-12">
            {/* Quick KPI Strip (Tabular Numerals, Clean Hairline Separation) */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pb-5 border-b border-[#F5F0E6]/10">
              <div className="min-w-0">
                <p className="text-xs text-[#F5F0E6]/52 truncate">Địa điểm 3D</p>
                <p className="font-serif text-2xl sm:text-3xl tabular-nums text-[#F5F0E6] mt-1">
                  {resolvedSanctuaries.length}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#F5F0E6]/52 truncate">Khung giờ cầu nguyện</p>
                <p className="font-serif text-2xl sm:text-3xl tabular-nums text-[#F5F0E6] mt-1">
                  {schedules.length}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#F5F0E6]/52 truncate">Nhân vật tham dự</p>
                <p className="font-serif text-2xl sm:text-3xl tabular-nums text-[#F59E0B] mt-1">
                  {attendees.length}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#F5F0E6]/52 truncate">Lời cầu nguyện thắp nến</p>
                <p className="font-serif text-2xl sm:text-3xl tabular-nums text-[#F5F0E6] mt-1">
                  {intentions.length}
                </p>
              </div>
            </div>

          {/* =================================================================== */}
          {/* TAB 1: SANCTUARY & HIGH-RESOLUTION STATUE / TAIZÉ ARTWORK EDITOR    */}
          {/* =================================================================== */}
          {section === 'sanctuaries' && (
            <section className="space-y-6">
              <div className="space-y-1">
                <h1 className="font-serif text-3xl text-[#F5F0E6]">
                  Chỉnh Sửa Địa Điểm & Thay Tượng Thờ Độ Phân Giải Cao
                </h1>
                <p className="text-sm text-[#F5F0E6]/62">
                  Chọn địa điểm 3D và thay đổi giữa Tượng Chúa Giêsu, Tượng Đức Mẹ Ban Ơn, Thánh Tâm Chúa hoặc các ảnh thánh Taizé sắc nét. Thay đổi sẽ đồng bộ ngay lập tức sang Site Người Dùng.
                </p>
              </div>

              {/* Sanctuary Selector Tabs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {resolvedSanctuaries.map((s) => {
                  const active = s.id === selectedSanctuaryId;
                  const cid =
                    savedSanctuaryDocs[s.id]?.centerpieceId ?? s.defaultCenterpieceId;
                  const art =
                    SACRED_CENTERPIECES.find((c) => c.id === cid) ?? SACRED_CENTERPIECES[0];
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSanctuaryId(s.id)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#F59E0B]/60 bg-[#F59E0B]/14 text-[#F5F0E6]'
                          : 'border-[#F5F0E6]/10 bg-[#14100E] text-[#F5F0E6]/75 hover:border-[#F5F0E6]/25'
                      }`}
                    >
                      <img
                        src={art.imageUrl}
                        alt={art.nameVi}
                        referrerPolicy="no-referrer"
                        className="h-12 w-9 rounded-md object-cover object-top shrink-0 border border-[#F5F0E6]/15"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{s.shortName}</p>
                        <p className="text-[11px] text-[#F5F0E6]/52 truncate">{art.categoryVi}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Editor Split: Live High-Res Statue Preview + Form */}
              <form
                onSubmit={handleSanctuarySave}
                className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-8 pt-2"
              >
                {/* Left 5 cols: Crisp High-Res Statue / Icon Preview */}
                <div className="xl:col-span-5 space-y-3">
                  <div className="relative aspect-[3/4] w-full max-w-sm mx-auto xl:max-w-none overflow-hidden rounded-2xl border border-[#F59E0B]/35 bg-[#090706]">
                    <img
                      src={selectedArtwork.imageUrl}
                      alt={selectedArtwork.nameVi}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D0B0A]/95 via-[#0D0B0A]/55 to-transparent p-5">
                      <p className="text-[11px] text-[#F59E0B]">
                        {selectedArtwork.categoryVi} · {selectedArtwork.categoryEn}
                      </p>
                      <p className="font-serif text-xl text-[#F5F0E6] mt-0.5">
                        {selectedArtwork.nameVi}
                      </p>
                      <p className="text-xs text-[#F5F0E6]/68 mt-1 leading-relaxed">
                        {selectedArtwork.descriptionVi}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right 7 cols: Centerpiece Gallery Picker + Sanctuary Metadata */}
                <div className="xl:col-span-7 space-y-6 min-w-0">
                  {/* High-Res Sacred Centerpiece Gallery Picker */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-medium text-[#F5F0E6]/85">
                      Chọn Tượng Thờ hoặc Ảnh Thánh Taizé (Độ phân giải cao, rõ mặt)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {SACRED_CENTERPIECES.map((art) => {
                        const selected = art.id === editCenterpieceId;
                        return (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => setEditCenterpieceId(art.id)}
                            className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                              selected
                                ? 'border-[#F59E0B] bg-[#F59E0B]/14 ring-1 ring-[#F59E0B]/40'
                                : 'border-[#F5F0E6]/12 bg-[#14100E] hover:border-[#F5F0E6]/30'
                            }`}
                          >
                            <div className="aspect-[4/3] w-full overflow-hidden bg-[#090706]">
                              <img
                                src={art.imageUrl}
                                alt={art.nameVi}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                            <div className="p-2.5 space-y-0.5">
                              <p className="text-[10px] text-[#F59E0B]">{art.categoryVi}</p>
                              <p className="text-xs font-medium text-[#F5F0E6] leading-snug line-clamp-2">
                                {art.nameVi}
                              </p>
                            </div>
                            {selected && (
                              <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F59E0B] text-[#0D0B0A]">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Lighting Mood Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#F5F0E6]/85">
                      Ánh sáng & Không khí Thánh Đường / Lighting Mood
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LIGHTING_MOODS.map((m) => {
                        const active = editLightingMood === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setEditLightingMood(m.id)}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer ${
                              active
                                ? 'border-[#F59E0B] bg-[#F59E0B]/16 text-[#F5F0E6]'
                                : 'border-[#F5F0E6]/12 bg-[#14100E] text-[#F5F0E6]/72 hover:border-[#F5F0E6]/28'
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full shrink-0"
                              style={{ backgroundColor: m.swatchHex }}
                            />
                            <span className="truncate">{m.labelVi}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sanctuary Editable Bilingual Titles & Subtitles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                        Tên địa điểm (Tiếng Việt)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#14100E] px-3.5 py-2.5 text-sm text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                        Sanctuary Name (English)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={editNameEn}
                        onChange={(e) => setEditNameEn(e.target.value)}
                        className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#14100E] px-3.5 py-2.5 text-sm text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                        Mô tả không gian (Tiếng Việt)
                      </label>
                      <textarea
                        rows={2}
                        required
                        minLength={2}
                        maxLength={180}
                        value={editSubtitle}
                        onChange={(e) => setEditSubtitle(e.target.value)}
                        className="w-full resize-none rounded-xl border border-[#F5F0E6]/14 bg-[#14100E] px-3.5 py-2 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                        Description (English)
                      </label>
                      <textarea
                        rows={2}
                        required
                        minLength={2}
                        maxLength={180}
                        value={editSubtitleEn}
                        onChange={(e) => setEditSubtitleEn(e.target.value)}
                        className="w-full resize-none rounded-xl border border-[#F5F0E6]/14 bg-[#14100E] px-3.5 py-2 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={savingSanctuary}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/22 px-5 py-2.5 text-xs font-medium text-[#F5F0E6] hover:bg-[#F59E0B]/32 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Save className="h-4 w-4 text-[#F59E0B]" />
                      <span>
                        {savingSanctuary ? 'Đang lưu...' : 'Lưu & Áp Dụng Ngay Vào 3D'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSwitchToUserSite(selectedSanctuaryId)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.04] px-4 py-2.5 text-xs text-[#F5F0E6]/85 hover:text-[#F5F0E6] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Xem địa điểm này trong 3D</span>
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}

          {/* =================================================================== */}
          {/* TAB 2: PRAYER SCHEDULES MANAGEMENT                                  */}
          {/* =================================================================== */}
          {section === 'schedules' && (
            <section className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="font-serif text-3xl text-[#F5F0E6]">
                    Quản Lý Khung Giờ Cầu Nguyện
                  </h1>
                  <p className="text-sm text-[#F5F0E6]/62">
                    Tạo mới, thay đổi trạng thái hoặc xóa các giờ cầu nguyện gắn với từng địa điểm 3D và thánh ca.
                  </p>
                </div>

                {schedules.length === 0 && (
                  <button
                    type="button"
                    onClick={() => void onSeedSampleSchedules()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-4 py-2.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Khởi tạo 4 khung giờ mẫu</span>
                  </button>
                )}
              </div>

              {/* Create New Schedule Form */}
              <form
                onSubmit={handleScheduleCreate}
                className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-6 space-y-4"
              >
                <h2 className="font-serif text-xl text-[#F5F0E6]">
                  Tạo Khung Giờ Cầu Nguyện Mới
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                      Tiêu đề (Tiếng Việt)
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Giờ Kinh Tối · Bình An Trong Chúa"
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                      Title (English)
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      placeholder="e.g. Evening Prayer · Peace in Christ"
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">Địa điểm 3D</label>
                    <select
                      value={schedSanctuaryId}
                      onChange={(e) => setSchedSanctuaryId(e.target.value as SanctuaryId)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2.5 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    >
                      {resolvedSanctuaries.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">Thánh ca</label>
                    <select
                      value={chantId}
                      onChange={(e) => setChantId(e.target.value)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2.5 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    >
                      {TAIZE_CHANTS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.titleVi}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                      Ngày diễn ra
                    </label>
                    <input
                      type="date"
                      required
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2.5 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">Giờ bắt đầu</label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2.5 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">Giờ kết thúc</label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2.5 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#F5F0E6]/50">
                  Hệ thống tự động khóa nút “Tham dự” của người dùng nếu thời gian hiện tại chưa đến đúng Ngày và Giờ bắt đầu đã cài đặt.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">Lặp lại</label>
                    <input
                      type="text"
                      maxLength={60}
                      value={daysLabel}
                      onChange={(e) => setDaysLabel(e.target.value)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">Trạng thái</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ScheduleStatus)}
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2.5 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    >
                      <option value="live">Đang diễn ra (Live)</option>
                      <option value="scheduled">Sắp tới (Scheduled)</option>
                      <option value="ended">Đã kết thúc (Ended)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                      Lời nhắn cộng đoàn
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={hostNote}
                      onChange={(e) => setHostNote(e.target.value)}
                      placeholder="Ghi chú ngắn cho buổi cầu nguyện..."
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={creatingSched || title.trim().length < 2}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/22 px-5 py-2.5 text-xs font-medium text-[#F5F0E6] hover:bg-[#F59E0B]/32 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4 text-[#F59E0B]" />
                    <span>{creatingSched ? 'Đang lưu...' : 'Tạo Khung Giờ'}</span>
                  </button>
                </div>
              </form>

              {/* Schedule Data Table */}
              <div className="space-y-2.5">
                <h2 className="font-serif text-xl text-[#F5F0E6]">Danh Sách Khung Giờ Hiện Tại</h2>
                {schedules.length === 0 ? (
                  <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-8 text-center text-sm text-[#F5F0E6]/55">
                    Chưa có khung giờ nào trong cơ sở dữ liệu. Hãy tạo khung giờ mới ở trên hoặc nhấn “Khởi tạo 4 khung giờ mẫu”.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {schedules.map((s) => {
                      const sanc = resolvedSanctuaries.find((x) => x.id === s.sanctuaryId);
                      const meta = STATUS_META[s.status];
                      const availability = getScheduleAvailability(s);
                      const count = attendees.filter((a) => a.activeScheduleId === s.id).length;
                      const currentDateStr = s.scheduledDate || toLocalDateInputValue();
                      return (
                        <div
                          key={s.id}
                          className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 px-4 sm:px-5 py-4 hover:bg-[#F5F0E6]/[0.02]"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              <span className="tabular-nums font-medium text-[#FDE68A]">
                                {formatScheduleDateVi(s.scheduledDate)} · {s.startTime} – {s.endTime}
                              </span>
                              <span aria-hidden="true" className="text-[#F5F0E6]/25">
                                ·
                              </span>
                              <span className={availability.canJoin ? 'text-emerald-400' : meta.color}>
                                {availability.canJoin
                                  ? 'Đang mở tham dự'
                                  : availability.state === 'upcoming'
                                    ? 'Chưa tới giờ (đã khóa nút)'
                                    : 'Đã kết thúc'}
                              </span>
                              <span aria-hidden="true" className="text-[#F5F0E6]/25">
                                ·
                              </span>
                              <span className="text-[#F5F0E6]/62">{sanc?.name ?? s.sanctuaryId}</span>
                              <span aria-hidden="true" className="text-[#F5F0E6]/25">
                                ·
                              </span>
                              <span className="tabular-nums text-[#F5F0E6]/52">{count} tham dự</span>
                            </div>
                            <p className="font-serif text-lg text-[#F5F0E6] truncate">{s.title}</p>
                            {s.hostNote && (
                              <p className="text-xs text-[#F5F0E6]/55 truncate">{s.hostNote}</p>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                            <input
                              type="date"
                              aria-label="Đổi ngày diễn ra"
                              value={currentDateStr}
                              onChange={(e) => {
                                if (!e.target.value) return;
                                void onUpdateScheduleDateTime(s.id, {
                                  scheduledDate: e.target.value,
                                  startTime: s.startTime,
                                  endTime: s.endTime,
                                });
                              }}
                              className="col-span-2 sm:col-span-1 min-w-0 rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-2.5 py-2 sm:py-1.5 text-xs tabular-nums text-[#F5F0E6]"
                            />
                            <input
                              type="time"
                              aria-label="Đổi giờ bắt đầu"
                              value={s.startTime}
                              onChange={(e) => {
                                if (!e.target.value) return;
                                void onUpdateScheduleDateTime(s.id, {
                                  scheduledDate: currentDateStr,
                                  startTime: e.target.value,
                                  endTime: s.endTime,
                                });
                              }}
                              className="min-w-0 rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-2.5 py-2 sm:py-1.5 text-xs tabular-nums text-[#F5F0E6]"
                            />
                            <input
                              type="time"
                              aria-label="Đổi giờ kết thúc"
                              value={s.endTime}
                              onChange={(e) => {
                                if (!e.target.value) return;
                                void onUpdateScheduleDateTime(s.id, {
                                  scheduledDate: currentDateStr,
                                  startTime: s.startTime,
                                  endTime: e.target.value,
                                });
                              }}
                              className="min-w-0 rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-2.5 py-2 sm:py-1.5 text-xs tabular-nums text-[#F5F0E6]"
                            />
                            <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
                              <select
                                value={s.status}
                                onChange={(e) =>
                                  void onUpdateScheduleStatus(s.id, e.target.value as ScheduleStatus)
                                }
                                aria-label="Cập nhật trạng thái"
                                className="flex-1 sm:flex-none rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-2.5 py-2 sm:py-1.5 text-xs text-[#F5F0E6]"
                              >
                                <option value="live">Đang diễn ra</option>
                                <option value="scheduled">Sắp tới</option>
                                <option value="ended">Đã kết thúc</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => void onDeleteSchedule(s.id)}
                                title="Xóa khung giờ"
                                aria-label="Xóa khung giờ"
                                className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =================================================================== */}
          {/* TAB: UNIVERSAL GAME CURRENCY ("XU LÚA MẠCH") & PACKAGE APPROVALS     */}
          {/* =================================================================== */}
          {section === 'currency' && (
            <section className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#F59E0B]">
                    <Wallet className="h-3.5 w-3.5" />
                    <span>
                      Đồng Tiền Chung Ngang Giá 1:1 · 1 {CURRENCY_SHORT_VI} = {POKER_CHIPS_PER_COIN}{' '}
                      Chip Poker = 1 VNĐ Voucher Bia
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl text-[#F5F0E6]">
                    Quản Lý Nạp {CURRENCY_NAME_VI} &amp; Duyệt Gói
                  </h1>
                  <p className="text-sm text-[#F5F0E6]/62">
                    Mệnh giá quy đổi chuẩn 1:1 với VNĐ giúp người chơi tính toán cực dễ khi mua chip Poker hoặc đổi Voucher Bia tại Khu Lúa Mạch.
                  </p>
                </div>

                {userProfile?.uid && (
                  <button
                    type="button"
                    disabled={grantingCoinUid === userProfile.uid}
                    onClick={() =>
                      void handleGrantCoins(
                        userProfile.uid,
                        userProfile.displayName || 'Quản trị viên',
                        100000,
                        'add'
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-4 py-2.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Coins className="h-4 w-4" />
                    <span>+ Nạp 100.000 {CURRENCY_SHORT_VI} cho tôi</span>
                  </button>
                )}
              </div>

              {/* Manual Grant Coins Form by UID */}
              <form
                onSubmit={handleManualCoinGrantSubmit}
                className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg text-[#F5F0E6]">
                    Cộng {CURRENCY_NAME_VI} Nhanh Theo Mã Tài Khoản (UID)
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TOP_UP_PACKAGES.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setManualCoinAmount(String(pkg.totalCoins))}
                        className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] text-[#FDE68A] hover:bg-[#F59E0B]/20 cursor-pointer tabular-nums"
                      >
                        {pkg.code}: +{formatCoins(pkg.totalCoins)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={manualCoinUid}
                    onChange={(e) => setManualCoinUid(e.target.value)}
                    placeholder="Nhập UID người chơi..."
                    className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={manualCoinName}
                    onChange={(e) => setManualCoinName(e.target.value)}
                    placeholder="Tên hiển thị (tuỳ chọn)"
                    className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={100000000}
                    step={10}
                    required
                    value={manualCoinAmount}
                    onChange={(e) => setManualCoinAmount(e.target.value)}
                    className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(grantingCoinUid) || !manualCoinUid.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-xs font-medium text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Cộng {CURRENCY_SHORT_VI} Ngay</span>
                  </button>
                </div>
              </form>

              {/* Player Universal Currency Wallets List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-xl text-[#F5F0E6]">
                    Danh Sách Ví {CURRENCY_NAME_VI} ({gameWallets.length})
                  </h2>
                  {pendingCoinRequestsCount > 0 && (
                    <span className="text-xs font-medium text-rose-300">
                      {pendingCoinRequestsCount} yêu cầu nạp gói đang chờ duyệt
                    </span>
                  )}
                </div>

                {gameWallets.length === 0 ? (
                  <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-8 text-center text-sm text-[#F5F0E6]/55">
                    Chưa có ví {CURRENCY_NAME_VI} nào. Khi người chơi đăng nhập hoặc gửi yêu cầu nạp gói, tài khoản sẽ xuất hiện tại đây để Admin duyệt.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {gameWallets.map((w) => {
                      const reqPkg = getTopUpPackageById(w.pendingPackageId);
                      const customVal =
                        customCoinInputs[w.uid] ?? String(reqPkg?.totalCoins ?? 50000);
                      const isBusy = grantingCoinUid === w.uid;
                      return (
                        <div
                          key={w.uid}
                          className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 px-4 sm:px-5 py-4 ${
                            w.topUpRequestPending ? 'bg-[#F59E0B]/[0.07]' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-lg text-[#F5F0E6]">
                                {w.characterName}
                              </span>
                              {w.topUpRequestPending && (
                                <span className="rounded-md border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                                  {reqPkg
                                    ? `Yêu cầu ${reqPkg.nameVi} (+${formatCoins(reqPkg.totalCoins)} ${CURRENCY_SHORT_VI} · ${reqPkg.priceLabel})`
                                    : 'Đang xin nạp Xu'}
                                </span>
                              )}
                            </div>

                            {w.topUpRequestPending && w.pendingTopUpNote && (
                              <p className="text-xs text-[#FDE68A]/90">
                                Ghi chú người chơi: “{w.pendingTopUpNote}”
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#F5F0E6]/60">
                              <span className="tabular-nums text-[#FDE68A] font-medium">
                                Số dư: {formatCoins(w.coins)} {CURRENCY_SHORT_VI}
                              </span>
                              <span>·</span>
                              <span className="tabular-nums">
                                Tổng Admin đã nạp: {formatCoins(w.totalAdminTopUp || 0)}{' '}
                                {CURRENCY_SHORT_VI}
                              </span>
                              <span>·</span>
                              <span className="font-mono text-[10px] text-[#F5F0E6]/40">
                                UID: {w.uid}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {w.topUpRequestPending && reqPkg && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleGrantCoins(
                                    w.uid,
                                    w.characterName,
                                    reqPkg.totalCoins,
                                    'add'
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/24 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-45 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  Duyệt +{formatCoins(reqPkg.totalCoins)} {CURRENCY_SHORT_VI}
                                </span>
                              </button>
                            )}

                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={100000000}
                                step={10}
                                aria-label={`Số Xu nạp thêm cho ${w.characterName}`}
                                value={customVal}
                                onChange={(e) =>
                                  setCustomCoinInputs((prev) => ({
                                    ...prev,
                                    [w.uid]: e.target.value,
                                  }))
                                }
                                className="w-24 rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-2.5 py-2 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  const amt = Math.max(0, Math.floor(Number(customVal) || 0));
                                  if (amt > 0) {
                                    void handleGrantCoins(w.uid, w.characterName, amt, 'add');
                                  }
                                }}
                                className="rounded-lg border border-[#F59E0B]/45 bg-[#F59E0B]/16 px-2.5 py-2 text-xs text-[#FDE68A] hover:bg-[#F59E0B]/28 disabled:opacity-45 cursor-pointer"
                              >
                                + Nạp Xu
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleGrantCoins(w.uid, w.characterName, 0, 'set')
                              }
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-200 hover:bg-rose-500/20 disabled:opacity-45 cursor-pointer"
                            >
                              Về 0
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =================================================================== */}
          {/* TAB: KHU LÚA MẠCH — BEER VOUCHERS & COMMEMORATIVE EVENT AWARDS       */}
          {/* =================================================================== */}
          {section === 'luamach' && (
            <section className="space-y-8">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#F59E0B]">
                  <Wheat className="h-3.5 w-3.5" />
                  <span>Khu Lúa Mạch · Đối Diện Nhà Thờ</span>
                </div>
                <h1 className="font-serif text-3xl text-[#F5F0E6]">
                  Quản Lý Voucher Bia &amp; Kỷ Niệm Chương Sự Kiện
                </h1>
                <p className="text-sm text-[#F5F0E6]/62">
                  Duyệt giao các đơn đổi Voucher Bia (quy đổi ngang giá 1 Xu = 1 VNĐ) và thêm/xóa kỷ niệm chương sự kiện trưng bày trực tiếp tại Khu Lúa Mạch 3D.
                </p>
              </div>

              {/* Part 1: Beer Voucher Redemptions Management */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Beer className="h-4 w-4 text-[#F59E0B]" />
                    <h2 className="font-serif text-xl text-[#F5F0E6]">
                      Đơn Đổi Voucher Bia ({voucherRedemptions.length})
                    </h2>
                  </div>
                  {pendingVoucherCount > 0 && (
                    <span className="text-xs font-medium text-rose-300">
                      {pendingVoucherCount} voucher đang chờ Admin xác nhận trao
                    </span>
                  )}
                </div>

                {voucherRedemptions.length === 0 ? (
                  <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-8 text-center text-sm text-[#F5F0E6]/55">
                    Chưa có yêu cầu đổi Voucher Bia nào. Khi người chơi đổi Xu thành Voucher Bia tại Khu Lúa Mạch, đơn sẽ hiển thị tại đây.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {voucherRedemptions.map((v) => {
                      const isPending = v.status === 'pending';
                      const isDelivered = v.status === 'delivered';
                      const isBusy = updatingVoucherId === v.id;
                      return (
                        <div
                          key={v.id}
                          className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 px-4 sm:px-5 py-4 ${
                            isPending ? 'bg-[#F59E0B]/[0.07]' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-lg text-[#F5F0E6]">
                                {v.voucherTitle}
                              </span>
                              <span className="rounded-md border border-[#F59E0B]/40 bg-[#1C140C] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FDE68A]">
                                {v.voucherCode}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                  isDelivered
                                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                                    : isPending
                                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                                      : 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
                                }`}
                              >
                                {isDelivered
                                  ? 'Đã giao Voucher'
                                  : isPending
                                    ? 'Chờ xác nhận'
                                    : 'Đã hoàn Xu'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#F5F0E6]/65">
                              <span className="font-medium text-[#F5F0E6]">{v.characterName}</span>
                              <span>·</span>
                              <span className="tabular-nums text-[#FDE68A]">
                                {formatVnd(v.vndValue)} ({formatCoins(v.costCoins)} {CURRENCY_SHORT_VI})
                              </span>
                              <span>·</span>
                              <span>{formatRelativeTimeVi(v.createdAtMs)}</span>
                            </div>

                            {v.contactNote && (
                              <p className="text-xs text-[#FDE68A]/88">
                                Thông tin nhận từ người chơi: “{v.contactNote}”
                              </p>
                            )}
                            {v.adminNote && !isPending && (
                              <p className="text-xs text-emerald-200/80">
                                Ghi chú Admin: {v.adminNote}
                              </p>
                            )}
                          </div>

                          {isPending && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                              <input
                                type="text"
                                maxLength={140}
                                value={voucherNotes[v.id] ?? ''}
                                onChange={(e) =>
                                  setVoucherNotes((prev) => ({
                                    ...prev,
                                    [v.id]: e.target.value,
                                  }))
                                }
                                placeholder="Ghi chú giao voucher (tuỳ chọn)"
                                className="rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3 py-2 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none sm:w-52"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleVoucherAction(v, 'delivered')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/24 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Xác nhận đã giao</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleVoucherAction(v, 'refunded')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/14 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Hủy &amp; Hoàn Xu</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Part 2: Commemorative Event Awards Management */}
              <div className="space-y-4 pt-4 border-t border-[#F5F0E6]/10">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-[#F59E0B]" />
                  <h2 className="font-serif text-xl text-[#F5F0E6]">
                    Quản Lý Kỷ Niệm Chương Sự Kiện ({commemorativeAwards.length} bản tùy chỉnh)
                  </h2>
                </div>

                <form
                  onSubmit={handleCreateAwardSubmit}
                  className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-5 space-y-3.5"
                >
                  <p className="text-xs text-[#F5F0E6]/65">
                    Thêm kỷ niệm chương mới cho các giải đấu Poker, sự kiện lễ lớn hoặc vinh danh cộng đoàn — hiển thị ngay trong Khu Lúa Mạch 3D.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={awardTitle}
                      onChange={(e) => setAwardTitle(e.target.value)}
                      placeholder="Tên kỷ niệm chương (VD: Cúp Poker Mùa Thu)"
                      className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={awardEvent}
                      onChange={(e) => setAwardEvent(e.target.value)}
                      placeholder="Tên sự kiện (VD: Giải Giao Hữu Lúa Mạch)"
                      className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={40}
                      value={awardSeason}
                      onChange={(e) => setAwardSeason(e.target.value)}
                      placeholder="Mùa / Thời gian (VD: Mùa Hè 2026)"
                      className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={60}
                      value={awardRecipient}
                      onChange={(e) => setAwardRecipient(e.target.value)}
                      placeholder="Người / Tập thể nhận vinh danh"
                      className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                    <select
                      value={awardStyle}
                      onChange={(e) => setAwardStyle(e.target.value as CommemorativeMedalStyle)}
                      className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                    >
                      {MEDAL_STYLE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={220}
                      value={awardDesc}
                      onChange={(e) => setAwardDesc(e.target.value)}
                      placeholder="Mô tả ngắn ý nghĩa kỷ niệm chương..."
                      className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={creatingAward || awardTitle.trim().length < 2 || awardEvent.trim().length < 2}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/22 px-5 py-2.5 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/32 disabled:opacity-45 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{creatingAward ? 'Đang lưu...' : 'Đăng Kỷ Niệm Chương Mới'}</span>
                    </button>
                  </div>
                </form>

                {commemorativeAwards.length > 0 && (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {commemorativeAwards.map((awd) => (
                      <div
                        key={awd.id}
                        className="flex items-start justify-between gap-4 px-4 sm:px-5 py-3.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-serif text-base text-[#F5F0E6]">{awd.title}</span>
                            <span className="text-[11px] text-[#F59E0B]">{awd.seasonLabel}</span>
                          </div>
                          <p className="text-xs text-[#F5F0E6]/70">
                            {awd.eventName} · Vinh danh: <span className="text-[#FDE68A]">{awd.recipientName}</span>
                          </p>
                          <p className="text-xs text-[#F5F0E6]/52">{awd.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteCommemorativeAward(awd.id)}
                          title="Xóa kỷ niệm chương"
                          aria-label="Xóa kỷ niệm chương"
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =================================================================== */}
          {/* TAB 3: POKER CHIP WALLET MANAGEMENT (ADMIN-FUNDED 10,000 CHIPS)     */}
          {/* =================================================================== */}
          {section === 'poker' && (
            <section className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#F59E0B]">
                    <Spade className="h-3.5 w-3.5" />
                    <span>5 Phòng Poker · Thấp (100/200) · Vừa (500/1.000) · Cao (2.500/5.000)</span>
                  </div>
                  <h1 className="font-serif text-3xl text-[#F5F0E6]">Quản Lý Chip Poker</h1>
                  <p className="text-sm text-[#F5F0E6]/62">
                    Cấp hoặc điều chỉnh chip Poker trực tiếp cho người chơi.
                  </p>
                </div>

                {userProfile?.uid && (
                  <button
                    type="button"
                    disabled={grantingUid === userProfile.uid}
                    onClick={() =>
                      void handleGrantChips(
                        userProfile.uid,
                        userProfile.displayName || 'Quản trị viên',
                        ADMIN_STARTING_CHIPS,
                        'add'
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/18 px-4 py-2.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/28 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Coins className="h-4 w-4" />
                    <span>+ Nạp {ADMIN_STARTING_CHIPS.toLocaleString('vi-VN')} chip cho tôi</span>
                  </button>
                )}
              </div>

              {/* Manual Grant Form by UID */}
              <form
                onSubmit={handleManualGrantSubmit}
                className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-5 space-y-3.5"
              >
                <h2 className="font-serif text-lg text-[#F5F0E6]">
                  Nạp Chip Nhanh Theo Mã Tài Khoản (UID)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={manualUid}
                    onChange={(e) => setManualUid(e.target.value)}
                    placeholder="Nhập UID người chơi..."
                    className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Tên hiển thị (tuỳ chọn)"
                    className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/60 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={100}
                    max={10000000}
                    step={500}
                    required
                    value={manualAmount}
                    onChange={(e) => setManualAmount(e.target.value)}
                    className="rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A] px-3.5 py-2.5 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(grantingUid) || !manualUid.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-xs font-medium text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Cấp Chip Ngay</span>
                  </button>
                </div>
              </form>

              {/* Player Poker Wallets List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl text-[#F5F0E6]">
                    Danh Sách Ví Người Chơi ({pokerWallets.length})
                  </h2>
                  {pendingChipRequestsCount > 0 && (
                    <span className="text-xs font-medium text-rose-300">
                      {pendingChipRequestsCount} yêu cầu nạp chip đang chờ duyệt
                    </span>
                  )}
                </div>

                {pokerWallets.length === 0 ? (
                  <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-8 text-center text-sm text-[#F5F0E6]/55">
                    Chưa có người chơi nào mở phòng Poker. Khi người chơi vào phòng Poker và bấm “Gửi yêu cầu nạp 10.000 chip”, tài khoản sẽ hiện tại đây để bạn duyệt ngay.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {pokerWallets.map((w) => {
                      const customVal = customChipInputs[w.uid] ?? String(ADMIN_STARTING_CHIPS);
                      const isBusy = grantingUid === w.uid;
                      return (
                        <div
                          key={w.uid}
                          className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 px-4 sm:px-5 py-4 ${
                            w.chipRequestPending ? 'bg-[#F59E0B]/[0.06]' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-lg text-[#F5F0E6]">
                                {w.characterName}
                              </span>
                              {w.chipRequestPending && (
                                <span className="rounded-md border border-rose-400/45 bg-rose-500/18 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                                  Đang xin nạp chip
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#F5F0E6]/60">
                              <span className="tabular-nums text-[#FDE68A] font-medium">
                                Số dư: {w.chips.toLocaleString('vi-VN')} chip
                              </span>
                              <span>·</span>
                              <span className="tabular-nums">
                                Tổng Admin đã cấp: {(w.totalAdminGranted || 0).toLocaleString('vi-VN')}
                              </span>
                              <span>·</span>
                              <span className="font-mono text-[10px] text-[#F5F0E6]/40">
                                UID: {w.uid}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleGrantChips(
                                  w.uid,
                                  w.characterName,
                                  ADMIN_STARTING_CHIPS,
                                  'add'
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-medium text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-45 cursor-pointer"
                            >
                              <Coins className="h-3.5 w-3.5" />
                              <span>+{ADMIN_STARTING_CHIPS.toLocaleString('vi-VN')} khởi điểm</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={100}
                                max={10000000}
                                step={500}
                                aria-label={`Số chip nạp thêm cho ${w.characterName}`}
                                value={customVal}
                                onChange={(e) =>
                                  setCustomChipInputs((prev) => ({
                                    ...prev,
                                    [w.uid]: e.target.value,
                                  }))
                                }
                                className="w-24 rounded-lg border border-[#F5F0E6]/14 bg-[#0D0B0A] px-2.5 py-2 text-xs tabular-nums text-[#F5F0E6] focus:border-[#F59E0B]/60 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  const amt = Math.max(0, Math.floor(Number(customVal) || 0));
                                  if (amt > 0) {
                                    void handleGrantChips(w.uid, w.characterName, amt, 'add');
                                  }
                                }}
                                className="rounded-lg border border-[#F59E0B]/45 bg-[#F59E0B]/16 px-2.5 py-2 text-xs text-[#FDE68A] hover:bg-[#F59E0B]/28 disabled:opacity-45 cursor-pointer"
                              >
                                Nạp thêm
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleGrantChips(
                                  w.uid,
                                  w.characterName,
                                  ADMIN_STARTING_CHIPS,
                                  'set'
                                )
                              }
                              className="rounded-lg border border-[#F5F0E6]/15 bg-[#F5F0E6]/[0.05] px-2.5 py-2 text-xs text-[#F5F0E6]/80 hover:text-[#F5F0E6] disabled:opacity-45 cursor-pointer"
                            >
                              Đặt 10.000
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleGrantChips(w.uid, w.characterName, 0, 'set')
                              }
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-200 hover:bg-rose-500/20 disabled:opacity-45 cursor-pointer"
                            >
                              Về 0
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =================================================================== */}
          {/* TAB 3: COMMUNITY ATTENDEES & PRAYER INTENTIONS MODERATION           */}
          {/* =================================================================== */}
          {section === 'community' && (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <h2 className="font-serif text-2xl text-[#F5F0E6]">
                    Nhân Vật Đang Tham Dự ({attendees.length})
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/55 mt-0.5">
                    Danh sách tín hữu đang hiện diện trong không gian cầu nguyện chung.
                  </p>
                </div>

                {attendees.length === 0 ? (
                  <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-6 text-xs text-[#F5F0E6]/55">
                    Hiện chưa có nhân vật nào ở chế độ cầu nguyện cộng đoàn.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {attendees.map((char) => {
                      const sanc = resolvedSanctuaries.find((x) => x.id === char.sanctuaryId);
                      return (
                        <div
                          key={char.uid}
                          className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#F5F0E6] truncate">
                              {char.characterName}
                            </p>
                            <p className="text-[11px] text-[#F5F0E6]/55 truncate">
                              {sanc?.name ?? char.sanctuaryId} · {char.posture}
                            </p>
                          </div>
                          <span className="text-[11px] text-emerald-400 shrink-0">Đang cầu nguyện</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <h2 className="font-serif text-2xl text-[#F5F0E6]">
                    Ý Nguyện Thắp Nến ({intentions.length})
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/55 mt-0.5">
                    Quản trị viên có thể xem và gỡ bỏ những ý nguyện không phù hợp.
                  </p>
                </div>

                {intentions.length === 0 ? (
                  <div className="rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E] p-6 text-xs text-[#F5F0E6]/55">
                    Chưa có lời cầu nguyện mới nào được gửi lên cơ sở dữ liệu.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F0E6]/10 rounded-2xl border border-[#F5F0E6]/10 bg-[#14100E]">
                    {intentions.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 px-4 py-3.5 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-[#F59E0B]">
                            <Flame className="h-3 w-3 shrink-0" />
                            <span className="font-medium">{item.characterName}</span>
                          </div>
                          <p className="text-[#F5F0E6]/85 leading-relaxed">“{item.text}”</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteIntention(item.id)}
                          title="Gỡ ý nguyện"
                          aria-label="Gỡ ý nguyện"
                          className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
          </div>
        </main>
      </div>
    </div>
  );
}
