import { useEffect, useRef, useState } from 'react';

/**
 * Smooth, leak-free 60 FPS numeric transition using requestAnimationFrame.
 * Animates ONLY when the target value actually changes, then idles with 0% CPU.
 */
export function useAnimatedNumber(target: number, decimals = 0, durationMs = 620): string {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [display, setDisplay] = useState(safeTarget);
  const currentRef = useRef(safeTarget);

  useEffect(() => {
    const startVal = currentRef.current;
    if (Math.abs(startVal - safeTarget) < 0.0001) {
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (safeTarget - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs]);

  if (decimals > 0) {
    return display.toFixed(decimals);
  }
  return Math.round(display).toLocaleString('en-US');
}
