import * as THREE from 'three';

export type DayPhaseId = 'morning' | 'noon' | 'afternoon' | 'night';

export interface VietnamTimePhase {
  phase: DayPhaseId;
  labelVi: string;
  clockText: string;
  hourFloat: number;
}

export interface DayNightFrameState {
  phase: DayPhaseId;
  /** 0 = peak bright daylight, 1 = deep night */
  nightFactor: number;
  zenithColor: THREE.Color;
  midColor: THREE.Color;
  horizonColor: THREE.Color;
  sunGlowColor: THREE.Color;
  glowStrength: number;
  fogColor: THREE.Color;
  fogDensity: number;
  bgColor: THREE.Color;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPosition: THREE.Vector3;
  sunDirection: THREE.Vector3;
  sunPosition: THREE.Vector3;
  sunOpacity: number;
  moonPosition: THREE.Vector3;
  moonOpacity: number;
  starOpacity: number;
  fireflyOpacity: number;
  exposure: number;
  environmentIntensity: number;
}

interface TimeKeyframe {
  hour: number;
  zenith: number;
  mid: number;
  horizon: number;
  sunGlow: number;
  glowStrength: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  exposure: number;
  envIntensity: number;
  nightFactor: number;
}

// Smooth 24-hour physical keyframes synchronized to real local time:
// Đêm khuya (0h, 4.5h) -> Bình minh (6h) -> Buổi sáng (8.5h) -> Buổi trưa (12.5h) ->
// Buổi chiều (15.5h) -> Hoàng hôn (17.6h) -> Chạng vạng (18.8h) -> Buổi tối (20.5h, 24h)
const KEYFRAMES: TimeKeyframe[] = [
  {
    hour: 0.0,
    zenith: 0x050918,
    mid: 0x10172c,
    horizon: 0x262135,
    sunGlow: 0x4b3a66,
    glowStrength: 0.16,
    fog: 0x121524,
    fogDensity: 0.0068,
    hemiSky: 0x7e92cc,
    hemiGround: 0x2c221c,
    hemiIntensity: 0.96,
    keyColor: 0xdbe6ff,
    keyIntensity: 1.32,
    exposure: 1.16,
    envIntensity: 0.36,
    nightFactor: 1.0,
  },
  {
    hour: 4.5,
    zenith: 0x080f24,
    mid: 0x16203d,
    horizon: 0x3a2d45,
    sunGlow: 0x7a4b5c,
    glowStrength: 0.24,
    fog: 0x191d30,
    fogDensity: 0.0066,
    hemiSky: 0x8ea4db,
    hemiGround: 0x352922,
    hemiIntensity: 1.02,
    keyColor: 0xe6d7c8,
    keyIntensity: 1.38,
    exposure: 1.15,
    envIntensity: 0.4,
    nightFactor: 0.92,
  },
  {
    hour: 6.0, // Bình minh rực hồng cam dịu
    zenith: 0x2c5694,
    mid: 0x7a96c4,
    horizon: 0xf4b284,
    sunGlow: 0xffc978,
    glowStrength: 0.58,
    fog: 0xc29e88,
    fogDensity: 0.0052,
    hemiSky: 0xb8d4f4,
    hemiGround: 0x6b5642,
    hemiIntensity: 1.24,
    keyColor: 0xffcfa0,
    keyIntensity: 1.95,
    exposure: 1.08,
    envIntensity: 0.58,
    nightFactor: 0.35,
  },
  {
    hour: 8.5, // Buổi sáng trong lành
    zenith: 0x2c7dd4,
    mid: 0x84c4f4,
    horizon: 0xe6f2fa,
    sunGlow: 0xfff0c8,
    glowStrength: 0.38,
    fog: 0xc5dff2,
    fogDensity: 0.0042,
    hemiSky: 0xcce8ff,
    hemiGround: 0x6d7558,
    hemiIntensity: 1.42,
    keyColor: 0xfff2d8,
    keyIntensity: 2.35,
    exposure: 1.02,
    envIntensity: 0.72,
    nightFactor: 0.05,
  },
  {
    hour: 12.5, // Buổi trưa nắng rực rỡ trong xanh
    zenith: 0x1a68cf,
    mid: 0x6ab8f2,
    horizon: 0xdaf0ff,
    sunGlow: 0xffffff,
    glowStrength: 0.28,
    fog: 0xcce4f7,
    fogDensity: 0.0036,
    hemiSky: 0xdcf0ff,
    hemiGround: 0x7a7d62,
    hemiIntensity: 1.54,
    keyColor: 0xfffaf0,
    keyIntensity: 2.65,
    exposure: 0.98,
    envIntensity: 0.82,
    nightFactor: 0.0,
  },
  {
    hour: 15.5, // Buổi chiều nắng vàng ấm
    zenith: 0x2c6ec2,
    mid: 0x8ab8de,
    horizon: 0xf4dcb8,
    sunGlow: 0xffd58a,
    glowStrength: 0.44,
    fog: 0xd4c2a6,
    fogDensity: 0.0044,
    hemiSky: 0xcadbf0,
    hemiGround: 0x705c44,
    hemiIntensity: 1.38,
    keyColor: 0xffe0ad,
    keyIntensity: 2.28,
    exposure: 1.03,
    envIntensity: 0.68,
    nightFactor: 0.1,
  },
  {
    hour: 17.5, // Hoàng hôn chiều tà lãng mạn
    zenith: 0x2c3673,
    mid: 0x995a72,
    horizon: 0xf28d52,
    sunGlow: 0xffaa52,
    glowStrength: 0.66,
    fog: 0x8e5d56,
    fogDensity: 0.0056,
    hemiSky: 0xc495a4,
    hemiGround: 0x523a2c,
    hemiIntensity: 1.15,
    keyColor: 0xffb36b,
    keyIntensity: 1.82,
    exposure: 1.1,
    envIntensity: 0.5,
    nightFactor: 0.52,
  },
  {
    hour: 19.0, // Chạng vạng chuyển đêm lung linh
    zenith: 0x0b1026,
    mid: 0x1d203d,
    horizon: 0x523640,
    sunGlow: 0x8c5244,
    glowStrength: 0.34,
    fog: 0x1e1d2e,
    fogDensity: 0.0064,
    hemiSky: 0x8ea0d6,
    hemiGround: 0x382a22,
    hemiIntensity: 1.02,
    keyColor: 0xffd4a3,
    keyIntensity: 1.48,
    exposure: 1.15,
    envIntensity: 0.4,
    nightFactor: 0.88,
  },
  {
    hour: 20.5, // Buổi tối sao sáng & ánh đèn Giáng Sinh
    zenith: 0x050918,
    mid: 0x10172c,
    horizon: 0x262135,
    sunGlow: 0x4b3a66,
    glowStrength: 0.16,
    fog: 0x121524,
    fogDensity: 0.0068,
    hemiSky: 0x7e92cc,
    hemiGround: 0x2c221c,
    hemiIntensity: 0.96,
    keyColor: 0xdbe6ff,
    keyIntensity: 1.32,
    exposure: 1.16,
    envIntensity: 0.36,
    nightFactor: 1.0,
  },
  {
    hour: 24.0,
    zenith: 0x050918,
    mid: 0x10172c,
    horizon: 0x262135,
    sunGlow: 0x4b3a66,
    glowStrength: 0.16,
    fog: 0x121524,
    fogDensity: 0.0068,
    hemiSky: 0x7e92cc,
    hemiGround: 0x2c221c,
    hemiIntensity: 0.96,
    keyColor: 0xdbe6ff,
    keyIntensity: 1.32,
    exposure: 1.16,
    envIntensity: 0.36,
    nightFactor: 1.0,
  },
];

// Reusable color helpers for zero GC allocations inside animation loop
const _cA = new THREE.Color();
const _cB = new THREE.Color();

function lerpHex(out: THREE.Color, hexA: number, hexB: number, t: number): void {
  _cA.setHex(hexA);
  _cB.setHex(hexB);
  out.copy(_cA).lerp(_cB, t);
}

export function getVietnamTimePhase(date: Date = new Date()): VietnamTimePhase {
  const h = date.getHours();
  const m = date.getMinutes();
  const s = date.getSeconds();
  const hourFloat = h + m / 60 + s / 3600;
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const clockText = `${hh}:${mm}`;

  if (hourFloat >= 5.0 && hourFloat < 10.5) {
    return { phase: 'morning', labelVi: 'Buổi sáng', clockText, hourFloat };
  }
  if (hourFloat >= 10.5 && hourFloat < 15.0) {
    return { phase: 'noon', labelVi: 'Buổi trưa', clockText, hourFloat };
  }
  if (hourFloat >= 15.0 && hourFloat < 18.75) {
    return { phase: 'afternoon', labelVi: 'Buổi chiều', clockText, hourFloat };
  }
  return { phase: 'night', labelVi: 'Buổi tối', clockText, hourFloat };
}

export function createDayNightState(): DayNightFrameState {
  return {
    phase: 'night',
    nightFactor: 1,
    zenithColor: new THREE.Color(0x050918),
    midColor: new THREE.Color(0x10172c),
    horizonColor: new THREE.Color(0x262135),
    sunGlowColor: new THREE.Color(0x4b3a66),
    glowStrength: 0.2,
    fogColor: new THREE.Color(0x121524),
    fogDensity: 0.0068,
    bgColor: new THREE.Color(0x121524),
    hemiSkyColor: new THREE.Color(0x7e92cc),
    hemiGroundColor: new THREE.Color(0x2c221c),
    hemiIntensity: 1.0,
    keyColor: new THREE.Color(0xdbe6ff),
    keyIntensity: 1.4,
    keyPosition: new THREE.Vector3(12, 22, 16),
    sunDirection: new THREE.Vector3(0, 0.2, -1),
    sunPosition: new THREE.Vector3(0, 26, -80),
    sunOpacity: 0,
    moonPosition: new THREE.Vector3(0, 28, -78),
    moonOpacity: 1,
    starOpacity: 0.85,
    fireflyOpacity: 1,
    exposure: 1.15,
    environmentIntensity: 0.4,
  };
}

/**
 * Updates `out` in-place from the real local system clock (zero allocations per frame).
 */
export function updateDayNightState(out: DayNightFrameState, date: Date = new Date()): void {
  const { phase, hourFloat } = getVietnamTimePhase(date);
  out.phase = phase;

  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (hourFloat >= KEYFRAMES[i].hour && hourFloat <= KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.hour - k0.hour);
  const rawT = THREE.MathUtils.clamp((hourFloat - k0.hour) / span, 0, 1);
  // Smoothstep easing between atmospheric keyframes
  const t = rawT * rawT * (3 - 2 * rawT);

  out.nightFactor = THREE.MathUtils.lerp(k0.nightFactor, k1.nightFactor, t);
  lerpHex(out.zenithColor, k0.zenith, k1.zenith, t);
  lerpHex(out.midColor, k0.mid, k1.mid, t);
  lerpHex(out.horizonColor, k0.horizon, k1.horizon, t);
  lerpHex(out.sunGlowColor, k0.sunGlow, k1.sunGlow, t);
  out.glowStrength = THREE.MathUtils.lerp(k0.glowStrength, k1.glowStrength, t);

  lerpHex(out.fogColor, k0.fog, k1.fog, t);
  out.fogDensity = THREE.MathUtils.lerp(k0.fogDensity, k1.fogDensity, t);
  out.bgColor.copy(out.fogColor);

  lerpHex(out.hemiSkyColor, k0.hemiSky, k1.hemiSky, t);
  lerpHex(out.hemiGroundColor, k0.hemiGround, k1.hemiGround, t);
  out.hemiIntensity = THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t);

  lerpHex(out.keyColor, k0.keyColor, k1.keyColor, t);
  out.keyIntensity = THREE.MathUtils.lerp(k0.keyIntensity, k1.keyIntensity, t);
  out.exposure = THREE.MathUtils.lerp(k0.exposure, k1.exposure, t);
  out.environmentIntensity = THREE.MathUtils.lerp(k0.envIntensity, k1.envIntensity, t);

  // Solar arc: rises in East (+X) around 05:30, peaks overhead around 12:00, sets in West (-X) around 18:30
  const sunProgress = THREE.MathUtils.clamp((hourFloat - 5.4) / 13.2, 0, 1);
  const sunAngle = sunProgress * Math.PI; // 0 = East horizon, PI/2 = Zenith, PI = West horizon
  const sunX = Math.cos(sunAngle) * 74;
  const sunY = Math.sin(sunAngle) * 56 - 4;
  const sunZ = -68 + Math.sin(sunAngle) * 14;
  out.sunPosition.set(sunX, Math.max(-18, sunY), sunZ);
  out.sunDirection.copy(out.sunPosition).normalize();
  out.sunOpacity = THREE.MathUtils.smoothstep(sunY, -2, 6) * (1 - out.nightFactor * 0.75);

  // Lunar arc: glides gracefully across the northern backdrop sky during evening & night
  const nightHours = hourFloat >= 18 ? hourFloat - 18 : hourFloat + 6; // 0..12
  const moonAngle = THREE.MathUtils.clamp(nightHours / 12, 0, 1) * Math.PI;
  const moonX = Math.cos(moonAngle) * 48;
  const moonY = 14 + Math.sin(moonAngle) * 28;
  const moonZ = -78;
  out.moonPosition.set(moonX, moonY, moonZ);
  out.moonOpacity = THREE.MathUtils.smoothstep(out.nightFactor, 0.42, 0.85);

  // Directional key light smoothly tracks the Sun by day and the Moon / soft twilight key by night
  const dayWeight = 1 - out.nightFactor;
  const lightSunX = Math.cos(sunAngle) * 26;
  const lightSunY = Math.max(10, Math.sin(sunAngle) * 32);
  const lightSunZ = 14 + Math.sin(sunAngle) * 8;
  out.keyPosition.set(
    THREE.MathUtils.lerp(12, lightSunX, dayWeight),
    THREE.MathUtils.lerp(22, lightSunY, dayWeight),
    THREE.MathUtils.lerp(16, lightSunZ, dayWeight)
  );

  // Stars & drifting fireflies appear gracefully as evening falls
  out.starOpacity = THREE.MathUtils.smoothstep(out.nightFactor, 0.48, 0.92) * 0.92;
  out.fireflyOpacity = THREE.MathUtils.smoothstep(out.nightFactor, 0.36, 0.85);
}
