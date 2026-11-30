import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { TaizeAudioEngine, type VocalLanguageMode } from './audio/AudioEngine';
import { pokerSfx } from './game/pokerSfx';
import { AdminSite } from './components/AdminSite';
import { AuthScreen } from './components/AuthScreen';
import { BeerVoucherModal } from './components/BeerVoucherModal';
import { BottomDock, type DockPopover } from './components/BottomDock';
import { BreathingTimer } from './components/BreathingTimer';
import { CandleIntentionsModal } from './components/CandleIntentionsModal';
import { CandleModal } from './components/CandleModal';
import { ChantOverlay } from './components/ChantOverlay';
import { CharacterCreatorModal } from './components/CharacterCreatorModal';
import { CommemorativeGalleryModal } from './components/CommemorativeGalleryModal';
import { DailyRewardModal } from './components/DailyRewardModal';
import { GameLoadingScreen } from './components/GameLoadingScreen';
import type { JoystickVector } from './components/MobileJoystick';
import { RecreationLounge } from './components/RecreationLounge';
import {
  SceneCanvas,
  type CameraPerspective,
  type HubPostureCommand,
  type SanctuaryVisualState,
  type WalkCommand,
} from './components/SceneCanvas';
import { ScheduleModal } from './components/ScheduleModal';
import { ScriptureModal } from './components/ScriptureModal';
import { SoloChurchBar } from './components/SoloChurchBar';
import { TopBar } from './components/TopBar';
import { TopUpStoreModal, type StoreTab } from './components/TopUpStoreModal';
import { UserHubOverlay } from './components/UserHubOverlay';
import {
  CANDLE_INTENTION_COST,
  CURRENCY_SHORT_VI,
  formatCoins,
  formatVnd,
  getTopUpPackageById,
  getVietnamDateKey,
  type BeerVoucherOption,
  type CommemorativeMedalStyle,
} from './data/currency';
import {
  INITIAL_INTENTIONS,
  SAMPLE_SCHEDULES,
  SANCTUARIES,
  SCRIPTURES,
  TAIZE_CHANTS,
  type AppSiteMode,
  type ChurchPosture,
  type DisplayLanguage,
  type HubPortalId,
  type LightingMoodId,
  type LocalIntention,
  type SacredCenterpieceId,
  type SanctuaryConfig,
  type SanctuaryId,
  type UserSiteZone,
} from './data/prayers';
import { auth, FIREBASE_PROJECT_ID, googleProvider } from './firebase/config';
import {
  adminGrantGameCoins,
  adminGrantPokerChips,
  adminUpdateVoucherRedemption,
  claimDailyReward,
  createCommemorativeAward,
  createPaidCommunityIntention,
  createPrayerSchedule,
  deleteCommemorativeAward,
  deleteCommunityIntention,
  deletePrayerSchedule,
  ensureGameWallet,
  ensureUserProfile,
  exchangeCoinsForPokerChips,
  exchangePokerChipsForCoins,
  getUserCharacter,
  redeemBeerVoucher,
  requestCoinTopUpPackage,
  saveSanctuaryConfig,
  saveUserCharacter,
  subscribeAllGameWallets,
  subscribeAllPokerWallets,
  subscribeAllVoucherRedemptions,
  subscribeAttendingCharacters,
  subscribeCommemorativeAwards,
  subscribeCommunityIntentions,
  subscribeDailyReward,
  subscribeGameWallet,
  subscribeMyVoucherRedemptions,
  subscribePokerWallet,
  subscribePrayerSchedules,
  subscribeSanctuaryConfigs,
  updateCharacterPresence,
  updatePrayerSchedule,
  type CharacterDoc,
  type CommemorativeAwardDoc,
  type DailyRewardDoc,
  type FirestoreIntentionDoc,
  type GameWalletDoc,
  type PokerWalletDoc,
  type PrayerScheduleDoc,
  type SanctuaryConfigFirestoreDoc,
  type ScheduleStatus,
  type UserProfileDoc,
  type VoucherRedemptionDoc,
} from './firebase/firestoreService';
import type { LuaMachInteractTab, LuaMachNearbyArea } from './three/luaMachZone';
import { getScheduleAvailability, toLocalDateInputValue } from './utils/scheduleTime';

const BASE_SANCTUARY_CANDLES = 56;

const GUEST_CHARACTER_KEY = 'taize_guest_character_v1';
const PENDING_AUTH_SESSION_KEY = 'lua_mach_pending_auth_v1';

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isInAppWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|MicroMessenger|TikTok|BytedanceWebview|musical_ly|Snapchat|Twitter|KAKAOTALK|; wv\)/i.test(
    ua
  );
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua);
  const isIpadOs =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  return isMobileUa || isIpadOs;
}

function isUnauthorizedDomainError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain');
}

function mapFirebaseAuthErrorVi(err: unknown): string | null {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    msg.includes('popup-closed-by-user')
  ) {
    return null;
  }
  if (isUnauthorizedDomainError(err)) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return host
      ? `Tên miền "${host}" chưa được cấp phép đăng nhập Google trong Firebase Auth. Bạn vẫn có thể chọn "Vào trải nghiệm ngay (Chế độ Khách)".`
      : 'Tên miền hiện tại chưa được cấp phép đăng nhập Google trong cấu hình hệ thống. Bạn vẫn có thể chọn "Vào trải nghiệm ngay (Chế độ Khách)".';
  }
  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return 'Trình duyệt trên máy đang chặn cửa sổ bật lên (Pop-up). Hãy chọn "Cho phép" (Allow) hoặc tắt "Chặn cửa sổ bật lên" trong cài đặt Safari/Chrome rồi nhấn Đăng nhập lại.';
  }
  if (
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/web-storage-unsupported'
  ) {
    return 'Trình duyệt hiện tại đang chặn lưu trữ đăng nhập. Hãy mở bằng trình duyệt Safari hoặc Chrome (không dùng ẩn danh) để đăng nhập.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Kết nối mạng không ổn định khi xác thực Google. Vui lòng kiểm tra mạng và thử lại.';
  }
  return 'Đăng nhập không thành công. Vui lòng thử nhấn lại "Đăng nhập bằng Google" hoặc vào bằng Chế độ Khách.';
}

function readInitialSiteMode(): AppSiteMode {
  return window.location.hash.toLowerCase().startsWith('#/admin') ||
    window.location.pathname.toLowerCase().startsWith('/admin')
    ? 'admin'
    : 'user';
}

function loadGuestCharacter(): CharacterDoc | null {
  try {
    const raw = window.localStorage.getItem(GUEST_CHARACTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CharacterDoc;
    if (parsed && typeof parsed.characterName === 'string') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export default function App() {
  // Dual-Site Mode: User Site (#/user) vs Dedicated Admin Site (#/admin)
  const [siteMode, setSiteMode] = useState<AppSiteMode>(readInitialSiteMode);
  // User Site Movement Zones: Crossroads Hub (default) | Community Prayer | Solo Church | Recreation Lounge
  const [userZone, setUserZone] = useState<UserSiteZone>('hub');
  const [nearbyPortal, setNearbyPortal] = useState<HubPortalId | null>(null);
  const [walkCommand, setWalkCommand] = useState<WalkCommand | null>(null);
  const [churchPosture, setChurchPosture] = useState<ChurchPosture>('sit');
  const [churchPostureCommand, setChurchPostureCommand] = useState<HubPostureCommand | null>(null);
  const [hubGrottoPosture, setHubGrottoPosture] = useState<ChurchPosture | null>(null);
  const [hubBenchZone, setHubBenchZone] = useState<'lavang' | 'garden' | null>(null);
  const [inLaVangZone, setInLaVangZone] = useState(false);
  const [luaMachArea, setLuaMachArea] = useState<LuaMachNearbyArea>(null);
  const [hubPostureCommand, setHubPostureCommand] = useState<HubPostureCommand | null>(null);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [cameraPerspective, setCameraPerspective] = useState<CameraPerspective>('tpp');
  const joystickVectorRef = useRef<JoystickVector>({ x: 0, y: 0 });
  const [isTouchViewport, setIsTouchViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    return coarse || window.innerWidth < 768;
  });

  useEffect(() => {
    const updateTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsTouchViewport(coarse || window.innerWidth < 768);
    };
    window.addEventListener('resize', updateTouch);
    return () => window.removeEventListener('resize', updateTouch);
  }, []);

  // Auth & User Profile state
  const [authReady, setAuthReady] = useState(false);
  const [accountSyncing, setAccountSyncing] = useState(true);
  const [accountSyncMessage, setAccountSyncMessage] = useState(
    'Đang kiểm tra phiên đăng nhập của bạn...'
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [userCharacter, setUserCharacter] = useState<CharacterDoc | null>(null);
  const [guestCharacter, setGuestCharacter] = useState<CharacterDoc | null>(loadGuestCharacter);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [entered, setEntered] = useState(false);
  const [forceAuthModal, setForceAuthModal] = useState(false);

  // Full-screen Game Loading Screen state (loads 3D scene, UI, schedules & audio before play)
  const [sceneReady, setSceneReady] = useState(false);
  const [audioPrewarmed, setAudioPrewarmed] = useState(false);
  const [scheduleGracePassed, setScheduleGracePassed] = useState(false);
  const [loadingMinTimeElapsed, setLoadingMinTimeElapsed] = useState(false);
  const [gameLoadingDismissed, setGameLoadingDismissed] = useState(false);
  const [needsAudioTap, setNeedsAudioTap] = useState(false);

  // Character Studio state
  const [charModalOpen, setCharModalOpen] = useState(false);
  const [charSaving, setCharSaving] = useState(false);

  // Live Firestore collections (schedules & sanctuary configs shared with Guests and Signed-in Users)
  const [attendingCharacters, setAttendingCharacters] = useState<CharacterDoc[]>([]);
  const [schedules, setSchedules] = useState<PrayerScheduleDoc[]>([]);
  const [schedulesLoaded, setSchedulesLoaded] = useState(false);
  const [firestoreIntentions, setFirestoreIntentions] = useState<FirestoreIntentionDoc[]>([]);
  const [savedSanctuaryDocs, setSavedSanctuaryDocs] = useState<
    Partial<Record<SanctuaryId, SanctuaryConfigFirestoreDoc>>
  >({});
  const [gameWallet, setGameWallet] = useState<GameWalletDoc | null>(null);
  const [userPokerWallet, setUserPokerWallet] = useState<PokerWalletDoc | null>(null);
  const [allGameWallets, setAllGameWallets] = useState<GameWalletDoc[]>([]);
  const [pokerWallets, setPokerWallets] = useState<PokerWalletDoc[]>([]);
  const [cloudAwards, setCloudAwards] = useState<CommemorativeAwardDoc[]>([]);
  const [myVoucherRedemptions, setMyVoucherRedemptions] = useState<VoucherRedemptionDoc[]>([]);
  const [allVoucherRedemptions, setAllVoucherRedemptions] = useState<VoucherRedemptionDoc[]>([]);
  const [dailyRewardDoc, setDailyRewardDoc] = useState<DailyRewardDoc | null>(null);

  // Sanctuary & Prayer Mode state
  const [sanctuaryId, setSanctuaryId] = useState<SanctuaryId>('taize');
  const [activeScheduleId, setActiveScheduleId] = useState<string>('');
  const [activeSampleSchedule, setActiveSampleSchedule] = useState<PrayerScheduleDoc | null>(null);
  const [zenMode, setZenMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activePopover, setActivePopover] = useState<DockPopover>('none');

  // Modals
  const [candleModalOpen, setCandleModalOpen] = useState(false);
  const [candleWallOpen, setCandleWallOpen] = useState(false);
  const [topUpStoreOpen, setTopUpStoreOpen] = useState(false);
  const [topUpStoreTab, setTopUpStoreTab] = useState<StoreTab>('packages');
  const [trophyModalOpen, setTrophyModalOpen] = useState(false);
  const [beerVoucherModalOpen, setBeerVoucherModalOpen] = useState(false);
  const [dailyRewardModalOpen, setDailyRewardModalOpen] = useState(false);
  const [scriptureModalOpen, setScriptureModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  // Deterministic daily Scripture reading for today's date
  const [verseIndex, setVerseIndex] = useState(
    () => Math.floor(Date.now() / 86400000) % SCRIPTURES.length
  );

  // Ticker & feedback
  const [intentionIndex, setIntentionIndex] = useState(0);
  const [prayerSpawnTrigger, setPrayerSpawnTrigger] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Audio, Sung Vocals & Bilingual Display (Vietnamese & English Only)
  const audioRef = useRef<TaizeAudioEngine | null>(null);
  const userMutedAudioRef = useRef(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [naturePlaying, setNaturePlaying] = useState(false);
  const [vocalLang, setVocalLang] = useState<VocalLanguageMode>('vi');
  const [displayLang, setDisplayLang] = useState<DisplayLanguage>('both');
  const [volume, setVolume] = useState(0.78);
  const [chantId, setChantId] = useState<string>(TAIZE_CHANTS[0].id);
  const [chantLineIndex, setChantLineIndex] = useState(0);
  const [showLyrics, setShowLyrics] = useState(true);

  // Silent Prayer Timer
  const [timerActive, setTimerActive] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState(5);
  const [remainingSeconds, setRemainingSeconds] = useState(300);

  // Pending display name during Register flow
  const pendingRegNameRef = useRef<string>('');
  const pendingRegModeRef = useRef<'login' | 'register'>('login');

  const isAdmin = userProfile?.role === 'admin';
  const activeCharacter = firebaseUser ? userCharacter : guestCharacter;

  // Sync URL hash for clean 2-site navigation (#/user vs #/admin)
  useEffect(() => {
    const onHashChange = () => {
      setSiteMode(readInitialSiteMode());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateSite = useCallback((nextSite: AppSiteMode, previewSanctuary?: SanctuaryId) => {
    setSiteMode(nextSite);
    window.location.hash = nextSite === 'admin' ? '#/admin' : '#/user';
    if (nextSite === 'user') {
      if (previewSanctuary) {
        setSanctuaryId(previewSanctuary);
        setUserZone('community');
      }
      setEntered(true);
    }
  }, []);

  // Merge base sanctuary definitions with Admin's live Firestore overrides
  const resolvedSanctuaries = useMemo<SanctuaryConfig[]>(() => {
    return SANCTUARIES.map((base) => {
      const override = savedSanctuaryDocs[base.id];
      if (!override) return base;
      return {
        ...base,
        name: override.name || base.name,
        nameEn: override.nameEn || base.nameEn,
        subtitle: override.subtitle || base.subtitle,
        subtitleEn: override.subtitleEn || base.subtitleEn,
        defaultCenterpieceId: override.centerpieceId || base.defaultCenterpieceId,
        defaultLightingMood: override.lightingMood || base.defaultLightingMood,
      };
    });
  }, [savedSanctuaryDocs]);

  const sanctuaryVisuals = useMemo<Record<SanctuaryId, SanctuaryVisualState>>(() => {
    const map = {} as Record<SanctuaryId, SanctuaryVisualState>;
    resolvedSanctuaries.forEach((s) => {
      map[s.id] = {
        centerpieceId: s.defaultCenterpieceId,
        lightingMood: s.defaultLightingMood,
      };
    });
    return map;
  }, [resolvedSanctuaries]);

  const sanctuaryCenterpieces = useMemo<Record<SanctuaryId, SacredCenterpieceId>>(() => {
    const map = {} as Record<SanctuaryId, SacredCenterpieceId>;
    resolvedSanctuaries.forEach((s) => {
      map[s.id] = s.defaultCenterpieceId;
    });
    return map;
  }, [resolvedSanctuaries]);

  const sanctuary = useMemo(
    () => resolvedSanctuaries.find((s) => s.id === sanctuaryId) ?? resolvedSanctuaries[0],
    [resolvedSanctuaries, sanctuaryId]
  );

  const activeChant = useMemo(
    () => TAIZE_CHANTS.find((c) => c.id === chantId) ?? TAIZE_CHANTS[0],
    [chantId]
  );

  const activeSchedule = useMemo(() => {
    if (activeSampleSchedule) return activeSampleSchedule;
    if (!activeScheduleId) return null;
    return schedules.find((s) => s.id === activeScheduleId) ?? null;
  }, [activeSampleSchedule, activeScheduleId, schedules]);

  const allIntentions = useMemo<LocalIntention[]>(() => {
    const cloudList: LocalIntention[] = firestoreIntentions.map((i) => ({
      id: i.id,
      text: i.text,
      author: i.characterName,
      sanctuaryId: i.sanctuaryId,
    }));
    return cloudList.length > 0 ? cloudList : INITIAL_INTENTIONS;
  }, [firestoreIntentions]);

  const userCoins = gameWallet?.coins ?? 0;
  const canClaimDailyReward = useMemo(() => {
    if (!firebaseUser) return true;
    const todayKey = getVietnamDateKey();
    return dailyRewardDoc?.lastClaimDate !== todayKey;
  }, [firebaseUser, dailyRewardDoc]);

  const openTopUpStore = useCallback((tab: StoreTab = 'packages') => {
    setTopUpStoreTab(tab);
    setTopUpStoreOpen(true);
  }, []);

  const openLuaMachStation = useCallback((tab: LuaMachInteractTab) => {
    if (tab === 'trophies') {
      setBeerVoucherModalOpen(false);
      setTrophyModalOpen(true);
    } else {
      setTrophyModalOpen(false);
      setBeerVoucherModalOpen(true);
    }
  }, []);

  const showSubtleToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4200);
  }, []);

  const handleToggleCameraPerspective = useCallback(() => {
    setCameraPerspective((prev) => {
      const next: CameraPerspective = prev === 'tpp' ? 'fpp' : 'tpp';
      showSubtleToast(
        next === 'fpp' ? 'Góc nhìn thứ 1 (FPP)' : 'Góc nhìn thứ 3 (TPP)'
      );
      return next;
    });
  }, [showSubtleToast]);

  // Initialize Web Audio Engine once + global mobile gesture unlock & tab-return resume
  useEffect(() => {
    const engine = new TaizeAudioEngine();
    audioRef.current = engine;
    let lastUnlockAttemptMs = 0;
    let needsResumeAfterHide = true;

    const handleUserGestureUnlock = () => {
      const now = performance.now();
      if (!needsResumeAfterHide && now - lastUnlockAttemptMs < 4000) return;
      lastUnlockAttemptMs = now;
      needsResumeAfterHide = false;
      engine.unlock();
      pokerSfx.unlock();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        needsResumeAfterHide = true;
        engine.unlock();
      } else {
        needsResumeAfterHide = true;
      }
    };

    window.addEventListener('pointerdown', handleUserGestureUnlock, { passive: true, capture: true });
    window.addEventListener('touchend', handleUserGestureUnlock, { passive: true, capture: true });
    window.addEventListener('click', handleUserGestureUnlock, { passive: true, capture: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', handleUserGestureUnlock, true);
      window.removeEventListener('touchend', handleUserGestureUnlock, true);
      window.removeEventListener('click', handleUserGestureUnlock, true);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  const isInChurchZone =
    siteMode === 'user' && (userZone === 'solo' || userZone === 'community');
  const isInHubCourtyard = siteMode === 'user' && userZone === 'hub';
  const isInstrumentalOnlyZone = siteMode !== 'user' || userZone !== 'community';

  // Keep audio engine strictly in soft melodic instrumental mode outside Community Prayer
  useEffect(() => {
    audioRef.current?.setInstrumentalOnly(isInstrumentalOnlyZone);
  }, [isInstrumentalOnlyZone]);

  // Strict zone soundscape separation:
  // - Outside in Hub courtyard (ngoài sảnh): time-of-day nature ambience ONLY (no church organ/chimes)
  // - Inside Church / Community Sanctuary (trong nhà thờ): church music ONLY (no outdoor hub nature)
  // - Recreation Lounge / Admin: quiet background (poker SFX only)
  // - Starts cleanly once the Game Loading Screen has completed & faded out
  useEffect(() => {
    const engine = audioRef.current;
    if (!engine || !entered || !gameLoadingDismissed) return;

    if (userMutedAudioRef.current) {
      engine.stopHubAmbience();
      engine.stopMusic();
      setMusicPlaying(false);
      return;
    }

    if (isInHubCourtyard) {
      engine.stopMusic();
      setMusicPlaying(false);
      engine.setVolume(volume);
      engine.startHubAmbience();
    } else if (isInChurchZone) {
      engine.stopHubAmbience();
      engine.setInstrumentalOnly(userZone === 'solo');
      engine.setVolume(Math.max(0.65, volume));
      engine.setVocalLanguage(vocalLang);
      engine.setChordKey(userZone === 'solo' ? 'f' : activeChant.chordKey);
      engine.startMusic();
      setMusicPlaying(true);
    } else {
      engine.stopHubAmbience();
      engine.stopMusic();
      setMusicPlaying(false);
    }
  }, [
    entered,
    gameLoadingDismissed,
    isInHubCourtyard,
    isInChurchZone,
    userZone,
    vocalLang,
    activeChant.chordKey,
    volume,
  ]);

  // Pre-warm audio engine & guarantee loading-screen milestones settle smoothly
  useEffect(() => {
    if (siteMode !== 'user' || !entered || gameLoadingDismissed) return;

    const graceId = window.setTimeout(() => setScheduleGracePassed(true), 2200);
    const minId = window.setTimeout(() => setLoadingMinTimeElapsed(true), 680);
    const audioId = window.setTimeout(() => {
      try {
        audioRef.current?.prewarm();
      } catch {
        // ignore audio init restrictions until user tap
      }
      setAudioPrewarmed(true);
    }, 180);

    return () => {
      clearTimeout(graceId);
      clearTimeout(minId);
      clearTimeout(audioId);
    };
  }, [siteMode, entered, gameLoadingDismissed]);

  const loadingAccountDone = authReady && !accountSyncing && (schedulesLoaded || scheduleGracePassed);
  const loadingAllReady =
    loadingAccountDone && sceneReady && audioPrewarmed && loadingMinTimeElapsed;

  useEffect(() => {
    if (siteMode !== 'user' || !entered || gameLoadingDismissed || !loadingAllReady) return;

    const unlocked = audioRef.current?.isAudioUnlocked() ?? false;
    if (unlocked) {
      setNeedsAudioTap(false);
      const id = window.setTimeout(() => {
        setGameLoadingDismissed(true);
      }, 320);
      return () => clearTimeout(id);
    }

    // Browser autoplay policy requires a single touch/click on mobile reload or auto-login
    setNeedsAudioTap(true);
  }, [siteMode, entered, gameLoadingDismissed, loadingAllReady]);

  const unlockAndStartAudio = useCallback(
    (selectedChantKey = activeChant.chordKey) => {
      const engine = audioRef.current;
      if (!engine) return;
      engine.unlock();
      engine.setVolume(volume);

      if (isInChurchZone) {
        userMutedAudioRef.current = false;
        engine.stopHubAmbience();
        engine.setInstrumentalOnly(isInstrumentalOnlyZone);
        engine.setVocalLanguage(vocalLang);
        engine.setChordKey(selectedChantKey);
        engine.startMusic();
        engine.playPrayerChime();
        setMusicPlaying(true);
      } else if (isInHubCourtyard) {
        engine.stopMusic();
        setMusicPlaying(false);
        engine.startHubAmbience();
      }
    },
    [isInChurchZone, isInHubCourtyard, isInstrumentalOnlyZone, volume, vocalLang, activeChant.chordKey]
  );

  // If user entered via auto-restored session (e.g. mobile reload or redirect return),
  // seamlessly wake the active zone soundscape on their very first tap anywhere.
  useEffect(() => {
    if (!entered || !gameLoadingDismissed) return;
    const onFirstTap = () => {
      const engine = audioRef.current;
      if (!engine || userMutedAudioRef.current) return;
      engine.unlock();
      if (isInHubCourtyard) {
        engine.startHubAmbience();
      } else if (isInChurchZone && !musicPlaying) {
        unlockAndStartAudio();
      }
    };
    window.addEventListener('pointerdown', onFirstTap, { once: true, passive: true });
    window.addEventListener('touchend', onFirstTap, { once: true, passive: true });
    window.addEventListener('click', onFirstTap, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstTap);
      window.removeEventListener('touchend', onFirstTap);
      window.removeEventListener('click', onFirstTap);
    };
  }, [entered, gameLoadingDismissed, isInHubCourtyard, isInChurchZone, musicPlaying, unlockAndStartAudio]);

  // Complete Google Sign-In after mobile redirect (signInWithRedirect)
  useEffect(() => {
    let active = true;
    let pendingAuth: { mode?: 'login' | 'register'; preferredName?: string; ts?: number } | null =
      null;

    try {
      const raw = window.sessionStorage.getItem(PENDING_AUTH_SESSION_KEY);
      if (raw) {
        pendingAuth = JSON.parse(raw) as {
          mode?: 'login' | 'register';
          preferredName?: string;
          ts?: number;
        };
        if (pendingAuth?.mode) pendingRegModeRef.current = pendingAuth.mode;
        if (pendingAuth?.preferredName) pendingRegNameRef.current = pendingAuth.preferredName;
        setAuthLoading(true);
        setAccountSyncing(true);
        setAccountSyncMessage('Đang hoàn tất đăng nhập Google trên thiết bị...');
      }
    } catch {
      // ignore storage restrictions
    }

    getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result?.user) {
          setAuthError(null);
          setUnauthorizedDomain(null);
          setAccountSyncing(true);
          setAccountSyncMessage('Đang đồng bộ hồ sơ & nhân vật 3D của bạn...');
        } else if (
          pendingAuth?.ts &&
          Date.now() - pendingAuth.ts < 60000 &&
          !auth.currentUser
        ) {
          // Some iOS Safari privacy settings drop cross-site redirect cookies; guide user cleanly
          window.setTimeout(() => {
            if (!active || auth.currentUser) return;
            setAuthError(
              'Trình duyệt điện thoại vừa chặn phiên chuyển hướng. Bạn có thể nhấn lại "Đăng nhập bằng Google" để mở cửa sổ xác thực hoặc tắt chặn cookie bên thứ ba trên Safari/Chrome.'
            );
          }, 900);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (isUnauthorizedDomainError(err) && typeof window !== 'undefined') {
          setUnauthorizedDomain(window.location.hostname || null);
        }
        const viMsg = mapFirebaseAuthErrorVi(err);
        if (viMsg) setAuthError(viMsg);
      })
      .finally(() => {
        try {
          window.sessionStorage.removeItem(PENDING_AUTH_SESSION_KEY);
        } catch {
          // ignore
        }
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setUserCharacter(null);
        setGameWallet(null);
        setUserPokerWallet(null);
        setAttendingCharacters([]);
        setAllGameWallets([]);
        setPokerWallets([]);
        setMyVoucherRedemptions([]);
        setAllVoucherRedemptions([]);
        setDailyRewardDoc(null);
        setAccountSyncing(false);
        setAuthReady(true);
        return;
      }

      setAccountSyncing(true);
      setAccountSyncMessage('Đang đồng bộ hồ sơ & nhân vật 3D của bạn...');
      try {
        const profile = await ensureUserProfile(user, pendingRegNameRef.current || undefined);
        setUserProfile(profile);

        setAccountSyncMessage('Đang tải dữ liệu nhân vật & phòng cầu nguyện...');
        const existingChar = await getUserCharacter(user.uid);
        if (existingChar) {
          setUserCharacter(existingChar);
          setSanctuaryId(existingChar.sanctuaryId);
          setActiveScheduleId(existingChar.activeScheduleId);
          if (!existingChar.isAttending) {
            void updateCharacterPresence(user.uid, { isAttending: true });
          }
          if (pendingRegModeRef.current === 'register') {
            setCharModalOpen(true);
          }
        } else {
          setCharModalOpen(true);
        }
        setForceAuthModal(false);
        setEntered(true);
      } catch (err) {
        console.error('Failed loading user profile:', err);
        setAuthError('Không thể tải hồ sơ người dùng. Vui lòng thử lại.');
      } finally {
        pendingRegNameRef.current = '';
        setAccountSyncing(false);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Public real-time Firestore listeners (schedules, sanctuary configs, 7-day prayer intentions & commemorative awards)
  useEffect(() => {
    const unsubSchedules = subscribePrayerSchedules((list) => {
      setSchedules(list);
      setSchedulesLoaded(true);
    });
    const unsubSanctuaries = subscribeSanctuaryConfigs((configMap) => {
      setSavedSanctuaryDocs(configMap);
    });
    const unsubIntentions = subscribeCommunityIntentions((list) => {
      setFirestoreIntentions(list);
    });
    const unsubAwards = subscribeCommemorativeAwards((list) => {
      setCloudAwards(list);
    });

    return () => {
      unsubSchedules();
      unsubSanctuaries();
      unsubIntentions();
      unsubAwards();
    };
  }, []);

  // Authenticated-only real-time Firestore listeners (characters, wallets & user's own beer vouchers)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const displayName = userProfile?.displayName || firebaseUser.displayName || 'Người chơi';
    void ensureGameWallet(firebaseUser.uid, displayName).catch(() => {
      // handled in firestoreService
    });

    const unsubChars = subscribeAttendingCharacters((chars) => {
      setAttendingCharacters(chars);
      const mine = chars.find((c) => c.uid === firebaseUser.uid);
      if (mine) setUserCharacter(mine);
    });
    const unsubGameWallet = subscribeGameWallet(firebaseUser.uid, (w) => {
      setGameWallet(w);
    });
    const unsubPokerWallet = subscribePokerWallet(firebaseUser.uid, (w) => {
      setUserPokerWallet(w);
    });
    const unsubMyVouchers = subscribeMyVoucherRedemptions(firebaseUser.uid, (items) => {
      setMyVoucherRedemptions(items);
    });
    const unsubDailyReward = subscribeDailyReward(firebaseUser.uid, (docData) => {
      setDailyRewardDoc(docData);
    });

    return () => {
      unsubChars();
      unsubGameWallet();
      unsubPokerWallet();
      unsubMyVouchers();
      unsubDailyReward();
    };
  }, [authReady, firebaseUser, userProfile?.displayName]);

  // Admin-only subscriptions for all player wallets & beer voucher redemptions
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin || siteMode !== 'admin') {
      setAllGameWallets([]);
      setPokerWallets([]);
      setAllVoucherRedemptions([]);
      return;
    }
    const unsubGameWallets = subscribeAllGameWallets((wallets) => {
      setAllGameWallets(wallets);
    });
    const unsubWallets = subscribeAllPokerWallets((wallets) => {
      setPokerWallets(wallets);
    });
    const unsubVouchers = subscribeAllVoucherRedemptions((items) => {
      setAllVoucherRedemptions(items);
    });
    return () => {
      unsubGameWallets();
      unsubWallets();
      unsubVouchers();
    };
  }, [authReady, firebaseUser, isAdmin, siteMode]);

  // Cycle Community Intentions softly
  useEffect(() => {
    const id = window.setInterval(() => {
      setIntentionIndex((prev) => (prev + 1) % Math.max(1, allIntentions.length));
    }, 8500);
    return () => clearInterval(id);
  }, [allIntentions.length]);

  // Cycle Chant lines every 7.2s (ONLY in Admin/Community prayer — never in Solo Church)
  useEffect(() => {
    if (
      !entered ||
      siteMode !== 'user' ||
      userZone !== 'community' ||
      (!showLyrics && !musicPlaying)
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setChantLineIndex((prev) => (prev + 1) % activeChant.lines.length);
    }, 7200);
    return () => clearInterval(id);
  }, [entered, siteMode, userZone, showLyrics, musicPlaying, activeChant.lines.length]);

  // Trigger sung choral vocals ONLY in Admin/Community prayer (Solo Church has soft instrumental only)
  useEffect(() => {
    if (!entered || siteMode !== 'user' || userZone !== 'community' || !musicPlaying) {
      return;
    }
    audioRef.current?.singChantPhrase(activeChant, chantLineIndex);
  }, [entered, siteMode, userZone, musicPlaying, activeChant, chantLineIndex]);

  // Timer countdown tick
  useEffect(() => {
    if (!timerActive || !timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          audioRef.current?.playPrayerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerActive, timerRunning]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping) {
        if (e.key === 'Escape') {
          setCandleModalOpen(false);
          setCandleWallOpen(false);
          setTopUpStoreOpen(false);
          setTrophyModalOpen(false);
          setBeerVoucherModalOpen(false);
          setDailyRewardModalOpen(false);
          setScriptureModalOpen(false);
          setScheduleModalOpen(false);
        }
        return;
      }

      if (e.key === 'Escape') {
        setCandleModalOpen(false);
        setCandleWallOpen(false);
        setTopUpStoreOpen(false);
        setTrophyModalOpen(false);
        setBeerVoucherModalOpen(false);
        setDailyRewardModalOpen(false);
        setScriptureModalOpen(false);
        setScheduleModalOpen(false);
        setActivePopover('none');
      } else if (e.key === 'h' || e.key === 'H') {
        if (!zenMode && siteMode === 'user' && (userZone === 'solo' || userZone === 'community')) {
          setDockCollapsed((c) => !c);
        }
      } else if (e.key === 'z' || e.key === 'Z') {
        if (
          entered &&
          siteMode === 'user' &&
          (userZone === 'solo' || userZone === 'community') &&
          !charModalOpen
        ) {
          setZenMode((z) => !z);
          setActivePopover('none');
        }
      } else if (e.key === 'v' || e.key === 'V') {
        if (
          entered &&
          siteMode === 'user' &&
          userZone !== 'recreation' &&
          !charModalOpen &&
          !candleModalOpen &&
          !candleWallOpen &&
          !topUpStoreOpen &&
          !trophyModalOpen &&
          !beerVoucherModalOpen &&
          !dailyRewardModalOpen &&
          !scriptureModalOpen &&
          !scheduleModalOpen
        ) {
          handleToggleCameraPerspective();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    entered,
    zenMode,
    charModalOpen,
    candleModalOpen,
    candleWallOpen,
    topUpStoreOpen,
    trophyModalOpen,
    beerVoucherModalOpen,
    dailyRewardModalOpen,
    scriptureModalOpen,
    scheduleModalOpen,
    siteMode,
    userZone,
    handleToggleCameraPerspective,
  ]);

  const inAppWebView = useMemo(() => isInAppWebView(), []);

  // Google Auth Handler (Popup-First for AI Studio & Mobile/Desktop + Automatic Redirect Fallback)
  const handleGoogleAuth = useCallback(
    async (
      mode: 'login' | 'register',
      preferredName?: string,
      method: 'auto' | 'redirect' | 'popup' = 'auto'
    ) => {
      setAuthError(null);
      setUnauthorizedDomain(null);
      pendingRegModeRef.current = mode;
      pendingRegNameRef.current = preferredName?.trim() || '';

      if (inAppWebView) {
        setAuthError(
          'Trình duyệt tích hợp bên trong ứng dụng (Zalo, Facebook, Messenger, TikTok...) không cho phép đăng nhập Google. Vui lòng sao chép liên kết và mở bằng trình duyệt Safari hoặc Chrome.'
        );
        return;
      }

      const inFrame = isInIframe();
      const useRedirect = method === 'redirect' && !inFrame;

      setAuthLoading(true);
      try {
        if (useRedirect) {
          try {
            window.sessionStorage.setItem(
              PENDING_AUTH_SESSION_KEY,
              JSON.stringify({
                mode,
                preferredName: preferredName?.trim() || '',
                ts: Date.now(),
              })
            );
          } catch {
            // ignore storage errors
          }
          await signInWithRedirect(auth, googleProvider);
          return;
        }

        await signInWithPopup(auth, googleProvider);
        setAccountSyncing(true);
        setAccountSyncMessage('Đang đồng bộ hồ sơ & nhân vật 3D của bạn...');
        audioRef.current?.unlock();
        setAuthLoading(false);
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code ?? '')
            : '';
        // Never auto-fallback to signInWithRedirect on mobile browsers because
        // iOS Safari (ITP) and modern Chrome partition cross-site firebaseapp.com cookies.
        const onMobile = isMobileBrowser();
        const shouldAutoFallbackToRedirect =
          !inFrame &&
          !onMobile &&
          method !== 'popup' &&
          (code === 'auth/popup-blocked' ||
            code === 'auth/operation-not-supported-in-this-environment');

        if (shouldAutoFallbackToRedirect) {
          try {
            window.sessionStorage.setItem(
              PENDING_AUTH_SESSION_KEY,
              JSON.stringify({
                mode,
                preferredName: preferredName?.trim() || '',
                ts: Date.now(),
              })
            );
          } catch {
            // ignore
          }
          try {
            await signInWithRedirect(auth, googleProvider);
            return;
          } catch (redirectErr: unknown) {
            if (isUnauthorizedDomainError(redirectErr) && typeof window !== 'undefined') {
              setUnauthorizedDomain(window.location.hostname || null);
            }
            const viErr = mapFirebaseAuthErrorVi(redirectErr);
            if (viErr) setAuthError(viErr);
            setAuthLoading(false);
            return;
          }
        }

        if (isUnauthorizedDomainError(err) && typeof window !== 'undefined') {
          setUnauthorizedDomain(window.location.hostname || null);
        }
        const viMsg = mapFirebaseAuthErrorVi(err);
        if (viMsg) setAuthError(viMsg);
        setAuthLoading(false);
      }
    },
    [inAppWebView]
  );

  const handleGuestContinue = useCallback(() => {
    setAuthError(null);
    setUnauthorizedDomain(null);
    setForceAuthModal(false);
    userMutedAudioRef.current = false;
    audioRef.current?.unlock();
    setEntered(true);
  }, []);

  const handleEnterGameWithSound = useCallback(() => {
    userMutedAudioRef.current = false;
    unlockAndStartAudio();
    setNeedsAudioTap(false);
    setGameLoadingDismissed(true);
  }, [unlockAndStartAudio]);

  const handleEnterGameMuted = useCallback(() => {
    userMutedAudioRef.current = true;
    audioRef.current?.stopHubAmbience();
    audioRef.current?.stopMusic();
    setMusicPlaying(false);
    setNeedsAudioTap(false);
    setGameLoadingDismissed(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    if (firebaseUser && userCharacter) {
      try {
        await updateCharacterPresence(firebaseUser.uid, { isAttending: false });
      } catch {
        // ignore presence cleanup failure during signout
      }
    }
    await signOut(auth);
    setActiveScheduleId('');
    setActiveSampleSchedule(null);
    showSubtleToast('Đã đăng xuất khỏi tài khoản');
  }, [firebaseUser, userCharacter, showSubtleToast]);

  // User Site Zone Movement (Crossroads Hub <-> Community Prayer <-> Solo Private Church <-> Recreation Lounge)
  const handleChangeUserZone = useCallback(
    (nextZone: UserSiteZone) => {
      setUserZone(nextZone);
      setActivePopover('none');
      setNearbyPortal(null);
      setInLaVangZone(false);
      setLuaMachArea(null);
      setHubGrottoPosture(null);
      setHubBenchZone(null);
      if (nextZone === 'recreation' || nextZone === 'hub') {
        setZenMode(false);
      }
      if (firebaseUser && userCharacter) {
        void updateCharacterPresence(firebaseUser.uid, {
          isAttending: nextZone === 'community' || nextZone === 'solo',
          activeScheduleId: nextZone === 'community' ? activeScheduleId : '',
          ...(nextZone === 'solo' ? { posture: 'seated' } : {}),
        });
      }
      if (nextZone === 'hub') {
        setActiveScheduleId('');
        setActiveSampleSchedule(null);
        const engine = audioRef.current;
        if (engine) {
          engine.unlock();
          engine.stopMusic();
          setMusicPlaying(false);
          engine.startHubAmbience();
        }
        showSubtleToast('Quảng trường Lúa Mạch Land');
      } else if (nextZone === 'solo') {
        setActiveScheduleId('');
        setActiveSampleSchedule(null);
        setChurchPosture('sit');
        // Soft melodic instrumental church music ONLY — zero spoken narration guide!
        const engine = audioRef.current;
        if (engine) {
          engine.unlock();
          engine.stopHubAmbience();
          engine.setInstrumentalOnly(true);
          engine.setVolume(Math.max(0.65, volume));
          engine.setChordKey('f');
          if (!userMutedAudioRef.current) {
            engine.startMusic();
            setMusicPlaying(true);
          }
          engine.playPrayerChime();
        }
        showSubtleToast('Đã vào Nhà Thờ');
      } else if (nextZone === 'recreation') {
        const engine = audioRef.current;
        if (engine) {
          engine.stopHubAmbience();
          engine.stopMusic();
          setMusicPlaying(false);
        }
        showSubtleToast('Khu Vui Chơi');
      } else {
        const engine = audioRef.current;
        if (engine) {
          engine.unlock();
          engine.stopHubAmbience();
          engine.setInstrumentalOnly(false);
          if (!userMutedAudioRef.current) {
            engine.startMusic();
            setMusicPlaying(true);
          }
          engine.playPrayerChime();
        }
        showSubtleToast('Đã vào giờ cầu nguyện');
      }
    },
    [
      firebaseUser,
      userCharacter,
      activeScheduleId,
      musicPlaying,
      volume,
      showSubtleToast,
    ]
  );

  const syncChurchPostureState = useCallback(
    (nextPosture: ChurchPosture) => {
      setChurchPosture(nextPosture);
      const mappedPosture =
        nextPosture === 'kneel'
          ? 'kneeling'
          : nextPosture === 'stand'
            ? 'standing'
            : 'seated';
      if (firebaseUser && userCharacter) {
        void updateCharacterPresence(firebaseUser.uid, {
          posture: mappedPosture,
          isAttending: true,
        });
      }
    },
    [firebaseUser, userCharacter]
  );

  const handleChangeChurchPosture = useCallback(
    (nextPosture: ChurchPosture) => {
      setChurchPostureCommand((prev) => ({
        posture: nextPosture,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      syncChurchPostureState(nextPosture);
    },
    [syncChurchPostureState]
  );

  const handleWalkToDestination = useCallback(
    (portalId: HubPortalId | 'la_vang' | 'lua_mach') => {
      setWalkCommand((prev) => ({ portalId, nonce: (prev?.nonce ?? 0) + 1 }));
      if (portalId === 'la_vang') {
        showSubtleToast('Đang đến Đài Đức Mẹ');
      } else if (portalId === 'lua_mach') {
        showSubtleToast('Đang đến Khu Lúa Mạch');
      }
    },
    [showSubtleToast]
  );

  const handleEnterPortal = useCallback(
    (portalId: HubPortalId) => {
      if (portalId === 'solo_chapel') {
        handleChangeUserZone('solo');
      } else {
        handleChangeUserZone('recreation');
      }
    },
    [handleChangeUserZone]
  );

  // Save 3D Character Customization (Firestore for signed-in users, localStorage for guests)
  const handleSaveCharacter = useCallback(
    async (data: Omit<CharacterDoc, 'uid' | 'createdAt' | 'updatedAt'>) => {
      setCharSaving(true);
      try {
        if (firebaseUser) {
          await saveUserCharacter(firebaseUser.uid, data, Boolean(userCharacter));
          setUserCharacter({
            uid: firebaseUser.uid,
            ...data,
          });
        } else {
          const nextGuest: CharacterDoc = {
            uid: 'guest-local',
            ...data,
          };
          setGuestCharacter(nextGuest);
          try {
            window.localStorage.setItem(GUEST_CHARACTER_KEY, JSON.stringify(nextGuest));
          } catch {
            // ignore storage errors
          }
        }
        if (data.posture === 'seated') setChurchPosture('sit');
        else if (data.posture === 'kneeling') setChurchPosture('kneel');
        else if (data.posture === 'standing') setChurchPosture('stand');

        setCharModalOpen(false);
        if (isInChurchZone) {
          audioRef.current?.playPrayerChime();
        }
        showSubtleToast(`Đã lưu tùy chỉnh nhân vật "${data.characterName}"`);
      } finally {
        setCharSaving(false);
      }
    },
    [firebaseUser, userCharacter, isInChurchZone, showSubtleToast]
  );

  // Switch Sanctuary manually -> switches to Free Prayer mode & moves user's 3D character
  const handleSelectSanctuary = useCallback(
    (nextId: SanctuaryId) => {
      setSanctuaryId(nextId);
      setActiveScheduleId('');
      setActiveSampleSchedule(null);
      audioRef.current?.updateSanctuaryNatureProfile(nextId);
      if (firebaseUser && userCharacter) {
        void updateCharacterPresence(firebaseUser.uid, {
          sanctuaryId: nextId,
          activeScheduleId: '',
          isAttending: userZone === 'community',
        });
      }
    },
    [firebaseUser, userCharacter, userZone]
  );

  // Join Admin-Scheduled Prayer Session -> moves character into community chapel & syncs chant
  const handleJoinSchedule = useCallback(
    (sched: PrayerScheduleDoc, isRealFirestoreDoc: boolean) => {
      const availability = getScheduleAvailability(sched);
      if (!availability.canJoin) {
        showSubtleToast(
          availability.state === 'upcoming'
            ? `Chưa tới giờ cầu nguyện (${availability.dateTimeLabel})`
            : 'Khung giờ cầu nguyện này đã kết thúc'
        );
        return;
      }
      setUserZone('community');
      setSanctuaryId(sched.sanctuaryId);
      setChantId(sched.chantId);
      setChantLineIndex(0);
      const foundChant = TAIZE_CHANTS.find((c) => c.id === sched.chantId) ?? TAIZE_CHANTS[0];
      const engine = audioRef.current;
      if (engine) {
        engine.unlock();
        engine.stopHubAmbience();
        engine.setInstrumentalOnly(false);
        engine.setChordKey(foundChant.chordKey);
        engine.updateSanctuaryNatureProfile(sched.sanctuaryId);
        if (!userMutedAudioRef.current) {
          engine.startMusic();
          setMusicPlaying(true);
        }
        engine.playPrayerChime();
      }

      if (isRealFirestoreDoc) {
        setActiveScheduleId(sched.id);
        setActiveSampleSchedule(null);
        if (firebaseUser && userCharacter) {
          void updateCharacterPresence(firebaseUser.uid, {
            sanctuaryId: sched.sanctuaryId,
            activeScheduleId: sched.id,
            isAttending: true,
          });
        }
      } else {
        setActiveScheduleId('');
        setActiveSampleSchedule(sched);
        if (firebaseUser && userCharacter) {
          void updateCharacterPresence(firebaseUser.uid, {
            sanctuaryId: sched.sanctuaryId,
            activeScheduleId: '',
            isAttending: true,
          });
        }
      }
      showSubtleToast(`Đang tham dự: ${sched.title}`);
    },
    [firebaseUser, userCharacter, showSubtleToast]
  );

  const handleSwitchFreePrayer = useCallback(() => {
    setActiveScheduleId('');
    setActiveSampleSchedule(null);
    if (firebaseUser && userCharacter) {
      void updateCharacterPresence(firebaseUser.uid, {
        activeScheduleId: '',
        isAttending: userZone === 'community',
      });
    }
    showSubtleToast('Đã chuyển sang chế độ Cầu nguyện tự do');
  }, [firebaseUser, userCharacter, userZone, showSubtleToast]);

  // Admin Schedule CRUD
  const handleCreateSchedule = useCallback(
    async (data: Omit<PrayerScheduleDoc, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => {
      if (!firebaseUser || !isAdmin) return;
      await createPrayerSchedule(firebaseUser.uid, data);
      showSubtleToast(`Đã tạo khung giờ cầu nguyện "${data.title}"`);
    },
    [firebaseUser, isAdmin, showSubtleToast]
  );

  const handleUpdateScheduleStatus = useCallback(
    async (id: string, status: ScheduleStatus) => {
      if (!isAdmin) return;
      await updatePrayerSchedule(id, { status });
      showSubtleToast('Đã cập nhật trạng thái lịch cầu nguyện');
    },
    [isAdmin, showSubtleToast]
  );

  const handleUpdateScheduleDateTime = useCallback(
    async (
      id: string,
      patch: { scheduledDate: string; startTime: string; endTime: string }
    ) => {
      if (!isAdmin) return;
      await updatePrayerSchedule(id, patch);
      showSubtleToast('Đã cập nhật ngày giờ cầu nguyện');
    },
    [isAdmin, showSubtleToast]
  );

  const handleDeleteSchedule = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      await deletePrayerSchedule(id);
      if (activeScheduleId === id) setActiveScheduleId('');
      showSubtleToast('Đã xóa khung giờ cầu nguyện');
    },
    [isAdmin, activeScheduleId, showSubtleToast]
  );

  const handleSeedSampleSchedules = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    const todayStr = toLocalDateInputValue();
    for (const s of SAMPLE_SCHEDULES) {
      await createPrayerSchedule(firebaseUser.uid, {
        ...s,
        scheduledDate: todayStr,
      });
    }
    showSubtleToast('Đã khởi tạo 4 khung giờ cầu nguyện mẫu');
  }, [firebaseUser, isAdmin, showSubtleToast]);

  const handleAdminGrantGameCoins = useCallback(
    async (
      targetUid: string,
      characterName: string,
      amount: number,
      mode: 'add' | 'set' = 'add'
    ) => {
      if (!isAdmin) return;
      await adminGrantGameCoins(targetUid, characterName, amount, mode);
      showSubtleToast(
        mode === 'set'
          ? `Đã đặt ví Xu của ${characterName} thành ${formatCoins(amount)} ${CURRENCY_SHORT_VI}`
          : `Đã nạp +${formatCoins(amount)} ${CURRENCY_SHORT_VI} cho ${characterName}`
      );
    },
    [isAdmin, showSubtleToast]
  );

  const handleRequestTopUpPackage = useCallback(
    async (packageId: string, note: string) => {
      if (!firebaseUser) {
        setForceAuthModal(true);
        return;
      }
      const displayName =
        activeCharacter?.characterName || userProfile?.displayName || 'Người chơi';
      await requestCoinTopUpPackage(firebaseUser.uid, displayName, packageId, note);
      const pkg = getTopUpPackageById(packageId);
      showSubtleToast(
        pkg
          ? `Đã gửi yêu cầu nạp ${pkg.nameVi} (+${formatCoins(pkg.totalCoins)} ${CURRENCY_SHORT_VI})`
          : 'Đã gửi yêu cầu nạp Xu'
      );
    },
    [firebaseUser, activeCharacter, userProfile, showSubtleToast]
  );

  const handleExchangeCoinsToPokerChips = useCallback(
    async (coinsToSpend: number) => {
      if (!firebaseUser) {
        setForceAuthModal(true);
        return;
      }
      const displayName =
        activeCharacter?.characterName || userProfile?.displayName || 'Người chơi';
      const result = await exchangeCoinsForPokerChips(firebaseUser.uid, displayName, coinsToSpend);
      showSubtleToast(
        `Đã đổi ${formatCoins(coinsToSpend)} ${CURRENCY_SHORT_VI} → +${result.gainedChips.toLocaleString('vi-VN')} chip`
      );
    },
    [firebaseUser, activeCharacter, userProfile, showSubtleToast]
  );

  const handleExchangePokerChipsToCoins = useCallback(
    async (chipsToSpend: number) => {
      if (!firebaseUser) {
        setForceAuthModal(true);
        return;
      }
      const displayName =
        activeCharacter?.characterName || userProfile?.displayName || 'Người chơi';
      const result = await exchangePokerChipsForCoins(firebaseUser.uid, displayName, chipsToSpend);
      showSubtleToast(
        `Đã rút ${chipsToSpend.toLocaleString('vi-VN')} chip → +${formatCoins(result.gainedCoins)} ${CURRENCY_SHORT_VI}`
      );
    },
    [firebaseUser, activeCharacter, userProfile, showSubtleToast]
  );

  const handleRedeemBeerVoucher = useCallback(
    async (voucher: BeerVoucherOption, contactNote: string): Promise<string> => {
      if (!firebaseUser) {
        setForceAuthModal(true);
        throw new Error('Vui lòng đăng nhập để đổi Voucher Bia.');
      }
      const displayName =
        activeCharacter?.characterName || userProfile?.displayName || 'Người chơi';
      const res = await redeemBeerVoucher(firebaseUser.uid, displayName, voucher, contactNote);
      showSubtleToast(
        `Đã đổi ${voucher.titleVi} (${formatVnd(voucher.vndValue)}) · Mã ${res.voucherCode}`
      );
      return res.voucherCode;
    },
    [firebaseUser, activeCharacter, userProfile, showSubtleToast]
  );

  const handleClaimDailyReward = useCallback(async () => {
    if (!firebaseUser) {
      setForceAuthModal(true);
      throw new Error('Vui lòng đăng nhập để điểm danh.');
    }
    const displayName =
      activeCharacter?.characterName || userProfile?.displayName || 'Người chơi';
    const res = await claimDailyReward(firebaseUser.uid, displayName);
    showSubtleToast(
      res.milestoneBadge
        ? `Ngày ${res.totalDays}: +${formatCoins(res.rewardCoins)} ${CURRENCY_SHORT_VI} · ${res.milestoneBadge}`
        : `Điểm danh Ngày ${res.totalDays}: +${formatCoins(res.rewardCoins)} ${CURRENCY_SHORT_VI}`
    );
    return res;
  }, [firebaseUser, activeCharacter, userProfile, showSubtleToast]);

  const handleAdminUpdateVoucherRedemption = useCallback(
    async (
      redemption: VoucherRedemptionDoc,
      nextStatus: 'delivered' | 'refunded',
      adminNote: string
    ) => {
      if (!isAdmin) return;
      await adminUpdateVoucherRedemption(redemption, nextStatus, adminNote);
      showSubtleToast(
        nextStatus === 'delivered'
          ? `Đã xác nhận giao ${redemption.voucherTitle} (${redemption.voucherCode})`
          : `Đã hủy đơn ${redemption.voucherCode} & hoàn ${formatCoins(redemption.costCoins)} ${CURRENCY_SHORT_VI}`
      );
    },
    [isAdmin, showSubtleToast]
  );

  const handleCreateCommemorativeAward = useCallback(
    async (input: {
      title: string;
      eventName: string;
      seasonLabel: string;
      recipientName: string;
      description: string;
      medalStyle: CommemorativeMedalStyle;
    }) => {
      if (!firebaseUser || !isAdmin) return;
      await createCommemorativeAward(firebaseUser.uid, input);
      showSubtleToast(`Đã thêm kỷ niệm chương "${input.title}" vào Khu Lúa Mạch`);
    },
    [firebaseUser, isAdmin, showSubtleToast]
  );

  const handleDeleteCommemorativeAward = useCallback(
    async (awardId: string) => {
      if (!isAdmin) return;
      await deleteCommemorativeAward(awardId);
      showSubtleToast('Đã xóa kỷ niệm chương khỏi Khu Lúa Mạch');
    },
    [isAdmin, showSubtleToast]
  );

  const handleAdminGrantPokerChips = useCallback(
    async (
      targetUid: string,
      characterName: string,
      amount: number,
      mode: 'add' | 'set' = 'add'
    ) => {
      if (!isAdmin) return;
      await adminGrantPokerChips(targetUid, characterName, amount, mode);
      showSubtleToast(
        mode === 'set'
          ? `Đã đặt ví Poker của ${characterName} thành ${amount.toLocaleString('vi-VN')} chip`
          : `Đã nạp ${amount.toLocaleString('vi-VN')} chip Poker cho ${characterName}`
      );
    },
    [isAdmin, showSubtleToast]
  );

  // Admin Sanctuary & High-Resolution Sacred Statue/Artwork Save
  const handleSaveSanctuaryConfig = useCallback(
    async (
      targetId: SanctuaryId,
      input: {
        name: string;
        nameEn: string;
        subtitle: string;
        subtitleEn: string;
        centerpieceId: SacredCenterpieceId;
        lightingMood: LightingMoodId;
      }
    ) => {
      if (!firebaseUser || !isAdmin) return;
      const isExisting = Boolean(savedSanctuaryDocs[targetId]);
      await saveSanctuaryConfig(firebaseUser.uid, targetId, input, isExisting);
      showSubtleToast(`Đã cập nhật tượng thờ & không gian "${input.name}"`);
    },
    [firebaseUser, isAdmin, savedSanctuaryDocs, showSubtleToast]
  );

  const handleDeleteIntention = useCallback(
    async (intentionId: string) => {
      if (!isAdmin) return;
      await deleteCommunityIntention(intentionId);
      showSubtleToast('Đã gỡ ý nguyện khỏi bảng cộng đoàn');
    },
    [isAdmin, showSubtleToast]
  );

  // Submit Paid Prayer Candle Intention (costs 10 Xu Lúa Mạch & stays visible for 7 days)
  const handleSubmitPrayer = useCallback(
    async (text: string, author: string) => {
      if (!firebaseUser) {
        setForceAuthModal(true);
        throw new Error('Vui lòng đăng nhập để thắp nến gửi lời nguyện.');
      }
      const displayAuthor = author.trim() || activeCharacter?.characterName || 'Người hành hương';
      await createPaidCommunityIntention(firebaseUser.uid, displayAuthor, text, sanctuaryId);
      setIntentionIndex(0);
      setPrayerSpawnTrigger((n) => n + 1);
      if (isInChurchZone) {
        audioRef.current?.playPrayerChime();
      }
      showSubtleToast(
        `Đã thắp nến (-${formatCoins(CANDLE_INTENTION_COST)} ${CURRENCY_SHORT_VI})`
      );
    },
    [firebaseUser, activeCharacter, sanctuaryId, isInChurchZone, showSubtleToast]
  );

  // Audio control callbacks
  const handleToggleMusic = useCallback(() => {
    const engine = audioRef.current;
    if (!engine) return;
    engine.unlock();
    if (musicPlaying) {
      userMutedAudioRef.current = true;
      engine.stopMusic();
      setMusicPlaying(false);
    } else {
      userMutedAudioRef.current = false;
      engine.setVolume(volume);
      engine.setVocalLanguage(vocalLang);
      engine.setChordKey(activeChant.chordKey);
      engine.startMusic();
      engine.playPrayerChime();
      setMusicPlaying(true);
    }
  }, [musicPlaying, volume, vocalLang, activeChant.chordKey]);

  const handleToggleNature = useCallback(() => {
    const engine = audioRef.current;
    if (!engine) return;
    engine.unlock();
    const next = !naturePlaying;
    engine.setNatureAtmosphere(next, sanctuaryId);
    setNaturePlaying(next);
  }, [naturePlaying, sanctuaryId]);

  const handleChangeVocalLang = useCallback((mode: VocalLanguageMode) => {
    setVocalLang(mode);
    audioRef.current?.setVocalLanguage(mode);
  }, []);

  const handleChangeDisplayLang = useCallback((lang: DisplayLanguage) => {
    setDisplayLang(lang);
  }, []);

  const handleChangeVolume = useCallback((v: number) => {
    setVolume(v);
    audioRef.current?.unlock();
    audioRef.current?.setVolume(v);
  }, []);

  const handleSelectChant = useCallback((id: string) => {
    const found = TAIZE_CHANTS.find((c) => c.id === id);
    if (!found) return;
    setChantId(found.id);
    setChantLineIndex(0);
    audioRef.current?.setChordKey(found.chordKey);
  }, []);

  const handleNextVerse = useCallback(() => {
    setVerseIndex((prev) => {
      if (SCRIPTURES.length <= 1) return 0;
      let next = Math.floor(Math.random() * SCRIPTURES.length);
      if (next === prev) next = (prev + 1) % SCRIPTURES.length;
      return next;
    });
  }, []);

  const handleStartTimer = useCallback((minutes: number) => {
    setTimerMinutes(minutes);
    setRemainingSeconds(minutes * 60);
    setTimerActive(true);
    setTimerRunning(true);
    setActivePopover('none');
    audioRef.current?.playPrayerChime();
  }, []);

  // Merge user's own character with Firestore attending list
  const visibleAttendees = useMemo(() => {
    const map = new Map<string, CharacterDoc>();
    attendingCharacters.forEach((c) => map.set(c.uid, c));
    if (
      userCharacter &&
      userCharacter.isAttending &&
      (userZone === 'community' || userZone === 'solo')
    ) {
      map.set(userCharacter.uid, userCharacter);
    }
    return Array.from(map.values());
  }, [attendingCharacters, userCharacter, userZone]);

  const sanctuaryAttendeeCount = useMemo(() => {
    if (userZone === 'solo') return 1;
    return Math.max(
      1,
      visibleAttendees.filter((c) => c.sanctuaryId === sanctuaryId).length
    );
  }, [visibleAttendees, sanctuaryId, userZone]);

  // =========================================================================
  // SITE 2: DEDICATED ADMIN SITE (#/admin)
  // =========================================================================
  if (siteMode === 'admin') {
    return (
      <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0D0B0A] text-[#F5F0E6]">
        <AdminSite
          isAdmin={isAdmin}
          isAuthenticated={Boolean(firebaseUser)}
          userProfile={userProfile}
          schedules={schedules}
          resolvedSanctuaries={resolvedSanctuaries}
          savedSanctuaryDocs={savedSanctuaryDocs}
          attendees={visibleAttendees}
          intentions={firestoreIntentions}
          gameWallets={allGameWallets}
          pokerWallets={pokerWallets}
          voucherRedemptions={allVoucherRedemptions}
          commemorativeAwards={cloudAwards}
          onSwitchToUserSite={(previewId) => navigateSite('user', previewId)}
          onOpenAuth={() => setForceAuthModal(true)}
          onCreateSchedule={handleCreateSchedule}
          onUpdateScheduleStatus={handleUpdateScheduleStatus}
          onUpdateScheduleDateTime={handleUpdateScheduleDateTime}
          onDeleteSchedule={handleDeleteSchedule}
          onSeedSampleSchedules={handleSeedSampleSchedules}
          onSaveSanctuaryConfig={handleSaveSanctuaryConfig}
          onDeleteIntention={handleDeleteIntention}
          onAdminGrantGameCoins={handleAdminGrantGameCoins}
          onAdminGrantPokerChips={handleAdminGrantPokerChips}
          onAdminUpdateVoucherRedemption={handleAdminUpdateVoucherRedemption}
          onCreateCommemorativeAward={handleCreateCommemorativeAward}
          onDeleteCommemorativeAward={handleDeleteCommemorativeAward}
        />

        <AuthScreen
          visible={forceAuthModal}
          loading={authLoading}
          syncing={accountSyncing}
          syncMessage={accountSyncMessage}
          error={authError}
          unauthorizedDomain={unauthorizedDomain}
          firebaseProjectId={FIREBASE_PROJECT_ID}
          isInAppWebView={inAppWebView}
          onGoogleAuth={(mode, name) => handleGoogleAuth(mode, name, 'auto')}
          onGoogleRedirectAuth={(mode, name) => handleGoogleAuth(mode, name, 'redirect')}
          onCancelLoading={() => setAuthLoading(false)}
          onGuestContinue={() => {
            setAuthError(null);
            setUnauthorizedDomain(null);
            setForceAuthModal(false);
            navigateSite('user');
          }}
        />

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key="admin-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.3 }}
              className="pointer-events-none fixed bottom-6 right-6 z-50 rounded-xl border border-[#F59E0B]/40 bg-[#14100E]/95 px-5 py-2.5 text-xs text-[#F5F0E6] shadow-[0_12px_36px_rgba(0,0,0,0.6)]"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // =========================================================================
  // SITE 1: USER SITE (CROSSROADS HUB -> SOLO CHURCH / SCHEDULED PRAYER / RECREATION)
  // =========================================================================
  const showAuthScreen = !entered || forceAuthModal;
  const showGameLoadingScreen = entered && !forceAuthModal && !gameLoadingDismissed;
  const isHub = userZone === 'hub';
  const isSoloChurch = userZone === 'solo';
  const isRecreation = userZone === 'recreation';
  const isCommunityPrayer = userZone === 'community';

  let loadingProgress = 12;
  if (loadingAccountDone) loadingProgress += 30;
  else if (authReady) loadingProgress += 16;
  if (sceneReady) loadingProgress += 38;
  if (audioPrewarmed) loadingProgress += 15;
  if (loadingAllReady) loadingProgress = 100;
  loadingProgress = Math.min(100, loadingProgress);

  const loadingStatusLabel = !loadingAccountDone
    ? accountSyncMessage || 'Đang đồng bộ tài khoản...'
    : !sceneReady
      ? 'Đang tải không gian 3D...'
      : !audioPrewarmed
        ? 'Đang khởi tạo âm thanh...'
        : loadingAllReady && needsAudioTap
          ? 'Sẵn sàng · Chạm để vào'
          : 'Đang hoàn tất...';

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0D0B0A] text-[#F5F0E6] select-none">
      {/* Full-Viewport 3D Renderer: Crossroads Hub | Dedicated 3D Church | Scheduled 3D Sanctuaries */}
      <SceneCanvas
        mode={isHub ? 'hub' : isSoloChurch ? 'solo_church' : 'sanctuary'}
        sanctuary={sanctuaryId}
        entered={entered}
        soloMode={isSoloChurch}
        paused={isRecreation}
        sanctuaryVisuals={sanctuaryVisuals}
        prayerSpawnTrigger={prayerSpawnTrigger}
        initialUserCandleCount={Math.min(firestoreIntentions.length, 8)}
        attendees={visibleAttendees}
        currentUserUid={firebaseUser?.uid ?? null}
        selfCharacter={activeCharacter}
        walkCommand={walkCommand}
        churchPosture={churchPosture}
        churchPostureCommand={churchPostureCommand}
        hubGrottoPosture={hubGrottoPosture}
        hubPostureCommand={hubPostureCommand}
        cameraResetNonce={cameraResetNonce}
        cameraPerspective={cameraPerspective}
        joystickInputRef={joystickVectorRef}
        onSceneReady={() => setSceneReady(true)}
        onNearbyPortalChange={setNearbyPortal}
        onInLaVangZoneChange={(inZone) => {
          setInLaVangZone(inZone);
          if (inZone) {
            showSubtleToast('Đài Đức Mẹ');
          }
        }}
        onLuaMachAreaChange={(area) => {
          setLuaMachArea((prev) => {
            if (prev === null && area !== null) {
              showSubtleToast('Khu Lúa Mạch');
            }
            return area;
          });
        }}
        onOpenCandleWall={() => setCandleWallOpen(true)}
        onOpenLuaMachZone={openLuaMachStation}
        onEnterPortal={handleEnterPortal}
        onPostureChange={syncChurchPostureState}
        onHubGrottoPostureChange={(p, zone) => {
          setHubGrottoPosture(p);
          setHubBenchZone(zone ?? null);
          if (p === 'sit') {
            showSubtleToast(
              zone === 'lavang' ? 'Đang ngồi tại Đài Đức Mẹ' : 'Đang ngồi ghế đá'
            );
          } else if (p === 'kneel') {
            showSubtleToast('Đang quỳ tại Đài Đức Mẹ');
          }
        }}
      />

      {/* Cinematic Vignette */}
      {!isRecreation && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[5]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(13,11,10,0) 52%, rgba(13,11,10,0.54) 100%)',
          }}
        />
      )}

      {/* Sign In / Register Onboarding Screen with Mobile Account-Sync Loading */}
      <AuthScreen
        visible={showAuthScreen}
        loading={authLoading}
        syncing={!authReady || accountSyncing}
        syncMessage={accountSyncMessage}
        error={authError}
        unauthorizedDomain={unauthorizedDomain}
        firebaseProjectId={FIREBASE_PROJECT_ID}
        isInAppWebView={inAppWebView}
        onGoogleAuth={(mode, name) => handleGoogleAuth(mode, name, 'auto')}
        onGoogleRedirectAuth={(mode, name) => handleGoogleAuth(mode, name, 'redirect')}
        onCancelLoading={() => setAuthLoading(false)}
        onGuestContinue={handleGuestContinue}
      />

      {/* Full-Screen Game Loading Screen (ensures 3D world, UI & audio are fully loaded before entering) */}
      <GameLoadingScreen
        visible={showGameLoadingScreen}
        progress={loadingProgress}
        statusLabel={loadingStatusLabel}
        accountDone={loadingAccountDone}
        sceneDone={sceneReady}
        audioDone={audioPrewarmed}
        readyToEnter={loadingAllReady}
        needsAudioTap={needsAudioTap}
        onEnterWithSound={handleEnterGameWithSound}
        onEnterMuted={handleEnterGameMuted}
      />

      {/* Active User Site Interface once entered (zero Admin UI anywhere) */}
      {entered && !forceAuthModal && (
        <>
          {/* DEFAULT USER HUB: Shows ONLY upcoming schedules & 3-destination playable 3D world */}
          {isHub && (
            <UserHubOverlay
              schedules={schedules}
              userProfile={userProfile}
              userCharacter={activeCharacter}
              userCoins={userCoins}
              canClaimDailyReward={canClaimDailyReward}
              nearbyPortal={nearbyPortal}
              inLaVangZone={inLaVangZone}
              luaMachArea={luaMachArea}
              hubGrottoPosture={hubGrottoPosture}
              hubBenchZone={hubBenchZone}
              joystickVectorRef={joystickVectorRef}
              isTouchViewport={isTouchViewport}
              cameraPerspective={cameraPerspective}
              onToggleCameraPerspective={handleToggleCameraPerspective}
              onOpenScheduleModal={() => setScheduleModalOpen(true)}
              onWalkToDestination={handleWalkToDestination}
              onEnterPortalNow={handleEnterPortal}
              onChangeHubGrottoPosture={(p) => {
                setHubPostureCommand((prev) => ({
                  posture: p,
                  nonce: (prev?.nonce ?? 0) + 1,
                }));
              }}
              onResetCamera={() => setCameraResetNonce((n) => n + 1)}
              onOpenScripture={() => setScriptureModalOpen(true)}
              onOpenCandleModal={() => setCandleModalOpen(true)}
              onOpenCandleWall={() => setCandleWallOpen(true)}
              onOpenTrophyGallery={() => setTrophyModalOpen(true)}
              onOpenBeerVouchers={() => setBeerVoucherModalOpen(true)}
              onOpenDailyReward={() => setDailyRewardModalOpen(true)}
              onOpenTopUpStore={() => openTopUpStore('packages')}
              onOpenCharacter={() => setCharModalOpen(true)}
              onOpenAuth={() => setForceAuthModal(true)}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {/* CHURCH BAR: Zero control dock, zero vocal narration — ONLY Kneel, Sit, Stand, Today's Scripture + Customize */}
          {isSoloChurch && (
            <SoloChurchBar
              posture={churchPosture}
              isTouchViewport={isTouchViewport}
              joystickVectorRef={joystickVectorRef}
              cameraPerspective={cameraPerspective}
              onToggleCameraPerspective={handleToggleCameraPerspective}
              onChangePosture={handleChangeChurchPosture}
              onResetCamera={() => setCameraResetNonce((n) => n + 1)}
              onOpenTodayScripture={() => setScriptureModalOpen(true)}
              onOpenCharacter={() => setCharModalOpen(true)}
              onReturnHub={() => handleChangeUserZone('hub')}
            />
          )}

          {/* TopBar appears ONLY in Community Prayer (removed in Recreation Lounge as requested) */}
          {isCommunityPrayer && (
            <TopBar
              sanctuary={sanctuary}
              userZone={userZone}
              onChangeZone={handleChangeUserZone}
              activeSchedule={activeSchedule}
              activeIntention={allIntentions[intentionIndex] ?? null}
              totalCandles={BASE_SANCTUARY_CANDLES + firestoreIntentions.length}
              attendeeCount={sanctuaryAttendeeCount}
              userProfile={userProfile}
              userCharacter={activeCharacter}
              userCoins={userCoins}
              zenMode={zenMode}
              onToggleZen={() => {
                setZenMode((z) => !z);
                setActivePopover('none');
              }}
              onOpenTopUpStore={() => openTopUpStore('packages')}
              onOpenCharacter={() => setCharModalOpen(true)}
              onOpenAuth={() => setForceAuthModal(true)}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {/* Recreation & Waiting Lounge Overlay — 4 Game Rooms + Upcoming Prayer Schedules ONLY */}
          <AnimatePresence>
            {isRecreation && (
              <RecreationLounge
                currentUserUid={firebaseUser?.uid ?? null}
                userCoins={userCoins}
                schedules={schedules}
                resolvedSanctuaries={resolvedSanctuaries}
                sanctuaryCenterpieces={sanctuaryCenterpieces}
                userCharacter={activeCharacter}
                onOpenAuth={() => setForceAuthModal(true)}
                onOpenTopUpStore={openTopUpStore}
                onEnterCommunityPrayer={(sched) => {
                  if (sched) {
                    const isReal = schedules.some((s) => s.id === sched.id);
                    handleJoinSchedule(sched, isReal);
                  } else {
                    handleChangeUserZone('community');
                  }
                }}
                onReturnHub={() => handleChangeUserZone('hub')}
              />
            )}
          </AnimatePresence>

          {/* 4 Sanctuary Maps & Full Prayer HUD appear ONLY in Community Scheduled Prayer */}
          {isCommunityPrayer && (
            <>
              <BreathingTimer
                active={timerActive}
                running={timerRunning}
                remainingSeconds={remainingSeconds}
                totalSeconds={timerMinutes * 60}
                onToggleRun={() => setTimerRunning((r) => !r)}
                onReset={() => {
                  setRemainingSeconds(timerMinutes * 60);
                  setTimerRunning(false);
                }}
                onStop={() => {
                  setTimerActive(false);
                  setTimerRunning(false);
                }}
                zenMode={zenMode}
              />

              <ChantOverlay
                chant={activeChant}
                lineIndex={chantLineIndex}
                visible={showLyrics}
                displayLang={displayLang}
                dockCollapsed={dockCollapsed}
                zenMode={zenMode}
              />

              <BottomDock
                sanctuary={sanctuary}
                sanctuaries={resolvedSanctuaries}
                showSanctuarySwitcher={true}
                onSelectSanctuary={handleSelectSanctuary}
                collapsed={dockCollapsed}
                onToggleCollapsed={() => {
                  setDockCollapsed((c) => !c);
                  setActivePopover('none');
                }}
                zenMode={zenMode}
                activePopover={activePopover}
                onSetPopover={setActivePopover}
                onOpenCandleModal={() => setCandleModalOpen(true)}
                onOpenScripture={() => setScriptureModalOpen(true)}
                onOpenSchedule={() => setScheduleModalOpen(true)}
                onOpenCharacter={() => setCharModalOpen(true)}
                followingSchedule={Boolean(activeSchedule)}
                musicPlaying={musicPlaying}
                onToggleMusic={handleToggleMusic}
                naturePlaying={naturePlaying}
                onToggleNature={handleToggleNature}
                vocalLang={vocalLang}
                onChangeVocalLang={handleChangeVocalLang}
                displayLang={displayLang}
                onChangeDisplayLang={handleChangeDisplayLang}
                volume={volume}
                onChangeVolume={handleChangeVolume}
                activeChant={activeChant}
                onSelectChant={handleSelectChant}
                showLyrics={showLyrics}
                onToggleLyrics={() => setShowLyrics((v) => !v)}
                timerActive={timerActive}
                selectedMinutes={timerMinutes}
                onStartTimer={handleStartTimer}
              />
            </>
          )}

          {/* Subtle Toast (Safe-Area & Mobile Width Aware) */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                key="prayer-toast"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.35 }}
                className="pointer-events-none fixed top-[max(4.4rem,calc(env(safe-area-inset-top)+3.7rem))] sm:top-20 left-1/2 -translate-x-1/2 z-30 max-w-[92vw] rounded-2xl border border-[#F59E0B]/35 bg-[#14100E]/94 px-4 py-2 text-center text-xs text-[#F5F0E6] shadow-[0_10px_32px_rgba(0,0,0,0.58)] leading-snug"
              >
                {toastMessage}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Modals */}
          <CandleModal
            open={candleModalOpen}
            isSignedIn={Boolean(firebaseUser)}
            userCoins={userCoins}
            defaultAuthor={activeCharacter?.characterName || userProfile?.displayName || ''}
            onClose={() => setCandleModalOpen(false)}
            onOpenAuth={() => setForceAuthModal(true)}
            onOpenTopUp={() => openTopUpStore('packages')}
            onSubmitPrayer={handleSubmitPrayer}
          />

          <CandleIntentionsModal
            open={candleWallOpen}
            intentions={firestoreIntentions}
            userCoins={userCoins}
            onClose={() => setCandleWallOpen(false)}
            onOpenLightCandle={() => setCandleModalOpen(true)}
          />

          <TopUpStoreModal
            open={topUpStoreOpen}
            initialTab={topUpStoreTab}
            isSignedIn={Boolean(firebaseUser)}
            userUid={firebaseUser?.uid ?? null}
            characterName={
              activeCharacter?.characterName || userProfile?.displayName || 'Người chơi'
            }
            gameWallet={gameWallet}
            pokerWallet={userPokerWallet}
            onClose={() => setTopUpStoreOpen(false)}
            onOpenAuth={() => {
              setTopUpStoreOpen(false);
              setForceAuthModal(true);
            }}
            onOpenLuaMachVouchers={() => {
              setTopUpStoreOpen(false);
              setBeerVoucherModalOpen(true);
            }}
            onRequestTopUpPackage={handleRequestTopUpPackage}
            onExchangeCoinsToPokerChips={handleExchangeCoinsToPokerChips}
            onExchangePokerChipsToCoins={handleExchangePokerChipsToCoins}
          />

          <CommemorativeGalleryModal
            open={trophyModalOpen}
            cloudAwards={cloudAwards}
            onClose={() => setTrophyModalOpen(false)}
          />

          <BeerVoucherModal
            open={beerVoucherModalOpen}
            isSignedIn={Boolean(firebaseUser)}
            gameWallet={gameWallet}
            pokerWallet={userPokerWallet}
            myRedemptions={myVoucherRedemptions}
            onClose={() => setBeerVoucherModalOpen(false)}
            onOpenAuth={() => {
              setBeerVoucherModalOpen(false);
              setForceAuthModal(true);
            }}
            onOpenTopUpStore={(tab) => {
              setBeerVoucherModalOpen(false);
              openTopUpStore(tab ?? 'packages');
            }}
            onRedeemBeerVoucher={handleRedeemBeerVoucher}
          />

          <DailyRewardModal
            open={dailyRewardModalOpen}
            isSignedIn={Boolean(firebaseUser)}
            dailyReward={dailyRewardDoc}
            userCoins={userCoins}
            onClose={() => setDailyRewardModalOpen(false)}
            onOpenAuth={() => {
              setDailyRewardModalOpen(false);
              setForceAuthModal(true);
            }}
            onClaimDailyReward={handleClaimDailyReward}
          />

          <ScriptureModal
            open={scriptureModalOpen}
            verses={SCRIPTURES}
            verseIndex={verseIndex}
            displayLang={displayLang}
            onClose={() => setScriptureModalOpen(false)}
            onSelectVerse={setVerseIndex}
            onNextVerse={handleNextVerse}
          />

          <ScheduleModal
            open={scheduleModalOpen}
            isAuthenticated={Boolean(firebaseUser)}
            schedules={schedules}
            schedulesLoaded={schedulesLoaded}
            resolvedSanctuaries={resolvedSanctuaries}
            activeScheduleId={activeSampleSchedule?.id || activeScheduleId}
            attendees={visibleAttendees}
            showFreePrayerOption={isCommunityPrayer}
            onClose={() => setScheduleModalOpen(false)}
            onJoinSchedule={handleJoinSchedule}
            onSwitchFreePrayer={handleSwitchFreePrayer}
          />

          <CharacterCreatorModal
            open={charModalOpen}
            existingCharacter={activeCharacter}
            defaultName={
              activeCharacter?.characterName || userProfile?.displayName || 'Người hành hương'
            }
            activeSanctuary={sanctuaryId}
            activeScheduleId={activeScheduleId}
            saving={charSaving}
            allowClose={Boolean(activeCharacter) || !firebaseUser}
            onClose={() => setCharModalOpen(false)}
            onSave={handleSaveCharacter}
          />
        </>
      )}
    </div>
  );
}
