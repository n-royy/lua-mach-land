import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

export interface JoystickVector {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (backward) to +1 (forward)
}

interface MobileJoystickProps {
  vectorRef: MutableRefObject<JoystickVector>;
  visible: boolean;
}

const MAX_RADIUS = 42;
const DEADZONE = 0.12;

/**
 * Ergonomic, zero-lag virtual thumb joystick for mobile & touch players.
 * Captures its own pointer cleanly so left-thumb movement never fights right-thumb camera orbit.
 */
export function MobileJoystick({ vectorRef, visible }: MobileJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_RADIUS) {
        dx = (dx / dist) * MAX_RADIUS;
        dy = (dy / dist) * MAX_RADIUS;
      }
      setKnobOffset({ x: dx, y: dy });

      const rawMag = Math.min(1, dist / MAX_RADIUS);
      if (rawMag <= DEADZONE) {
        vectorRef.current.x = 0;
        vectorRef.current.y = 0;
        return;
      }

      // Smooth remapped response curve: fine control near center, responsive brisk walk at rim
      const normMag = (rawMag - DEADZONE) / (1 - DEADZONE);
      const curved = normMag * (0.45 + 0.55 * normMag);
      const invDist = dist > 0.0001 ? 1 / dist : 0;
      vectorRef.current.x = dx * invDist * curved;
      // Invert Y so pushing thumb UP moves forward (+1)
      vectorRef.current.y = -dy * invDist * curved;
    },
    [vectorRef]
  );

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    vectorRef.current.x = 0;
    vectorRef.current.y = 0;
  }, [vectorRef]);

  if (!visible) return null;

  const pushUp = knobOffset.y < -12;
  const pushDown = knobOffset.y > 12;
  const pushLeft = knobOffset.x < -12;
  const pushRight = knobOffset.x > 12;

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Cần điều khiển di chuyển"
      onPointerDown={(e) => {
        if (activePointerIdRef.current !== null) return;
        e.stopPropagation();
        activePointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        updateFromClientPos(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClientPos(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className={`pointer-events-auto relative flex h-28 w-28 items-center justify-center rounded-full border-2 select-none touch-none transition-colors shadow-[0_12px_30px_rgba(0,0,0,0.5)] ${
        active
          ? 'border-[#F59E0B]/80 bg-[#14100D]/86'
          : 'border-[#F5F0E6]/24 bg-[#110E0D]/68'
      }`}
    >
      {/* Inner subtle guide ring */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-3 rounded-full border transition-colors ${
          active ? 'border-[#F59E0B]/28' : 'border-[#F5F0E6]/10'
        }`}
      />

      {/* Directional chevrons with active highlight */}
      <ChevronUp
        aria-hidden="true"
        className={`pointer-events-none absolute top-1.5 h-3.5 w-3.5 transition-colors ${
          pushUp ? 'text-[#FDE68A]' : 'text-[#F5F0E6]/35'
        }`}
      />
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 h-3.5 w-3.5 transition-colors ${
          pushDown ? 'text-[#FDE68A]' : 'text-[#F5F0E6]/35'
        }`}
      />
      <ChevronLeft
        aria-hidden="true"
        className={`pointer-events-none absolute left-1.5 h-3.5 w-3.5 transition-colors ${
          pushLeft ? 'text-[#FDE68A]' : 'text-[#F5F0E6]/35'
        }`}
      />
      <ChevronRight
        aria-hidden="true"
        className={`pointer-events-none absolute right-1.5 h-3.5 w-3.5 transition-colors ${
          pushRight ? 'text-[#FDE68A]' : 'text-[#F5F0E6]/35'
        }`}
      />

      {/* Tactile thumb knob */}
      <div
        className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-[0_6px_18px_rgba(0,0,0,0.6)] transition-colors ${
          active
            ? 'border-[#FFFBEB]/95 bg-[#F59E0B]/92 scale-105'
            : 'border-[#F5F0E6]/50 bg-[#F5F0E6]/24'
        }`}
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
      >
        <div
          className={`h-3.5 w-3.5 rounded-full ${
            active ? 'bg-[#FFFBEB]/90' : 'bg-[#F5F0E6]/45'
          }`}
        />
      </div>
    </div>
  );
}
