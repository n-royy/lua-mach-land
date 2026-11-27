import { useCallback, useRef, useState, type MutableRefObject } from 'react';

export interface JoystickVector {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (backward) to +1 (forward)
}

interface MobileJoystickProps {
  vectorRef: MutableRefObject<JoystickVector>;
  visible: boolean;
}

const MAX_RADIUS = 38;

/**
 * Ergonomic, zero-re-render virtual thumb joystick for mobile & touch users.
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
      // Invert Y so pushing thumb UP moves forward (+1)
      vectorRef.current.x = dx / MAX_RADIUS;
      vectorRef.current.y = -dy / MAX_RADIUS;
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
      className={`pointer-events-auto relative flex h-24 w-24 items-center justify-center rounded-full border select-none touch-none transition-colors ${
        active
          ? 'border-[#F59E0B]/70 bg-[#14100D]/82'
          : 'border-[#F5F0E6]/22 bg-[#110E0D]/58'
      }`}
    >
      {/* Subtle directional ticks */}
      <span className="pointer-events-none absolute top-2 h-1.5 w-1.5 rounded-full bg-[#F5F0E6]/35" />
      <span className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rounded-full bg-[#F5F0E6]/35" />
      <span className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full bg-[#F5F0E6]/35" />
      <span className="pointer-events-none absolute right-2 h-1.5 w-1.5 rounded-full bg-[#F5F0E6]/35" />

      {/* Thumb knob */}
      <div
        className={`pointer-events-none h-10 w-10 rounded-full border shadow-[0_6px_18px_rgba(0,0,0,0.55)] ${
          active
            ? 'border-[#FDE68A]/90 bg-[#F59E0B]/85'
            : 'border-[#F5F0E6]/45 bg-[#F5F0E6]/25'
        }`}
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
      />
    </div>
  );
}
