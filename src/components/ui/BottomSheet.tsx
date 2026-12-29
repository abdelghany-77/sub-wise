import React, { useEffect, useRef, useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import { registerBackHandler } from "../../lib/backButtonManager";

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  closeLabel?: string;
}

function useFocusTrap(ref: React.RefObject<HTMLElement | null>, isActive: boolean) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !ref.current) return;
      const focusable = ref.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    },
    [ref],
  );

  useEffect(() => {
    if (!isActive) return;
    document.addEventListener("keydown", handleKeyDown);
    const timer = setTimeout(() => {
      if (ref.current) {
        const first = ref.current.querySelector<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        first?.focus();
      }
    }, 50);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      clearTimeout(timer);
    };
  }, [isActive, handleKeyDown, ref]);
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = "md",
  closeLabel = "Close",
}: BottomSheetProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const dragStartY = useRef<number | null>(null);
  const dragStartTime = useRef<number>(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  useFocusTrap(sheetRef, isOpen);

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement;
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      previousFocusRef.current?.focus();
      setDragOffset(0);
      setIsDragging(false);
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [isOpen, onClose]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement)?.closest("button")) return;
    dragStartY.current = e.clientY;
    dragStartTime.current = Date.now();
    setIsDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    setDragOffset(dy > 0 ? dy : 0);
  };

  const handlePointerEnd = () => {
    if (dragStartY.current === null) return;
    const elapsed = Math.max(1, Date.now() - dragStartTime.current);
    const velocity = dragOffset / elapsed;
    const shouldClose = dragOffset > 100 || velocity > 0.5;
    dragStartY.current = null;
    setIsDragging(false);
    setDragOffset(0);
    if (shouldClose) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[100] flex items-end justify-center md:items-center md:p-4"
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
      />

      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
          transition: isDragging ? "none" : "transform 180ms ease-out",
        }}
        className={cn(
          "relative z-10 w-full bg-card border-t border-border shadow-modal animate-slide-up flex flex-col",
          "h-auto max-h-[92dvh] rounded-t-[24px] md:border md:rounded-card-lg md:max-h-[90vh]",
          size === "sm" && "md:max-w-md",
          size === "md" && "md:max-w-2xl",
          size === "lg" && "md:max-w-4xl",
        )}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="touch-none select-none flex-shrink-0"
        >
          <div className="md:hidden flex justify-center pt-2.5 pb-1">
            <span className="w-10 h-1 rounded-full bg-border-strong" />
          </div>
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 pt-2 pb-3.5 md:py-4 border-b border-border bg-surface/60 md:rounded-t-card-lg">
            <h2 className="text-base sm:text-lg font-semibold text-ink truncate">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="min-h-[40px] min-w-[40px] -me-2 flex items-center justify-center rounded-xl text-muted hover:text-ink hover:bg-card-elevated transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          className={cn(
            "px-5 sm:px-6 py-4 sm:py-5 overflow-y-auto flex-1 min-h-0",
            !footer && "pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5",
          )}
        >
          {children}
        </div>

        {footer && (
          <div className="flex-shrink-0 px-5 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:pb-3.5 border-t border-border bg-card">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
