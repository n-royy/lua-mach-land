import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './config';
import {
  CANDLE_INTENTION_COST,
  getDailyRewardCoinsForDay,
  getMilestoneForDay,
  getVietnamDateKey,
  getVietnamYesterdayKey,
  INTENTION_TTL_MS,
  POKER_CHIPS_PER_COIN,
  type BeerVoucherOption,
  type CommemorativeMedalStyle,
} from '../data/currency';
import type { SanctuaryId } from '../data/prayers';
import { POKER_ROOMS } from '../data/pokerRooms';
import {
  BIG_BLIND,
  computePotSlices,
  createEmptyPokerTableState,
  SMALL_BLIND,
  type PokerGameState,
  type PokerPlayer,
} from '../game/pokerEngine';

export type CharacterGender = 'male' | 'female';
export type RobeColorId =
  | 'ivory'
  | 'obsidian'
  | 'indigo'
  | 'rose'
  | 'amber'
  | 'forest'
  | 'burgundy'
  | 'slate';
export type OutfitStyleId =
  | 'robe'
  | 'casual'
  | 'coat'
  | 'aodai'
  | 'm_suit'
  | 'm_shirt'
  | 'm_street_hoodie'
  | 'm_bomber'
  | 'm_aodai'
  | 'm_robe'
  | 'm_trench'
  | 'm_sweater'
  | 'f_dress'
  | 'f_blazer'
  | 'f_street_crop'
  | 'f_street_hoodie'
  | 'f_aodai'
  | 'f_robe'
  | 'f_coat_dress'
  | 'f_cardigan';
export type AccentColorId = 'gold' | 'ivory' | 'crimson' | 'sky' | 'forest' | 'rose';
export type BodyScaleId = 'compact' | 'standard' | 'tall';
export type SkinToneId = 'fair' | 'warm' | 'olive' | 'tan' | 'deep';
export type HairColorId = 'obsidian' | 'chestnut' | 'auburn' | 'silver' | 'golden';
export type HairStyleId =
  | 'short'
  | 'long'
  | 'bun'
  | 'parted'
  | 'hooded'
  | 'undercut'
  | 'wavy'
  | 'ponytail'
  | 'bob';
export type PrayerPostureId = 'seated' | 'kneeling' | 'standing' | 'candle';
export type ScheduleStatus = 'scheduled' | 'live' | 'ended';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  role: 'member' | 'admin';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CharacterDoc {
  uid: string;
  characterName: string;
  gender?: CharacterGender;
  robeColor: RobeColorId;
  outfitStyle?: OutfitStyleId;
  accentColor?: AccentColorId;
  bodyScale?: BodyScaleId;
  skinTone: SkinToneId;
  hairColor: HairColorId;
  hairStyle: HairStyleId;
  posture: PrayerPostureId;
  sanctuaryId: SanctuaryId;
  activeScheduleId: string;
  isAttending: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PrayerScheduleDoc {
  id: string;
  title: string;
  titleEn: string;
  sanctuaryId: SanctuaryId;
  chantId: string;
  scheduledDate?: string; // YYYY-MM-DD explicit calendar date
  startTime: string;
  endTime: string;
  daysLabel: string;
  hostNote: string;
  status: ScheduleStatus;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FirestoreIntentionDoc {
  id: string;
  uid: string;
  characterName: string;
  text: string;
  sanctuaryId: SanctuaryId;
  visibility: 'public';
  createdAt?: Timestamp;
  createdAtMs: number;
}

export interface PokerWalletDoc {
  uid: string;
  characterName: string;
  chips: number;
  totalAdminGranted: number;
  chipRequestPending: boolean;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GameWalletDoc {
  uid: string;
  characterName: string;
  coins: number;
  totalAdminTopUp: number;
  topUpRequestPending: boolean;
  pendingPackageId: string;
  pendingTopUpNote: string;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type VoucherRedemptionStatus = 'pending' | 'delivered' | 'refunded';

export interface VoucherRedemptionDoc {
  id: string;
  uid: string;
  characterName: string;
  voucherId: string;
  voucherTitle: string;
  voucherCode: string;
  vndValue: number;
  costCoins: number;
  contactNote: string;
  adminNote: string;
  status: VoucherRedemptionStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdAtMs: number;
}

export interface CommemorativeAwardDoc {
  id: string;
  title: string;
  eventName: string;
  seasonLabel: string;
  recipientName: string;
  description: string;
  medalStyle: CommemorativeMedalStyle;
  visibility: 'public';
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export async function ensureUserProfile(user: User, preferredName?: string): Promise<UserProfileDoc> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const isBootstrapAdmin =
    user.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfileDoc;
      if (isBootstrapAdmin && data.role !== 'admin') {
        await updateDoc(ref, {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
        return { ...data, role: 'admin' };
      }
      return data;
    }

    const displayName = clampString(
      preferredName || user.displayName || user.email?.split('@')[0] || 'Tín hữu',
      60
    );
    const payload = {
      uid: user.uid,
      email: clampString(user.email || '', 160),
      displayName: displayName || 'Tín hữu',
      role: (isBootstrapAdmin ? 'admin' : 'member') as 'member' | 'admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: payload.uid,
      email: payload.email,
      displayName: payload.displayName,
      role: payload.role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getUserCharacter(uid: string): Promise<CharacterDoc | null> {
  const path = `characters/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'characters', uid));
    if (!snap.exists()) return null;
    return snap.data() as CharacterDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserCharacter(
  uid: string,
  input: Omit<CharacterDoc, 'uid' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `characters/${uid}`;
  const ref = doc(db, 'characters', uid);
  const sanitized = {
    characterName: clampString(input.characterName, 40) || 'Người hành hương',
    gender: input.gender ?? 'male',
    robeColor: input.robeColor,
    outfitStyle: input.outfitStyle ?? (input.gender === 'female' ? 'f_dress' : 'm_suit'),
    accentColor: input.accentColor ?? 'gold',
    bodyScale: input.bodyScale ?? 'standard',
    skinTone: input.skinTone,
    hairColor: input.hairColor,
    hairStyle: input.hairStyle,
    posture: input.posture,
    sanctuaryId: input.sanctuaryId,
    activeScheduleId: clampString(input.activeScheduleId, 128),
    isAttending: Boolean(input.isAttending),
  };

  try {
    if (isExisting) {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateCharacterPresence(
  uid: string,
  patch: Partial<Pick<CharacterDoc, 'sanctuaryId' | 'activeScheduleId' | 'posture' | 'isAttending'>>
): Promise<void> {
  const path = `characters/${uid}`;
  try {
    await updateDoc(doc(db, 'characters', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAttendingCharacters(
  onChange: (chars: CharacterDoc[]) => void
): Unsubscribe {
  const path = 'characters';
  const q = query(collection(db, path), where('isAttending', '==', true), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as CharacterDoc);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePrayerSchedules(
  onChange: (schedules: PrayerScheduleDoc[]) => void
): Unsubscribe {
  const path = 'schedules';
  const q = query(collection(db, path), where('status', 'in', ['scheduled', 'live', 'ended']));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PrayerScheduleDoc, 'id'>),
        }))
        .sort((a, b) => {
          const dA = a.scheduledDate || '9999-99-99';
          const dB = b.scheduledDate || '9999-99-99';
          if (dA !== dB) return dA.localeCompare(dB);
          return a.startTime.localeCompare(b.startTime);
        });
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createPrayerSchedule(
  adminUid: string,
  input: Omit<PrayerScheduleDoc, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const scheduleId = `sched_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `schedules/${scheduleId}`;
  const payload: Record<string, unknown> = {
    title: clampString(input.title, 100),
    titleEn: clampString(input.titleEn, 100),
    sanctuaryId: input.sanctuaryId,
    chantId: clampString(input.chantId, 64),
    startTime: clampString(input.startTime, 10),
    endTime: clampString(input.endTime, 10),
    daysLabel: clampString(input.daysLabel, 60),
    hostNote: clampString(input.hostNote, 200),
    status: input.status,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(input.scheduledDate)) {
    payload.scheduledDate = input.scheduledDate;
  }

  try {
    await setDoc(doc(db, 'schedules', scheduleId), payload);
    return scheduleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePrayerSchedule(
  scheduleId: string,
  input: Partial<Omit<PrayerScheduleDoc, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `schedules/${scheduleId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (input.title !== undefined) cleanPatch.title = clampString(input.title, 100);
  if (input.titleEn !== undefined) cleanPatch.titleEn = clampString(input.titleEn, 100);
  if (input.sanctuaryId !== undefined) cleanPatch.sanctuaryId = input.sanctuaryId;
  if (input.chantId !== undefined) cleanPatch.chantId = clampString(input.chantId, 64);
  if (input.scheduledDate !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(input.scheduledDate)) {
    cleanPatch.scheduledDate = input.scheduledDate;
  }
  if (input.startTime !== undefined) cleanPatch.startTime = clampString(input.startTime, 10);
  if (input.endTime !== undefined) cleanPatch.endTime = clampString(input.endTime, 10);
  if (input.daysLabel !== undefined) cleanPatch.daysLabel = clampString(input.daysLabel, 60);
  if (input.hostNote !== undefined) cleanPatch.hostNote = clampString(input.hostNote, 200);
  if (input.status !== undefined) cleanPatch.status = input.status;

  try {
    await updateDoc(doc(db, 'schedules', scheduleId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePrayerSchedule(scheduleId: string): Promise<void> {
  const path = `schedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'schedules', scheduleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const expiredIntentionPurgeAttempted = new Set<string>();

export function subscribeCommunityIntentions(
  onChange: (intentions: FirestoreIntentionDoc[]) => void
): Unsubscribe {
  const path = 'intentions';
  const q = query(collection(db, path), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snapshot) => {
      const nowMs = Date.now();
      const activeList: FirestoreIntentionDoc[] = [];

      for (const d of snapshot.docs) {
        const raw = d.data() as Omit<FirestoreIntentionDoc, 'id' | 'createdAtMs'>;
        const rawMs = raw.createdAt?.toMillis?.();
        const createdAtMs = typeof rawMs === 'number' && rawMs > 0 ? rawMs : nowMs;
        const isExpired = typeof rawMs === 'number' && rawMs > 0 && nowMs - rawMs > INTENTION_TTL_MS;

        if (isExpired) {
          // Lazily purge expired (> 7 days) intentions from Firestore when a verified user is signed in
          if (auth.currentUser && !expiredIntentionPurgeAttempted.has(d.id)) {
            expiredIntentionPurgeAttempted.add(d.id);
            void deleteDoc(doc(db, 'intentions', d.id)).catch(() => {
              // ignore concurrent or permission cleanup errors
            });
          }
          continue;
        }

        activeList.push({
          id: d.id,
          ...raw,
          createdAtMs,
        });
      }

      activeList.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(activeList.slice(0, 100));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createPaidCommunityIntention(
  uid: string,
  characterName: string,
  text: string,
  sanctuaryId: SanctuaryId
): Promise<{ newCoins: number }> {
  const cleanText = clampString(text, 180);
  if (cleanText.length < 2) {
    throw new Error('Lời cầu nguyện cần tối thiểu 2 ký tự.');
  }

  const walletRef = doc(db, 'game_wallets', uid);
  const walletSnap = await getDoc(walletRef);
  const currentCoins = walletSnap.exists()
    ? Math.max(0, Math.floor((walletSnap.data() as GameWalletDoc).coins || 0))
    : 0;

  if (currentCoins < CANDLE_INTENTION_COST) {
    throw new Error('INSUFFICIENT_COINS');
  }

  const nextCoins = currentCoins - CANDLE_INTENTION_COST;
  const intentionId = `int_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const intentionRef = doc(db, 'intentions', intentionId);
  const cleanName = clampString(characterName, 40) || 'Người hành hương';

  try {
    const batch = writeBatch(db);
    batch.update(walletRef, {
      characterName: cleanName,
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(intentionRef, {
      uid,
      characterName: cleanName,
      text: cleanText,
      sanctuaryId,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { newCoins: nextCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `intentions/${intentionId}`);
    throw error;
  }
}

export async function deleteCommunityIntention(intentionId: string): Promise<void> {
  const path = `intentions/${intentionId}`;
  try {
    await deleteDoc(doc(db, 'intentions', intentionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SanctuaryConfigFirestoreDoc {
  sanctuaryId: SanctuaryId;
  name: string;
  nameEn: string;
  subtitle: string;
  subtitleEn: string;
  centerpieceId: import('../data/prayers').SacredCenterpieceId;
  lightingMood: import('../data/prayers').LightingMoodId;
  visibility: 'public';
  updatedBy: string;
  updatedAt?: Timestamp;
}

export function subscribeSanctuaryConfigs(
  onChange: (configs: Partial<Record<SanctuaryId, SanctuaryConfigFirestoreDoc>>) => void
): Unsubscribe {
  const path = 'sanctuary_configs';
  const q = query(collection(db, path), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Partial<Record<SanctuaryId, SanctuaryConfigFirestoreDoc>> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data() as SanctuaryConfigFirestoreDoc;
        map[data.sanctuaryId] = data;
      });
      onChange(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveSanctuaryConfig(
  adminUid: string,
  sanctuaryId: SanctuaryId,
  input: {
    name: string;
    nameEn: string;
    subtitle: string;
    subtitleEn: string;
    centerpieceId: import('../data/prayers').SacredCenterpieceId;
    lightingMood: import('../data/prayers').LightingMoodId;
  },
  isExisting: boolean
): Promise<void> {
  const path = `sanctuary_configs/${sanctuaryId}`;
  const ref = doc(db, 'sanctuary_configs', sanctuaryId);
  const cleanName = clampString(input.name, 80);
  const cleanNameEn = clampString(input.nameEn, 80);
  const cleanSub = clampString(input.subtitle, 180);
  const cleanSubEn = clampString(input.subtitleEn, 180);

  const safeFields = {
    name: cleanName.length >= 2 ? cleanName : 'Thánh Đường Cầu Nguyện',
    nameEn: cleanNameEn.length >= 2 ? cleanNameEn : 'Prayer Sanctuary',
    subtitle: cleanSub.length >= 2 ? cleanSub : 'Không gian thinh lặng cầu nguyện Taizé',
    subtitleEn: cleanSubEn.length >= 2 ? cleanSubEn : 'Quiet Taizé sanctuary of prayer',
    centerpieceId: input.centerpieceId,
    lightingMood: input.lightingMood,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(ref, safeFields);
    } else {
      await setDoc(ref, {
        sanctuaryId,
        visibility: 'public',
        ...safeFields,
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// =========================================================================
// POKER WALLET (ADMIN-FUNDED 10,000 STARTING CHIPS) & REAL-PLAYER TABLE
// =========================================================================

export async function ensurePokerWallet(
  uid: string,
  characterName: string
): Promise<PokerWalletDoc> {
  const path = `poker_wallets/${uid}`;
  const ref = doc(db, 'poker_wallets', uid);
  const cleanName = clampString(characterName, 40) || 'Người chơi';

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as PokerWalletDoc;
      return data;
    }

    const payload = {
      uid,
      characterName: cleanName,
      chips: 0,
      totalAdminGranted: 0,
      chipRequestPending: false,
      visibility: 'public' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid,
      characterName: cleanName,
      chips: 0,
      totalAdminGranted: 0,
      chipRequestPending: false,
      visibility: 'public',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribePokerWallet(
  uid: string,
  onChange: (wallet: PokerWalletDoc | null) => void
): Unsubscribe {
  const path = `poker_wallets/${uid}`;
  return onSnapshot(
    doc(db, 'poker_wallets', uid),
    (snap) => {
      onChange(snap.exists() ? (snap.data() as PokerWalletDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllPokerWallets(
  onChange: (wallets: PokerWalletDoc[]) => void
): Unsubscribe {
  const path = 'poker_wallets';
  const q = query(collection(db, path), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => d.data() as PokerWalletDoc)
        .sort((a, b) => {
          if (a.chipRequestPending !== b.chipRequestPending) {
            return a.chipRequestPending ? -1 : 1;
          }
          return (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0);
        });
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function requestAdminChips(uid: string, characterName: string): Promise<void> {
  const path = `poker_wallets/${uid}`;
  const ref = doc(db, 'poker_wallets', uid);
  const cleanName = clampString(characterName, 40) || 'Người chơi';
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        characterName: cleanName,
        chips: 0,
        totalAdminGranted: 0,
        chipRequestPending: true,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        characterName: cleanName,
        chipRequestPending: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnPokerWalletChips(
  uid: string,
  characterName: string,
  nextChips: number
): Promise<void> {
  const path = `poker_wallets/${uid}`;
  const cleanChips = Math.max(0, Math.min(100000000, Math.floor(nextChips)));
  try {
    await updateDoc(doc(db, 'poker_wallets', uid), {
      characterName: clampString(characterName, 40) || 'Người chơi',
      chips: cleanChips,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminGrantPokerChips(
  targetUid: string,
  characterName: string,
  amount: number,
  mode: 'add' | 'set' = 'add'
): Promise<void> {
  const path = `poker_wallets/${targetUid}`;
  const ref = doc(db, 'poker_wallets', targetUid);
  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const safeAmount = Math.max(0, Math.min(100000000, Math.floor(amount)));

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: targetUid,
        characterName: cleanName,
        chips: safeAmount,
        totalAdminGranted: safeAmount,
        chipRequestPending: false,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data() as PokerWalletDoc;
      const nextChips =
        mode === 'set'
          ? safeAmount
          : Math.min(100000000, Math.max(0, prev.chips + safeAmount));
      const added = mode === 'set' ? Math.max(0, safeAmount - prev.chips) : safeAmount;
      await updateDoc(ref, {
        characterName: cleanName,
        chips: nextChips,
        totalAdminGranted: Math.min(1000000000, (prev.totalAdminGranted || 0) + added),
        chipRequestPending: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

interface RawPokerTableDoc {
  roomId: string;
  visibility: 'public';
  phase: PokerGameState['phase'];
  handNumber: number;
  smallBlind: number;
  bigBlind: number;
  dealerIndex: number;
  sbIndex: number;
  bbIndex: number;
  activeSeatIndex: number;
  currentBet: number;
  minRaise: number;
  pot: number;
  autoRunout: boolean;
  wonByFold: boolean;
  communityCards: PokerGameState['communityCards'];
  deck: PokerGameState['deck'];
  seats: PokerPlayer[];
  winners: PokerGameState['winners'];
  winningCardIds: string[];
  dealerMessage: string;
  actionLog: string[];
  updatedBy: string;
  updatedAt?: Timestamp;
}

export function subscribePokerTable(
  roomId: string,
  onChange: (state: PokerGameState, existsInCloud: boolean) => void
): Unsubscribe {
  const path = `poker_tables/${roomId}`;
  const roomCfg = POKER_ROOMS.find((r) => r.id === roomId);
  const cfgSB = roomCfg?.smallBlind ?? SMALL_BLIND;
  const cfgBB = roomCfg?.bigBlind ?? BIG_BLIND;

  return onSnapshot(
    doc(db, 'poker_tables', roomId),
    (snap) => {
      if (!snap.exists()) {
        onChange(createEmptyPokerTableState(cfgSB, cfgBB), false);
        return;
      }
      const d = snap.data() as RawPokerTableDoc;
      const seats = Array.isArray(d.seats) && d.seats.length === 10
        ? d.seats
        : createEmptyPokerTableState(cfgSB, cfgBB).players;
      const isWaiting = d.phase === 'WAITING';
      const resolvedSB = isWaiting ? cfgSB : d.smallBlind || cfgSB;
      const resolvedBB = isWaiting ? cfgBB : d.bigBlind || cfgBB;
      const hydrated: PokerGameState = {
        phase: d.phase,
        handNumber: d.handNumber,
        smallBlind: resolvedSB,
        bigBlind: resolvedBB,
        players: seats,
        deck: d.deck || [],
        communityCards: d.communityCards || [],
        pot: d.pot || 0,
        potSlices: computePotSlices(seats),
        dealerIndex: d.dealerIndex ?? -1,
        sbIndex: d.sbIndex ?? -1,
        bbIndex: d.bbIndex ?? -1,
        activeSeatIndex: d.activeSeatIndex ?? -1,
        currentBet: d.currentBet ?? 0,
        minRaise: isWaiting ? resolvedBB : d.minRaise ?? resolvedBB,
        autoRunout: Boolean(d.autoRunout),
        wonByFold: Boolean(d.wonByFold),
        winners: d.winners || [],
        winningCardIds: d.winningCardIds || [],
        dealerMessage:
          isWaiting && seats.every((s) => s.uid === '')
            ? `Blinds ${resolvedSB.toLocaleString('vi-VN')}/${resolvedBB.toLocaleString('vi-VN')} · Chạm ghế trống để ngồi.`
            : d.dealerMessage || '',
        actionLog: d.actionLog || [],
      };
      onChange(hydrated, true);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function savePokerTableState(
  roomId: string,
  actorUid: string,
  state: PokerGameState,
  existsInCloud: boolean
): Promise<void> {
  const path = `poker_tables/${roomId}`;
  const ref = doc(db, 'poker_tables', roomId);
  const safePayload = {
    phase: state.phase,
    handNumber: state.handNumber,
    smallBlind: state.smallBlind,
    bigBlind: state.bigBlind,
    dealerIndex: state.dealerIndex,
    sbIndex: state.sbIndex,
    bbIndex: state.bbIndex,
    activeSeatIndex: state.activeSeatIndex,
    currentBet: state.currentBet,
    minRaise: state.minRaise,
    pot: state.pot,
    autoRunout: state.autoRunout,
    wonByFold: state.wonByFold,
    communityCards: state.communityCards.slice(0, 5),
    deck: state.deck.slice(0, 52),
    seats: state.players.slice(0, 10),
    winners: state.winners.slice(0, 10),
    winningCardIds: state.winningCardIds.slice(0, 10),
    dealerMessage: clampString(state.dealerMessage, 260),
    actionLog: state.actionLog.slice(0, 14),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsInCloud) {
      await updateDoc(ref, safePayload);
    } else {
      await setDoc(ref, {
        roomId,
        visibility: 'public',
        ...safePayload,
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsInCloud ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// =========================================================================
// UNIVERSAL GAME CURRENCY WALLET ("XU LÚA MẠCH") & ATOMIC CHIP EXCHANGE
// =========================================================================

export async function ensureGameWallet(
  uid: string,
  characterName: string
): Promise<GameWalletDoc> {
  const path = `game_wallets/${uid}`;
  const ref = doc(db, 'game_wallets', uid);
  const cleanName = clampString(characterName, 40) || 'Người chơi';

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as GameWalletDoc;
    }

    const payload = {
      uid,
      characterName: cleanName,
      coins: 0,
      totalAdminTopUp: 0,
      topUpRequestPending: false,
      pendingPackageId: '',
      pendingTopUpNote: '',
      visibility: 'public' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid,
      characterName: cleanName,
      coins: 0,
      totalAdminTopUp: 0,
      topUpRequestPending: false,
      pendingPackageId: '',
      pendingTopUpNote: '',
      visibility: 'public',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export function subscribeGameWallet(
  uid: string,
  onChange: (wallet: GameWalletDoc | null) => void
): Unsubscribe {
  const path = `game_wallets/${uid}`;
  return onSnapshot(
    doc(db, 'game_wallets', uid),
    (snap) => {
      onChange(snap.exists() ? (snap.data() as GameWalletDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllGameWallets(
  onChange: (wallets: GameWalletDoc[]) => void
): Unsubscribe {
  const path = 'game_wallets';
  const q = query(collection(db, path), where('visibility', '==', 'public'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => d.data() as GameWalletDoc)
        .sort((a, b) => {
          if (a.topUpRequestPending !== b.topUpRequestPending) {
            return a.topUpRequestPending ? -1 : 1;
          }
          return (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0);
        });
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function requestCoinTopUpPackage(
  uid: string,
  characterName: string,
  packageId: string,
  note: string
): Promise<void> {
  const path = `game_wallets/${uid}`;
  const ref = doc(db, 'game_wallets', uid);
  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const cleanPkgId = clampString(packageId, 40);
  const cleanNote = clampString(note, 160);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await ensureGameWallet(uid, cleanName);
    }
    await updateDoc(ref, {
      characterName: cleanName,
      topUpRequestPending: true,
      pendingPackageId: cleanPkgId,
      pendingTopUpNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function adminGrantGameCoins(
  targetUid: string,
  characterName: string,
  amount: number,
  mode: 'add' | 'set' = 'add'
): Promise<void> {
  const path = `game_wallets/${targetUid}`;
  const ref = doc(db, 'game_wallets', targetUid);
  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const safeAmount = Math.max(0, Math.min(100000000, Math.floor(amount)));

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: targetUid,
        characterName: cleanName,
        coins: safeAmount,
        totalAdminTopUp: safeAmount,
        topUpRequestPending: false,
        pendingPackageId: '',
        pendingTopUpNote: '',
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data() as GameWalletDoc;
      const nextCoins =
        mode === 'set'
          ? safeAmount
          : Math.min(100000000, Math.max(0, (prev.coins || 0) + safeAmount));
      const added = mode === 'set' ? Math.max(0, safeAmount - (prev.coins || 0)) : safeAmount;
      await updateDoc(ref, {
        characterName: cleanName,
        coins: nextCoins,
        totalAdminTopUp: Math.min(1000000000, (prev.totalAdminTopUp || 0) + added),
        topUpRequestPending: false,
        pendingPackageId: '',
        pendingTopUpNote: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function exchangeCoinsForPokerChips(
  uid: string,
  characterName: string,
  coinsToSpend: number
): Promise<{ newCoins: number; newChips: number; gainedChips: number }> {
  const safeCoins = Math.floor(coinsToSpend);
  if (!Number.isFinite(safeCoins) || safeCoins <= 0) {
    throw new Error('Số Xu đổi cần lớn hơn 0.');
  }

  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const gameWallet = await ensureGameWallet(uid, cleanName);
  const pokerWallet = await ensurePokerWallet(uid, cleanName);

  const currentCoins = Math.max(0, Math.floor(gameWallet.coins || 0));
  if (currentCoins < safeCoins) {
    throw new Error('INSUFFICIENT_COINS');
  }

  const gainedChips = safeCoins * POKER_CHIPS_PER_COIN;
  const currentChips = Math.max(0, Math.floor(pokerWallet.chips || 0));
  const nextChips = currentChips + gainedChips;
  if (nextChips > 100000000) {
    throw new Error('Số chip Poker sau khi đổi vượt quá hạn mức tối đa 100.000.000 chip.');
  }

  const nextCoins = currentCoins - safeCoins;
  const gameRef = doc(db, 'game_wallets', uid);
  const pokerRef = doc(db, 'poker_wallets', uid);

  try {
    const batch = writeBatch(db);
    batch.update(gameRef, {
      characterName: cleanName,
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.update(pokerRef, {
      characterName: cleanName,
      chips: nextChips,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { newCoins: nextCoins, newChips: nextChips, gainedChips };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `game_wallets/${uid}`);
    throw error;
  }
}

export async function exchangePokerChipsForCoins(
  uid: string,
  characterName: string,
  chipsToSpend: number
): Promise<{ newCoins: number; newChips: number; gainedCoins: number }> {
  const safeChips = Math.floor(chipsToSpend);
  if (!Number.isFinite(safeChips) || safeChips <= 0) {
    throw new Error('Số chip đổi về Xu cần lớn hơn 0.');
  }

  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const gameWallet = await ensureGameWallet(uid, cleanName);
  const pokerWallet = await ensurePokerWallet(uid, cleanName);

  const currentChips = Math.max(0, Math.floor(pokerWallet.chips || 0));
  if (currentChips < safeChips) {
    throw new Error('INSUFFICIENT_CHIPS');
  }

  const currentCoins = Math.max(0, Math.floor(gameWallet.coins || 0));
  const nextCoins = currentCoins + safeChips;
  if (nextCoins > 100000000) {
    throw new Error('Số Xu sau khi đổi vượt quá hạn mức tối đa 100.000.000 Xu.');
  }

  const nextChips = currentChips - safeChips;
  const gameRef = doc(db, 'game_wallets', uid);
  const pokerRef = doc(db, 'poker_wallets', uid);

  try {
    const batch = writeBatch(db);
    batch.update(pokerRef, {
      characterName: cleanName,
      chips: nextChips,
      updatedAt: serverTimestamp(),
    });
    batch.update(gameRef, {
      characterName: cleanName,
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { newCoins: nextCoins, newChips: nextChips, gainedCoins: safeChips };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `poker_wallets/${uid}`);
    throw error;
  }
}

// =========================================================================
// KHU LÚA MẠCH: BEER VOUCHER REDEMPTIONS (1:1 VND) & COMMEMORATIVE AWARDS
// =========================================================================

function generateVoucherCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `LM-${prefix}-${rand}`;
}

export async function redeemBeerVoucher(
  uid: string,
  characterName: string,
  voucher: BeerVoucherOption,
  contactNote: string
): Promise<{ redemptionId: string; voucherCode: string; newCoins: number }> {
  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const cleanContact = clampString(contactNote, 160);
  const wallet = await ensureGameWallet(uid, cleanName);
  const currentCoins = Math.max(0, Math.floor(wallet.coins || 0));

  if (currentCoins < voucher.costCoins) {
    throw new Error('INSUFFICIENT_COINS');
  }

  const nextCoins = currentCoins - voucher.costCoins;
  const redemptionId = `vch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const voucherCode = generateVoucherCode(voucher.codePrefix);

  const walletRef = doc(db, 'game_wallets', uid);
  const redemptionRef = doc(db, 'voucher_redemptions', redemptionId);

  try {
    const batch = writeBatch(db);
    batch.update(walletRef, {
      characterName: cleanName,
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(redemptionRef, {
      id: redemptionId,
      uid,
      characterName: cleanName,
      voucherId: voucher.id,
      voucherTitle: clampString(voucher.titleVi, 80),
      voucherCode,
      vndValue: voucher.vndValue,
      costCoins: voucher.costCoins,
      contactNote: cleanContact,
      adminNote: '',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { redemptionId, voucherCode, newCoins: nextCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `voucher_redemptions/${redemptionId}`);
    throw error;
  }
}

export function subscribeMyVoucherRedemptions(
  uid: string,
  onChange: (items: VoucherRedemptionDoc[]) => void
): Unsubscribe {
  const path = 'voucher_redemptions';
  const q = query(collection(db, path), where('uid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const nowMs = Date.now();
      const list: VoucherRedemptionDoc[] = snapshot.docs.map((d) => {
        const raw = d.data() as Omit<VoucherRedemptionDoc, 'createdAtMs'>;
        const ms = raw.createdAt?.toMillis?.() ?? nowMs;
        return { ...raw, id: d.id, createdAtMs: ms };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllVoucherRedemptions(
  onChange: (items: VoucherRedemptionDoc[]) => void
): Unsubscribe {
  const path = 'voucher_redemptions';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const nowMs = Date.now();
      const list: VoucherRedemptionDoc[] = snapshot.docs.map((d) => {
        const raw = d.data() as Omit<VoucherRedemptionDoc, 'createdAtMs'>;
        const ms = raw.createdAt?.toMillis?.() ?? nowMs;
        return { ...raw, id: d.id, createdAtMs: ms };
      });
      list.sort((a, b) => {
        if (a.status !== b.status) {
          if (a.status === 'pending') return -1;
          if (b.status === 'pending') return 1;
        }
        return b.createdAtMs - a.createdAtMs;
      });
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function adminUpdateVoucherRedemption(
  redemption: VoucherRedemptionDoc,
  nextStatus: 'delivered' | 'refunded',
  adminNote: string
): Promise<void> {
  const path = `voucher_redemptions/${redemption.id}`;
  const redemptionRef = doc(db, 'voucher_redemptions', redemption.id);
  const cleanAdminNote = clampString(adminNote, 160);

  try {
    if (nextStatus === 'refunded') {
      const walletRef = doc(db, 'game_wallets', redemption.uid);
      const walletSnap = await getDoc(walletRef);
      const prevCoins = walletSnap.exists()
        ? Math.max(0, Math.floor((walletSnap.data() as GameWalletDoc).coins || 0))
        : 0;
      const batch = writeBatch(db);
      batch.update(redemptionRef, {
        status: 'refunded',
        adminNote: cleanAdminNote || 'Admin đã hủy đơn & hoàn Xu',
        updatedAt: serverTimestamp(),
      });
      if (walletSnap.exists()) {
        batch.update(walletRef, {
          coins: Math.min(100000000, prevCoins + redemption.costCoins),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await updateDoc(redemptionRef, {
        status: 'delivered',
        adminNote: cleanAdminNote || 'Admin đã xác nhận & trao Voucher Bia',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export function subscribeCommemorativeAwards(
  onChange: (awards: CommemorativeAwardDoc[]) => void
): Unsubscribe {
  const path = 'commemorative_awards';
  const q = query(collection(db, path), where('visibility', '==', 'public'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CommemorativeAwardDoc, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCommemorativeAward(
  adminUid: string,
  input: {
    title: string;
    eventName: string;
    seasonLabel: string;
    recipientName: string;
    description: string;
    medalStyle: CommemorativeMedalStyle;
  }
): Promise<string> {
  const awardId = `awd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `commemorative_awards/${awardId}`;
  try {
    await setDoc(doc(db, 'commemorative_awards', awardId), {
      id: awardId,
      title: clampString(input.title, 80) || 'Kỷ Niệm Chương Sự Kiện',
      eventName: clampString(input.eventName, 80) || 'Sự kiện Lúa Mạch Land',
      seasonLabel: clampString(input.seasonLabel, 40) || 'Mùa 2026',
      recipientName: clampString(input.recipientName, 60) || 'Thành viên Lúa Mạch',
      description: clampString(input.description, 240) || 'Kỷ niệm chương vinh danh sự kiện cộng đồng.',
      medalStyle: input.medalStyle,
      visibility: 'public',
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return awardId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function deleteCommemorativeAward(awardId: string): Promise<void> {
  const path = `commemorative_awards/${awardId}`;
  try {
    await deleteDoc(doc(db, 'commemorative_awards', awardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
}

// =========================================================================
// DAILY CHECK-IN REWARDS (+100 Xu/ngày + Milestones 10 / 30 / 100 ngày)
// =========================================================================

export interface DailyRewardDoc {
  uid: string;
  characterName: string;
  totalDays: number;
  currentStreak: number;
  lastClaimDate: string; // YYYY-MM-DD (Vietnam UTC+7)
  lastRewardCoins: number;
  totalEarnedCoins: number;
  claimedMilestones: number[];
  lastClaimAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function subscribeDailyReward(
  uid: string,
  onChange: (docData: DailyRewardDoc | null) => void
): Unsubscribe {
  const path = `daily_rewards/${uid}`;
  return onSnapshot(
    doc(db, 'daily_rewards', uid),
    (snap) => {
      onChange(snap.exists() ? (snap.data() as DailyRewardDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function claimDailyReward(
  uid: string,
  characterName: string
): Promise<{
  totalDays: number;
  currentStreak: number;
  rewardCoins: number;
  milestoneDay: number | null;
  milestoneBadge: string | null;
  newWalletCoins: number;
}> {
  const cleanName = clampString(characterName, 40) || 'Người chơi';
  const wallet = await ensureGameWallet(uid, cleanName);
  const dailyRef = doc(db, 'daily_rewards', uid);
  const walletRef = doc(db, 'game_wallets', uid);

  const now = new Date();
  const todayKey = getVietnamDateKey(now);
  const yesterdayKey = getVietnamYesterdayKey(now);

  try {
    const snap = await getDoc(dailyRef);
    const prev = snap.exists() ? (snap.data() as DailyRewardDoc) : null;

    if (prev && prev.lastClaimDate === todayKey) {
      throw new Error('ALREADY_CLAIMED_TODAY');
    }

    const nextTotalDays = (prev?.totalDays ?? 0) + 1;
    const nextStreak =
      prev && prev.lastClaimDate === yesterdayKey ? (prev.currentStreak || 0) + 1 : 1;
    const rewardCoins = getDailyRewardCoinsForDay(nextTotalDays);
    const milestone = getMilestoneForDay(nextTotalDays);

    const prevMilestones = Array.isArray(prev?.claimedMilestones) ? prev.claimedMilestones : [];
    const nextMilestones =
      milestone && !prevMilestones.includes(milestone.day)
        ? [...prevMilestones, milestone.day]
        : prevMilestones;

    const currentCoins = Math.max(0, Math.floor(wallet.coins || 0));
    const nextWalletCoins = Math.min(100000000, currentCoins + rewardCoins);

    const batch = writeBatch(db);
    batch.update(walletRef, {
      characterName: cleanName,
      coins: nextWalletCoins,
      updatedAt: serverTimestamp(),
    });

    if (!prev) {
      batch.set(dailyRef, {
        uid,
        characterName: cleanName,
        totalDays: 1,
        currentStreak: 1,
        lastClaimDate: todayKey,
        lastRewardCoins: rewardCoins,
        totalEarnedCoins: rewardCoins,
        claimedMilestones: [],
        lastClaimAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(dailyRef, {
        characterName: cleanName,
        totalDays: nextTotalDays,
        currentStreak: nextStreak,
        lastClaimDate: todayKey,
        lastRewardCoins: rewardCoins,
        totalEarnedCoins: Math.min(100000000, (prev.totalEarnedCoins || 0) + rewardCoins),
        claimedMilestones: nextMilestones,
        lastClaimAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      totalDays: nextTotalDays,
      currentStreak: nextStreak,
      rewardCoins,
      milestoneDay: milestone?.day ?? null,
      milestoneBadge: milestone?.badgeTitleVi ?? null,
      newWalletCoins: nextWalletCoins,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'ALREADY_CLAIMED_TODAY') {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `daily_rewards/${uid}`);
    throw error;
  }
}


