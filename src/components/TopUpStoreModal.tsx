import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Copy,
  Flame,
  Gamepad2,
  Mail,
  Send,
  ShieldCheck,
  Spade,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  ADMIN_CONTACT_EMAIL,
  ADMIN_CONTACT_NAME,
  CANDLE_INTENTION_COST,
  CHIP_EXCHANGE_PRESETS,
  CURRENCY_NAME_VI,
  CURRENCY_SHORT_VI,
  formatCoins,
  formatVnd,
  getTopUpPackageById,
  POKER_CHIPS_PER_COIN,
  TOP_UP_PACKAGES,
  type TopUpPackage,
} from '../data/currency';
import type { GameWalletDoc, PokerWalletDoc } from '../firebase/firestoreService';
import { formatChips } from '../game/pokerEngine';

export type StoreTab = 'packages' | 'exchange';

interface TopUpStoreModalProps {
  open: boolean;
  initialTab?: StoreTab;
  isSignedIn: boolean;
  userUid: string | null;
  characterName: string;
  gameWallet: GameWalletDoc | null;
  pokerWallet: PokerWalletDoc | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenLuaMachVouchers?: () => void;
  onRequestTopUpPackage: (packageId: string, note: string) => Promise<void>;
  onExchangeCoinsToPokerChips: (coinsToSpend: number) => Promise<void>;
  onExchangePokerChipsToCoins: (chipsToSpend: number) => Promise<void>;
}

export function TopUpStoreModal({
  open,
  initialTab = 'packages',
  isSignedIn,
  userUid,
  characterName,
  gameWallet,
  pokerWallet,
  onClose,
  onOpenAuth,
  onOpenLuaMachVouchers,
  onRequestTopUpPackage,
  onExchangeCoinsToPokerChips,
  onExchangePokerChipsToCoins,
}: TopUpStoreModalProps) {
  const [tab, setTab] = useState<StoreTab>(initialTab);
  const [selectedPkgId, setSelectedPkgId] = useState<string>('pkg_100k');
  const [contactNote, setContactNote] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [copiedField, setCopiedField] = useState<'email' | 'template' | 'uid' | null>(null);

  const [exchangeDirection, setExchangeDirection] = useState<'coins_to_chips' | 'chips_to_coins'>(
    'coins_to_chips'
  );
  const [exchangeCoinsInput, setExchangeCoinsInput] = useState('10000');
  const [exchanging, setExchanging] = useState(false);
  const [exchangeError, setExchangeError] = useState<string | null>(null);
  const [exchangeSuccess, setExchangeSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setExchangeError(null);
      setExchangeSuccess(null);
    }
  }, [open, initialTab]);

  const coins = gameWallet?.coins ?? 0;
  const pokerChips = pokerWallet?.chips ?? 0;
  const selectedPkg: TopUpPackage =
    TOP_UP_PACKAGES.find((p) => p.id === selectedPkgId) ?? TOP_UP_PACKAGES[2];
  const pendingPkg = getTopUpPackageById(gameWallet?.pendingPackageId);

  const contactMessageTemplate = userUid
    ? `Nạp ${CURRENCY_NAME_VI} · ${selectedPkg.nameVi} (${selectedPkg.code} - ${formatCoins(selectedPkg.totalCoins)} ${CURRENCY_SHORT_VI} / ${selectedPkg.priceLabel}) · Nhân vật: ${characterName} · UID: ${userUid}`
    : `Nạp ${CURRENCY_NAME_VI} · ${selectedPkg.nameVi} (${selectedPkg.code} - ${formatCoins(selectedPkg.totalCoins)} ${CURRENCY_SHORT_VI})`;

  const copyText = (value: string, field: 'email' | 'template' | 'uid') => {
    try {
      void navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSubmitPackageRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setSubmittingRequest(true);
    try {
      await onRequestTopUpPackage(selectedPkg.id, contactNote.trim());
      setContactNote('');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const parsedExchangeAmount = Math.max(0, Math.floor(Number(exchangeCoinsInput) || 0));
  const previewGainedAmount = parsedExchangeAmount * POKER_CHIPS_PER_COIN;

  const handleExchangeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setExchangeError(null);
    setExchangeSuccess(null);
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (parsedExchangeAmount <= 0) {
      setExchangeError('Nhập số lượng lớn hơn 0.');
      return;
    }

    if (exchangeDirection === 'coins_to_chips') {
      if (parsedExchangeAmount > coins) {
        setExchangeError(
          `Không đủ Xu (hiện có ${formatCoins(coins)} ${CURRENCY_SHORT_VI}).`
        );
        return;
      }
      setExchanging(true);
      try {
        await onExchangeCoinsToPokerChips(parsedExchangeAmount);
        setExchangeSuccess(
          `Đã đổi ${formatCoins(parsedExchangeAmount)} ${CURRENCY_SHORT_VI} → +${formatChips(previewGainedAmount)} chip.`
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        setExchangeError(
          msg === 'INSUFFICIENT_COINS'
            ? `Không đủ ${CURRENCY_NAME_VI}.`
            : msg || 'Không thể đổi chip. Thử lại.'
        );
      } finally {
        setExchanging(false);
      }
    } else {
      if (parsedExchangeAmount > pokerChips) {
        setExchangeError(
          `Không đủ chip (hiện có ${formatChips(pokerChips)} chip).`
        );
        return;
      }
      setExchanging(true);
      try {
        await onExchangePokerChipsToCoins(parsedExchangeAmount);
        setExchangeSuccess(
          `Đã rút ${formatChips(parsedExchangeAmount)} chip → +${formatCoins(parsedExchangeAmount)} ${CURRENCY_SHORT_VI}.`
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        setExchangeError(
          msg === 'INSUFFICIENT_CHIPS'
            ? 'Không đủ chip Poker.'
            : msg || 'Không thể rút chip. Thử lại.'
        );
      } finally {
        setExchanging(false);
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="topup-store-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090706]/82 p-2.5 sm:p-5"
        >
          <motion.div
            key="topup-store-panel"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="topup-store-title"
            className="relative flex flex-col w-full max-w-5xl max-h-[92dvh] overflow-hidden rounded-2xl border border-[#F59E0B]/30 bg-[#120E0C] text-[#F5F0E6] shadow-[0_28px_80px_rgba(0,0,0,0.8)]"
          >
            {/* Header Bar */}
            <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F0E6]/10 bg-[#16110E] px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0 pr-8 sm:pr-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 text-[#F59E0B] shrink-0">
                  <Coins className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="topup-store-title"
                    className="font-serif text-xl sm:text-2xl text-[#F5F0E6] leading-tight truncate"
                  >
                    Ví {CURRENCY_NAME_VI} &amp; Gói Nạp
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/62 mt-0.5 truncate">
                    1 Xu = 1 Chip = 1 VNĐ · Dùng cho Poker, thắp nến &amp; Voucher
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5">
                {/* Live Balance Summary */}
                <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#0D0A08] px-3 py-1.5 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 font-bold text-[#FDE68A]">
                    <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                    {formatCoins(coins)} {CURRENCY_SHORT_VI}
                  </span>
                  <span aria-hidden="true" className="text-[#F5F0E6]/25">|</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                    <Spade className="h-3.5 w-3.5" />
                    {formatChips(pokerChips)} chip
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng cửa hàng Xu"
                  className="absolute top-3.5 right-3.5 sm:static flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5F0E6]/12 bg-[#0D0A08]/80 text-[#F5F0E6]/65 hover:text-[#F5F0E6] hover:border-[#F5F0E6]/30 cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Sub-Navigation Tabs */}
            <div className="shrink-0 flex items-center gap-2 border-b border-[#F5F0E6]/10 bg-[#130F0D] px-4 sm:px-6 py-2.5">
              <button
                type="button"
                onClick={() => setTab('packages')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'packages'
                    ? 'border border-[#F59E0B]/60 bg-[#F59E0B]/20 text-[#FDE68A]'
                    : 'border border-transparent text-[#F5F0E6]/68 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6]'
                }`}
              >
                <Wallet className="h-4 w-4 text-[#F59E0B]" />
                <span>Gói Nạp Xu</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('exchange')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'exchange'
                    ? 'border border-emerald-400/55 bg-emerald-500/18 text-emerald-200'
                    : 'border border-transparent text-[#F5F0E6]/68 hover:bg-[#F5F0E6]/[0.05] hover:text-[#F5F0E6]'
                }`}
              >
                <ArrowLeftRight className="h-4 w-4 text-emerald-400" />
                <span>Đổi Xu ↔ Chip</span>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {tab === 'packages' ? (
                <div className="space-y-6">
                  {/* Pending request notification */}
                  {isSignedIn && gameWallet?.topUpRequestPending && (
                    <div className="rounded-2xl border border-[#F59E0B]/50 bg-[#F59E0B]/12 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#FDE68A]">
                          Đang chờ duyệt: {pendingPkg ? `${pendingPkg.nameVi} (${formatCoins(pendingPkg.totalCoins)} ${CURRENCY_SHORT_VI})` : CURRENCY_NAME_VI}
                        </p>
                        <p className="text-[#F5F0E6]/72">
                          Liên hệ Admin ({ADMIN_CONTACT_EMAIL}) kèm UID để nhận Xu.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#120E0C] px-2.5 py-1 text-[11px] font-medium text-[#FDE68A] shrink-0 self-start sm:self-center">
                        <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                        Chờ duyệt
                      </span>
                    </div>
                  )}

                  {/* Economy Overview Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#181310] px-3.5 py-2.5 flex items-center gap-2.5">
                      <Spade className="h-4 w-4 text-emerald-400 shrink-0" />
                      <div>
                        <p className="font-semibold text-[#F5F0E6]">Tỷ lệ 1:1</p>
                        <p className="text-[11px] text-[#F5F0E6]/58 tabular-nums">
                          1.000đ = 1.000 {CURRENCY_SHORT_VI} = 1.000 Chip
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#181310] px-3.5 py-2.5 flex items-center gap-2.5">
                      <Flame className="h-4 w-4 text-[#F59E0B] shrink-0" />
                      <div>
                        <p className="font-semibold text-[#F5F0E6]">Thắp nến</p>
                        <p className="text-[11px] text-[#F5F0E6]/58 tabular-nums">
                          {formatCoins(CANDLE_INTENTION_COST)} {CURRENCY_SHORT_VI} / lời nguyện (7 ngày)
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#181310] px-3.5 py-2.5 flex items-center gap-2.5">
                      <Gamepad2 className="h-4 w-4 text-sky-400 shrink-0" />
                      <div>
                        <p className="font-semibold text-[#F5F0E6]">Voucher Bia</p>
                        <p className="text-[11px] text-[#F5F0E6]/58">
                          10k – 1M VNĐ tại Khu Lúa Mạch
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Selectable Top-Up Packages Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif text-lg sm:text-xl text-[#F5F0E6]">
                        1. Chọn gói nạp
                      </h3>
                      <span className="text-[11px] text-[#F5F0E6]/55">
                        Nạp qua Admin
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {TOP_UP_PACKAGES.map((pkg) => {
                        const isSelected = pkg.id === selectedPkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => setSelectedPkgId(pkg.id)}
                            className={`relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#F59E0B] bg-[#F59E0B]/14 ring-1 ring-[#F59E0B]/50 shadow-[0_12px_32px_rgba(245,158,11,0.16)]'
                                : pkg.featured
                                  ? 'border-[#F59E0B]/38 bg-[#181310] hover:border-[#F59E0B]/70'
                                  : 'border-[#F5F0E6]/12 bg-[#16110F] hover:border-[#F5F0E6]/28'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-mono text-[#F5F0E6]/52">
                                  Mã: {pkg.code}
                                </span>
                                {pkg.badge && (
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                      pkg.featured
                                        ? 'bg-[#F59E0B] text-[#0D0A08]'
                                        : 'border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FDE68A]'
                                    }`}
                                  >
                                    {pkg.badge}
                                  </span>
                                )}
                              </div>

                              <p className="mt-2 font-serif text-lg text-[#F5F0E6] leading-snug">
                                {pkg.nameVi}
                              </p>

                              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                                <span className="text-2xl font-bold text-[#FDE68A]">
                                  {formatCoins(pkg.totalCoins)} {CURRENCY_SHORT_VI}
                                </span>
                                {pkg.bonusCoins > 0 && (
                                  <span className="text-[11px] font-medium text-emerald-300">
                                    (gồm +{formatCoins(pkg.bonusCoins)} thưởng)
                                  </span>
                                )}
                              </div>

                              <p className="mt-1.5 text-xs text-[#F5F0E6]/62 leading-relaxed">
                                {pkg.taglineVi}
                              </p>
                            </div>

                            <div className="mt-4 pt-3 border-t border-[#F5F0E6]/10 flex items-center justify-between gap-2">
                              <span className="text-sm font-bold tabular-nums text-[#F5F0E6]">
                                {pkg.priceLabel}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-medium ${
                                  isSelected ? 'text-[#FDE68A]' : 'text-[#F5F0E6]/55'
                                }`}
                              >
                                {isSelected && <Check className="h-3.5 w-3.5 text-[#F59E0B]" />}
                                {isSelected ? 'Đang chọn' : 'Chọn gói'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Contact Admin & Submit Request */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
                    {/* Admin Contact Details */}
                    <div className="lg:col-span-6 rounded-2xl border border-[#F5F0E6]/12 bg-[#16110F] p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#F59E0B]">
                        <ShieldCheck className="h-4 w-4" />
                        <span>2. Liên hệ Admin</span>
                      </div>

                      <p className="text-xs text-[#F5F0E6]/72 leading-relaxed">
                        Gửi mẫu tin bên dưới cho <strong>{ADMIN_CONTACT_NAME}</strong> rồi nhấn gửi yêu cầu.
                      </p>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F5F0E6]/12 bg-[#0D0A08] px-3.5 py-2.5">
                          <div className="min-w-0">
                            <p className="text-[10px] text-[#F5F0E6]/48">Email Admin</p>
                            <p className="text-xs sm:text-sm font-medium text-[#FDE68A] truncate">
                              {ADMIN_CONTACT_EMAIL}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(ADMIN_CONTACT_EMAIL, 'email')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#FDE68A] hover:bg-[#F59E0B]/25 cursor-pointer shrink-0"
                          >
                            {copiedField === 'email' ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-300" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Chép Email</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="rounded-xl border border-[#F5F0E6]/12 bg-[#0D0A08] p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-[#F5F0E6]/52">
                              Mẫu tin nhắn
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(contactMessageTemplate, 'template')}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F59E0B] hover:text-[#FDE68A] cursor-pointer"
                            >
                              {copiedField === 'template' ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-300" />
                                  <span>Đã chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Chép mẫu</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] font-mono text-[#F5F0E6]/82 break-all leading-relaxed">
                            {contactMessageTemplate}
                          </p>
                        </div>

                        <a
                          href={`mailto:${ADMIN_CONTACT_EMAIL}?subject=${encodeURIComponent(
                            `[Lúa Mạch Land] Yêu cầu nạp ${selectedPkg.nameVi} (${selectedPkg.code})`
                          )}&body=${encodeURIComponent(contactMessageTemplate)}`}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#F5F0E6]/18 bg-[#F5F0E6]/[0.05] px-4 py-2.5 text-xs font-medium text-[#F5F0E6] hover:border-[#F59E0B]/45 hover:text-[#FDE68A] transition-colors"
                        >
                          <Mail className="h-4 w-4 text-[#F59E0B]" />
                          <span>Mở ứng dụng Mail</span>
                        </a>
                      </div>
                    </div>

                    {/* Submit In-App Top-Up Request to Admin Dashboard */}
                    <form
                      onSubmit={handleSubmitPackageRequest}
                      className="lg:col-span-6 rounded-2xl border border-[#F59E0B]/30 bg-[#18120F] p-4 sm:p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#FDE68A]">
                            3. Gửi yêu cầu nạp
                          </span>
                          <span className="rounded-md bg-[#F59E0B]/20 px-2 py-0.5 text-[11px] font-bold text-[#FDE68A] tabular-nums">
                            +{formatCoins(selectedPkg.totalCoins)} {CURRENCY_SHORT_VI}
                          </span>
                        </div>

                        <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#0D0A08] px-3.5 py-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[#F5F0E6]/58">Gói chọn</span>
                            <span className="font-semibold text-[#F5F0E6]">
                              {selectedPkg.nameVi} ({selectedPkg.code})
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#F5F0E6]/58">Nhận</span>
                            <span className="font-bold text-[#FDE68A] tabular-nums">
                              {formatCoins(selectedPkg.totalCoins)} {CURRENCY_SHORT_VI}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#F5F0E6]/58">Giá trị</span>
                            <span className="font-semibold text-emerald-300 tabular-nums">
                              {selectedPkg.priceLabel}
                            </span>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="topup-contact-note"
                            className="block text-xs text-[#F5F0E6]/72 mb-1.5"
                          >
                            Ghi chú (SĐT / Zalo — tùy chọn)
                          </label>
                          <input
                            id="topup-contact-note"
                            type="text"
                            maxLength={140}
                            value={contactNote}
                            onChange={(e) => setContactNote(e.target.value)}
                            placeholder="VD: Zalo 09xx.xxx.xxx"
                            className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0A08] px-3.5 py-2.5 text-xs sm:text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none"
                          />
                        </div>
                      </div>

                      {isSignedIn ? (
                        <button
                          type="submit"
                          disabled={submittingRequest}
                          className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] disabled:opacity-50 active:scale-[0.98] transition-colors cursor-pointer"
                        >
                          <Send className="h-4 w-4" />
                          <span>
                            {submittingRequest
                              ? 'Đang gửi...'
                              : `Gửi yêu cầu (${selectedPkg.nameVi})`}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenAuth}
                          className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] active:scale-[0.98] transition-colors cursor-pointer"
                        >
                          <Wallet className="h-4 w-4" />
                          <span>Đăng nhập để nạp Xu</span>
                        </button>
                      )}
                    </form>
                  </div>
                </div>
              ) : (
                /* TAB 2: BIDIRECTIONAL 1:1 EXCHANGE XU LÚA MẠCH <-> POKER CHIPS */
                <div className="max-w-2xl mx-auto space-y-5">
                  <div className="rounded-2xl border border-emerald-400/30 bg-[#0D1A15] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-emerald-300">
                          Đổi 2 chiều · 1:1 theo VNĐ
                        </p>
                        <h3 className="font-serif text-2xl text-[#F5F0E6] mt-0.5">
                          {exchangeDirection === 'coins_to_chips'
                            ? `Đổi ${CURRENCY_SHORT_VI} → Chip Poker`
                            : `Rút Chip Poker → ${CURRENCY_SHORT_VI}`}
                        </h3>
                      </div>
                      <span className="rounded-xl border border-[#F59E0B]/40 bg-[#120E0C] px-3 py-1.5 text-xs font-bold text-[#FDE68A] tabular-nums shrink-0 self-start">
                        1 {CURRENCY_SHORT_VI} = 1 Chip = 1đ
                      </span>
                    </div>

                    {/* Direction Switcher */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#F5F0E6]/12 bg-[#09120E] p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setExchangeDirection('coins_to_chips');
                          setExchangeError(null);
                          setExchangeSuccess(null);
                        }}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          exchangeDirection === 'coins_to_chips'
                            ? 'bg-emerald-500/22 text-emerald-100 border border-emerald-400/45'
                            : 'text-[#F5F0E6]/65 hover:text-[#F5F0E6] border border-transparent'
                        }`}
                      >
                        Xu → Chip
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExchangeDirection('chips_to_coins');
                          setExchangeError(null);
                          setExchangeSuccess(null);
                        }}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          exchangeDirection === 'chips_to_coins'
                            ? 'bg-[#F59E0B]/22 text-[#FDE68A] border border-[#F59E0B]/45'
                            : 'text-[#F5F0E6]/65 hover:text-[#F5F0E6] border border-transparent'
                        }`}
                      >
                        Chip → Xu
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#F59E0B]/30 bg-[#120E0C] p-3.5">
                        <p className="text-[11px] text-[#F5F0E6]/58">Số dư {CURRENCY_NAME_VI}</p>
                        <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-[#FDE68A] tabular-nums">
                          {formatCoins(coins)} {CURRENCY_SHORT_VI}
                        </p>
                        <p className="text-[11px] text-[#F5F0E6]/48 tabular-nums mt-0.5">
                          ≈ {formatVnd(coins)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-400/30 bg-[#0A130F] p-3.5">
                        <p className="text-[11px] text-[#F5F0E6]/58">Số dư Ví Chip Poker</p>
                        <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums">
                          {formatChips(pokerChips)} chip
                        </p>
                        <p className="text-[11px] text-[#F5F0E6]/48 tabular-nums mt-0.5">
                          ≈ {formatVnd(pokerChips)}
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleExchangeSubmit} className="space-y-4">
                      <div>
                        <p className="text-xs text-[#F5F0E6]/72 mb-2">Chọn nhanh</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {CHIP_EXCHANGE_PRESETS.map((preset) => {
                            const active = parsedExchangeAmount === preset.coins;
                            return (
                              <button
                                key={preset.coins}
                                type="button"
                                onClick={() => {
                                  setExchangeCoinsInput(String(preset.coins));
                                  setExchangeError(null);
                                  setExchangeSuccess(null);
                                }}
                                className={`rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer ${
                                  active
                                    ? 'border-emerald-400 bg-emerald-500/20 text-[#F5F0E6]'
                                    : 'border-[#F5F0E6]/14 bg-[#120E0C] text-[#F5F0E6]/78 hover:border-emerald-400/45'
                                }`}
                              >
                                <div className="text-xs font-bold text-[#FDE68A] tabular-nums">
                                  {preset.label}{' '}
                                  {exchangeDirection === 'coins_to_chips' ? CURRENCY_SHORT_VI : 'chip'}
                                </div>
                                <div className="text-[11px] text-emerald-300 tabular-nums mt-0.5">
                                  → {preset.label}{' '}
                                  {exchangeDirection === 'coins_to_chips' ? 'chip' : CURRENCY_SHORT_VI}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="exchange-coins-input"
                          className="block text-xs text-[#F5F0E6]/75 mb-1.5"
                        >
                          {exchangeDirection === 'coins_to_chips'
                            ? `Số ${CURRENCY_SHORT_VI} muốn đổi`
                            : 'Số Chip muốn rút'}
                        </label>
                        <div className="flex items-center gap-3">
                          <input
                            id="exchange-coins-input"
                            type="number"
                            min={1}
                            max={100000000}
                            step={1000}
                            value={exchangeCoinsInput}
                            onChange={(e) => {
                              setExchangeCoinsInput(e.target.value);
                              setExchangeError(null);
                              setExchangeSuccess(null);
                            }}
                            className="flex-1 rounded-xl border border-[#F5F0E6]/18 bg-[#0D0A08] px-4 py-2.5 text-sm font-bold tabular-nums text-[#FDE68A] focus:border-emerald-400/65 focus:outline-none"
                          />
                          <div className="rounded-xl border border-emerald-400/30 bg-[#0A130F] px-4 py-2.5 text-xs sm:text-sm font-bold tabular-nums text-emerald-300 whitespace-nowrap">
                            → +{formatChips(previewGainedAmount)}{' '}
                            {exchangeDirection === 'coins_to_chips' ? 'chip' : CURRENCY_SHORT_VI}
                          </div>
                        </div>
                      </div>

                      {exchangeError && (
                        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
                          <span>{exchangeError}</span>
                          {exchangeDirection === 'coins_to_chips' && parsedExchangeAmount > coins && (
                            <button
                              type="button"
                              onClick={() => setTab('packages')}
                              className="rounded-lg bg-[#F59E0B] px-2.5 py-1 text-[11px] font-bold text-[#0D0A08] shrink-0 cursor-pointer"
                            >
                              Nạp Xu
                            </button>
                          )}
                        </div>
                      )}

                      {exchangeSuccess && (
                        <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/55 px-3.5 py-2.5 text-xs text-emerald-200">
                          {exchangeSuccess}
                        </div>
                      )}

                      {isSignedIn ? (
                        <button
                          type="submit"
                          disabled={exchanging || parsedExchangeAmount <= 0}
                          className={`min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-45 active:scale-[0.98] transition-colors cursor-pointer ${
                            exchangeDirection === 'coins_to_chips'
                              ? 'bg-emerald-500 text-[#041B12] hover:bg-emerald-400'
                              : 'bg-[#F59E0B] text-[#0D0A08] hover:bg-[#FBBF24]'
                          }`}
                        >
                          <ArrowLeftRight className="h-4 w-4" />
                          <span>
                            {exchanging
                              ? 'Đang quy đổi...'
                              : exchangeDirection === 'coins_to_chips'
                                ? `Đổi ${formatCoins(parsedExchangeAmount)} ${CURRENCY_SHORT_VI} → ${formatChips(previewGainedAmount)} Chip`
                                : `Rút ${formatChips(parsedExchangeAmount)} Chip → ${formatCoins(previewGainedAmount)} ${CURRENCY_SHORT_VI}`}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenAuth}
                          className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] cursor-pointer"
                        >
                          <span>Đăng nhập để quy đổi</span>
                        </button>
                      )}
                    </form>
                  </div>

                  {/* Direct Shortcut to Khu Lúa Mạch Beer Vouchers */}
                  <div className="rounded-2xl border border-[#F59E0B]/25 bg-[#16110F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#F5F0E6]/68">
                    <div className="flex items-start gap-3">
                      <Gamepad2 className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#F5F0E6]">
                          Đổi Xu sang Voucher Bia
                        </p>
                        <p>
                          10k · 50k · 100k · 200k · 500k · 1M VNĐ tại Khu Lúa Mạch.
                        </p>
                      </div>
                    </div>
                    {onOpenLuaMachVouchers && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenLuaMachVouchers();
                        }}
                        className="rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/18 px-3.5 py-2 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/28 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Mở Khu Lúa Mạch
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
