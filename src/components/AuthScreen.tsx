import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, LogIn, UserPlus } from 'lucide-react';

interface AuthScreenProps {
  visible: boolean;
  loading: boolean;
  error: string | null;
  onGoogleAuth: (mode: 'login' | 'register', preferredName?: string) => Promise<void>;
  onGuestContinue: () => void;
}

export function AuthScreen({
  visible,
  loading,
  error,
  onGoogleAuth,
  onGuestContinue,
}: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [preferredName, setPreferredName] = useState('');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="auth-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 1.0, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0B0A]/82 px-5 py-8 select-none overflow-y-auto"
        >
          {/* Breathing candlelight aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed w-[460px] h-[460px] rounded-full animate-sacred-breath"
            style={{
              background:
                'radial-gradient(circle, rgba(245,158,11,0.2) 0%, rgba(217,119,6,0.07) 44%, rgba(13,11,10,0) 72%)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/94 p-7 sm:p-9 shadow-[0_28px_72px_rgba(0,0,0,0.78)]"
          >
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B]">
                <Flame className="h-5 w-5" strokeWidth={1.6} />
              </div>

              <p className="text-[11px] tracking-[0.2em] text-[#F5F0E6]/50">
                Lúa Mạch Land · Không Gian 3D Trực Tuyến
              </p>

              <h1
                className="mt-2 font-serif text-3xl sm:text-4xl font-normal text-[#F5F0E6] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Lúa Mạch Land
              </h1>

              <p className="mt-2 text-xs leading-relaxed text-[#F5F0E6]/62">
                Đăng nhập hoặc tạo nhân vật 3D để cùng cầu nguyện bình an, thăm Thánh Địa La Vang và giao lưu tại Khu Vui Chơi.
              </p>
            </div>

            {/* Login / Register Segmented Switch */}
            <div
              role="tablist"
              className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => setTab('login')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'login'
                    ? 'bg-[#F5F0E6]/14 text-[#F5F0E6]'
                    : 'text-[#F5F0E6]/55 hover:text-[#F5F0E6]/85'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Đăng nhập / Sign In</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                onClick={() => setTab('register')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'register'
                    ? 'bg-[#F5F0E6]/14 text-[#F5F0E6]'
                    : 'text-[#F5F0E6]/55 hover:text-[#F5F0E6]/85'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Đăng ký / Register</span>
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {tab === 'register' && (
                <div>
                  <label htmlFor="reg-display-name" className="block text-xs text-[#F5F0E6]/70 mb-1.5">
                    Tên gọi của bạn / Your Display Name
                  </label>
                  <input
                    id="reg-display-name"
                    type="text"
                    maxLength={40}
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    placeholder="Ví dụ: Minh An, Maria, David..."
                    className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-4 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none transition-colors"
                  />
                  <p className="mt-1.5 text-[11px] text-[#F5F0E6]/45">
                    Sau khi xác thực Google, bạn sẽ tùy chỉnh diện mạo nhân vật 3D của mình.
                  </p>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-400/30 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void onGoogleAuth(tab, preferredName)}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/20 px-5 py-3 text-sm font-medium text-[#F5F0E6] transition-all duration-200 hover:bg-[#F59E0B]/30 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <span>
                  {loading
                    ? 'Đang kết nối / Connecting...'
                    : tab === 'login'
                      ? 'Đăng nhập bằng Google / Sign in with Google'
                      : 'Đăng ký & Tạo nhân vật 3D / Register with Google'}
                </span>
              </button>

              <div className="relative py-1 flex items-center justify-center">
                <div className="h-px flex-1 bg-[#F5F0E6]/10" />
                <span className="px-3 text-[11px] text-[#F5F0E6]/40">hoặc / or</span>
                <div className="h-px flex-1 bg-[#F5F0E6]/10" />
              </div>

              <button
                type="button"
                onClick={onGuestContinue}
                className="w-full rounded-xl border border-[#F5F0E6]/12 bg-[#F5F0E6]/[0.03] px-4 py-2.5 text-xs text-[#F5F0E6]/75 transition-colors hover:border-[#F5F0E6]/28 hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap"
              >
                Vào cầu nguyện tự do ngay / Enter Free Prayer as Guest
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
