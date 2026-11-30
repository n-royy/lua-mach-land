import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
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
 * Updates the thumb knob directly via DOM refs (zero React re-renders per touchmove frame)
 * and guards against iOS/Android multi-touch pointer capture drops when simultaneously
 * pinching or dragging the 3D camera.
 */
export function MobileJoystick({ vectorRef, visible }: MobileJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const upRef = useRef<SVGSVGElement | null>(null);
  const downRef = useRef<SVGSVGElement | null>(null);
  const leftRef = useRef<SVGSVGElement | null>(null);
  const rightRef = useRef<SVGSVGElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);

  const applyVisualOffset = useCallback((dx: number, dy: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }
    const setChev = (el: SVGSVGElement | null, lit: boolean) => {
      if (!el) return;
      el.style.color = lit ? '#FDE68A' : 'rgba(245, 240, 230, 0.35)';
    };
    setChev(upRef.current, dy < -12);
    setChev(downRef.current, dy > 12);
    setChev(leftRef.current, dx < -12);
    setChev(rightRef.current, dx > 12);
  }, []);

  const resetStick = useCallback(() => {
    const pid = activePointerIdRef.current;
    activePointerIdRef.current = null;
    if (pid !== null && baseRef.current) {
      try {
        if (baseRef.current.hasPointerCapture(pid)) {
          baseRef.current.releasePointerCapture(pid);
        }
      } catch {
        // Ignore if browser already released capture during multi-touch gesture
      }
    }
    setActive(false);
    applyVisualOffset(0, 0);
    vectorRef.current.x = 0;
    vectorRef.current.y = 0;
  }, [applyVisualOffset, vectorRef]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_RADIUS) {
        dx = (dx / dist) * MAX_RADIUS;
        dy = (dy / dist) * MAX_RADIUS;
      }
      applyVisualOffset(dx, dy);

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
    [applyVisualOffset, vectorRef]
  );

  // Safety cleanup if joystick hides, window blurs, tab hides, or OS cancels touch outside element
  useEffect(() => {
    if (!visible) {
      resetStick();
      return;
    }
    const handleGlobalEnd = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && e.pointerId === activePointerIdRef.current) {
        resetStick();
      }
    };
    const handleVisibility = () => {
      if (document.hidden) resetStick();
    };
    window.addEventListener('pointerup', handleGlobalEnd, { passive: true });
    window.addEventListener('pointercancel', handleGlobalEnd, { passive: true });
    window.addEventListener('blur', resetStick);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pointerup', handleGlobalEnd);
      window.removeEventListener('pointercancel', handleGlobalEnd);
      window.removeEventListener('blur', resetStick);
      document.removeEventListener('visibilitychange', handleVisibility);
      resetStick();
    };
  }, [visible, resetStick]);

  if (!visible) return null;

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Cần điều khiển di chuyển"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (activePointerIdRef.current !== null) return;
        e.stopPropagation();
        activePointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Some mobile webviews throw if capture fails during multi-touch
        }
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
        e.stopPropagation();
        resetStick();
      }}
      onLostPointerCapture={(e) => {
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

      {/* Directional chevrons with direct-DOM active highlight */}
      <ChevronUp
        ref={upRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 h-3.5 w-3.5 text-[#F5F0E6]/35"
      />
      <ChevronDown
        ref={downRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 h-3.5 w-3.5 text-[#F5F0E6]/35"
      />
      <ChevronLeft
        ref={leftRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-[#F5F0E6]/35"
      />
      <ChevronRight
        ref={rightRef}
        aria-hidden="true"
        className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[#F5F0E6]/35"
      />

      {/* Tactile thumb knob — translated via GPU transform ref for zero-jank 60/120fps touch */}
      <div
        ref={knobRef}
        className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-[0_6px_18px_rgba(0,0,0,0.6)] transition-colors will-change-transform ${
          active
            ? 'border-[#FFFBEB]/95 bg-[#F59E0B]/92 scale-105'
            : 'border-[#F5F0E6]/50 bg-[#F5F0E6]/24'
        }`}
        style={{
          transform: 'translate3d(0px, 0px, 0)',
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
