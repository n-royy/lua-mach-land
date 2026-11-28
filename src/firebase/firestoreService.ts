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
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './config';
import type { SanctuaryId } from '../data/prayers';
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

export function subscribeCommunityIntentions(
  onChange: (intentions: FirestoreIntentionDoc[]) => void
): Unsubscribe {
  const path = 'intentions';
  const q = query(collection(db, path), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreIntentionDoc, 'id'>),
        }))
        .sort((a, b) => {
          const at = a.createdAt?.toMillis?.() ?? 0;
          const bt = b.createdAt?.toMillis?.() ?? 0;
          return bt - at;
        })
        .slice(0, 30);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCommunityIntention(
  uid: string,
  characterName: string,
  text: string,
  sanctuaryId: SanctuaryId
): Promise<void> {
  const intentionId = `int_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `intentions/${intentionId}`;
  try {
    await setDoc(doc(db, 'intentions', intentionId), {
      uid,
      characterName: clampString(characterName, 40) || 'Người hành hương',
      text: clampString(text, 180),
      sanctuaryId,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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
  const cleanChips = Math.max(0, Math.min(10000000, Math.floor(nextChips)));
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
  const safeAmount = Math.max(0, Math.min(10000000, Math.floor(amount)));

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
          : Math.min(10000000, Math.max(0, prev.chips + safeAmount));
      const added = mode === 'set' ? Math.max(0, safeAmount - prev.chips) : safeAmount;
      await updateDoc(ref, {
        characterName: cleanName,
        chips: nextChips,
        totalAdminGranted: Math.min(100000000, (prev.totalAdminGranted || 0) + added),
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
  return onSnapshot(
    doc(db, 'poker_tables', roomId),
    (snap) => {
      if (!snap.exists()) {
        onChange(createEmptyPokerTableState(), false);
        return;
      }
      const d = snap.data() as RawPokerTableDoc;
      const seats = Array.isArray(d.seats) && d.seats.length === 10
        ? d.seats
        : createEmptyPokerTableState().players;
      const hydrated: PokerGameState = {
        phase: d.phase,
        handNumber: d.handNumber,
        smallBlind: d.smallBlind || SMALL_BLIND,
        bigBlind: d.bigBlind || BIG_BLIND,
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
        minRaise: d.minRaise ?? BIG_BLIND,
        autoRunout: Boolean(d.autoRunout),
        wonByFold: Boolean(d.wonByFold),
        winners: d.winners || [],
        winningCardIds: d.winningCardIds || [],
        dealerMessage: d.dealerMessage || '',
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
