import { useEffect, useRef, useState } from 'react';

const EDGE_START_PX = 42; // Trigger cleanly from left edge (classic iOS back-swipe feel)
const TRIGGER_DISTANCE_PX = 78; // Minimum horizontal drag distance to fire back navigation

function shouldIgnoreTarget(target) {
  if (!target || typeof target.closest !== 'function') return true;
  // Never hijack sliders, text inputs, textareas, or horizontally scrollable pill rows/shelves
  if (target.closest('input, textarea, select, [data-no-swipe]')) return true;
  let el = target;
  while (el && el !== document.body) {
    const style = window.getComputedStyle(el);
    const ox = style.overflowX;
    if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function useSwipeNavigation({ enabled = true, canGoBack = false, onBack }) {
  const [dragProgress, setDragProgress] = useState(0); // 0..1 visual indicator
  const stateRef = useRef({
    tracking: false,
    startX: 0,
    startY: 0,
    lockedHorizontal: false,
    lastDeltaX: 0,
  });
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled) return undefined;

    const handleTouchStart = (e) => {
      if (!canGoBack || e.touches.length !== 1) return;
      const touch = e.touches[0];
      // Standard iOS edge swipe: start from left side of screen
      if (touch.clientX > EDGE_START_PX) return;
      if (shouldIgnoreTarget(e.target)) return;

      stateRef.current = {
        tracking: true,
        startX: touch.clientX,
        startY: touch.clientY,
        lockedHorizontal: false,
        lastDeltaX: 0,
      };
    };

    const handleTouchMove = (e) => {
      const s = stateRef.current;
      if (!s.tracking || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - s.startX;
      const dy = Math.abs(touch.clientY - s.startY);

      if (!s.lockedHorizontal) {
        if (Math.abs(dx) < 10 && dy < 10) return;
        // Cancel if user is scrolling vertically or dragging left
        if (dy > dx * 0.8 || dx < 0) {
          s.tracking = false;
          setDragProgress(0);
          return;
        }
        s.lockedHorizontal = true;
      }

      s.lastDeltaX = Math.max(0, dx);
      setDragProgress(Math.min(1, s.lastDeltaX / TRIGGER_DISTANCE_PX));
    };

    const handleTouchEnd = () => {
      const s = stateRef.current;
      if (!s.tracking) return;
      const shouldTrigger = s.lockedHorizontal && s.lastDeltaX >= TRIGGER_DISTANCE_PX;
      s.tracking = false;
      s.lockedHorizontal = false;
      s.lastDeltaX = 0;
      setDragProgress(0);

      if (shouldTrigger) {
        onBackRef.current?.();
      }
    };

    const handleTouchCancel = () => {
      stateRef.current.tracking = false;
      setDragProgress(0);
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [enabled, canGoBack]);

  return { dragProgress };
}
