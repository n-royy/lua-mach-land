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
import type { BoxObstacle } from '../three/laVangShrine';
import type { LuaMachInteractTab, LuaMachNearbyArea } from '../three/luaMachZone';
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
  portalId: HubPortalId | 'la_vang' | 'lua_mach';
  nonce: number;
}

export interface HubPostureCommand {
  posture: ChurchPosture;
  nonce: number;
}

export type SceneMode = 'hub' | 'solo_church' | 'sanctuary';
export type CameraPerspective = 'tpp' | 'fpp';

interface SceneCanvasProps {
  mode: SceneMode;
  sanctuary: SanctuaryId;
  entered: boolean;
  soloMode: boolean;
  paused?: boolean;
  cameraPerspective?: CameraPerspective;
  sanctuaryVisuals: Record<SanctuaryId, SanctuaryVisualState>;
  prayerSpawnTrigger: number;
  initialUserCandleCount: number;
  attendees: CharacterDoc[];
  currentUserUid: string | null;
  selfCharacter: CharacterDoc | null;
  walkCommand?: WalkCommand | null;
  churchPosture?: ChurchPosture;
  churchPostureCommand?: HubPostureCommand | null;
  hubGrottoPosture?: ChurchPosture | null;
  hubPostureCommand?: HubPostureCommand | null;
  cameraResetNonce?: number;
  joystickInputRef?: MutableRefObject<JoystickVector>;
  onNearbyPortalChange?: (portalId: HubPortalId | null) => void;
  onInLaVangZoneChange?: (inZone: boolean) => void;
  onLuaMachAreaChange?: (area: LuaMachNearbyArea) => void;
  onEnterPortal?: (portalId: HubPortalId) => void;
  onPostureChange?: (posture: ChurchPosture) => void;
  onHubGrottoPostureChange?: (
    posture: ChurchPosture | null,
    zone?: 'lavang' | 'garden' | null
  ) => void;
  onOpenCandleWall?: () => void;
  onOpenLuaMachZone?: (tab: LuaMachInteractTab) => void;
  onSceneReady?: () => void;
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

/**
 * Sets clean Y-only yaw on an Object3D so rotation.x & rotation.z remain 0
 * (avoids Three.js lookAt() Euler XYZ 180-degree flip when facing -Z!).
 */
function faceTargetYaw(obj: THREE.Object3D, targetX: number, targetZ: number): number {
  const yaw = Math.atan2(targetX - obj.position.x, targetZ - obj.position.z);
  obj.rotation.set(0, yaw, 0);
  return yaw;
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
  gender: 'male',
  robeColor: 'ivory',
  outfitStyle: 'm_suit',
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
  cameraPerspective = 'tpp',
  sanctuaryVisuals,
  prayerSpawnTrigger,
  initialUserCandleCount,
  attendees,
  currentUserUid,
  selfCharacter,
  walkCommand,
  churchPosture = 'sit',
  churchPostureCommand,
  hubGrottoPosture = null,
  hubPostureCommand,
  cameraResetNonce = 0,
  joystickInputRef,
  onNearbyPortalChange,
  onInLaVangZoneChange,
  onLuaMachAreaChange,
  onEnterPortal,
  onPostureChange,
  onHubGrottoPostureChange,
  onOpenCandleWall,
  onOpenLuaMachZone,
  onSceneReady,
}: SceneCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const modeRef = useRef<SceneMode>(mode);
  const activeSanctuaryRef = useRef<SanctuaryId>(sanctuary);
  const enteredRef = useRef<boolean>(entered);
  const soloModeRef = useRef<boolean>(soloMode);
  const pausedRef = useRef<boolean>(paused);
  const cameraPerspectiveRef = useRef<CameraPerspective>(cameraPerspective);
  const churchPostureRef = useRef<ChurchPosture>(churchPosture);
  const visualsRef = useRef<Record<SanctuaryId, SanctuaryVisualState>>(sanctuaryVisuals);
  const attendeesRef = useRef<CharacterDoc[]>(attendees);
  const currentUserUidRef = useRef<string | null>(currentUserUid);
  const selfCharacterRef = useRef<CharacterDoc | null>(selfCharacter);
  const onNearbyPortalChangeRef = useRef(onNearbyPortalChange);
  const onInLaVangZoneChangeRef = useRef(onInLaVangZoneChange);
  const onLuaMachAreaChangeRef = useRef(onLuaMachAreaChange);
  const onEnterPortalRef = useRef(onEnterPortal);
  const onPostureChangeRef = useRef(onPostureChange);
  const onHubGrottoPostureChangeRef = useRef(onHubGrottoPostureChange);
  const onOpenCandleWallRef = useRef(onOpenCandleWall);
  const onOpenLuaMachZoneRef = useRef(onOpenLuaMachZone);
  const onSceneReadyRef = useRef(onSceneReady);
  const joystickRefHolder = useRef(joystickInputRef);

  const applyModeAndSceneFnRef = useRef<(() => void) | null>(null);
  const applyVisualsFnRef = useRef<(() => void) | null>(null);
  const applyCameraPerspectiveFnRef = useRef<
    ((next: CameraPerspective, instant?: boolean) => void) | null
  >(null);
  const spawnCandleFnRef = useRef<(() => void) | null>(null);
  const syncAvatarsFnRef = useRef<(() => void) | null>(null);
  const walkToPortalFnRef = useRef<((portalId: HubPortalId | 'la_vang' | 'lua_mach') => void) | null>(
    null
  );
  const applyChurchPostureFnRef = useRef<((p: ChurchPosture) => void) | null>(null);
  const applyHubGrottoPostureFnRef = useRef<((p: ChurchPosture | null) => void) | null>(null);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const lastSpawnTriggerRef = useRef<number>(prayerSpawnTrigger);
  const lastCameraResetRef = useRef<number>(cameraResetNonce);
  const initialCountRef = useRef<number>(initialUserCandleCount);

  useEffect(() => {
    onNearbyPortalChangeRef.current = onNearbyPortalChange;
    onInLaVangZoneChangeRef.current = onInLaVangZoneChange;
    onLuaMachAreaChangeRef.current = onLuaMachAreaChange;
    onEnterPortalRef.current = onEnterPortal;
    onPostureChangeRef.current = onPostureChange;
    onHubGrottoPostureChangeRef.current = onHubGrottoPostureChange;
    onOpenCandleWallRef.current = onOpenCandleWall;
    onOpenLuaMachZoneRef.current = onOpenLuaMachZone;
    onSceneReadyRef.current = onSceneReady;
    joystickRefHolder.current = joystickInputRef;
  }, [
    onNearbyPortalChange,
    onInLaVangZoneChange,
    onLuaMachAreaChange,
    onEnterPortal,
    onPostureChange,
    onHubGrottoPostureChange,
    onOpenCandleWall,
    onOpenLuaMachZone,
    onSceneReady,
    joystickInputRef,
  ]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    cameraPerspectiveRef.current = cameraPerspective;
    applyCameraPerspectiveFnRef.current?.(cameraPerspective, false);
  }, [cameraPerspective]);

  useEffect(() => {
    modeRef.current = mode;
    activeSanctuaryRef.current = sanctuary;
    // CRITICAL: Spawn & position the player avatar in the destination scene FIRST
    // so applyModeAndScene() frames the camera on the new scene position (never the old portal!)
    syncAvatarsFnRef.current?.();
    applyModeAndSceneFnRef.current?.();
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
  }, [churchPosture]);

  useEffect(() => {
    if (churchPostureCommand && modeRef.current === 'solo_church') {
      applyChurchPostureFnRef.current?.(churchPostureCommand.posture);
    }
  }, [churchPostureCommand]);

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
    if (cameraResetNonce > lastCameraResetRef.current) {
      lastCameraResetRef.current = cameraResetNonce;
      resetCameraFnRef.current?.();
    }
  }, [cameraResetNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = detectMobileDevice();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      setWebglError(true);
      onSceneReadyRef.current?.();
      return;
    }

    const getTargetPixelRatio = (): number => {
      if (isSoftwareGl) return 1;
      const dpr = window.devicePixelRatio || 1;
      return Math.min(dpr, isMobile ? 1.25 : 1.5);
    };

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const initDpr = getTargetPixelRatio();

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(initDpr);
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = false;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    (canvas.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = 'none';
    container.appendChild(canvas);

    // Block native iOS Safari gesture pinch-zoom & long-press menus so multi-touch never freezes WebGL
    const preventNativeGesture = (e: Event) => e.preventDefault();
    canvas.addEventListener('gesturestart', preventNativeGesture, { passive: false });
    canvas.addEventListener('gesturechange', preventNativeGesture, { passive: false });
    canvas.addEventListener('gestureend', preventNativeGesture, { passive: false });
    canvas.addEventListener('contextmenu', preventNativeGesture);

    const handleContextLost = (e: Event) => e.preventDefault();
    const handleContextRestored = () => setWebglError(false);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    const initialAspect = initW / initH;
    const camera = new THREE.PerspectiveCamera(48, initialAspect, 0.1, 240);
    camera.position.set(0, 6.2, 17.5);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = isMobile ? 0.08 : 0.055;
    controls.enablePan = false;
    controls.zoomSpeed = isMobile ? 1.15 : 1.0;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.minDistance = 4.5;
    controls.maxDistance = 26.0;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 1.5, 4.0);
    controls.update();

    const maxAniso = isMobile ? 4 : renderer.capabilities.getMaxAnisotropy();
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
    let lastLuaMachArea: LuaMachNearbyArea = null;
    let currentMoveSpeed = 0;

    const getHubGroundY = (x: number, z: number): number => hub.getGroundY(x, z);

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
      const seatYaw = faceTargetYaw(selfAvatarHandle.group, seat.lookAt.x, seat.lookAt.z);
      selfAvatarHandle.setPosture(posture);
      if (cameraPerspectiveRef.current === 'fpp' && posture !== 'stand') {
        fppTargetYaw = seatYaw;
        fppTargetPitch = 0.03;
      }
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
        const look = hub.laVangZone.statueLookAt;
        const kneelYaw = faceTargetYaw(selfAvatarHandle.group, look.x, look.z);
        selfAvatarHandle.setPosture('kneel');
        if (cameraPerspectiveRef.current === 'fpp') {
          fppTargetYaw = kneelYaw;
          fppTargetPitch = 0.04;
        }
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
        // Walk to standPosition (clear in front of bench collider), then smoothly sit!
        selfWalkTarget.copy(seat.standPosition);
        hasWalkTarget = true;
        walkMarker.position.set(
          seat.standPosition.x,
          getHubGroundY(seat.standPosition.x, seat.standPosition.z) + 0.05,
          seat.standPosition.z
        );
        walkMarker.visible = true;
      } else {
        pendingHubGrottoSeat = null;
        placeAtHubGrottoSeat(nearestIdx, 'sit');
      }
    };

    // Zero-GC reusable oriented-box (OBB) collision resolver for benches, church pews & walls
    const _obbPt = { x: 0, z: 0 };
    const pushOutOfBox = (box: BoxObstacle, playerRadius: number): boolean => {
      const dx = _obbPt.x - box.x;
      const dz = _obbPt.z - box.z;
      const cos = box.yaw === 0 ? 1 : Math.cos(box.yaw);
      const sin = box.yaw === 0 ? 0 : Math.sin(box.yaw);
      // Transform into box local coordinates
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const limX = box.halfW + playerRadius;
      const limZ = box.halfD + playerRadius;
      if (Math.abs(lx) < limX && Math.abs(lz) < limZ) {
        const penX = limX - Math.abs(lx);
        const penZ = limZ - Math.abs(lz);
        let nlx = lx;
        let nlz = lz;
        if (penX < penZ) {
          nlx = lx >= 0 ? limX + 0.01 : -(limX + 0.01);
        } else {
          nlz = lz >= 0 ? limZ + 0.01 : -(limZ + 0.01);
        }
        // Transform back to world coordinates
        _obbPt.x = box.x + nlx * cos + nlz * sin;
        _obbPt.z = box.z - nlx * sin + nlz * cos;
        return true;
      }
      return false;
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
      const playerRadius = 0.28;
      for (let pass = 0; pass < 3; pass++) {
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
        _obbPt.x = rx;
        _obbPt.z = rz;
        for (const box of hub.boxObstacles) {
          pushOutOfBox(box, playerRadius);
        }
        rx = _obbPt.x;
        rz = _obbPt.z;
      }
      rx = THREE.MathUtils.clamp(rx, hub.walkBounds.minX, hub.walkBounds.maxX);
      rz = THREE.MathUtils.clamp(rz, hub.walkBounds.minZ, hub.walkBounds.maxZ);
      return { x: rx, z: rz, hitPond };
    };

    const resolveSoloChurchPosition = (x: number, z: number): { x: number; z: number } => {
      const b = soloChurch.walkBounds;
      _obbPt.x = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      _obbPt.z = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const playerRadius = 0.25;
      for (let pass = 0; pass < 2; pass++) {
        for (const box of soloChurch.obstacles) {
          pushOutOfBox(box, playerRadius);
        }
      }
      _obbPt.x = THREE.MathUtils.clamp(_obbPt.x, b.minX, b.maxX);
      _obbPt.z = THREE.MathUtils.clamp(_obbPt.z, b.minZ, b.maxZ);
      return { x: _obbPt.x, z: _obbPt.z };
    };
    let lastNearbyPortal: HubPortalId | null = null;
    let portalTriggeredLock = false;
    let activeSeatIndex = soloChurch.defaultSeatIndex;
    let activePewSeat: number | null = soloChurch.defaultSeatIndex;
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
        selfAvatarHandle.group.visible = cameraPerspectiveRef.current !== 'fpp';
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
          if (lastLuaMachArea !== null) {
            lastLuaMachArea = null;
            onLuaMachAreaChangeRef.current?.(null);
          }
        }
        return;
      }
      canvas.style.cursor = '';

      if (currentMode === 'solo_church') {
        if (!preservePosition) {
          activeSeatIndex = soloChurch.defaultSeatIndex;
          activePewSeat = churchPostureRef.current === 'stand' ? null : soloChurch.defaultSeatIndex;
        }
        const own = selfCharacterRef.current ?? { ...FALLBACK_GUEST_CHAR };
        const seat = soloChurch.seats[activeSeatIndex] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
        const p = churchPostureRef.current;
        const poseMode = p === 'kneel' ? 'kneeling' : p === 'stand' ? 'standing' : 'seated';
        const targetPos = getSeatPosForPosture(activeSeatIndex, p);
        const keepFreePos =
          prevPos !== null && (p === 'stand' || (p === 'kneel' && activePewSeat === null));
        const avatar = buildPrayerAvatar(own, textures, true, 0, poseMode);
        avatar.group.position.copy(keepFreePos ? prevPos! : targetPos);
        if (prevYaw !== null && keepFreePos) {
          avatar.group.rotation.set(0, prevYaw, 0);
        } else {
          faceTargetYaw(avatar.group, seat.lookAt.x, seat.lookAt.z);
        }
        avatarContainer.add(avatar.group);
        activeAvatars.push(avatar);
        selfAvatarHandle = avatar;
        selfAvatarHandle.group.visible = cameraPerspectiveRef.current !== 'fpp';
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
        faceTargetYaw(heroAvatar.group, slot0.lookAt.x, slot0.lookAt.z);
        avatarContainer.add(heroAvatar.group);
        activeAvatars.push(heroAvatar);
        if (isFirstSelf) {
          selfAvatarHandle = heroAvatar;
          selfAvatarHandle.group.visible = cameraPerspectiveRef.current !== 'fpp';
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

    const findNearestChurchSeatIndex = (): number => {
      if (!selfAvatarHandle || soloChurch.seats.length === 0) return soloChurch.defaultSeatIndex;
      const cur = selfAvatarHandle.group.position;
      let bestIdx = soloChurch.defaultSeatIndex;
      let bestDist = Infinity;
      for (const s of soloChurch.seats) {
        const d = Math.hypot(s.sitPosition.x - cur.x, s.sitPosition.z - cur.z);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = s.index;
        }
      }
      return bestIdx;
    };

    const placeAtPewWithPosture = (seatIdx: number, posture: ChurchPosture) => {
      const seat = soloChurch.seats[seatIdx] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
      activeSeatIndex = seat.index;
      activePewSeat = posture === 'stand' ? null : seat.index;
      hasWalkTarget = false;
      walkMarker.visible = false;
      const targetPos = getSeatPosForPosture(seat.index, posture);
      if (selfAvatarHandle) {
        selfAvatarHandle.group.position.copy(targetPos);
        const altarYaw = faceTargetYaw(selfAvatarHandle.group, seat.lookAt.x, seat.lookAt.z);
        selfAvatarHandle.setPosture(posture);
        if (cameraPerspectiveRef.current === 'fpp' && posture !== 'stand') {
          fppTargetYaw = altarYaw;
          fppTargetPitch = 0.04;
        }
      }
      reportPosture(posture);
      // Intentionally preserve the user's exact current camera position, zoom, and look angle in TPP
    };

    applyChurchPostureFnRef.current = (posture: ChurchPosture) => {
      if (!selfAvatarHandle) return;

      if (posture === 'stand') {
        pendingPewSeat = null;
        if (activePewSeat !== null) {
          placeAtPewWithPosture(activePewSeat, 'stand');
        } else {
          selfAvatarHandle.setPosture('stand');
          reportPosture('stand');
        }
        return;
      }

      if (posture === 'kneel') {
        pendingPewSeat = null;
        if (activePewSeat !== null) {
          placeAtPewWithPosture(activePewSeat, 'kneel');
          return;
        }
        // Kneel gracefully right in place anywhere inside the church facing the main sanctuary altar!
        hasWalkTarget = false;
        walkMarker.visible = false;
        const altar = soloChurch.walkBounds.altarLookAt;
        const kneelYaw = faceTargetYaw(selfAvatarHandle.group, altar.x, altar.z);
        selfAvatarHandle.setPosture('kneel');
        if (cameraPerspectiveRef.current === 'fpp') {
          fppTargetYaw = kneelYaw;
          fppTargetPitch = 0.04;
        }
        reportPosture('kneel');
        return;
      }

      // posture === 'sit': sit on active pew, or smoothly walk to the nearest pew seat to sit!
      if (activePewSeat !== null) {
        placeAtPewWithPosture(activePewSeat, 'sit');
        return;
      }
      const nearestIdx = findNearestChurchSeatIndex();
      const seat = soloChurch.seats[nearestIdx];
      if (!seat) return;
      const cur = selfAvatarHandle.group.position;
      const dCur = Math.hypot(seat.sitPosition.x - cur.x, seat.sitPosition.z - cur.z);
      if (dCur > 1.25) {
        activeSeatIndex = nearestIdx;
        pendingPewSeat = { seatIndex: nearestIdx, posture: 'sit' };
        selfAvatarHandle.setPosture('stand');
        reportPosture('stand');
        // Walk to standPosition (clear ahead of the pew collider), then sit cleanly!
        selfWalkTarget.copy(seat.standPosition);
        hasWalkTarget = true;
        walkMarker.position.set(seat.standPosition.x, 0.04, seat.standPosition.z);
        walkMarker.visible = true;
      } else {
        pendingPewSeat = null;
        placeAtPewWithPosture(nearestIdx, 'sit');
      }
    };

    // PUBG-Style Dual Perspective State (TPP Over-the-Shoulder <-> FPP Eye-Level)
    let fppTargetYaw = hub.spawnYaw;
    let fppYaw = hub.spawnYaw;
    let fppTargetPitch = -0.04;
    let fppPitch = -0.04;
    let fppEyeHeight = 1.05;
    let fppBobPhase = 0;
    let fppBobBlend = 0;
    let fppDragPointerId: number | null = null;
    let fppDragLastX = 0;
    let fppDragLastY = 0;
    let isTppTransition = false;
    const tppTargetPos = new THREE.Vector3();
    const tppTargetLook = new THREE.Vector3();

    const getSelfBodyScale = (): number => {
      const bs = selfCharacterRef.current?.bodyScale;
      const isFemale = selfCharacterRef.current?.gender === 'female';
      const base = bs === 'compact' ? 0.93 : bs === 'tall' ? 1.06 : 1.0;
      return isFemale ? base * 0.97 : base;
    };

    const getSelfEyeHeight = (): number => {
      const scale = getSelfBodyScale();
      const posture = selfAvatarHandle?.getPosture() ?? 'stand';
      // Matches exact 1.44m chibi rig eye center: stand=1.05, sit=1.22 (on 0.495m seat), kneel=0.86 above kneeler/floor
      if (posture === 'sit') return 0.495 + 0.72 * scale;
      const base = posture === 'kneel' ? 0.86 : 1.05;
      return base * scale;
    };

    const computePubgTppPose = (
      outPos: THREE.Vector3,
      outTarget: THREE.Vector3,
      yaw: number
    ) => {
      const p = selfAvatarHandle?.group.position ?? hub.spawnPosition;
      const isPortrait = camera.aspect < 0.85;
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const rightX = -Math.cos(yaw);
      const rightZ = Math.sin(yaw);

      if (modeRef.current === 'solo_church') {
        const eyeY = getSelfEyeHeight();
        const posture = selfAvatarHandle?.getPosture() ?? 'sit';
        if (posture !== 'stand') {
          // Balanced cathedral nave composition: frames the seated/kneeling chibi cleanly in foreground
          // while centering the grand aisle, morning sunbeams, High Altar & Crucifix
          const distBack = isPortrait ? 3.85 : 3.2;
          const camX = THREE.MathUtils.clamp(THREE.MathUtils.lerp(p.x, 0, 0.7), -5.8, 5.8);
          const camY = THREE.MathUtils.clamp(p.y + eyeY + (isPortrait ? 0.95 : 0.78), 1.6, 10.2);
          const camZ = THREE.MathUtils.clamp(p.z + distBack, -11.5, 25.5);
          outPos.set(camX, camY, camZ);
          outTarget.set(
            THREE.MathUtils.lerp(p.x, 0, 0.76),
            1.88,
            THREE.MathUtils.clamp(p.z - 2.6, -20.0, 22.0)
          );
          return;
        }

        // Standing/walking inside the church: smooth PUBG behind-the-shoulder TPP framed for chibi height
        const distBack = isPortrait ? 3.55 : 2.95;
        const shoulderR = 0.2;
        outTarget.set(p.x + rightX * 0.08, p.y + eyeY + 0.02, p.z + rightZ * 0.08);
        outPos.set(
          THREE.MathUtils.clamp(p.x - fwdX * distBack + rightX * shoulderR, -9.8, 9.8),
          THREE.MathUtils.clamp(p.y + eyeY + 0.65, 1.35, 10.6),
          THREE.MathUtils.clamp(p.z - fwdZ * distBack + rightZ * shoulderR, -13.2, 26.2)
        );
        return;
      }

      const distBack = isPortrait ? 5.85 : 4.95;
      const shoulderR = 0.3;
      const camUp = isPortrait ? 2.75 : 2.32;
      outTarget.set(p.x + rightX * 0.18, p.y + 1.04, p.z + rightZ * 0.18);
      outPos.set(
        p.x - fwdX * distBack + rightX * shoulderR,
        p.y + camUp,
        p.z - fwdZ * distBack + rightZ * shoulderR
      );
    };

    const getResponsiveFov = (
      currentMode: SceneMode,
      aspect: number,
      perspective: CameraPerspective = cameraPerspectiveRef.current
    ): number => {
      const isPortrait = aspect < 0.85;
      if (perspective === 'fpp') {
        return isPortrait ? 78 : 74;
      }
      if (currentMode === 'solo_church') {
        return isPortrait ? Math.min(68, soloChurch.cameraFov + 8) : soloChurch.cameraFov;
      }
      return isPortrait ? 62 : 52;
    };

    const applyCameraPerspective = (next: CameraPerspective, instant = false) => {
      const currentMode = modeRef.current;

      if (next === 'fpp') {
        if (!instant) {
          camera.getWorldDirection(_camForward);
          if (_camForward.lengthSq() > 0.001) {
            fppTargetYaw = Math.atan2(_camForward.x, _camForward.z);
            fppTargetPitch = THREE.MathUtils.clamp(
              Math.asin(THREE.MathUtils.clamp(_camForward.y, -0.92, 0.92)),
              -0.95,
              1.08
            );
          }
        } else if (selfAvatarHandle) {
          fppTargetYaw = selfAvatarHandle.group.rotation.y;
          fppTargetPitch = currentMode === 'solo_church' ? 0.04 : -0.04;
        }
        fppYaw = fppTargetYaw;
        fppPitch = fppTargetPitch;
        fppEyeHeight = getSelfEyeHeight();
        controls.enabled = false;
        isGliding = false;
        isTppTransition = false;
        if (selfAvatarHandle) {
          selfAvatarHandle.group.visible = false;
        }
        return;
      }

      // Switching to PUBG Over-the-Shoulder Third-Person (TPP)
      if (selfAvatarHandle) {
        selfAvatarHandle.group.visible = true;
        if (selfAvatarHandle.getPosture() === 'stand') {
          selfAvatarHandle.group.rotation.y = fppYaw;
        }
      }
      controls.enabled = true;

      if (currentMode === 'hub') {
        controls.minDistance = 2.4;
        controls.maxDistance = 32.0;
        controls.minPolarAngle = 0.2;
        controls.maxPolarAngle = Math.PI * 0.485;
        controls.rotateSpeed = isMobile ? 0.85 : 1.0;
        const yawForTpp =
          selfAvatarHandle && selfAvatarHandle.getPosture() !== 'stand'
            ? selfAvatarHandle.group.rotation.y
            : fppYaw;
        computePubgTppPose(tppTargetPos, tppTargetLook, yawForTpp);
        if (instant) {
          camera.position.copy(tppTargetPos);
          controls.target.copy(tppTargetLook);
          controls.update();
          isTppTransition = false;
        } else {
          isTppTransition = true;
        }
      } else if (currentMode === 'solo_church') {
        controls.minDistance = 1.6;
        controls.maxDistance = 9.0;
        controls.minPolarAngle = 0.25;
        controls.maxPolarAngle = Math.PI * 0.56;
        controls.rotateSpeed = isMobile ? 0.8 : 0.9;
        const yawForTpp = selfAvatarHandle ? selfAvatarHandle.group.rotation.y : Math.PI;
        computePubgTppPose(tppTargetPos, tppTargetLook, yawForTpp);
        if (instant) {
          camera.position.copy(tppTargetPos);
          controls.target.copy(tppTargetLook);
          controls.update();
          isTppTransition = false;
        } else {
          isTppTransition = true;
        }
      } else {
        const active = sanctuaries[activeSanctuaryRef.current];
        const isPortrait = camera.aspect < 0.85;
        controls.minDistance = 4.5;
        controls.maxDistance = 26.0;
        controls.minPolarAngle = 0.25;
        controls.maxPolarAngle = Math.PI * 0.48;
        controls.rotateSpeed = isMobile ? 0.85 : 1.0;
        glidePos.copy(active.cameraPosition);
        if (isPortrait) {
          glidePos.z += 2.6;
          glidePos.y += 0.8;
        }
        glideTarget.copy(active.cameraTarget);
        isGliding = true;
        isTppTransition = false;
      }
    };
    applyCameraPerspectiveFnRef.current = applyCameraPerspective;

    const applyModeAndScene = () => {
      const currentMode = modeRef.current;
      hub.group.visible = currentMode === 'hub';
      soloChurch.group.visible = currentMode === 'solo_church';

      const isPortrait = camera.aspect < 0.85;
      const desiredFov = getResponsiveFov(currentMode, camera.aspect, cameraPerspectiveRef.current);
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
        scene.environmentIntensity = hub.environmentIntensity;
        isGliding = false;
        isTppTransition = false;
        fppTargetYaw = selfAvatarHandle?.group.rotation.y ?? hub.spawnYaw;
        fppYaw = fppTargetYaw;
        fppTargetPitch = -0.04;
        fppPitch = -0.04;
        applyCameraPerspective(cameraPerspectiveRef.current, true);
        return;
      }

      if (currentMode === 'solo_church') {
        Object.values(sanctuaries).forEach((s) => {
          s.group.visible = false;
        });
        scene.fog = soloChurch.fog;
        scene.background = soloChurch.backgroundColor;
        renderer.toneMappingExposure = soloChurch.exposure;
        scene.environmentIntensity = soloChurch.environmentIntensity;
        isGliding = false;
        isTppTransition = false;
        const seat = soloChurch.seats[activeSeatIndex] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
        fppTargetYaw = Math.atan2(
          seat.lookAt.x - seat.sitPosition.x,
          seat.lookAt.z - seat.sitPosition.z
        );
        fppYaw = fppTargetYaw;
        fppTargetPitch = 0.04;
        fppPitch = 0.04;
        applyCameraPerspective(cameraPerspectiveRef.current, true);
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
      scene.environmentIntensity = 0.42;

      if (cameraPerspectiveRef.current === 'fpp') {
        const altar = active.walkBounds.altarLookAt;
        const p = selfAvatarHandle?.group.position ?? active.avatarSlots[0]?.position ?? new THREE.Vector3();
        fppTargetYaw = Math.atan2(altar.x - p.x, altar.z - p.z);
        fppYaw = fppTargetYaw;
        fppTargetPitch = 0.05;
        fppPitch = 0.05;
        applyCameraPerspective('fpp', true);
        return;
      }

      controls.enabled = true;
      controls.minDistance = 4.5;
      controls.maxDistance = 26.0;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.rotateSpeed = isMobile ? 0.85 : 1.0;

      glidePos.copy(active.cameraPosition);
      if (isPortrait) {
        glidePos.z += 2.6;
        glidePos.y += 0.8;
      }
      if (!enteredRef.current) {
        glidePos.z += 2.2;
        glidePos.y += 0.5;
      }
      glideTarget.copy(active.cameraTarget);
      isGliding = true;
      isTppTransition = false;
    };
    applyModeAndSceneFnRef.current = applyModeAndScene;

    resetCameraFnRef.current = () => {
      const currentMode = modeRef.current;
      const isPortrait = camera.aspect < 0.85;
      if (cameraPerspectiveRef.current === 'fpp') {
        if (currentMode === 'hub') {
          fppTargetYaw = selfAvatarHandle?.group.rotation.y ?? hub.spawnYaw;
          fppTargetPitch = -0.04;
        } else if (currentMode === 'solo_church') {
          const seat = soloChurch.seats[activeSeatIndex] ?? soloChurch.seats[soloChurch.defaultSeatIndex];
          const p = selfAvatarHandle?.group.position ?? seat.sitPosition;
          fppTargetYaw = Math.atan2(seat.lookAt.x - p.x, seat.lookAt.z - p.z);
          fppTargetPitch = 0.04;
        } else {
          const active = sanctuaries[activeSanctuaryRef.current];
          const p = selfAvatarHandle?.group.position ?? new THREE.Vector3();
          fppTargetYaw = Math.atan2(
            active.walkBounds.altarLookAt.x - p.x,
            active.walkBounds.altarLookAt.z - p.z
          );
          fppTargetPitch = 0.04;
        }
        return;
      }

      if (currentMode === 'hub' || currentMode === 'solo_church') {
        const yaw = selfAvatarHandle?.group.rotation.y ?? hub.spawnYaw;
        computePubgTppPose(tppTargetPos, tppTargetLook, yaw);
        isTppTransition = true;
      } else {
        const active = sanctuaries[activeSanctuaryRef.current];
        camera.position.copy(active.cameraPosition);
        if (isPortrait) {
          camera.position.z += 2.6;
          camera.position.y += 0.8;
        }
        controls.target.copy(active.cameraTarget);
        controls.update();
      }
    };

    walkToPortalFnRef.current = (portalId: HubPortalId | 'la_vang' | 'lua_mach') => {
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
      if (portalId === 'lua_mach') {
        const dest = hub.luaMachWalkTarget;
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
    syncAvatars();
    applyModeAndScene();

    const onControlStart = () => {
      isGliding = false;
      isTppTransition = false;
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

    // Click/Tap-to-Walk with multi-touch pinch guard & mobile OS gesture-cancel recovery
    const downPos = { x: 0, y: 0, time: 0 };
    const activePointerIds = new Set<number>();
    let hadMultiTouch = false;

    let isFlushingOrphans = false;
    const flushOrphanedOrbitPointers = () => {
      if (isFlushingOrphans || activePointerIds.size === 0) return;
      isFlushingOrphans = true;
      const orphans = Array.from(activePointerIds);
      activePointerIds.clear();
      hadMultiTouch = false;
      fppDragPointerId = null;
      for (const pid of orphans) {
        try {
          canvas.dispatchEvent(
            new PointerEvent('pointercancel', {
              pointerId: pid,
              pointerType: 'touch',
              bubbles: true,
            })
          );
        } catch {
          // Fallback for browsers that disallow synthetic PointerEvent construction
        }
      }
      isFlushingOrphans = false;
    };

    const resetMobileTouchState = () => {
      flushOrphanedOrbitPointers();
      activePointerIds.clear();
      hadMultiTouch = false;
      fppDragPointerId = null;
      pressedKeys.clear();
      if (cameraPerspectiveRef.current !== 'fpp' && controls.enabled) {
        controls.enabled = false;
        controls.enabled = true;
      }
    };

    const onCanvasTouchEnd = (e: TouchEvent) => {
      // If ZERO fingers remain on the 3D canvas, schedule a microtask check to flush any
      // pointerId that iOS Safari / Android Chrome failed to deliver pointerup for!
      if (e.targetTouches.length === 0 && activePointerIds.size > 0) {
        window.setTimeout(() => {
          if (!disposed && activePointerIds.size > 0) {
            flushOrphanedOrbitPointers();
          }
        }, 60);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointerIds.add(e.pointerId);
      if (activePointerIds.size > 1) {
        hadMultiTouch = true;
        fppDragPointerId = null;
        return;
      }
      hadMultiTouch = false;
      downPos.x = e.clientX;
      downPos.y = e.clientY;
      downPos.time = performance.now();
      if (cameraPerspectiveRef.current === 'fpp' && enteredRef.current && !pausedRef.current) {
        fppDragPointerId = e.pointerId;
        fppDragLastX = e.clientX;
        fppDragLastY = e.clientY;
      }
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (
        cameraPerspectiveRef.current === 'fpp' &&
        fppDragPointerId === e.pointerId &&
        !hadMultiTouch &&
        !pausedRef.current &&
        enteredRef.current
      ) {
        const dx = e.clientX - fppDragLastX;
        const dy = e.clientY - fppDragLastY;
        fppDragLastX = e.clientX;
        fppDragLastY = e.clientY;
        const sens = e.pointerType === 'touch' ? 0.0056 : 0.0038;
        fppTargetYaw -= dx * sens;
        fppTargetPitch = THREE.MathUtils.clamp(fppTargetPitch - dy * sens, -1.02, 1.15);
      }
    };
    const onPointerCancel = (e: PointerEvent) => {
      activePointerIds.delete(e.pointerId);
      if (fppDragPointerId === e.pointerId) fppDragPointerId = null;
      if (activePointerIds.size === 0) {
        hadMultiTouch = false;
        // Flush any stuck pinch/rotate state in OrbitControls when OS interrupts a touch gesture
        if (cameraPerspectiveRef.current !== 'fpp' && controls.enabled) {
          controls.enabled = false;
          controls.enabled = true;
        }
      }
    };
    const onWindowPointerUp = (e: PointerEvent) => {
      if (activePointerIds.has(e.pointerId)) {
        activePointerIds.delete(e.pointerId);
      }
      if (fppDragPointerId === e.pointerId) fppDragPointerId = null;
      if (activePointerIds.size === 0) hadMultiTouch = false;
    };
    const onPointerUp = (e: PointerEvent) => {
      const wasTracked = activePointerIds.has(e.pointerId);
      activePointerIds.delete(e.pointerId);
      if (fppDragPointerId === e.pointerId) fppDragPointerId = null;
      if (!wasTracked) return;
      if (hadMultiTouch) {
        if (activePointerIds.size === 0) hadMultiTouch = false;
        return;
      }
      if (pausedRef.current || !enteredRef.current || !selfAvatarHandle) return;
      // Ignore quick camera-finger taps while the thumb joystick is actively being pushed
      const activeJoy = joystickRefHolder.current?.current;
      if (activeJoy && Math.hypot(activeJoy.x, activeJoy.y) > 0.14) return;

      const elapsedTap = performance.now() - downPos.time;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      const tapThreshold = e.pointerType === 'touch' ? 14 : 6;
      if (dist > tapThreshold || elapsedTap > 360) return; // Orbit drag or long press

      const rect = canvas.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      if (modeRef.current === 'hub') {
        // 0. Check click on the votive candle racks at Đài Đức Mẹ -> open community 7-day prayer wall!
        const candleHits = _raycaster.intersectObjects(hub.clickableLaVangCandles, false);
        if (candleHits.length > 0) {
          onOpenCandleWallRef.current?.();
          return;
        }

        // 1. Check click on Đài Đức Mẹ & scenic granite stone benches!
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
              if (dCur > 1.35) {
                if (activeHubGrottoSeat !== null) {
                  const prevSeat = hub.grottoSeats[activeHubGrottoSeat];
                  if (prevSeat) selfAvatarHandle.group.position.copy(prevSeat.standPosition);
                }
                activeHubGrottoSeat = null;
                pendingHubGrottoSeat = { seatIndex: bestSeatIdx, posture: 'sit' };
                selfAvatarHandle.setPosture('stand');
                reportHubGrottoPosture(null, null);
                selfWalkTarget.copy(targetSeat.standPosition);
                hasWalkTarget = true;
                walkMarker.position.set(
                  targetSeat.standPosition.x,
                  getHubGroundY(targetSeat.standPosition.x, targetSeat.standPosition.z) + 0.05,
                  targetSeat.standPosition.z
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

        // 1b. Khu Lúa Mạch interactive stations only open when the player is ALREADY inside the pavilion
        if (lastLuaMachArea !== null) {
          const luaMachHits = _raycaster.intersectObjects(hub.clickableLuaMachTargets, false);
          if (luaMachHits.length > 0) {
            const tab = (luaMachHits[0].object.userData.luaMachTab as LuaMachInteractTab | undefined) ?? 'trophies';
            onOpenLuaMachZoneRef.current?.(tab);
            return;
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
          if (activeHubGrottoSeat !== null) {
            const prevSeat = hub.grottoSeats[activeHubGrottoSeat];
            if (prevSeat) selfAvatarHandle.group.position.copy(prevSeat.standPosition);
          }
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
              churchPostureRef.current === 'kneel' && activePewSeat !== null ? 'kneel' : 'sit';
            const seat = soloChurch.seats[chosenIdx];
            const seatPos = getSeatPosForPosture(chosenIdx, targetPosture);
            const curPos = selfAvatarHandle.group.position;
            const distToSeat = Math.hypot(seatPos.x - curPos.x, seatPos.z - curPos.z);

            if (distToSeat > 1.25 && seat) {
              // Step cleanly out of current pew if currently seated, then walk to chosen pew's standPosition
              if (activePewSeat !== null) {
                const prevSeat = soloChurch.seats[activePewSeat];
                if (prevSeat) selfAvatarHandle.group.position.copy(prevSeat.standPosition);
              }
              activeSeatIndex = chosenIdx;
              activePewSeat = null;
              pendingPewSeat = { seatIndex: chosenIdx, posture: targetPosture };
              selfAvatarHandle.setPosture('stand');
              reportPosture('stand');
              selfWalkTarget.copy(seat.standPosition);
              hasWalkTarget = true;
              walkMarker.position.set(seat.standPosition.x, 0.04, seat.standPosition.z);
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
          if (activePewSeat !== null) {
            const prevSeat = soloChurch.seats[activePewSeat];
            if (prevSeat) selfAvatarHandle.group.position.copy(prevSeat.standPosition);
          }
          const resolved = resolveSoloChurchPosition(_hitPoint.x, _hitPoint.z);
          pendingPewSeat = null;
          activePewSeat = null;
          selfAvatarHandle.setPosture('stand');
          reportPosture('stand');
          selfWalkTarget.set(resolved.x, bounds.floorY, resolved.z);
          hasWalkTarget = true;
          walkMarker.position.set(resolved.x, bounds.floorY + 0.04, resolved.z);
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
    canvas.addEventListener('pointermove', onCanvasPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('touchend', onCanvasTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', resetMobileTouchState, { passive: true });
    window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });
    window.addEventListener('blur', resetMobileTouchState);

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
      const dpr = getTargetPixelRatio();
      camera.aspect = w / h;
      camera.fov = getResponsiveFov(modeRef.current, camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    let frameId = 0;
    let disposed = false;
    let tabHidden = document.hidden;
    const clock = new THREE.Clock();

    const onVisibilityChange = () => {
      tabHidden = document.hidden;
      if (tabHidden) {
        resetMobileTouchState();
      } else {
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
        renderer.toneMappingExposure = hub.exposure;
        scene.environmentIntensity = hub.environmentIntensity;
      } else if (currentMode === 'solo_church') {
        soloChurch.update(elapsed, delta);
        renderer.toneMappingExposure = soloChurch.exposure;
        scene.environmentIntensity = soloChurch.environmentIntensity;
      } else {
        sanctuaries[activeSanctuaryRef.current].update(elapsed, delta);
      }

      // Smooth PUBG FOV damping between TPP and FPP
      const desiredFov = getResponsiveFov(currentMode, camera.aspect, cameraPerspectiveRef.current);
      if (Math.abs(camera.fov - desiredFov) > 0.04) {
        camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 8.5, delta);
        camera.updateProjectionMatrix();
      }

      // Game-like Player Character Walking (WASD/Arrows or Click-to-Walk or Mobile Joystick)
      let selfIsWalking = false;
      if (selfAvatarHandle) {
        const bounds =
          currentMode === 'hub'
            ? hub.walkBounds
            : currentMode === 'solo_church'
              ? soloChurch.walkBounds
              : sanctuaries[activeSanctuaryRef.current].walkBounds;
        const pos = selfAvatarHandle.group.position;
        const frameStartX = pos.x;
        const frameStartY = pos.y;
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
            // Step cleanly out in front of pew/stone bench collider before starting to walk
            if (currentMode === 'solo_church' && activePewSeat !== null) {
              const exitSeat = soloChurch.seats[activePewSeat];
              if (exitSeat) pos.copy(exitSeat.standPosition);
            } else if (currentMode === 'hub' && activeHubGrottoSeat !== null) {
              const exitSeat = hub.grottoSeats[activeHubGrottoSeat];
              if (exitSeat) pos.copy(exitSeat.standPosition);
            }
            selfAvatarHandle.setPosture('stand');
            if (currentMode === 'solo_church') {
              activePewSeat = null;
              reportPosture('stand');
            }
            if (currentMode === 'hub') {
              activeHubGrottoSeat = null;
              reportHubGrottoPosture(null, null);
            }
          } else if (currentMode === 'solo_church' && activePewSeat !== null) {
            activePewSeat = null;
          }
          if (cameraPerspectiveRef.current === 'fpp') {
            _camForward.set(Math.sin(fppYaw), 0, Math.cos(fppYaw));
            _camRight.set(-Math.cos(fppYaw), 0, Math.sin(fppYaw));
          } else {
            camera.getWorldDirection(_camForward);
            _camForward.y = 0;
            if (_camForward.lengthSq() < 1e-5) {
              _camForward.set(0, 0, -1);
            } else {
              _camForward.normalize();
            }
            _camRight.crossVectors(_camForward, _upAxis).normalize();
          }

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
            } else if (currentMode === 'solo_church') {
              const safe = resolveSoloChurchPosition(nextX, nextZ);
              nextX = safe.x;
              nextZ = safe.z;
            }
            pos.x = nextX;
            pos.z = nextZ;
            const desiredYaw =
              cameraPerspectiveRef.current === 'fpp'
                ? fppYaw
                : Math.atan2(_moveVec.x, _moveVec.z);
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
          if (distSq > 0.05) {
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
            } else if (currentMode === 'solo_church') {
              const safe = resolveSoloChurchPosition(nextX, nextZ);
              nextX = safe.x;
              nextZ = safe.z;
            }

            const movedX = nextX - prevX;
            const movedZ = nextZ - prevZ;
            const movedDist = Math.hypot(movedX, movedZ);
            pos.x = nextX;
            pos.z = nextZ;

            // If click-walking toward a bench/pew and stopped right beside it by its collider, sit cleanly!
            if (movedDist < step * 0.12) {
              if (currentMode === 'hub' && pendingHubGrottoSeat) {
                const s = hub.grottoSeats[pendingHubGrottoSeat.seatIndex];
                if (s && Math.hypot(s.sitPosition.x - pos.x, s.sitPosition.z - pos.z) < 1.35) {
                  const arrive = pendingHubGrottoSeat;
                  pendingHubGrottoSeat = null;
                  hasWalkTarget = false;
                  walkMarker.visible = false;
                  currentMoveSpeed = 0;
                  placeAtHubGrottoSeat(arrive.seatIndex, arrive.posture);
                } else {
                  hasWalkTarget = false;
                  walkMarker.visible = false;
                  pendingHubGrottoSeat = null;
                }
              } else if (currentMode === 'solo_church' && pendingPewSeat) {
                const s = soloChurch.seats[pendingPewSeat.seatIndex];
                if (s && Math.hypot(s.sitPosition.x - pos.x, s.sitPosition.z - pos.z) < 1.35) {
                  const arrive = pendingPewSeat;
                  pendingPewSeat = null;
                  hasWalkTarget = false;
                  walkMarker.visible = false;
                  currentMoveSpeed = 0;
                  placeAtPewWithPosture(arrive.seatIndex, arrive.posture);
                } else {
                  hasWalkTarget = false;
                  walkMarker.visible = false;
                  pendingPewSeat = null;
                }
              }
            }

            const desiredYaw =
              movedDist > 0.001 ? Math.atan2(movedX, movedZ) : Math.atan2(dx, dz);
            selfAvatarHandle.group.rotation.y = dampAngle(
              selfAvatarHandle.group.rotation.y,
              desiredYaw,
              9.5,
              delta
            );
            isWalking = movedDist > 0.0005;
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
                faceTargetYaw(selfAvatarHandle.group, pondObs.x, pondObs.z);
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
              faceTargetYaw(selfAvatarHandle.group, altar.x, altar.z);
            }
          }
        } else {
          currentMoveSpeed = THREE.MathUtils.damp(currentMoveSpeed, 0, 10, delta);
        }

        const targetGroundY =
          currentMode === 'hub'
            ? getHubGroundY(pos.x, pos.z)
            : currentMode === 'solo_church' &&
                !isWalking &&
                activePewSeat !== null &&
                selfAvatarHandle.getPosture() === 'kneel'
              ? (soloChurch.seats[activePewSeat]?.kneelPosition.y ?? bounds.floorY)
              : bounds.floorY;
        pos.y = THREE.MathUtils.damp(pos.y, targetGroundY, 16, delta);
        selfIsWalking = isWalking;
        selfAvatarHandle.setWalking(isWalking);

        if (cameraPerspectiveRef.current === 'fpp' && selfAvatarHandle.getPosture() === 'stand') {
          selfAvatarHandle.group.rotation.y = fppYaw;
        }

        // In TPP, translate camera & orbit target by player's exact movement delta
        // so user's chosen PUBG orbit angle and zoom distance are preserved seamlessly!
        if (
          cameraPerspectiveRef.current === 'tpp' &&
          (currentMode === 'hub' || currentMode === 'solo_church')
        ) {
          const stepDeltaX = pos.x - frameStartX;
          const stepDeltaY = pos.y - frameStartY;
          const stepDeltaZ = pos.z - frameStartZ;
          if (
            Math.abs(stepDeltaX) > 1e-6 ||
            Math.abs(stepDeltaY) > 1e-6 ||
            Math.abs(stepDeltaZ) > 1e-6
          ) {
            camera.position.x += stepDeltaX;
            camera.position.y += stepDeltaY;
            camera.position.z += stepDeltaZ;
            controls.target.x += stepDeltaX;
            controls.target.y += stepDeltaY;
            controls.target.z += stepDeltaZ;
            if (isTppTransition) {
              tppTargetPos.x += stepDeltaX;
              tppTargetPos.y += stepDeltaY;
              tppTargetPos.z += stepDeltaZ;
              tppTargetLook.x += stepDeltaX;
              tppTargetLook.y += stepDeltaY;
              tppTargetLook.z += stepDeltaZ;
            }
          }
        }

        // Hub Portal Proximity, Đài Đức Mẹ & Khu Lúa Mạch Zone Detection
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

          const nextLuaMachArea = hub.getLuaMachArea(pos.x, pos.z);
          if (nextLuaMachArea !== lastLuaMachArea) {
            lastLuaMachArea = nextLuaMachArea;
            onLuaMachAreaChangeRef.current?.(nextLuaMachArea);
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

      // Camera Choreography: PUBG First-Person (FPP) vs Over-the-Shoulder Third-Person (TPP)
      if (cameraPerspectiveRef.current === 'fpp' && selfAvatarHandle) {
        fppYaw = dampAngle(fppYaw, fppTargetYaw, 18, delta);
        fppPitch = THREE.MathUtils.damp(fppPitch, fppTargetPitch, 18, delta);
        fppEyeHeight = THREE.MathUtils.damp(fppEyeHeight, getSelfEyeHeight(), 10, delta);

        // Subtle tactile walking head-bob in FPP
        fppBobBlend = THREE.MathUtils.damp(fppBobBlend, selfIsWalking ? 1 : 0, 10, delta);
        if (selfIsWalking) {
          fppBobPhase += delta * Math.max(4.5, currentMoveSpeed * 2.15);
        }
        const bobY = Math.sin(fppBobPhase) * 0.032 * fppBobBlend;
        const bobSide = Math.cos(fppBobPhase * 0.5) * 0.014 * fppBobBlend;

        const p = selfAvatarHandle.group.position;
        const rightX = -Math.cos(fppYaw);
        const rightZ = Math.sin(fppYaw);
        const eyeX = p.x + Math.sin(fppYaw) * 0.08 + rightX * bobSide;
        const eyeY = p.y + fppEyeHeight + bobY;
        const eyeZ = p.z + Math.cos(fppYaw) * 0.08 + rightZ * bobSide;
        camera.position.set(eyeX, eyeY, eyeZ);

        const cosP = Math.cos(fppPitch);
        _targetLookAt.set(
          eyeX + Math.sin(fppYaw) * cosP * 10,
          eyeY + Math.sin(fppPitch) * 10,
          eyeZ + Math.cos(fppYaw) * cosP * 10
        );
        camera.lookAt(_targetLookAt);
      } else {
        if (isTppTransition && (currentMode === 'hub' || currentMode === 'solo_church')) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, tppTargetPos.x, 7.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, tppTargetPos.y, 7.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, tppTargetPos.z, 7.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, tppTargetLook.x, 8.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, tppTargetLook.y, 8.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, tppTargetLook.z, 8.5, delta);
          if (camera.position.distanceToSquared(tppTargetPos) < 0.004) {
            isTppTransition = false;
          }
        } else if (currentMode === 'sanctuary' && isGliding) {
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

        // Fail-safe recovery if simultaneous mobile pinch-zoom + walking ever yields NaN or zero-distance lock
        const camInvalid =
          !Number.isFinite(camera.position.x) ||
          !Number.isFinite(camera.position.y) ||
          !Number.isFinite(camera.position.z) ||
          !Number.isFinite(controls.target.x) ||
          !Number.isFinite(controls.target.y) ||
          !Number.isFinite(controls.target.z) ||
          camera.position.distanceToSquared(controls.target) < 0.08;
        if (camInvalid && (currentMode === 'hub' || currentMode === 'solo_church')) {
          const safeYaw = selfAvatarHandle?.group.rotation.y ?? hub.spawnYaw;
          computePubgTppPose(tppTargetPos, tppTargetLook, safeYaw);
          camera.position.copy(tppTargetPos);
          controls.target.copy(tppTargetLook);
          controls.update();
        }
      }

      // Safety interior clamp in Solo Church so camera never clips outside the cathedral walls
      if (currentMode === 'solo_church') {
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -10.6, 10.6);
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.95, 12.2);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -14.2, 27.6);
      }

      renderer.render(scene, camera);

      if (!sceneReadyNotified) {
        sceneReadyNotified = true;
        requestAnimationFrame(() => {
          if (!disposed) {
            onSceneReadyRef.current?.();
          }
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    let sceneReadyNotified = false;
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', resetMobileTouchState);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('touchend', onCanvasTouchEnd);
      canvas.removeEventListener('touchcancel', resetMobileTouchState);
      canvas.removeEventListener('gesturestart', preventNativeGesture);
      canvas.removeEventListener('gesturechange', preventNativeGesture);
      canvas.removeEventListener('gestureend', preventNativeGesture);
      canvas.removeEventListener('contextmenu', preventNativeGesture);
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
            Không thể khởi tạo không gian 3D
          </h2>
          <p className="text-sm text-[#F5F0E6]/70 leading-relaxed">
            Trình duyệt của bạn hiện không hỗ trợ WebGL. Bạn vẫn có thể lắng nghe thánh ca và đọc Lời Chúa bình an.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full z-0 cursor-pointer touch-none select-none"
        aria-label="Không gian 3D Lúa Mạch Land"
      />
      {cameraPerspective === 'fpp' && entered && !paused && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <span className="h-5 w-5 rounded-full border border-[#F5F0E6]/30" />
            <span className="absolute h-1.5 w-1.5 rounded-full bg-[#FDE68A]/90 shadow-[0_0_6px_rgba(253,230,138,0.8)]" />
          </div>
        </div>
      )}
    </>
  );
}
