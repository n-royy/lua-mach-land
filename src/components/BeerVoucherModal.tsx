import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Beer,
  Check,
  Coins,
  Copy,
  Crown,
  Gift,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import {
  ADMIN_CONTACT_EMAIL,
  BEER_VOUCHERS,
  CURRENCY_NAME_VI,
  CURRENCY_SHORT_VI,
  formatCoins,
  formatRelativeTimeVi,
  formatVnd,
  type BeerVoucherOption,
} from '../data/currency';
import type {
  GameWalletDoc,
  PokerWalletDoc,
  VoucherRedemptionDoc,
} from '../firebase/firestoreService';

interface BeerVoucherModalProps {
  open: boolean;
  isSignedIn: boolean;
  gameWallet: GameWalletDoc | null;
  pokerWallet: PokerWalletDoc | null;
  myRedemptions: VoucherRedemptionDoc[];
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenTopUpStore: (tab?: 'packages' | 'exchange') => void;
  onRedeemBeerVoucher: (voucher: BeerVoucherOption, contactNote: string) => Promise<string>;
}

export function BeerVoucherModal({
  open,
  isSignedIn,
  gameWallet,
  pokerWallet,
  myRedemptions,
  onClose,
  onOpenAuth,
  onOpenTopUpStore,
  onRedeemBeerVoucher,
}: BeerVoucherModalProps) {
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>('voucher_beer_100k');
  const [contactNote, setContactNote] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemSuccessCode, setRedeemSuccessCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRedeemError(null);
      setRedeemSuccessCode(null);
    }
  }, [open]);

  const coins = gameWallet?.coins ?? 0;
  const pokerChips = pokerWallet?.chips ?? 0;
  const selectedVoucher =
    BEER_VOUCHERS.find((v) => v.id === selectedVoucherId) ?? BEER_VOUCHERS[2];
  const canAfford = coins >= selectedVoucher.costCoins;

  const copyCode = (code: string) => {
    try {
      void navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((curr) => (curr === code ? null : curr));
      }, 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmitVoucher = async (e: FormEvent) => {
    e.preventDefault();
    setRedeemError(null);
    setRedeemSuccessCode(null);

    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (!canAfford) {
      setRedeemError(
        `Không đủ Xu (có ${formatCoins(coins)}, cần ${formatCoins(selectedVoucher.costCoins)} ${CURRENCY_SHORT_VI}).`
      );
      return;
    }

    setRedeeming(true);
    try {
      const code = await onRedeemBeerVoucher(selectedVoucher, contactNote.trim());
      setRedeemSuccessCode(code);
      setContactNote('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'INSUFFICIENT_COINS') {
        setRedeemError(`Không đủ ${CURRENCY_NAME_VI}.`);
      } else {
        setRedeemError(msg || 'Không thể đổi voucher. Thử lại.');
      }
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="beer-voucher-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/84 p-2.5 sm:p-5"
        >
          <motion.div
            key="beer-voucher-panel"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="beer-voucher-title"
            className="relative flex flex-col w-full max-w-5xl max-h-[92dvh] overflow-hidden rounded-2xl border border-[#F59E0B]/35 bg-[#120E0B] text-[#F5F0E6] shadow-[0_28px_84px_rgba(0,0,0,0.82)]"
          >
            {/* Header */}
            <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F0E6]/10 bg-[#18120D] px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0 pr-10 sm:pr-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 text-[#F59E0B] shrink-0">
                  <Beer className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="beer-voucher-title"
                    className="font-serif text-xl sm:text-2xl text-[#FDE68A] leading-tight truncate"
                  >
                    Quầy Đổi Bia
                  </h2>
                  <p className="text-xs text-[#F5F0E6]/65 mt-0.5 truncate">
                    Đổi Xu thành Voucher Bia · 1 Xu = 1 VNĐ
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5">
                <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#0D0A08] px-3 py-1.5 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 font-bold text-[#FDE68A]">
                    <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                    {formatCoins(coins)} {CURRENCY_SHORT_VI}
                  </span>
                  <span aria-hidden="true" className="text-[#F5F0E6]/25">·</span>
                  <span className="text-emerald-300 font-medium">{formatVnd(coins)}</span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng Quầy Đổi Bia"
                  className="absolute top-3.5 right-3.5 sm:static flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#F5F0E6]/12 bg-[#0D0A08]/85 text-[#F5F0E6]/65 hover:text-[#F5F0E6] hover:border-[#F5F0E6]/30 cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6">
              {/* 1:1 Parity Strip */}
              <div className="rounded-2xl border border-emerald-400/30 bg-[#0D1914] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-emerald-300">
                    Quy đổi 1:1 theo VNĐ
                  </p>
                  <p className="text-sm font-medium text-[#F5F0E6] tabular-nums">
                    1.000đ = 1.000 {CURRENCY_SHORT_VI} = 1.000 Chip = 1.000đ Voucher
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTopUpStore('exchange');
                    }}
                    className="min-h-[40px] rounded-xl border border-emerald-400/45 bg-emerald-500/16 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/26 cursor-pointer whitespace-nowrap tabular-nums"
                  >
                    Rút Chip ({formatCoins(pokerChips)})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTopUpStore('packages');
                    }}
                    className="min-h-[40px] rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/16 px-3 py-2 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/26 cursor-pointer whitespace-nowrap"
                  >
                    Nạp Xu
                  </button>
                </div>
              </div>

              {/* Voucher Denomination Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg sm:text-xl text-[#F5F0E6]">
                    1. Chọn mệnh giá Voucher
                  </h3>
                  <span className="text-xs text-[#F5F0E6]/55">
                    Trừ từ ví Xu
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BEER_VOUCHERS.map((voucher) => {
                    const isSelected = voucher.id === selectedVoucher.id;
                    const affordable = coins >= voucher.costCoins;
                    return (
                      <button
                        key={voucher.id}
                        type="button"
                        onClick={() => {
                          setSelectedVoucherId(voucher.id);
                          setRedeemError(null);
                          setRedeemSuccessCode(null);
                        }}
                        className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#F59E0B] bg-[#F59E0B]/14 ring-1 ring-[#F59E0B]/45'
                            : voucher.featured
                              ? 'border-[#F59E0B]/35 bg-[#18120E] hover:border-[#F59E0B]/65'
                              : 'border-[#F5F0E6]/12 bg-[#16110E] hover:border-[#F5F0E6]/28'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#F5F0E6]/55">
                            <span>{voucher.tierLabel}</span>
                            <span className="font-mono">{voucher.codePrefix}</span>
                          </div>

                          <p className="mt-2 font-serif text-xl font-semibold text-[#FDE68A] tabular-nums">
                            {voucher.valueLabel}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-[#F5F0E6]">
                            {voucher.titleVi}
                          </p>
                          <p className="mt-1.5 text-xs text-[#F5F0E6]/62 leading-relaxed">
                            {voucher.subtitleVi}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#F5F0E6]/10 flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className="font-bold text-[#F59E0B]">
                            {formatCoins(voucher.costCoins)} {CURRENCY_SHORT_VI}
                          </span>
                          <span
                            className={
                              isSelected
                                ? 'font-semibold text-[#FDE68A]'
                                : affordable
                                  ? 'text-emerald-300'
                                  : 'text-[#F5F0E6]/45'
                            }
                          >
                            {isSelected
                              ? 'Đang chọn'
                              : affordable
                                ? 'Đủ Xu'
                                : 'Chưa đủ Xu'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Checkout & Redeemed History */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <form
                  onSubmit={handleSubmitVoucher}
                  className="lg:col-span-7 rounded-2xl border border-[#F59E0B]/30 bg-[#18120E] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#FDE68A]">
                      <Ticket className="h-4 w-4 text-[#F59E0B]" />
                      <span>2. Xác nhận đổi</span>
                    </span>
                    <span className="text-xs font-bold text-[#F59E0B] tabular-nums">
                      {selectedVoucher.valueLabel}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#F5F0E6]/10 bg-[#0E0B09] px-3.5 py-3 text-xs space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[#F5F0E6]/58">Voucher</span>
                      <span className="font-semibold text-[#F5F0E6]">{selectedVoucher.titleVi}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#F5F0E6]/58">Chi phí</span>
                      <span className="font-bold text-[#FDE68A]">
                        -{formatCoins(selectedVoucher.costCoins)} {CURRENCY_SHORT_VI}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#F5F0E6]/10 pt-1.5">
                      <span className="text-[#F5F0E6]/58">Còn lại</span>
                      <span className={canAfford ? 'font-bold text-emerald-300' : 'font-bold text-rose-300'}>
                        {canAfford
                          ? `${formatCoins(coins - selectedVoucher.costCoins)} ${CURRENCY_SHORT_VI}`
                          : `Thiếu ${formatCoins(selectedVoucher.costCoins - coins)} ${CURRENCY_SHORT_VI}`}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="voucher-contact-note"
                      className="block text-xs text-[#F5F0E6]/72 mb-1.5"
                    >
                      Liên hệ nhận voucher (SĐT / Zalo / Email)
                    </label>
                    <input
                      id="voucher-contact-note"
                      type="text"
                      maxLength={140}
                      value={contactNote}
                      onChange={(e) => setContactNote(e.target.value)}
                      placeholder="VD: Zalo 09xx.xxx.xxx"
                      className="w-full rounded-xl border border-[#F5F0E6]/15 bg-[#0E0B09] px-3.5 py-2.5 text-xs sm:text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>

                  {redeemError && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
                      {redeemError}
                    </div>
                  )}

                  {redeemSuccessCode && (
                    <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/50 px-3.5 py-3 text-xs text-emerald-200 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-emerald-100">
                          Đổi thành công · Mã voucher:
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-[#FDE68A]">
                          {redeemSuccessCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyCode(redeemSuccessCode)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100 cursor-pointer shrink-0"
                      >
                        {copiedCode === redeemSuccessCode ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Chép mã</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {isSignedIn ? (
                    <button
                      type="submit"
                      disabled={redeeming || !canAfford}
                      className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] disabled:opacity-45 active:scale-[0.98] transition-colors cursor-pointer"
                    >
                      <Gift className="h-4 w-4" />
                      <span>
                        {redeeming
                          ? 'Đang tạo mã...'
                          : `Đổi ${formatCoins(selectedVoucher.costCoins)} ${CURRENCY_SHORT_VI}`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#0D0A08] hover:bg-[#FBBF24] cursor-pointer"
                    >
                      <span>Đăng nhập để đổi voucher</span>
                    </button>
                  )}
                </form>

                {/* My Redeemed Vouchers */}
                <div className="lg:col-span-5 rounded-2xl border border-[#F5F0E6]/12 bg-[#16110E] p-4 sm:p-5 flex flex-col gap-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#FDE68A]">
                    <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
                    <span>Voucher của bạn ({myRedemptions.length})</span>
                  </div>

                  <p className="text-xs text-[#F5F0E6]/62 leading-relaxed">
                    Mã cấp ngay · Admin ({ADMIN_CONTACT_EMAIL}) xác nhận giao.
                  </p>

                  {myRedemptions.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-[#F5F0E6]/10 bg-[#0E0B09] py-7 px-4 text-center">
                      <Crown className="h-7 w-7 text-[#F59E0B]/45 mb-2" />
                      <p className="text-xs font-medium text-[#F5F0E6]/75">
                        Chưa có voucher nào
                      </p>
                      <p className="mt-1 text-[11px] text-[#F5F0E6]/48">
                        Chọn mệnh giá 10k – 1M VNĐ ở trên.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[250px] overflow-y-auto pr-0.5">
                      {myRedemptions.map((item) => {
                        const statusText =
                          item.status === 'delivered'
                            ? 'Đã giao'
                            : item.status === 'refunded'
                              ? 'Đã hoàn Xu'
                              : 'Chờ xác nhận';
                        const statusColor =
                          item.status === 'delivered'
                            ? 'text-emerald-300'
                            : item.status === 'refunded'
                              ? 'text-rose-300'
                              : 'text-[#FDE68A]';
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[#F5F0E6]/10 bg-[#0E0B09] px-3 py-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#F5F0E6] truncate">
                                {item.voucherTitle}
                              </span>
                              <span className={`font-medium shrink-0 ${statusColor}`}>
                                {statusText}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#F5F0E6]/58">
                              <button
                                type="button"
                                onClick={() => copyCode(item.voucherCode)}
                                className="inline-flex items-center gap-1 font-mono text-[#F59E0B] hover:text-[#FDE68A] cursor-pointer"
                                title="Chép mã voucher"
                              >
                                <span>{item.voucherCode}</span>
                                {copiedCode === item.voucherCode ? (
                                  <Check className="h-3 w-3 text-emerald-300" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                              <span>{formatRelativeTimeVi(item.createdAtMs)}</span>
                            </div>
                            {item.adminNote && (
                              <p className="text-[11px] text-[#F5F0E6]/70 pt-0.5">
                                Admin: {item.adminNote}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
