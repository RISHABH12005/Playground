import React, {useEffect, useRef, useState} from 'react';

export interface TouchState {
  stickX: number; // raw -1..1 (shape in loop)
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  usingTouch: boolean;
  lastStickTapDir: -1 | 0 | 1;
  lastStickTapAt: number;
}

// Primary pointer only: never add maxTouchPoints, 'ontouchstart', or width checks.
// On desktop/hybrid laptops with a fine mouse/trackpad primary pointer, always start hidden.
const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false) &&
  !(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false);

export const createTouchState = (
  usingTouch = isCoarsePointer(),
): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
  lastStickTapDir: 0,
  lastStickTapAt: 0,
});

export function shapeAxis(raw: number, deadZone = 0.14, expo = 1.5): number {
  const a = Math.abs(raw);
  if (a <= deadZone) return 0;
  return (
    Math.sign(raw) * Math.pow(Math.min(1, (a - deadZone) / (1 - deadZone)), expo)
  );
}

export function approach(
  current: number,
  target: number,
  rate: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function useTouchMode(
  touch: React.MutableRefObject<TouchState>,
): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);

  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;

    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };

    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      if (!isTouch) clearActiveTouches();
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer);
          flushTimer = 0;
        }
        deferredTouch = isTouch;
        return;
      }
      clearDeferred();
      setShowTouchControls(isTouch);
    };

    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      if (!next) clearActiveTouches();
      setShowTouchControls(next);
    };

    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return;
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushNow, 120);
    };

    // Real mouse/trackpad movement hides touch controls cleanly on hybrid laptops
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (Math.abs(e.movementX) < 3 && Math.abs(e.movementY) < 3) return;
      if (!touch.current.usingTouch && deferredTouch === null) return;
      clearDeferred();
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      clearDeferred();
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, {passive: true, capture: true});
    window.addEventListener('click', flushNow, false);
    window.addEventListener('pointerup', scheduleFallbackFlush, true);
    window.addEventListener('pointercancel', scheduleFallbackFlush, true);
    window.addEventListener('blur', flushNow);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearDeferred();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('click', flushNow, false);
      window.removeEventListener('pointerup', scheduleFallbackFlush, true);
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true);
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);

  return showTouchControls;
}

export function triggerHaptic(enabled: boolean, ms = 12) {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore vibration permission errors.
  }
}

const showPressed = (el: HTMLElement, pressed: boolean, baseOpacity?: number) => {
  const idle = typeof baseOpacity === 'number' ? String(Math.min(1, Math.max(0.25, baseOpacity))) : '';
  const active = typeof baseOpacity === 'number' ? String(Math.min(1, Math.max(0.75, baseOpacity + 0.3))) : '0.96';
  el.style.opacity = pressed ? active : idle;
  el.style.transform = pressed ? 'scale(0.92)' : '';
  el.style.filter = pressed ? 'brightness(1.22)' : '';
};

export function FloatingStick({
  touch,
  radius = 60,
  axis = 'x',
  className = '',
  style,
  scale = 1,
  opacity = 0.65,
  haptics = false,
}: {
  touch: React.MutableRefObject<TouchState>;
  radius?: number;
  axis?: 'xy' | 'x';
  className?: string;
  style?: React.CSSProperties;
  scale?: number;
  opacity?: number;
  haptics?: boolean;
}) {
  const pointerId = useRef<number | null>(null);
  const origin = useRef({x: 0, y: 0});
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const dashLatchedRef = useRef(false);

  const centerStick = () => {
    Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
  };

  useEffect(
    () => () => {
      Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    },
    [touch],
  );

  const release = (e: React.PointerEvent) => {
    if (e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    dashLatchedRef.current = false;
    centerStick();
    if (baseRef.current) {
      Object.assign(baseRef.current.style, {left: '50%', top: '50%'});
      baseRef.current.style.opacity = String(opacity);
    }
  };

  const baseSize = Math.round(112 * scale);
  const half = Math.round(baseSize / 2);
  const knobSize = Math.round(46 * scale);
  const effRadius = radius * Math.max(0.8, Math.min(1.25, scale));

  return (
    <div
      className={`absolute touch-none select-none pointer-events-auto ${className}`}
      style={{WebkitTouchCallout: 'none', ...style}}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerId.current = e.pointerId;
        dashLatchedRef.current = false;
        if (e.currentTarget.isConnected) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        origin.current = {x: e.clientX, y: e.clientY};
        const rect = e.currentTarget.getBoundingClientRect();
        if (baseRef.current) {
          const cx = Math.max(
            half,
            Math.min(Math.max(half, rect.width - half), e.clientX - rect.left),
          );
          const cy = Math.max(
            half,
            Math.min(Math.max(half, rect.height - half), e.clientY - rect.top),
          );
          baseRef.current.style.left = `${cx}px`;
          baseRef.current.style.top = `${cy}px`;
          baseRef.current.style.opacity = String(Math.min(1, opacity + 0.28));
        }
        centerStick();
        touch.current.stickActive = true;
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointerId.current) return;
        const dx = e.clientX - origin.current.x;
        const dy = axis === 'x' ? 0 : e.clientY - origin.current.y;
        const len = Math.hypot(dx, dy);
        const k = len > effRadius ? effRadius / len : 1;
        const nx = (dx * k) / effRadius;
        const ny = (dy * k) / effRadius;
        touch.current.stickX = nx;
        touch.current.stickY = ny;
        // Deliberate double-tap flick near rim on horizontal axis triggers Phase Dash
        if (!dashLatchedRef.current && Math.abs(nx) > 0.86) {
          const dir: -1 | 1 = nx > 0 ? 1 : -1;
          const now = performance.now();
          if (
            touch.current.lastStickTapDir === dir &&
            now - touch.current.lastStickTapAt < 280
          ) {
            touch.current.taps['dash'] = (touch.current.taps['dash'] ?? 0) + 1;
            touch.current.lastStickTapDir = 0;
            triggerHaptic(haptics, 10);
          } else {
            touch.current.lastStickTapDir = dir;
            touch.current.lastStickTapAt = now;
          }
          dashLatchedRef.current = true;
        }
        if (knobRef.current) {
          knobRef.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        }
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}>
      <div
        ref={baseRef}
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c9a25e]/45 bg-[#0c1118]/50 shadow-[inset_0_2px_14px_rgba(0,0,0,0.6),0_4px_18px_rgba(0,0,0,0.5)] transition-opacity duration-100"
        style={{
          left: '50%',
          top: '50%',
          width: `${baseSize}px`,
          height: `${baseSize}px`,
          opacity,
        }}>
        {/* Subtle engraved tarnished-gold ring + understated directional notches */}
        <div className="pointer-events-none absolute inset-2 rounded-full border border-[#c9a25e]/18" />
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#d8ccb2]/65 text-xs font-semibold leading-none">
          ‹
        </span>
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#d8ccb2]/65 text-xs font-semibold leading-none">
          ›
        </span>
        <div
          ref={knobRef}
          className="absolute left-1/2 top-1/2 rounded-full border border-[#c9a25e]/72 bg-gradient-to-b from-[#2f3640]/92 to-[#141920]/95 shadow-[inset_0_1px_1px_rgba(237,228,207,0.32),0_4px_12px_rgba(0,0,0,0.65)]"
          style={{
            width: `${knobSize}px`,
            height: `${knobSize}px`,
            marginLeft: `${-knobSize / 2}px`,
            marginTop: `${-knobSize / 2}px`,
          }}>
          <div className="pointer-events-none absolute inset-2 rounded-full border border-[#c9a25e]/25" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 -ml-1 -mt-1 w-2 h-2 rounded-full bg-[#c9a25e]/60" />
        </div>
      </div>
    </div>
  );
}

export function HoldButton({
  touch,
  name,
  className = '',
  style,
  baseOpacity,
  haptics = false,
  children,
}: {
  touch: React.MutableRefObject<TouchState>;
  name: string;
  className?: string;
  style?: React.CSSProperties;
  baseOpacity?: number;
  haptics?: boolean;
  children?: React.ReactNode;
}) {
  const pointerId = useRef<number | null>(null);
  useEffect(
    () => () => {
      touch.current.held[name] = false;
    },
    [touch, name],
  );
  const release = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    touch.current.held[name] = false;
    showPressed(e.currentTarget, false, baseOpacity);
  };
  return (
    <button
      type="button"
      className={`touch-none select-none pointer-events-auto transition-transform duration-75 ${className}`}
      style={{
        WebkitTouchCallout: 'none',
        opacity: baseOpacity ?? 0.68,
        ...style,
      }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerId.current = e.pointerId;
        if (e.currentTarget.isConnected) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        touch.current.held[name] = true;
        touch.current.taps[name] = (touch.current.taps[name] ?? 0) + 1;
        triggerHaptic(haptics, 10);
        showPressed(e.currentTarget, true, baseOpacity);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}>
      {children}
    </button>
  );
}

export function TapButton({
  touch,
  name,
  className = '',
  style,
  baseOpacity,
  haptics = false,
  buttonRef,
  children,
}: {
  touch: React.MutableRefObject<TouchState>;
  name: string;
  className?: string;
  style?: React.CSSProperties;
  baseOpacity?: number;
  haptics?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  children?: React.ReactNode;
}) {
  const pointerId = useRef<number | null>(null);
  const unpress = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerId.current !== null && e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    showPressed(e.currentTarget, false, baseOpacity);
  };
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`relative overflow-hidden touch-none select-none pointer-events-auto transition-transform duration-75 flex flex-col items-center justify-center ${className}`}
      style={{
        WebkitTouchCallout: 'none',
        opacity: baseOpacity ?? 0.68,
        ...style,
      }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerId.current = e.pointerId;
        if (e.currentTarget.isConnected) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        touch.current.taps[name] = (touch.current.taps[name] ?? 0) + 1;
        triggerHaptic(haptics, 12);
        showPressed(e.currentTarget, true, baseOpacity);
      }}
      onPointerUp={unpress}
      onPointerCancel={unpress}
      onLostPointerCapture={unpress}>
      {children}
    </button>
  );
}

export function useTouchReset(
  touch: React.MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
) {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch);
  }, [touch, resetKey, isGameMenuOpen]);
  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch);
    }
  }, [touch, showTouchControls]);
  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch);
    };
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [touch]);
}
