import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  LIGHTING_MOODS,
  type ChurchPosture,
  type HubPortalId,
  type LightingMoodId,
  type SacredCenterpieceId,
  type SanctuaryId,
} from '../data/prayers';
import type { CharacterDoc } from '../firebase/firestoreService';
import { buildPrayerAvatar, type PrayerAvatarHandle } from '../three/characterBuilder';
import {
  createInstancedCrowdRenderer,
  MAX_CROWD_PLAYERS,
  type CrowdSlot,
  type InstancedCrowdHandle,
} from '../three/crowdRenderer';
import { buildCrossroadsHub, type CrossroadsHubInstance } from '../three/hubBuilder';
import type { PetInteractionResult } from '../three/hubPetsAndPond';
import { LA_VANG_POS, LA_VANG_YAW } from '../three/laVangShrine';
import { createProceduralTextures, type ProceduralTexturePack } from '../three/proceduralTextures';
import {
  buildAssisiSanctuary,
  buildNotreDameSanctuary,
  buildRioSanctuary,
  buildTaizeSanctuary,
  createUserPrayerCandle,
  type RisingOrbHandle,
  type SanctuaryInstance,
} from '../three/sceneBuilders';
import { buildSoloChurch, type SoloChurchInstance } from '../three/soloChurchBuilder';
import type { JoystickVector } from './MobileJoystick';

export interface SanctuaryVisualState {
  centerpieceId: SacredCenterpieceId;
  lightingMood: LightingMoodId;
}

export interface WalkCommand {
  portalId: HubPortalId | 'la_vang';
  nonce: number;
}

export interface HubPostureCommand {
  posture: ChurchPosture;
  nonce: number;
}

export type SceneMode = 'hub' | 'solo_church' | 'sanctuary';

interface SceneCanvasProps {
  mode: SceneMode;
  sanctuary: SanctuaryId;
  entered: boolean;
  soloMode: boolean;
  paused?: boolean;
  sanctuaryVisuals: Record<SanctuaryId, SanctuaryVisualState>;
  prayerSpawnTrigger: number;
  initialUserCandleCount: number;
  attendees: CharacterDoc[];
  currentUserUid: string | null;
  selfCharacter: CharacterDoc | null;
  walkCommand?: WalkCommand | null;
  churchPosture?: ChurchPosture;
  hubGrottoPosture?: ChurchPosture | null;
  hubPostureCommand?: HubPostureCommand | null;
  joystickInputRef?: MutableRefObject<JoystickVector>;
  onNearbyPortalChange?: (portalId: HubPortalId | null) => void;
  onInLaVangZoneChange?: (inZone: boolean) => void;
  onEnterPortal?: (portalId: HubPortalId) => void;
  onPostureChange?: (posture: ChurchPosture) => void;
  onHubGrottoPostureChange?: (
    posture: ChurchPosture | null,
    zone?: 'lavang' | 'garden' | null
  ) => void;
  onPetInteract?: (result: PetInteractionResult) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return uaMobile || (coarsePointer && window.innerWidth <= 1024);
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m.dispose();
    }
  });
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

const FALLBACK_GUEST_CHAR: CharacterDoc = {
  uid: 'guest-solo',
  characterName: 'Bạn',
  robeColor: 'ivory',
  outfitStyle: 'casual',
  accentColor: 'gold',
  bodyScale: 'standard',
  skinTone: 'warm',
  hairColor: 'obsidian',
  hairStyle: 'short',
  posture: 'seated',
  sanctuaryId: 'taize',
  activeScheduleId: '',
  isAttending: true,
};

export function SceneCanvas({
  mode,
  sanctuary,
  entered,
  soloMode,
  paused = false,
  sanctuaryVisuals,
  prayerSpawnTrigger,
  initialUserCandleCount,
  attendees,
  currentUserUid,
  selfCharacter,
  walkCommand,
  churchPosture = 'sit',
  hubGrottoPosture = null,
  hubPostureCommand,
  joystickInputRef,
  onNearbyPortalChange,
  onInLaVangZoneChange,
  onEnterPortal,
  onPostureChange,
  onHubGrottoPostureChange,
  onPetInteract,
}: SceneCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const modeRef = useRef<SceneMode>(mode);
  const activeSanctuaryRef = useRef<SanctuaryId>(sanctuary);
  const enteredRef = useRef<boolean>(entered);
  const soloModeRef = useRef<boolean>(soloMode);
  const pausedRef = useRef<boolean>(paused);
  const churchPostureRef = useRef<ChurchPosture>(churchPosture);
  const visualsRef = useRef<Record<SanctuaryId, SanctuaryVisualState>>(sanctuaryVisuals);
  const attendeesRef = useRef<CharacterDoc[]>(attendees);
  const currentUserUidRef = useRef<string | null>(currentUserUid);
  const selfCharacterRef = useRef<CharacterDoc | null>(selfCharacter);
  const onNearbyPortalChangeRef = useRef(onNearbyPortalChange);
  const onInLaVangZoneChangeRef = useRef(onInLaVangZoneChange);
  const onEnterPortalRef = useRef(onEnterPortal);
  const onPostureChangeRef = useRef(onPostureChange);
  const onHubGrottoPostureChangeRef = useRef(onHubGrottoPostureChange);
  const onPetInteractRef = useRef(onPetInteract);
  const joystickRefHolder = useRef(joystickInputRef);

  const applyModeAndSceneFnRef = useRef<(() => void) | null>(null);
  const applyVisualsFnRef = useRef<(() => void) | null>(null);
  const spawnCandleFnRef = useRef<(() => void) | null>(null);
  const syncAvatarsFnRef = useRef<(() => void) | null>(null);
  const walkToPortalFnRef = useRef<((portalId: HubPortalId | 'la_vang') => void) | null>(null);
  const applyChurchPostureFnRef = useRef<((p: ChurchPosture) => void) | null>(null);
  const applyHubGrottoPostureFnRef = useRef<((p: ChurchPosture | null) => void) | null>(null);
  const lastSpawnTriggerRef = useRef<number>(prayerSpawnTrigger);
  const initialCountRef = useRef<number>(initialUserCandleCount);

  useEffect(() => {
    onNearbyPortalChangeRef.current = onNearbyPortalChange;
    onInLaVangZoneChangeRef.current = onInLaVangZoneChange;
    onEnterPortalRef.current = onEnterPortal;
    onPostureChangeRef.current = onPostureChange;
    onHubGrottoPostureChangeRef.current = onHubGrottoPostureChange;
    onPetInteractRef.current = onPetInteract;
    joystickRefHolder.current = joystickInputRef;
  }, [
    onNearbyPortalChange,
    onInLaVangZoneChange,
    onEnterPortal,
    onPostureChange,
    onHubGrottoPostureChange,
    onPetInteract,
    joystickInputRef,
  ]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    modeRef.current = mode;
    activeSanctuaryRef.current = sanctuary;
    applyModeAndSceneFnRef.current?.();
    syncAvatarsFnRef.current?.();
  }, [mode, sanctuary]);

  useEffect(() => {
    enteredRef.current = entered;
    if (entered) {
      applyModeAndSceneFnRef.current?.();
    }
  }, [entered]);

  useEffect(() => {
    visualsRef.current = sanctuaryVisuals;
    applyVisualsFnRef.current?.();
  }, [sanctuaryVisuals]);

  useEffect(() => {
    soloModeRef.current = soloMode;
    attendeesRef.current = attendees;
    currentUserUidRef.current = currentUserUid;
    selfCharacterRef.current = selfCharacter;
    syncAvatarsFnRef.current?.();
  }, [soloMode, attendees, currentUserUid, selfCharacter]);

  useEffect(() => {
    if (prayerSpawnTrigger > lastSpawnTriggerRef.current) {
      lastSpawnTriggerRef.current = prayerSpawnTrigger;
      spawnCandleFnRef.current?.();
    }
  }, [prayerSpawnTrigger]);

  useEffect(() => {
    if (walkCommand && modeRef.current === 'hub') {
      walkToPortalFnRef.current?.(walkCommand.portalId);
    }
  }, [walkCommand]);

  useEffect(() => {
    churchPostureRef.current = churchPosture;
    if (modeRef.current === 'solo_church') {
      applyChurchPostureFnRef.current?.(churchPosture);
    }
  }, [churchPosture]);

  useEffect(() => {
    if (hubPostureCommand && modeRef.current === 'hub') {
      applyHubGrottoPostureFnRef.current?.(hubPostureCommand.posture);
    }
  }, [hubPostureCommand]);

  useEffect(() => {
    if (modeRef.current === 'hub' && hubGrottoPosture === null) {
      // Keep prop referenced cleanly when reset externally
    }
  }, [hubGrottoPosture]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = detectMobileDevice();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobile,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    // Mobile fill-rate optimization: cap DPR at 1.2 on phones vs 2.0 on desktop GPUs
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.2 : 2)
    );
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => e.preventDefault();
    const handleContextRestored = () => setWebglError(false);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.4;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      240
    );
    camera.position.set(0, 6.2, 17.5);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 4.5;
    controls.maxDistance = 26.0;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 1.5, 4.0);
    controls.update();

    const maxAniso = isMobile ? 2 : renderer.capabilities.getMaxAnisotropy();
    const textures: ProceduralTexturePack = createProceduralTextures(renderer);

    // Build Scene 0: Playable Crossroads Hub | Scene 1: Dedicated 3D Solo Church | Scenes 2-5: World Sanctuaries
    const hub: CrossroadsHubInstance = buildCrossroadsHub(textures, maxAniso, isMobile);
    scene.add(hub.group);

    const soloChurch: SoloChurchInstance = buildSoloChurch(textures, maxAniso, isMobile);
    scene.add(soloChurch.group);

    const sanctuaries: Record<SanctuaryId, SanctuaryInstance> = {
      taize: buildTaizeSanctuary(textures, maxAniso, isMobile),
      rio: buildRioSanctuary(textures, maxAniso, isMobile),
      notredame: buildNotreDameSanctuary(textures, maxAniso, isMobile),
      assisi: buildAssisiSanctuary(textures, maxAniso, isMobile),
    };
    Object.values(sanctuaries).forEach((s) => scene.add(s.group));

    const userCandlesBySanctuary: Record<SanctuaryId, number> = {
      taize: 0,
      rio: 0,
      notredame: 0,
      assisi: 0,
    };
    let soloChurchCandleCount = 0;
    const activeRisingOrbs: RisingOrbHandle[] = [];

    // Glowing walk destination indicator ring on ground
    const walkMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const walkMarker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 32), walkMarkerMat);
    walkMarker.rotation.x = -Math.PI / 2;
    walkMarker.visible = false;
    scene.add(walkMarker);

    const avatarContainer = new THREE.Group();
    scene.add(avatarContainer);
    // GPU-Instanced Crowd Renderer handles up to 100 concurrent remote players in only 7 draw calls!
    const crowdRenderer: InstancedCrowdHandle = createInstancedCrowdRenderer(textures, isMobile);
    scene.add(crowdRenderer.group);

    let activeAvatars: PrayerAvatarHandle[] = [];
    let selfAvatarHandle: PrayerAvatarHandle | null = null;
    const selfWalkTarget = new THREE.Vector3();
    let hasWalkTarget = false;
    let facePondOnArrive = false;
    let pendingPewSeat: { seatIndex: number; posture: ChurchPosture } | null = null;
    let pendingHubGrottoSeat: { seatIndex: number; posture: ChurchPosture } | null = null;
    let activeHubGrottoSeat: number | null = null;
    let lastReportedHubGrottoPosture: ChurchPosture | null = null;
    let lastReportedHubBenchZone: 'lavang' | 'garden' | null = null;
    let lastInLaVangZone = false;
    let currentMoveSpeed = 0;

    // Precompute world center of the slightly raised La Vang travertine esplanade (y = 0.12m, R = 9.2m)
    const laVangPlazaCenterX = LA_VANG_POS.x + Math.sin(LA_VANG_YAW) * 1.8;
    const laVangPlazaCenterZ = LA_VANG_POS.z + Math.cos(LA_VANG_YAW) * 1.8;
    const getHubGroundY = (x: number, z: number): number => {
      const d = Math.hypot(x - laVangPlazaCenterX, z - laVangPlazaCenterZ);
      return d <= 9.25 ? 0.12 : 0;
    };

    const reportHubGrottoPosture = (
      val: ChurchPosture | null,
      zone: 'lavang' | 'garden' | null = null
    ) => {
      if (lastReportedHubGrottoPosture !== val || lastReportedHubBenchZone !== zone) {
        lastReportedHubGrottoPosture = val;
        lastReportedHubBenchZone = zone;
        onHubGrottoPostureChangeRef.current?.(val, zone);
      }
    };

    const placeAtHubGrottoSeat = (seatIdx: number, posture: ChurchPosture) => {
      const seat = hub.grottoSeats[seatIdx];
      if (!seat || !selfAvatarHandle) return;
      activeHubGrottoSeat = seatIdx;
      hasWalkTarget = false;
      walkMarker.visible = false;
      const targetPos =
        posture === 'kneel'
          ? seat.kneelPosition
          : posture === 'stand'
            ? seat.standPosition
            : seat.sitPosition;
      selfAvatarHandle.group.position.copy(targetPos);
      selfAvatarHandle.group.lookAt(seat.lookAt.x, targetPos.y, seat.lookAt.z);
      selfAvatarHandle.setPosture(posture);
      reportHubGrottoPosture(
        posture === 'stand' ? null : posture,
        posture === 'stand' ? null : seat.zone
      );
      if (posture === 'stand') {
        activeHubGrottoSeat = null;
      }
    };

    const findNearestHubSeatIndex = (preferLaVang: boolean): number => {
      if (!selfAvatarHandle || hub.grottoSeats.length === 0) return 0;
      const cur = selfAvatarHandle.group.position;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (const s of hub.grottoSeats) {
        if (preferLaVang && s.zone !== 'lavang') continue;
        const d = Math.hypot(s.sitPosition.x - cur.x, s.sitPosition.z - cur.z);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = s.index;
        }
      }
      return bestIdx;
    };

    applyHubGrottoPostureFnRef.current = (next: ChurchPosture | null) => {
      if (!selfAvatarHandle) return;
      if (next === null || next === 'stand') {
        pendingHubGrottoSeat = null;
        if (activeHubGrottoSeat !== null) {
          placeAtHubGrottoSeat(activeHubGrottoSeat, 'stand');
        } else {
          selfAvatarHandle.setPosture('stand');
          reportHubGrottoPosture(null, null);
        }
        return;
      }

      if (next === 'kneel') {
        pendingHubGrottoSeat = null;
        if (activeHubGrottoSeat !== null) {
          placeAtHubGrottoSeat(activeHubGrottoSeat, 'kneel');
          return;
        }
        // Kneel gracefully right in place inside Thánh Địa La Vang facing Linh Đài Đức Mẹ!
        hasWalkTarget = false;
        walkMarker.visible = false;
        const pos = selfAvatarHandle.group.position;
        const look = hub.laVangZone.statueLookAt;
        selfAvatarHandle.group.lookAt(look.x, pos.y, look.z);
        selfAvatarHandle.setPosture('kneel');
        reportHubGrottoPosture('kneel', 'lavang');
        return;
      }

      // next === 'sit': sit on active bench, or smoothly walk to the nearest La Vang stone bench!
      if (activeHubGrottoSeat !== null) {
        placeAtHubGrottoSeat(activeHubGrottoSeat, 'sit');
        return;
      }
      const nearestIdx = findNearestHubSeatIndex(lastInLaVangZone);
      const seat = hub.grottoSeats[nearestIdx];
      if (!seat) return;
      const cur = selfAvatarHandle.group.position;
      const dCur = Math.hypot(seat.sitPosition.x - cur.x, seat.sitPosition.z - cur.z);
      facePondOnArrive = false;
      if (dCur > 1.35) {
        pendingHubGrottoSeat = { seatIndex: nearestIdx, posture: 'sit' };
        selfAvatarHandle.setPosture('stand');
        reportHubGrottoPosture(null, null);
        selfWalkTarget.copy(seat.sitPosition);
        hasWalkTarget = true;
        walkMarker.position.set(
          seat.sitPosition.x,
          seat.sitPosition.y + 0.05,
          seat.sitPosition.z
        );
        walkMarker.visible = true;
      } else {
        pendingHubGrottoSeat = null;
        placeAtHubGrottoSeat(nearestIdx, 'sit');
      }
    };

    const resolveHubPosition = (
      x: number,
      z: number,
      fromX?: number,
      fromZ?: number
    ): { x: number; z: number; hitPond: boolean } => {
      let rx = THREE.MathUtils.clamp(x, hub.walkBounds.minX, hub.walkBounds.maxX);
      let rz = THREE.MathUtils.clamp(z, hub.walkBounds.minZ, hub.walkBounds.maxZ);
      let hitPond = false;
      for (let pass = 0; pass < 2; pass++) {
        for (const obs of hub.obstacles) {
          const dx = rx - obs.x;
          const dz = rz - obs.z;
          const dist = Math.hypot(dx, dz);
          if (dist < obs.radius) {
            if (obs.isPond) hitPond = true;
            let nx = 0;
            let nz = 1;
            if (dist > 0.0001) {
              nx = dx / dist;
              nz = dz / dist;
            } else if (fromX !== undefined && fromZ !== undefined) {
              const fx = fromX - obs.x;
              const fz = fromZ - obs.z;
              const fd = Math.hypot(fx, fz);
              if (fd > 0.0001) {
                nx = fx / fd;
                nz = fz / fd;
              }
            }
            const safeR = obs.radius + 0.02;
            rx = obs.x + nx * safeR;
            rz = obs.z + nz * safeR;
          }
        }
      }
      rx = THREE.MathUtils.clamp(rx, hub.walkBounds.minX, hub.walkBounds.maxX);
      rz = THREE.MathUtils.clamp(rz, hub.walkBounds.minZ, hub.walkBounds.maxZ);
      return { x: rx, z: rz, hitPond };
    };
    let lastNearbyPortal: HubPortalId | null = null;
    let portalTriggeredLock = false;
    let activeSeatIndex = soloChurch.defaultSeatIndex;
    let lastReportedPosture: ChurchPosture = 'sit';
    let lastSyncedMode: SceneMode | null = null;

    const reportPosture = (val: ChurchPosture) => {
      if (lastReportedPosture !== val) {
        lastReportedPosture = val;
        onPostureChangeRef.current?.(val);
      }
    };

    const getSeatPosForPosture = (seatIdx: number, posture: ChurchPosture): THREE.Vector3 => {
      const seat = soloChurch.seats[seatIdx] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
      if (posture === 'kneel') return seat.kneelPosition;
      if (posture === 'stand') return seat.standPosition;
      return seat.sitPosition;
    };

    const clearAvatars = () => {
      activeAvatars.forEach((a) => {
        avatarContainer.remove(a.group);
        a.dispose();
      });
      activeAvatars = [];
      selfAvatarHandle = null;
      crowdRenderer.clear();
    };

    const syncAvatars = () => {
      const currentMode = modeRef.current;
      const preservePosition =
        lastSyncedMode === currentMode && selfAvatarHandle !== null;
      const prevPos = preservePosition ? selfAvatarHandle!.group.position.clone() : null;
      const prevYaw = preservePosition ? selfAvatarHandle!.group.rotation.y : null;

      clearAvatars();
      if (!preservePosition) {
        hasWalkTarget = false;
        pendingPewSeat = null;
        pendingHubGrottoSeat = null;
        activeHubGrottoSeat = null;
        reportHubGrottoPosture(null);
        walkMarker.visible = false;
        portalTriggeredLock = false;
      }
      lastSyncedMode = currentMode;

      const selfUid = currentUserUidRef.current;

      if (currentMode === 'hub') {
        const own = selfCharacterRef.current ?? { ...FALLBACK_GUEST_CHAR };
        const hubPose =
          preservePosition && lastReportedHubGrottoPosture === 'kneel'
            ? 'kneeling'
            : preservePosition && lastReportedHubGrottoPosture === 'sit'
              ? 'seated'
              : 'standing';
        const avatar = buildPrayerAvatar(own, textures, true, 0, hubPose);
        avatar.group.position.copy(prevPos ?? hub.spawnPosition);
        avatar.group.rotation.y = prevYaw ?? hub.spawnYaw;
        avatarContainer.add(avatar.group);
        activeAvatars.push(avatar);
        selfAvatarHandle = avatar;
        if (!preservePosition) {
          selfWalkTarget.copy(hub.spawnPosition);
          if (lastNearbyPortal !== null) {
            lastNearbyPortal = null;
            onNearbyPortalChangeRef.current?.(null);
          }
          if (lastInLaVangZone) {
            lastInLaVangZone = false;
            onInLaVangZoneChangeRef.current?.(false);
          }
        }
        return;
      }

      if (currentMode === 'solo_church') {
        const own = selfCharacterRef.current ?? { ...FALLBACK_GUEST_CHAR };
        const seat = soloChurch.seats[activeSeatIndex] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
        const p = churchPostureRef.current;
        const poseMode = p === 'kneel' ? 'kneeling' : p === 'stand' ? 'standing' : 'seated';
        const targetPos = getSeatPosForPosture(activeSeatIndex, p);
        const avatar = buildPrayerAvatar(own, textures, true, 0, poseMode);
        avatar.group.position.copy(prevPos && p === 'stand' ? prevPos : targetPos);
        if (prevYaw !== null && p === 'stand') {
          avatar.group.rotation.y = prevYaw;
        } else {
          avatar.group.lookAt(seat.lookAt.x, targetPos.y, seat.lookAt.z);
        }
        avatarContainer.add(avatar.group);
        activeAvatars.push(avatar);
        selfAvatarHandle = avatar;
        if (!preservePosition) {
          selfWalkTarget.copy(targetPos);
        }
        lastReportedPosture = p;

        // Place up to 99 other online players sitting or kneeling side-by-side on the church pews!
        const others = attendeesRef.current
          .filter((c) => c.isAttending && c.uid !== selfUid)
          .slice(0, MAX_CROWD_PLAYERS);

        if (others.length > 0) {
          // Order remaining seats starting near the user's row so players sit together on the same benches
          const orderedSeats = soloChurch.seats
            .filter((s) => s.index !== activeSeatIndex)
            .sort((a, b) => {
              const da = Math.abs(a.pewRow - seat.pewRow) * 2 + (a.side === seat.side ? 0 : 0.6) + a.seatPosOnPew * 0.25;
              const db = Math.abs(b.pewRow - seat.pewRow) * 2 + (b.side === seat.side ? 0 : 0.6) + b.seatPosOnPew * 0.25;
              return da - db;
            });

          const pewCrowdSlots: CrowdSlot[] = others.map((ch, idx) => {
            const sSlot = orderedSeats[idx % orderedSeats.length];
            const isKneeling = ch.posture === 'kneeling';
            const isStanding = ch.posture === 'standing' || ch.posture === 'candle';
            return {
              position: isKneeling
                ? sSlot.kneelPosition
                : isStanding
                  ? sSlot.standPosition
                  : sSlot.sitPosition,
              lookAt: sSlot.lookAt,
              forcePosture: isKneeling ? 'kneeling' : isStanding ? 'standing' : 'seated',
            };
          });
          crowdRenderer.setMembers(others, pewCrowdSlots, isMobile ? 6 : 12);
        } else {
          crowdRenderer.clear();
        }
        return;
      }

      const sid = activeSanctuaryRef.current;
      const inst = sanctuaries[sid];
      const isSolo = soloModeRef.current;
      let listToRender: CharacterDoc[] = [];

      if (isSolo) {
        const own = selfCharacterRef.current ?? { ...FALLBACK_GUEST_CHAR, sanctuaryId: sid };
        listToRender = [own];
      } else {
        const inSanctuary = attendeesRef.current.filter(
          (c) => c.isAttending && c.sanctuaryId === sid
        );
        const hasSelf = selfUid && inSanctuary.some((c) => c.uid === selfUid);
        if (!hasSelf && selfCharacterRef.current) {
          inSanctuary.unshift({ ...selfCharacterRef.current, sanctuaryId: sid, isAttending: true });
        } else if (!selfUid && inSanctuary.length === 0) {
          inSanctuary.push({ ...FALLBACK_GUEST_CHAR, sanctuaryId: sid });
        }

        inSanctuary.sort((a, b) => {
          if (a.uid === selfUid) return -1;
          if (b.uid === selfUid) return 1;
          return a.characterName.localeCompare(b.characterName);
        });
        listToRender = inSanctuary;
      }

      const maxSlots = Math.min(inst.avatarSlots.length, MAX_CROWD_PLAYERS + 1);
      const capped = listToRender.slice(0, maxSlots);

      // Slot 0: Local player rendered as full hero interactive avatar
      if (capped.length > 0) {
        const first = capped[0];
        const slot0 = inst.avatarSlots[0];
        const isFirstSelf =
          (selfUid !== null && first.uid === selfUid) ||
          (selfUid === null && first.uid === FALLBACK_GUEST_CHAR.uid) ||
          isSolo;
        const heroAvatar = buildPrayerAvatar(first, textures, isFirstSelf, 0, 'default');
        heroAvatar.group.position.copy(slot0.position);
        heroAvatar.group.lookAt(slot0.lookAt.x, slot0.position.y, slot0.lookAt.z);
        avatarContainer.add(heroAvatar.group);
        activeAvatars.push(heroAvatar);
        if (isFirstSelf) {
          selfAvatarHandle = heroAvatar;
          selfWalkTarget.copy(slot0.position);
        }
      }

      // Slots 1..100: Up to 100 concurrent community players rendered via GPU InstancedMesh crowd!
      if (capped.length > 1) {
        const remotePlayers = capped.slice(1);
        const remoteSlots = inst.avatarSlots.slice(1);
        crowdRenderer.setMembers(remotePlayers, remoteSlots, isMobile ? 6 : 12);
      } else {
        crowdRenderer.clear();
      }
    };
    syncAvatarsFnRef.current = syncAvatars;

    const applyAllVisuals = () => {
      const map = visualsRef.current;
      (Object.keys(sanctuaries) as SanctuaryId[]).forEach((sid) => {
        const vis = map[sid];
        if (!vis) return;
        sanctuaries[sid].setCenterpiece(vis.centerpieceId);
        sanctuaries[sid].setLightingMood(vis.lightingMood);
      });
      if (modeRef.current === 'sanctuary') {
        const activeId = activeSanctuaryRef.current;
        const activeVis = map[activeId];
        const moodMeta = LIGHTING_MOODS.find((m) => m.id === activeVis?.lightingMood);
        renderer.toneMappingExposure =
          sanctuaries[activeId].exposure + (moodMeta?.exposureDelta ?? 0);
      }
    };
    applyVisualsFnRef.current = applyAllVisuals;

    let isGliding = true;
    const glidePos = new THREE.Vector3();
    const glideTarget = new THREE.Vector3();

    const placeAtPewWithPosture = (seatIdx: number, posture: ChurchPosture) => {
      const seat = soloChurch.seats[seatIdx] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
      activeSeatIndex = seat.index;
      hasWalkTarget = false;
      walkMarker.visible = false;
      const targetPos = getSeatPosForPosture(seat.index, posture);
      if (selfAvatarHandle) {
        selfAvatarHandle.group.position.copy(targetPos);
        selfAvatarHandle.group.lookAt(seat.lookAt.x, targetPos.y, seat.lookAt.z);
        selfAvatarHandle.setPosture(posture);
      }
      reportPosture(posture);
      // Intentionally preserve the user's exact current camera position, zoom, and look angle
    };
    applyChurchPostureFnRef.current = (posture: ChurchPosture) => {
      placeAtPewWithPosture(activeSeatIndex, posture);
    };

    const applyModeAndScene = () => {
      const currentMode = modeRef.current;
      hub.group.visible = currentMode === 'hub';
      soloChurch.group.visible = currentMode === 'solo_church';

      // Wide-angle FOV in Solo Church so all 3 statues + vaulted nave stay majestically in view
      const desiredFov = currentMode === 'solo_church' ? soloChurch.cameraFov : 48;
      if (camera.fov !== desiredFov) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }

      if (currentMode === 'hub') {
        Object.values(sanctuaries).forEach((s) => {
          s.group.visible = false;
        });
        scene.fog = hub.fog;
        scene.background = hub.backgroundColor;
        renderer.toneMappingExposure = hub.exposure;
        controls.minDistance = 4.2;
        controls.maxDistance = 38.0;
        controls.minPolarAngle = 0.22;
        controls.maxPolarAngle = Math.PI * 0.48;
        controls.rotateSpeed = isMobile ? 0.78 : 1.0;
        isGliding = false;
        camera.position.set(0, 7.2, 18.6);
        controls.target.set(0, 1.5, 4.0);
        controls.update();
        return;
      }

      if (currentMode === 'solo_church') {
        Object.values(sanctuaries).forEach((s) => {
          s.group.visible = false;
        });
        scene.fog = soloChurch.fog;
        scene.background = soloChurch.backgroundColor;
        renderer.toneMappingExposure = soloChurch.exposure;
        // 360° Interior Look-Around: tight pivot inside the nave so rotating looks around the church
        // freely without ever clipping outside or behind walls
        controls.minDistance = 0.45;
        controls.maxDistance = 4.2;
        controls.minPolarAngle = 0.38;
        controls.maxPolarAngle = Math.PI * 0.68;
        controls.rotateSpeed = -0.55;
        isGliding = false;
        activeSeatIndex = soloChurch.defaultSeatIndex;
        const seat = soloChurch.seats[activeSeatIndex];
        camera.position.copy(seat.cameraPosition);
        controls.target.copy(seat.cameraTarget);
        controls.update();
        return;
      }

      const id = activeSanctuaryRef.current;
      Object.values(sanctuaries).forEach((s) => {
        s.group.visible = s.id === id;
      });
      const active = sanctuaries[id];
      scene.fog = active.fog;
      scene.background = active.backgroundColor;
      const vis = visualsRef.current[id];
      const moodMeta = LIGHTING_MOODS.find((m) => m.id === vis?.lightingMood);
      renderer.toneMappingExposure = active.exposure + (moodMeta?.exposureDelta ?? 0);

      controls.minDistance = 4.5;
      controls.maxDistance = 26.0;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.rotateSpeed = isMobile ? 0.8 : 1.0;

      glidePos.copy(active.cameraPosition);
      if (!enteredRef.current) {
        glidePos.z += 2.2;
        glidePos.y += 0.5;
      }
      glideTarget.copy(active.cameraTarget);
      isGliding = true;
    };
    applyModeAndSceneFnRef.current = applyModeAndScene;

    walkToPortalFnRef.current = (portalId: HubPortalId | 'la_vang') => {
      if (!selfAvatarHandle) return;
      pendingHubGrottoSeat = null;
      if (activeHubGrottoSeat !== null || selfAvatarHandle.getPosture() !== 'stand') {
        activeHubGrottoSeat = null;
        selfAvatarHandle.setPosture('stand');
        reportHubGrottoPosture(null, null);
      }
      if (portalId === 'la_vang') {
        const dest = hub.laVangWalkTarget;
        selfWalkTarget.copy(dest);
        hasWalkTarget = true;
        walkMarker.position.set(dest.x, getHubGroundY(dest.x, dest.z) + 0.06, dest.z);
        walkMarker.visible = true;
        return;
      }
      const targetPortal = hub.portals.find((p) => p.id === portalId);
      if (!targetPortal) return;
      selfWalkTarget.copy(targetPortal.position);
      hasWalkTarget = true;
      walkMarker.position.set(targetPortal.position.x, 0.06, targetPortal.position.z);
      walkMarker.visible = true;
    };

    applyAllVisuals();
    applyModeAndScene();
    syncAvatars();

    const onControlStart = () => {
      isGliding = false;
    };
    controls.addEventListener('start', onControlStart);

    // Keyboard WASD / Arrows + [E]/Enter Portal Interaction
    const pressedKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || !enteredRef.current) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        pressedKeys.add(k);
        hasWalkTarget = false;
        pendingHubGrottoSeat = null;
        if (activeHubGrottoSeat !== null) {
          activeHubGrottoSeat = null;
          reportHubGrottoPosture(null);
        }
        walkMarker.visible = false;
      } else if ((k === 'e' || k === 'enter') && modeRef.current === 'hub' && lastNearbyPortal) {
        if (!portalTriggeredLock) {
          portalTriggeredLock = true;
          onEnterPortalRef.current?.(lastNearbyPortal);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Click-to-Walk on ground, click Đài Đức Mẹ stone benches to sit & pray, or click Hub destination buildings
    const downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos.x = e.clientX;
      downPos.y = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pausedRef.current || !enteredRef.current || !selfAvatarHandle) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      const tapThreshold = e.pointerType === 'touch' ? 14 : 6;
      if (dist > tapThreshold) return; // Orbit drag

      const rect = canvas.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      if (modeRef.current === 'hub') {
        // 0. Check click/tap on playful courtyard dogs & cats first!
        const petHits = _raycaster.intersectObjects(hub.clickablePets, false);
        if (petHits.length > 0) {
          const petId = petHits[0].object.userData.petId as string | undefined;
          if (petId) {
            const res = hub.interactWithPet(petId, selfAvatarHandle.group.position);
            if (res) {
              onPetInteractRef.current?.(res);
              return;
            }
          }
        }

        // 1. Check click on Thánh Địa La Vang & scenic granite stone benches!
        const benchHits = _raycaster.intersectObjects(hub.clickableGrottoBenches, false);
        if (benchHits.length > 0) {
          const hit = benchHits[0];
          const seatIndices = hit.object.userData.hubSeatIndices as number[] | undefined;
          if (seatIndices && seatIndices.length > 0) {
            let bestSeatIdx = seatIndices[0];
            let bestDist = Infinity;
            for (const sIdx of seatIndices) {
              const sPos = hub.grottoSeats[sIdx]?.sitPosition;
              if (!sPos) continue;
              const d = Math.hypot(sPos.x - hit.point.x, sPos.z - hit.point.z);
              if (d < bestDist) {
                bestDist = d;
                bestSeatIdx = sIdx;
              }
            }
            const targetSeat = hub.grottoSeats[bestSeatIdx];
            if (targetSeat) {
              const cur = selfAvatarHandle.group.position;
              const dCur = Math.hypot(
                targetSeat.sitPosition.x - cur.x,
                targetSeat.sitPosition.z - cur.z
              );
              facePondOnArrive = false;
              if (dCur > 1.25) {
                activeHubGrottoSeat = null;
                pendingHubGrottoSeat = { seatIndex: bestSeatIdx, posture: 'sit' };
                selfAvatarHandle.setPosture('stand');
                reportHubGrottoPosture(null, null);
                selfWalkTarget.copy(targetSeat.sitPosition);
                hasWalkTarget = true;
                walkMarker.position.set(
                  targetSeat.sitPosition.x,
                  targetSeat.sitPosition.y + 0.05,
                  targetSeat.sitPosition.z
                );
                walkMarker.visible = true;
              } else {
                pendingHubGrottoSeat = null;
                placeAtHubGrottoSeat(bestSeatIdx, 'sit');
              }
              return;
            }
          }
        }

        // 2. Check click on Chapel or Recreation portal buildings
        const portalHits = _raycaster.intersectObjects(hub.clickablePortals, false);
        if (portalHits.length > 0) {
          const pid = portalHits[0].object.userData.portalId as HubPortalId | undefined;
          if (pid) {
            walkToPortalFnRef.current?.(pid);
            return;
          }
        }

        // 3. Otherwise click ground to walk naturally (keeping user's exact camera zoom & angle)
        _floorPlane.constant = -hub.walkBounds.floorY;
        if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
          const cur = selfAvatarHandle.group.position;
          const resolved = resolveHubPosition(_hitPoint.x, _hitPoint.z, cur.x, cur.z);
          pendingHubGrottoSeat = null;
          if (activeHubGrottoSeat !== null || selfAvatarHandle.getPosture() !== 'stand') {
            activeHubGrottoSeat = null;
            selfAvatarHandle.setPosture('stand');
            reportHubGrottoPosture(null, null);
          }
          facePondOnArrive = resolved.hitPond;
          selfWalkTarget.set(resolved.x, getHubGroundY(resolved.x, resolved.z), resolved.z);
          hasWalkTarget = true;
          walkMarker.position.set(resolved.x, getHubGroundY(resolved.x, resolved.z) + 0.05, resolved.z);
          walkMarker.visible = true;
        }
        return;
      }

      if (modeRef.current === 'solo_church') {
        // Click any wooden church pew -> pick the exact seat closest to clicked point!
        const seatHits = _raycaster.intersectObjects(soloChurch.clickableSeats, false);
        if (seatHits.length > 0) {
          const hit = seatHits[0];
          const seatIndices = hit.object.userData.seatIndices as number[] | undefined;
          let chosenIdx = hit.object.userData.seatIndex as number | undefined;
          if (seatIndices && seatIndices.length > 0) {
            let bestDist = Infinity;
            for (const sIdx of seatIndices) {
              const sPos = soloChurch.seats[sIdx]?.sitPosition;
              if (!sPos) continue;
              const d = Math.abs(sPos.x - hit.point.x);
              if (d < bestDist) {
                bestDist = d;
                chosenIdx = sIdx;
              }
            }
          }
          if (typeof chosenIdx === 'number') {
            const targetPosture =
              churchPostureRef.current === 'kneel' ? 'kneel' : 'sit';
            const seatPos = getSeatPosForPosture(chosenIdx, targetPosture);
            const curPos = selfAvatarHandle.group.position;
            const distToSeat = Math.hypot(seatPos.x - curPos.x, seatPos.z - curPos.z);

            if (distToSeat > 1.25) {
              // Walk naturally like a human over to the chosen pew seat, then sit/kneel!
              activeSeatIndex = chosenIdx;
              pendingPewSeat = { seatIndex: chosenIdx, posture: targetPosture };
              selfAvatarHandle.setPosture('stand');
              selfWalkTarget.copy(seatPos);
              hasWalkTarget = true;
              walkMarker.position.set(seatPos.x, 0.04, seatPos.z);
              walkMarker.visible = true;
            } else {
              pendingPewSeat = null;
              placeAtPewWithPosture(chosenIdx, targetPosture);
            }
            return;
          }
        }
        // Or click the aisle floor to stand up and walk naturally around the church
        const bounds = soloChurch.walkBounds;
        _floorPlane.constant = -bounds.floorY;
        if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
          const tx = THREE.MathUtils.clamp(_hitPoint.x, bounds.minX, bounds.maxX);
          const tz = THREE.MathUtils.clamp(_hitPoint.z, bounds.minZ, bounds.maxZ);
          pendingPewSeat = null;
          selfAvatarHandle.setPosture('stand');
          reportPosture('stand');
          selfWalkTarget.set(tx, bounds.floorY, tz);
          hasWalkTarget = true;
          walkMarker.position.set(tx, bounds.floorY + 0.04, tz);
          walkMarker.visible = true;
        }
        return;
      }

      const bounds = sanctuaries[activeSanctuaryRef.current].walkBounds;
      _floorPlane.constant = -bounds.floorY;
      if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
        const tx = THREE.MathUtils.clamp(_hitPoint.x, bounds.minX, bounds.maxX);
        const tz = THREE.MathUtils.clamp(_hitPoint.z, bounds.minZ, bounds.maxZ);
        selfWalkTarget.set(tx, bounds.floorY, tz);
        hasWalkTarget = true;
        walkMarker.position.set(tx, bounds.floorY + 0.04, tz);
        walkMarker.visible = true;
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    const spawnUserCandle = (withOrb = true, targetId?: SanctuaryId) => {
      if (!targetId && modeRef.current === 'hub') {
        const look = hub.laVangZone.statueLookAt;
        const center = hub.laVangZone.center;
        // Place the candle near the front candle rack between the statue and plaza center
        const pos = new THREE.Vector3(
          THREE.MathUtils.lerp(look.x, center.x, 0.42) + (Math.random() - 0.5) * 0.9,
          0.16,
          THREE.MathUtils.lerp(look.z, center.z, 0.42) + (Math.random() - 0.5) * 0.6
        );
        const { candleGroup, orb } = createUserPrayerCandle(pos, textures);
        hub.group.add(candleGroup);
        if (withOrb) {
          hub.group.add(orb.group);
          activeRisingOrbs.push(orb);
        }
        return;
      }

      if (!targetId && modeRef.current === 'solo_church') {
        const slot = soloChurch.candleSlots[soloChurchCandleCount % soloChurch.candleSlots.length];
        soloChurchCandleCount += 1;
        const pos = slot.clone().add(
          new THREE.Vector3((Math.random() - 0.5) * 0.1, 0, (Math.random() - 0.5) * 0.1)
        );
        const { candleGroup, orb } = createUserPrayerCandle(pos, textures);
        soloChurch.group.add(candleGroup);
        if (withOrb) {
          soloChurch.group.add(orb.group);
          activeRisingOrbs.push(orb);
        }
        return;
      }

      const sid = targetId ?? activeSanctuaryRef.current;
      const inst = sanctuaries[sid];
      const count = userCandlesBySanctuary[sid];
      const slot = inst.candleSlots[count % inst.candleSlots.length];
      userCandlesBySanctuary[sid] = count + 1;

      const jitter = new THREE.Vector3(
        (Math.random() - 0.5) * 0.14,
        0,
        (Math.random() - 0.5) * 0.14
      );
      const pos = slot.clone().add(jitter);
      const { candleGroup, orb } = createUserPrayerCandle(pos, textures);
      inst.group.add(candleGroup);

      if (withOrb) {
        inst.group.add(orb.group);
        activeRisingOrbs.push(orb);
      }
    };

    const restoreCount = Math.min(initialCountRef.current, 10);
    for (let i = 0; i < restoreCount; i++) {
      spawnUserCandle(false, 'taize');
      spawnUserCandle(false, 'rio');
      spawnUserCandle(false, 'notredame');
      spawnUserCandle(false, 'assisi');
    }
    spawnCandleFnRef.current = () => spawnUserCandle(true);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const mouse = { x: 0, y: 0 };
    const smoothMouse = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mouse.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      mouse.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let tabHidden = document.hidden;
    const clock = new THREE.Clock();

    const onVisibilityChange = () => {
      tabHidden = document.hidden;
      if (!tabHidden) {
        clock.getDelta(); // Reset delta jump after mobile tab resume
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      if (pausedRef.current || tabHidden) {
        frameId = window.setTimeout(tick, 220);
        return;
      }

      smoothMouse.x = THREE.MathUtils.damp(smoothMouse.x, mouse.x, 2.2, delta);
      smoothMouse.y = THREE.MathUtils.damp(smoothMouse.y, mouse.y, 2.2, delta);

      const currentMode = modeRef.current;

      // Update active world environment
      if (currentMode === 'hub') {
        hub.update(elapsed, delta, selfAvatarHandle?.group.position ?? hub.spawnPosition);
      } else if (currentMode === 'solo_church') {
        soloChurch.update(elapsed, delta);
      } else {
        sanctuaries[activeSanctuaryRef.current].update(elapsed, delta);
      }

      // Game-like Player Character Walking (WASD/Arrows or Click-to-Walk)
      if (selfAvatarHandle) {
        const bounds =
          currentMode === 'hub'
            ? hub.walkBounds
            : currentMode === 'solo_church'
              ? soloChurch.walkBounds
              : sanctuaries[activeSanctuaryRef.current].walkBounds;
        const pos = selfAvatarHandle.group.position;
        const frameStartX = pos.x;
        const frameStartZ = pos.z;
        let isWalking = false;

        let kbX = 0;
        let kbZ = 0;
        if (pressedKeys.has('w') || pressedKeys.has('arrowup')) kbZ += 1;
        if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) kbZ -= 1;
        if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) kbX -= 1;
        if (pressedKeys.has('d') || pressedKeys.has('arrowright')) kbX += 1;

        // Read ergonomic virtual thumb joystick (zero React re-renders!)
        const joy = joystickRefHolder.current?.current;
        let joyMag = 0;
        if (joy) {
          const jm = Math.hypot(joy.x, joy.y);
          if (jm > 0.12) {
            kbX += joy.x;
            kbZ += joy.y;
            joyMag = Math.min(1, jm);
            hasWalkTarget = false;
            walkMarker.visible = false;
          }
        }

        const maxWalkSpeed = currentMode === 'hub' ? 4.6 : 2.9;
        let targetSpeed = 0;

        if (Math.abs(kbX) > 0.05 || Math.abs(kbZ) > 0.05) {
          pendingPewSeat = null;
          pendingHubGrottoSeat = null;
          facePondOnArrive = false;
          if (selfAvatarHandle.getPosture() !== 'stand') {
            selfAvatarHandle.setPosture('stand');
            if (currentMode === 'solo_church') reportPosture('stand');
            if (currentMode === 'hub') {
              activeHubGrottoSeat = null;
              reportHubGrottoPosture(null, null);
            }
          }
          camera.getWorldDirection(_camForward);
          _camForward.y = 0;
          _camForward.normalize();
          _camRight.crossVectors(_camForward, _upAxis).normalize();

          _moveVec.set(0, 0, 0);
          _moveVec.addScaledVector(_camForward, kbZ);
          _moveVec.addScaledVector(_camRight, kbX);
          if (_moveVec.lengthSq() > 0.001) {
            _moveVec.normalize();
            const speedFactor = joyMag > 0 && pressedKeys.size === 0 ? Math.max(0.35, joyMag) : 1;
            targetSpeed = maxWalkSpeed * speedFactor;
            currentMoveSpeed = THREE.MathUtils.damp(currentMoveSpeed, targetSpeed, 7.5, delta);
            const prevX = pos.x;
            const prevZ = pos.z;
            let nextX = THREE.MathUtils.clamp(
              pos.x + _moveVec.x * currentMoveSpeed * delta,
              bounds.minX,
              bounds.maxX
            );
            let nextZ = THREE.MathUtils.clamp(
              pos.z + _moveVec.z * currentMoveSpeed * delta,
              bounds.minZ,
              bounds.maxZ
            );
            if (currentMode === 'hub') {
              const safe = resolveHubPosition(nextX, nextZ, prevX, prevZ);
              nextX = safe.x;
              nextZ = safe.z;
            }
            pos.x = nextX;
            pos.z = nextZ;
            const desiredYaw = Math.atan2(_moveVec.x, _moveVec.z);
            selfAvatarHandle.group.rotation.y = dampAngle(
              selfAvatarHandle.group.rotation.y,
              desiredYaw,
              9.5,
              delta
            );
            isWalking = true;
          }
        } else if (hasWalkTarget) {
          const dx = selfWalkTarget.x - pos.x;
          const dz = selfWalkTarget.z - pos.z;
          const distSq = dx * dx + dz * dz;
          if (distSq > 0.04) {
            const dist = Math.sqrt(distSq);
            // Natural human deceleration curve as character approaches destination
            targetSpeed = dist < 1.1 ? maxWalkSpeed * Math.max(0.35, dist / 1.1) : maxWalkSpeed;
            currentMoveSpeed = THREE.MathUtils.damp(currentMoveSpeed, targetSpeed, 7.5, delta);
            const step = Math.min(dist, currentMoveSpeed * delta);
            const prevX = pos.x;
            const prevZ = pos.z;
            let nextX = pos.x + (dx / dist) * step;
            let nextZ = pos.z + (dz / dist) * step;

            if (currentMode === 'hub') {
              const safe = resolveHubPosition(nextX, nextZ, prevX, prevZ);
              // If blocked by pond/obstacle while walking across courtyard, glide smoothly along rim tangent
              if (Math.hypot(safe.x - prevX, safe.z - prevZ) < step * 0.25 && safe.hitPond) {
                const pondObs = hub.obstacles[0];
                const rx = prevX - pondObs.x;
                const rz = prevZ - pondObs.z;
                const rLen = Math.max(0.001, Math.hypot(rx, rz));
                const tx1 = -rz / rLen;
                const tz1 = rx / rLen;
                const dotSign = tx1 * dx + tz1 * dz >= 0 ? 1 : -1;
                const slide = resolveHubPosition(
                  prevX + tx1 * dotSign * step,
                  prevZ + tz1 * dotSign * step,
                  prevX,
                  prevZ
                );
                nextX = slide.x;
                nextZ = slide.z;
              } else {
                nextX = safe.x;
                nextZ = safe.z;
              }
            }

            const movedX = nextX - prevX;
            const movedZ = nextZ - prevZ;
            pos.x = nextX;
            pos.z = nextZ;
            const desiredYaw =
              Math.hypot(movedX, movedZ) > 0.001 ? Math.atan2(movedX, movedZ) : Math.atan2(dx, dz);
            selfAvatarHandle.group.rotation.y = dampAngle(
              selfAvatarHandle.group.rotation.y,
              desiredYaw,
              9.5,
              delta
            );
            isWalking = true;
            walkMarker.scale.setScalar(0.92 + Math.sin(elapsed * 5.2) * 0.12);
          } else {
            hasWalkTarget = false;
            walkMarker.visible = false;
            currentMoveSpeed = 0;
            if (currentMode === 'hub' && pendingHubGrottoSeat) {
              const arrive = pendingHubGrottoSeat;
              pendingHubGrottoSeat = null;
              placeAtHubGrottoSeat(arrive.seatIndex, arrive.posture);
            } else if (currentMode === 'hub' && facePondOnArrive) {
              facePondOnArrive = false;
              const pondObs = hub.obstacles[0];
              if (pondObs) {
                selfAvatarHandle.group.lookAt(pondObs.x, bounds.floorY, pondObs.z);
              }
            } else if (currentMode === 'solo_church' && pendingPewSeat) {
              const arrive = pendingPewSeat;
              pendingPewSeat = null;
              placeAtPewWithPosture(arrive.seatIndex, arrive.posture);
            } else if (currentMode === 'sanctuary' || currentMode === 'solo_church') {
              const altar =
                currentMode === 'solo_church'
                  ? soloChurch.walkBounds.altarLookAt
                  : sanctuaries[activeSanctuaryRef.current].walkBounds.altarLookAt;
              selfAvatarHandle.group.lookAt(altar.x, bounds.floorY, altar.z);
            }
          }
        } else {
          currentMoveSpeed = THREE.MathUtils.damp(currentMoveSpeed, 0, 10, delta);
        }

        pos.y = currentMode === 'hub' ? getHubGroundY(pos.x, pos.z) : bounds.floorY;
        selfAvatarHandle.setWalking(isWalking);

        // Preserve user's EXACT chosen camera zoom, pitch, and yaw by translating camera & target
        // strictly by the player's horizontal movement delta (never snapping or zooming in!)
        if (currentMode === 'hub') {
          const stepDeltaX = pos.x - frameStartX;
          const stepDeltaZ = pos.z - frameStartZ;
          if (Math.abs(stepDeltaX) > 1e-6 || Math.abs(stepDeltaZ) > 1e-6) {
            camera.position.x += stepDeltaX;
            camera.position.z += stepDeltaZ;
            controls.target.x += stepDeltaX;
            controls.target.z += stepDeltaZ;
          }
        }

        // Hub Portal Proximity & Thánh Địa La Vang Zone Detection
        if (currentMode === 'hub' && enteredRef.current) {
          const distLaVang = Math.hypot(
            pos.x - hub.laVangZone.center.x,
            pos.z - hub.laVangZone.center.z
          );
          const inLaVang = distLaVang <= hub.laVangZone.radius;
          if (inLaVang !== lastInLaVangZone) {
            lastInLaVangZone = inLaVang;
            onInLaVangZoneChangeRef.current?.(inLaVang);
          }

          if (!portalTriggeredLock) {
            let foundNear: HubPortalId | null = null;
            for (const portal of hub.portals) {
              const d = Math.hypot(pos.x - portal.position.x, pos.z - portal.position.z);
              if (d <= portal.triggerRadius) {
                portalTriggeredLock = true;
                hasWalkTarget = false;
                walkMarker.visible = false;
                onEnterPortalRef.current?.(portal.id);
                break;
              }
              if (d <= portal.promptRadius) {
                foundNear = portal.id;
              }
            }
            if (foundNear !== lastNearbyPortal) {
              lastNearbyPortal = foundNear;
              onNearbyPortalChangeRef.current?.(foundNear);
            }
          }
        }
      }

      for (const avatar of activeAvatars) {
        const speedForAvatar = avatar === selfAvatarHandle ? currentMoveSpeed : 0;
        avatar.update(elapsed, delta, speedForAvatar);
      }
      if (currentMode === 'sanctuary' || currentMode === 'solo_church') {
        crowdRenderer.update(elapsed);
      }

      // Update rising prayer orbs in sanctuary & solo church modes
      for (let i = activeRisingOrbs.length - 1; i >= 0; i--) {
        const orb = activeRisingOrbs[i];
        orb.age += delta;
        const progress = orb.age / orb.maxAge;
        if (progress >= 1) {
          orb.group.parent?.remove(orb.group);
          disposeObjectTree(orb.group);
          activeRisingOrbs.splice(i, 1);
          continue;
        }
        const radius = 0.16 + progress * 0.65;
        orb.group.position.x = orb.baseX + Math.cos(orb.age * orb.spiralSpeed) * radius;
        orb.group.position.z = orb.baseZ + Math.sin(orb.age * orb.spiralSpeed) * radius;
        orb.group.position.y = orb.startY + progress * 6.4;
        const fade = Math.sin(progress * Math.PI);
        orb.group.scale.setScalar(0.65 + fade * 0.65);
      }

      // Camera Choreography: Sanctuary initial glide only (Hub strictly preserves user's exact view!)
      if (currentMode === 'sanctuary' && isGliding) {
        _targetCamPos.copy(glidePos);
        _targetCamPos.x += smoothMouse.x * 0.36 + Math.sin(elapsed * 0.22) * 0.12;
        _targetCamPos.y += -smoothMouse.y * 0.16 + Math.cos(elapsed * 0.19) * 0.06;
        _targetLookAt.copy(glideTarget);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 2.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 2.2, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 2.2, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 2.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 2.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 2.5, delta);
      }

      controls.update();

      // Safety interior clamp in Solo Church so camera never clips into columns, floor, or outer walls
      if (currentMode === 'solo_church') {
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -7.8, 7.8);
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1.15, 11.2);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -13.5, 26.5);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      controls.removeEventListener('start', onControlStart);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      clearAvatars();
      crowdRenderer.dispose();
      walkMarker.geometry.dispose();
      walkMarkerMat.dispose();
      controls.dispose();
      disposeObjectTree(hub.group);
      disposeObjectTree(soloChurch.group);
      Object.values(sanctuaries).forEach((s) => disposeObjectTree(s.group));
      activeRisingOrbs.forEach((o) => disposeObjectTree(o.group));
      textures.dispose();
      envRT.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#0D0B0A] text-[#F5F0E6] p-8">
        <div className="max-w-md text-center space-y-4">
          <h2 className="font-serif text-3xl text-[#F5F0E6]">
            Không thể khởi tạo không gian 3D / WebGL Unavailable
          </h2>
          <p className="text-sm text-[#F5F0E6]/70 leading-relaxed">
            Trình duyệt của bạn hiện không hỗ trợ WebGL. Bạn vẫn có thể lắng nghe thánh ca và đọc Lời Chúa bình an.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-0 cursor-pointer"
      aria-label="Không gian 3D Lúa Mạch Land"
    />
  );
}
