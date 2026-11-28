import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildPrayerAvatar, type AvatarPoseMode, type PrayerAvatarHandle } from '../three/characterBuilder';
import type { CharacterDoc } from '../firebase/firestoreService';
import type { ProceduralTexturePack } from '../three/proceduralTextures';

export type PreviewCharacterData = Omit<CharacterDoc, 'createdAt' | 'updatedAt'>;

interface CharacterPreview3DProps {
  character: PreviewCharacterData;
}

function createMiniPreviewTextures(): {
  pack: ProceduralTexturePack;
  dispose: () => void;
} {
  const makeRadial = (stops: [number, string][]): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const contactShadow = makeRadial([
    [0, 'rgba(0, 0, 0, 0.65)'],
    [0.55, 'rgba(0, 0, 0, 0.25)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);

  const glowSprite = makeRadial([
    [0, 'rgba(255, 250, 224, 1.0)'],
    [0.32, 'rgba(255, 200, 96, 0.72)'],
    [0.7, 'rgba(245, 158, 11, 0.18)'],
    [1, 'rgba(245, 158, 11, 0)'],
  ]);

  const pack = {
    contactShadow,
    glowSprite,
  } as ProceduralTexturePack;

  return {
    pack,
    dispose: () => {
      contactShadow.dispose();
      glowSprite.dispose();
    },
  };
}

/**
 * Interactive 3D studio turntable preview for CharacterCreatorModal.
 * Renders the exact buildPrayerAvatar rig with warm 3-point lighting and drag-to-rotate 360°.
 */
export function CharacterPreview3D({ character }: CharacterPreview3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const avatarHolderRef = useRef<THREE.Group | null>(null);
  const avatarHandleRef = useRef<PrayerAvatarHandle | null>(null);
  const propSeatRef = useRef<THREE.Group | null>(null);
  const propKneelerRef = useRef<THREE.Group | null>(null);
  const texturesRef = useRef<ReturnType<typeof createMiniPreviewTextures> | null>(null);
  const yawRef = useRef(0.24);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const interactedRef = useRef(false);

  // Initialize persistent WebGL studio scene once while mounted
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(180, host.clientWidth || 240);
    const height = Math.max(240, host.clientHeight || 290);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.className = 'h-full w-full block select-none touch-none cursor-grab active:cursor-grabbing';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.84, 2.72);
    camera.lookAt(0, 0.74, 0);

    // Bright softbox 3-point vinyl-toy studio lighting (exact creamy matte clay glow!)
    const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0x624d42, 1.38);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.55);
    keyLight.position.set(1.8, 3.0, 3.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe6f0ff, 0.78);
    fillLight.position.set(-2.5, 1.8, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffdfa8, 0.95);
    rimLight.position.set(0.2, 2.2, -3.0);
    scene.add(rimLight);

    // Subtle circular warm golden stage pedestal
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const baseGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.055, 36);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x201814,
      roughness: 0.72,
      metalness: 0.14,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.028;
    stageGroup.add(baseMesh);

    const ringGeo = new THREE.TorusGeometry(0.62, 0.01, 10, 42);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.65,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.002;
    stageGroup.add(ringMesh);

    // Optional studio props for seated / kneeling posture previews
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f472b, roughness: 0.74 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x7e2828, roughness: 0.82 });

    const propSeat = new THREE.Group();
    const benchGeo = new THREE.BoxGeometry(0.76, 0.06, 0.36);
    const bench = new THREE.Mesh(benchGeo, woodMat);
    bench.position.set(0, 0.445, -0.04);
    propSeat.add(bench);
    const seatCushionGeo = new THREE.BoxGeometry(0.72, 0.04, 0.32);
    const seatCushion = new THREE.Mesh(seatCushionGeo, cushionMat);
    seatCushion.position.set(0, 0.485, -0.04);
    propSeat.add(seatCushion);
    const legGeo = new THREE.BoxGeometry(0.05, 0.43, 0.24);
    for (const lx of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(lx, 0.215, -0.04);
      propSeat.add(leg);
    }
    propSeat.visible = false;
    stageGroup.add(propSeat);
    propSeatRef.current = propSeat;

    const propKneeler = new THREE.Group();
    const padGeo = new THREE.BoxGeometry(0.64, 0.11, 0.32);
    const pad = new THREE.Mesh(padGeo, cushionMat);
    pad.position.set(0, 0.095, -0.02);
    propKneeler.add(pad);
    const padBaseGeo = new THREE.BoxGeometry(0.68, 0.045, 0.36);
    const padBase = new THREE.Mesh(padBaseGeo, woodMat);
    padBase.position.set(0, 0.022, -0.02);
    propKneeler.add(padBase);
    propKneeler.visible = false;
    stageGroup.add(propKneeler);
    propKneelerRef.current = propKneeler;

    const avatarHolder = new THREE.Group();
    stageGroup.add(avatarHolder);
    avatarHolderRef.current = avatarHolder;

    const miniTextures = createMiniPreviewTextures();
    texturesRef.current = miniTextures;

    // Pointer turntable drag handlers
    const canvas = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = true;
      interactedRef.current = true;
      lastXRef.current = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      yawRef.current += dx * 0.012;
    };
    const onPointerUp = (e: PointerEvent) => {
      draggingRef.current = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if pointer already released
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    // Resize observer for crisp layout
    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
    });
    resizeObserver.observe(host);

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const elapsed = (now - startTime) / 1000;

      if (!draggingRef.current && !interactedRef.current) {
        // Subtle friendly turntable sway showcasing 3/4 view + face charm
        stageGroup.rotation.y = Math.sin(elapsed * 0.55) * 0.36;
      } else {
        stageGroup.rotation.y = THREE.MathUtils.damp(stageGroup.rotation.y, yawRef.current, 12, dt);
      }

      avatarHandleRef.current?.update(elapsed, dt, 0);
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);

      if (avatarHandleRef.current) {
        avatarHolder.remove(avatarHandleRef.current.group);
        avatarHandleRef.current.dispose();
        avatarHandleRef.current = null;
      }

      baseGeo.dispose();
      baseMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      woodMat.dispose();
      cushionMat.dispose();
      benchGeo.dispose();
      seatCushionGeo.dispose();
      legGeo.dispose();
      padGeo.dispose();
      padBaseGeo.dispose();
      miniTextures.dispose();
      texturesRef.current = null;
      avatarHolderRef.current = null;

      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, []);

  // Rebuild avatar instantaneously whenever any character customization attribute changes
  useEffect(() => {
    const holder = avatarHolderRef.current;
    const tex = texturesRef.current;
    if (!holder || !tex) return;

    if (avatarHandleRef.current) {
      holder.remove(avatarHandleRef.current.group);
      avatarHandleRef.current.dispose();
      avatarHandleRef.current = null;
    }

    const previewChar: PreviewCharacterData = {
      ...character,
      characterName: '', // Hide floating nameplate inside studio card
    };
    const poseMode: AvatarPoseMode =
      character.posture === 'seated'
        ? 'seated'
        : character.posture === 'kneeling'
          ? 'kneeling'
          : 'standing';

    const handle = buildPrayerAvatar(previewChar, tex.pack, false, 0, poseMode);
    // Rest knees flush on top of the studio kneeler pad (top y = 0.15m) when kneeling
    handle.group.position.y = character.posture === 'kneeling' ? 0.15 : 0;
    holder.add(handle.group);
    avatarHandleRef.current = handle;

    if (propSeatRef.current) {
      propSeatRef.current.visible = character.posture === 'seated';
    }
    if (propKneelerRef.current) {
      propKneelerRef.current.visible = character.posture === 'kneeling';
    }
  }, [
    character.gender,
    character.outfitStyle,
    character.robeColor,
    character.accentColor,
    character.bodyScale,
    character.skinTone,
    character.hairColor,
    character.hairStyle,
    character.posture,
  ]);

  return (
    <div className="relative my-2 h-64 w-full max-w-[260px] rounded-xl bg-[radial-gradient(circle_at_50%_42%,rgba(245,158,11,0.14),rgba(13,11,10,0)_72%)] overflow-hidden">
      <div ref={hostRef} className="h-full w-full" aria-label="Xem trước nhân vật 3D" />
      <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-[#0D0B0A]/75 px-2.5 py-0.5 text-[10px] text-[#F5F0E6]/58 border border-[#F5F0E6]/10 whitespace-nowrap">
        Kéo để xoay 360°
      </span>
    </div>
  );
}
