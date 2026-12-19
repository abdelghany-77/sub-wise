import { useRef, useState, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { hapticTap } from "../../lib/haptics";
import { cn } from "../../lib/utils";

interface SwipeableRowProps {
  children: ReactNode;
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
  isRtl?: boolean;
  threshold?: number;
}

export function SwipeableRow({
  children,
  onEdit,
  onDelete,
  editLabel = "Edit",
  deleteLabel = "Delete",
  isRtl = false,
  threshold = 80,
}: SwipeableRowProps) {
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const axis = useRef<"x" | "y" | null>(null);
  const crossedThreshold = useRef(false);
  const didSwipe = useRef(false);
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const dir = isRtl ? -1 : 1;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    startX.current = e.clientX;
    startY.current = e.clientY;
    axis.current = null;
    crossedThreshold.current = false;
    didSwipe.current = false;
    setDragging(false);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startX.current === null || startY.current === null) return;
    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;

    if (axis.current === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      axis.current = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      if (axis.current === "x") {
        setDragging(true);
        didSwipe.current = true;
      }
    }

    if (axis.current !== "x") return;

    const maxSwipe = threshold + 28;
    const clamped = Math.max(-maxSwipe, Math.min(maxSwipe, dx));
    setOffsetX(clamped);

    if (!crossedThreshold.current && Math.abs(clamped) >= threshold) {
      crossedThreshold.current = true;
      hapticTap();
    } else if (crossedThreshold.current && Math.abs(clamped) < threshold) {
      crossedThreshold.current = false;
    }
  };

  const reset = () => {
    startX.current = null;
    startY.current = null;
    axis.current = null;
    setDragging(false);
    setOffsetX(0);
  };

  const handlePointerUp = () => {
    if (axis.current === "x") {
      const normalized = offsetX * dir;
      if (normalized >= threshold && onEdit) {
        onEdit();
      } else if (normalized <= -threshold && onDelete) {
        onDelete();
      }
    }
    reset();
  };

  const revealStart = offsetX * dir > 12;
  const revealEnd = offsetX * dir < -12;

  return (
    <div className="relative overflow-hidden">
      {/* Background actions revealed during swipe */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 flex items-center justify-between px-4 pointer-events-none transition-opacity",
          Math.abs(offsetX) > 4 ? "opacity-100" : "opacity-0",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold text-accent transition-opacity",
            revealStart ? "opacity-100" : "opacity-30",
          )}
        >
          <Pencil size={15} />
          <span>{editLabel}</span>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold text-down transition-opacity",
            revealEnd ? "opacity-100" : "opacity-30",
          )}
        >
          <span>{deleteLabel}</span>
          <Trash2 size={15} />
        </div>
      </div>

      {/* Foreground row content */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={reset}
        onClickCapture={(e) => {
          if (didSwipe.current) {
            e.preventDefault();
            e.stopPropagation();
            didSwipe.current = false;
          }
        }}
        style={{
          transform: offsetX !== 0 ? `translateX(${offsetX}px)` : undefined,
          transition: dragging ? "none" : "transform 180ms ease-out",
        }}
        className="relative bg-card touch-pan-y"
      >
        {children}
      </div>
    </div>
  );
}
