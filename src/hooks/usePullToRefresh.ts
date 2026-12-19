import { useEffect, useRef, useState, type RefObject } from "react";
import { hapticTap } from "../lib/haptics";

interface PullToRefreshOptions {
  enabled: boolean;
  onRefresh: () => Promise<void>;
  threshold?: number;
}

export function usePullToRefresh(
  scrollRef: RefObject<HTMLElement | null>,
  { enabled, onRefresh, threshold = 72 }: PullToRefreshOptions,
) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const triggered = useRef(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !enabled) {
      setPullDistance(0);
      return;
    }

    const onTouchStart = (e: TouchEvent) => {
      if (refreshing || el.scrollTop > 0 || e.touches.length !== 1) return;
      startY.current = e.touches[0].clientY;
      triggered.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY.current === null || refreshing) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0 || el.scrollTop > 0) {
        setPullDistance(0);
        return;
      }
      const dampened = Math.min(threshold + 32, dy * 0.55);
      setPullDistance(dampened);
      if (!triggered.current && dampened >= threshold) {
        triggered.current = true;
        hapticTap();
      }
    };

    const onTouchEnd = () => {
      if (startY.current === null) return;
      const shouldRefresh = triggered.current;
      startY.current = null;
      triggered.current = false;
      if (shouldRefresh) {
        setRefreshing(true);
        setPullDistance(threshold * 0.7);
        onRefresh().finally(() => {
          setRefreshing(false);
          setPullDistance(0);
        });
      } else {
        setPullDistance(0);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [scrollRef, enabled, onRefresh, threshold, refreshing]);

  return { pullDistance, refreshing };
}
