import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, ExternalLink, Flame, Loader2, LogIn, UserPlus } from 'lucide-react';

interface AuthScreenProps {
  visible: boolean;
  loading: boolean;
  syncing?: boolean;
  syncMessage?: string;
  error: string | null;
  unauthorizedDomain?: string | null;
  firebaseProjectId?: string;
  isInAppWebView?: boolean;
  onGoogleAuth: (mode: 'login' | 'register', preferredName?: string) => Promise<void>;
  onGoogleRedirectAuth?: (mode: 'login' | 'register', preferredName?: string) => Promise<void>;
  onCancelLoading?: () => void;
  onGuestContinue: () => void;
}

export function AuthScreen({
  visible,
  loading,
  syncing = false,
  syncMessage = 'Đang đồng bộ tài khoản & hồ sơ nhân vật...',
  error,
  unauthorizedDomain = null,
  firebaseProjectId,
  isInAppWebView = false,
  onGoogleAuth,
  onGoogleRedirectAuth,
  onCancelLoading,
  onGuestContinue,
}: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [preferredName, setPreferredName] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const copyText = async (text: string, onSuccess: () => void) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const input = document.createElement('input');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      onSuccess();
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleCopyLink = () => {
    void copyText(window.location.href, () => {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 3000);
    });
  };

  const handleCopyDomain = () => {
    if (!unauthorizedDomain) return;
    void copyText(unauthorizedDomain, () => {
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 3000);
    });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="auth-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0B0A]/94 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] select-none overflow-y-auto"
        >
          {/* Breathing candlelight aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed w-[420px] h-[420px] sm:w-[480px] sm:h-[480px] rounded-full animate-sacred-breath"
            style={{
              background:
                'radial-gradient(circle, rgba(245,158,11,0.2) 0%, rgba(217,119,6,0.07) 44%, rgba(13,11,10,0) 72%)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E] p-6 sm:p-9 shadow-[0_28px_72px_rgba(0,0,0,0.8)] my-auto"
          >
            <div className="flex flex-col items-center text-center">
              <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-[#F59E0B]/38 bg-[#F59E0B]/12 text-[#F59E0B]">
                <Flame className="h-5 w-5" strokeWidth={1.6} />
              </div>

              <p className="text-[11px] tracking-[0.18em] uppercase text-[#F5F0E6]/52">
                Không Gian 3D Trực Tuyến
              </p>

              <h1
                className="mt-1.5 font-serif text-3xl sm:text-4xl font-normal text-[#F5F0E6] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Lúa Mạch Land
              </h1>

              {!syncing && (
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#F5F0E6]/68">
                  Đăng nhập hoặc tạo nhân vật 3D để cùng cầu nguyện bình an, viếng Đài Đức Mẹ và giao lưu tại Khu Vui Chơi.
                </p>
              )}
            </div>

            {syncing ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#F59E0B]/22 bg-[#0D0B0A]/80 px-5 py-8 text-center"
              >
                <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-[#F59E0B]/25 bg-[#F59E0B]/10">
                  <Loader2 className="h-7 w-7 animate-spin text-[#F59E0B]" strokeWidth={1.8} />
                </div>
                <p className="mt-4 text-sm font-medium text-[#F5F0E6]">
                  Đang đồng bộ tài khoản...
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#F5F0E6]/62 max-w-[260px]">
                  {syncMessage}
                </p>
                <div className="mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-[#F5F0E6]/10">
                  <motion.div
                    initial={{ x: '-100%' }}
                    animate={{ x: '100%' }}
                    transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FDE68A]"
                  />
                </div>
              </div>
            ) : (
              <>
                {/* Chuyển đổi Đăng nhập / Đăng ký */}
                <div
                  role="tablist"
                  className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/85 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => setTab('login')}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      tab === 'login'
                        ? 'bg-[#F5F0E6]/14 text-[#F5F0E6]'
                        : 'text-[#F5F0E6]/55 hover:text-[#F5F0E6]/85'
                    }`}
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Đăng nhập</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'register'}
                    onClick={() => setTab('register')}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      tab === 'register'
                        ? 'bg-[#F5F0E6]/14 text-[#F5F0E6]'
                        : 'text-[#F5F0E6]/55 hover:text-[#F5F0E6]/85'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Đăng ký</span>
                  </button>
                </div>

                <div className="mt-5 space-y-3.5">
                  {tab === 'register' && (
                    <div>
                      <label
                        htmlFor="reg-display-name"
                        className="block text-xs font-medium text-[#F5F0E6]/78 mb-1.5"
                      >
                        Tên hiển thị của bạn
                      </label>
                      <input
                        id="reg-display-name"
                        type="text"
                        maxLength={40}
                        value={preferredName}
                        onChange={(e) => setPreferredName(e.target.value)}
                        placeholder="Ví dụ: Minh An, Thảo Vy, Tuấn Anh..."
                        className="min-h-[46px] w-full rounded-xl border border-[#F5F0E6]/16 bg-[#0D0B0A]/85 px-4 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/35 focus:border-[#F59E0B]/65 focus:outline-none transition-colors"
                      />
                      <p className="mt-1.5 text-[11px] leading-snug text-[#F5F0E6]/50">
                        Sau khi xác thực tài khoản Google, bạn sẽ tùy chỉnh diện mạo nhân vật 3D của mình.
                      </p>
                    </div>
                  )}

                  {/* Cảnh báo khi mở liên kết trong trình duyệt Zalo / Facebook / Messenger / TikTok */}
                  {isInAppWebView && (
                    <div className="rounded-xl border border-amber-400/35 bg-amber-950/35 px-3.5 py-3 text-xs leading-relaxed text-amber-100 space-y-2.5">
                      <div className="flex items-start gap-2">
                        <ExternalLink className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                        <p>
                          Bạn đang mở trong trình duyệt của ứng dụng (Zalo, Facebook, Messenger...). Google không cho phép đăng nhập tại đây — hãy sao chép liên kết và mở bằng trình duyệt Safari hoặc Chrome.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300/45 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/30 active:scale-[0.98] transition-colors cursor-pointer"
                      >
                        {copiedUrl ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                            <span>Đã sao chép liên kết! Hãy dán vào Safari / Chrome</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Sao chép liên kết để mở trên Safari / Chrome</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {error && (
                    <div className="rounded-xl border border-red-400/35 bg-red-950/45 px-3.5 py-2.5 text-xs leading-relaxed text-red-200 space-y-2.5">
                      <p>{error}</p>
                      {unauthorizedDomain && (
                        <div className="rounded-lg border border-[#F59E0B]/30 bg-[#0D0B0A]/75 p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <code className="truncate text-[11px] font-mono text-[#FDE68A] select-text">
                              {unauthorizedDomain}
                            </code>
                            <button
                              type="button"
                              onClick={handleCopyDomain}
                              className="shrink-0 min-h-[36px] inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 py-1 text-[11px] font-medium text-[#FDE68A] hover:bg-[#F59E0B]/25 transition-colors cursor-pointer"
                            >
                              {copiedDomain ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-300" />
                                  <span>Đã chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Sao chép</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] leading-snug text-[#F5F0E6]/70">
                            Quản trị viên cần thêm tên miền trên vào{' '}
                            <span className="text-[#F5F0E6]">
                              Firebase Console → Authentication → Settings → Authorized domains
                            </span>
                            {firebaseProjectId ? ` (dự án ${firebaseProjectId})` : ''}.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void onGoogleAuth(tab, preferredName)}
                    className="min-h-[48px] w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/22 px-5 py-3 text-sm font-semibold text-[#F5F0E6] transition-all duration-200 hover:bg-[#F59E0B]/32 active:scale-[0.98] disabled:opacity-65 cursor-pointer"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin text-[#FDE68A]" />}
                    <span>
                      {loading
                        ? 'Đang kết nối tài khoản Google...'
                        : tab === 'login'
                          ? 'Đăng nhập bằng Google'
                          : 'Đăng ký & Tạo nhân vật 3D'}
                    </span>
                  </button>

                  {loading && onCancelLoading && (
                    <button
                      type="button"
                      onClick={onCancelLoading}
                      className="min-h-[44px] w-full py-1 text-center text-xs text-[#F5F0E6]/60 hover:text-[#F5F0E6]/88 underline underline-offset-2 cursor-pointer"
                    >
                      Đóng trạng thái chờ và thử lại
                    </button>
                  )}

                  {/* Tùy chọn dự phòng khi trình duyệt chặn cửa sổ bật lên */}
                  {!isInAppWebView && error && !unauthorizedDomain && onGoogleRedirectAuth && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void onGoogleRedirectAuth(tab, preferredName)}
                      className="min-h-[44px] w-full rounded-xl border border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.03] px-4 py-2 text-xs font-medium text-[#FDE68A]/85 hover:border-[#F59E0B]/40 hover:bg-[#F59E0B]/10 active:scale-[0.98] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Không mở được cửa sổ? Đăng nhập trực tiếp (Chuyển trang)
                    </button>
                  )}

                  <div className="relative py-0.5 flex items-center justify-center">
                    <div className="h-px flex-1 bg-[#F5F0E6]/10" />
                    <span className="px-3 text-xs text-[#F5F0E6]/45">hoặc</span>
                    <div className="h-px flex-1 bg-[#F5F0E6]/10" />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={onGuestContinue}
                    className="min-h-[48px] w-full rounded-xl border border-[#F5F0E6]/14 bg-[#F5F0E6]/[0.04] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#F5F0E6]/82 transition-colors hover:border-[#F5F0E6]/30 hover:text-[#F5F0E6] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                  >
                    Vào trải nghiệm ngay (Chế độ Khách)
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

