import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Church,
  Coins,
  Eye,
  EyeOff,
  Gamepad2,
  LogIn,
  LogOut,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { CURRENCY_SHORT_VI, formatCoins } from '../data/currency';
import type { LocalIntention, SanctuaryConfig, UserSiteZone } from '../data/prayers';
import type { CharacterDoc, PrayerScheduleDoc, UserProfileDoc } from '../firebase/firestoreService';

interface TopBarProps {
  sanctuary: SanctuaryConfig;
  userZone: UserSiteZone;
  onChangeZone: (zone: UserSiteZone) => void;
  activeSchedule: PrayerScheduleDoc | null;
  activeIntention: LocalIntention | null;
  totalCandles: number;
  attendeeCount: number;
  userProfile: UserProfileDoc | null;
  userCharacter: CharacterDoc | null;
  userCoins: number;
  zenMode: boolean;
  onToggleZen: () => void;
  onOpenTopUpStore: () => void;
  onOpenCharacter: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function TopBar({
  sanctuary,
  userZone,
  onChangeZone,
  activeSchedule,
  activeIntention,
  totalCandles,
  attendeeCount,
  userProfile,
  userCharacter,
  userCoins,
  zenMode,
  onToggleZen,
  onOpenTopUpStore,
  onOpenCharacter,
  onOpenAuth,
  onSignOut,
}: TopBarProps) {
  const isRecreation = userZone === 'recreation';

  return (
    <>
      <AnimatePresence>
        {zenMode && !isRecreation && (
          <motion.div
            key="zen-exit"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed top-5 right-5 z-30"
          >
            <button
              type="button"
              onClick={onToggleZen}
              className="inline-flex items-center gap-2 rounded-full border border-[#F5F0E6]/15 bg-[#100D0B]/85 px-4 py-2 text-xs text-[#F5F0E6]/85 transition-colors hover:border-[#F5F0E6]/35 hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
              title="Thoát chế độ Tĩnh tâm (Z)"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Hiện giao diện</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.header
        initial={false}
        animate={{
          opacity: zenMode && !isRecreation ? 0 : 1,
          y: zenMode && !isRecreation ? -16 : 0,
        }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed top-0 left-0 right-0 z-20 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 sm:px-6 sm:py-3.5 ${
          isRecreation
            ? 'border-b border-[#F5F0E6]/10 bg-[#0D0B0A]/96'
            : 'pointer-events-none'
        }`}
      >
        {/* Mobile Row 1 / Desktop Left+Right Wrapper */}
        <div className="flex items-center justify-between gap-2 w-full md:w-auto md:flex-1 min-w-0">
          {/* Zone 1: Back to Hub + Clear Project Name + Active Area */}
          <div className="pointer-events-auto flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onChangeZone('hub')}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/92 text-xs text-[#F5F0E6]/88 transition-colors hover:border-[#F59E0B]/45 hover:text-[#FDE68A] active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              title="Quay lại Ngã Rẽ 3D"
              aria-label="Quay lại Ngã Rẽ 3D"
            >
              <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Ngã Rẽ</span>
            </button>

            <div className="flex items-center gap-2 min-w-0 rounded-xl border border-[#F5F0E6]/12 bg-[#120E0C]/88 px-2.5 sm:px-3 h-9">
              <span className="font-serif text-[15px] sm:text-lg font-medium tracking-wide text-[#FDE68A] whitespace-nowrap shrink-0">
                Lúa Mạch Land
              </span>
              <span
                aria-hidden="true"
                className="hidden lg:inline text-[#F5F0E6]/30 text-sm shrink-0"
              >
                ·
              </span>
              <span className="hidden lg:inline text-xs font-light text-[#F5F0E6]/80 truncate max-w-[180px]">
                {isRecreation
                  ? 'Khu Giải Trí & Chờ Giờ'
                  : userZone === 'solo'
                    ? 'Nhà Thờ Bình An'
                    : sanctuary.shortName}
              </span>
              {!isRecreation && activeSchedule && userZone === 'community' && (
                <>
                  <span
                    aria-hidden="true"
                    className="hidden 2xl:inline text-[#F5F0E6]/25 text-xs shrink-0"
                  >
                    ·
                  </span>
                  <span className="hidden 2xl:inline text-xs tabular-nums text-[#F59E0B] whitespace-nowrap shrink-0">
                    {activeSchedule.startTime}–{activeSchedule.endTime}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Mobile Right Icons (visible < md so Row 1 stays clean; desktop renders Zone 3 at far right) */}
          <div className="pointer-events-auto flex md:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenTopUpStore}
              className="inline-flex items-center justify-center gap-1 h-9 rounded-xl border border-[#F59E0B]/55 bg-[#1B130B]/94 px-2.5 text-xs font-semibold text-[#FDE68A] active:scale-95 transition-colors cursor-pointer tabular-nums"
              title="Ví Xu Lúa Mạch · Gói nạp & đổi chip"
            >
              <Coins className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
              <span>{formatCoins(userCoins)}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCharacter}
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[#F59E0B]/45 bg-[#120E0C]/92 text-[#FDE68A] hover:bg-[#F59E0B]/20 active:scale-95 transition-colors cursor-pointer"
              title="Tùy chỉnh nhân vật & hồ sơ"
              aria-label="Tùy chỉnh nhân vật"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#F59E0B]" />
            </button>

            {userProfile ? (
              <button
                type="button"
                onClick={onSignOut}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/92 text-[#F5F0E6]/80 hover:text-[#F5F0E6] active:scale-95 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                title="Đăng nhập"
                aria-label="Đăng nhập"
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[#F5F0E6]/18 bg-[#120E0C]/92 text-[#F5F0E6] hover:border-[#F59E0B]/45 active:scale-95 transition-colors cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-[#F59E0B]" />
              </button>
            )}

            {!isRecreation && (
              <button
                type="button"
                onClick={onToggleZen}
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/92 text-[#F5F0E6]/80 hover:border-[#F5F0E6]/32 active:scale-95 transition-colors cursor-pointer"
                title="Chế độ Tĩnh tâm (Z)"
                aria-label="Chế độ Tĩnh tâm"
              >
                <EyeOff className="h-4 w-4 text-[#F5F0E6]/75" />
              </button>
            )}
          </div>
        </div>

        {/* Zone 2: User Movement Switcher (Community Prayer | Solo Chapel | Recreation Lounge) */}
        <nav
          aria-label="Di chuyển khu vực"
          className="pointer-events-auto grid grid-cols-3 md:flex items-center gap-1 rounded-xl border border-[#F5F0E6]/14 bg-[#120E0C]/92 p-1 w-full md:w-auto shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeZone('community')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              userZone === 'community'
                ? 'bg-[#F59E0B]/22 text-[#FDE68A]'
                : 'text-[#F5F0E6]/68 hover:text-[#F5F0E6]'
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>Cầu Nguyện</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeZone('solo')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              userZone === 'solo'
                ? 'bg-[#F59E0B]/22 text-[#FDE68A]'
                : 'text-[#F5F0E6]/68 hover:text-[#F5F0E6]'
            }`}
          >
            <Church className="h-3.5 w-3.5 shrink-0" />
            <span>1 Mình</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeZone('recreation')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              userZone === 'recreation'
                ? 'bg-[#F59E0B]/22 text-[#FDE68A]'
                : 'text-[#F5F0E6]/68 hover:text-[#F5F0E6]'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span>Giải Trí</span>
          </button>
        </nav>

        {/* Zone 3: Desktop Right Controls (Coins + Customization + Account + Zen) */}
        <div className="pointer-events-auto hidden md:flex items-center justify-end gap-2 md:flex-1 shrink-0">
          <button
            type="button"
            onClick={onOpenTopUpStore}
            className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-[#F59E0B]/55 bg-[#1B130B]/94 px-3 text-xs font-semibold text-[#FDE68A] transition-colors hover:bg-[#F59E0B]/24 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            title="Ví Xu Lúa Mạch · Gói nạp & đổi chip"
          >
            <Coins className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
            <span>
              {formatCoins(userCoins)} {CURRENCY_SHORT_VI}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCharacter}
            className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-[#F59E0B]/45 bg-[#120E0C]/90 px-3 text-xs font-medium text-[#FDE68A] transition-colors hover:bg-[#F59E0B]/20 cursor-pointer whitespace-nowrap shrink-0"
            title="Tùy chỉnh nhân vật & hồ sơ"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span>Tùy chỉnh</span>
          </button>

          {userProfile ? (
            <div className="flex items-center gap-2 h-9 rounded-xl border border-[#F5F0E6]/14 bg-[#120E0C]/90 px-3 text-xs text-[#F5F0E6]/85">
              <button
                type="button"
                onClick={onOpenCharacter}
                className="max-w-[110px] truncate hover:text-[#FDE68A] transition-colors cursor-pointer"
              >
                {userCharacter?.characterName || userProfile.displayName}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="text-[#F5F0E6]/60 hover:text-[#F5F0E6] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/90 px-3 text-xs text-[#F5F0E6] transition-colors hover:border-[#F59E0B]/45 hover:bg-[#F59E0B]/16 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Đăng nhập</span>
            </button>
          )}

          {!isRecreation && (
            <button
              type="button"
              onClick={onToggleZen}
              className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-[#F5F0E6]/16 bg-[#120E0C]/90 px-3 text-xs text-[#F5F0E6]/82 transition-colors hover:border-[#F5F0E6]/32 hover:text-[#F5F0E6] cursor-pointer whitespace-nowrap shrink-0"
              title="Chế độ Tĩnh tâm (Z)"
            >
              <EyeOff className="h-3.5 w-3.5 text-[#F5F0E6]/70" />
              <span className="hidden lg:inline">Tĩnh tâm</span>
            </button>
          )}
        </div>
      </motion.header>

      {/* Quiet Editorial Intention & Movement Hint Ribbon beneath TopBar in 3D Sanctuary */}
      {!isRecreation && !zenMode && (
        <div className="pointer-events-none fixed top-[62px] left-1/2 -translate-x-1/2 z-10 hidden md:flex items-center gap-3 text-[11px] text-[#F5F0E6]/62 max-w-[min(780px,90vw)] truncate">
          {userZone === 'solo' ? (
            <span className="text-[#FDE68A]/85">
              Đang ngồi tại ghế nhà thờ hướng về Chúa · Nhấp ghế khác để đổi chỗ · Dùng WASD hoặc nhấp sàn để dạo bước
            </span>
          ) : (
            <>
              {activeIntention && (
                <span className="italic font-serif text-sm text-[#F5F0E6]/82 truncate">
                  “{activeIntention.text}” — {activeIntention.author}
                </span>
              )}
              <span aria-hidden="true" className="text-[#F5F0E6]/28">
                ·
              </span>
              <span className="tabular-nums shrink-0">
                {totalCandles} nến · {attendeeCount} tham dự
              </span>
            </>
          )}
        </div>
      )}
    </>
  );
}
