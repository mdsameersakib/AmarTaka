"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { findThemeByColor } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";

const ACTION_WIDTH = 144; // 72px Edit + 72px Del
const SNAP_THRESHOLD = 52;

type SwipeableActionRowProps = {
  children: ReactNode;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  onLongPress: () => void;
  frontClassName?: string;
  containerClassName?: string;
};

export function SwipeableActionRow({
  children,
  isOpen,
  onOpenChange,
  onEdit,
  onDelete,
  onLongPress,
  frontClassName,
  containerClassName,
}: SwipeableActionRowProps) {
  const { accentColor } = useMoney();
  const isRedAccent = findThemeByColor(accentColor).key === "red";

  const [offset, setOffset] = useState(isOpen ? -ACTION_WIDTH : 0);
  const [isDragging, setIsDragging] = useState(false);

  const offsetRef = useRef(isOpen ? -ACTION_WIDTH : 0);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const baseOffsetRef = useRef(0);
  const gestureModeRef = useRef<"idle" | "horizontal" | "vertical">("idle");
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    if (!isDragging) {
      const target = isOpen ? -ACTION_WIDTH : 0;
      offsetRef.current = target;
      setOffset(target);
    }
  }, [isOpen, isDragging]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only handle primary button / touch
    if (e.pointerType === "mouse" && e.button !== 0) return;

    longPressFiredRef.current = false;
    gestureModeRef.current = "idle";
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    baseOffsetRef.current = offsetRef.current;

    clearLongPress();
    if (!isOpen) {
      longPressTimerRef.current = setTimeout(() => {
        longPressFiredRef.current = true;
        gestureModeRef.current = "idle";
        onLongPress();
        clearLongPress();
      }, 450);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (longPressFiredRef.current) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (gestureModeRef.current === "idle") {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        gestureModeRef.current = "vertical";
        clearLongPress();
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
        gestureModeRef.current = "horizontal";
        clearLongPress();
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unavailable
        }
      }
    }

    if (gestureModeRef.current === "horizontal") {
      const next = Math.max(
        -ACTION_WIDTH,
        Math.min(0, baseOffsetRef.current + dx),
      );
      offsetRef.current = next;
      setOffset(next);
    }
  };

  const finishGesture = () => {
    clearLongPress();
    if (gestureModeRef.current === "horizontal") {
      setIsDragging(false);
      const shouldOpen = offsetRef.current < -SNAP_THRESHOLD;
      const target = shouldOpen ? -ACTION_WIDTH : 0;
      offsetRef.current = target;
      setOffset(target);
      onOpenChange(shouldOpen);
    }
    gestureModeRef.current = "idle";
  };

  const handleFrontClick = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (isOpen) {
      onOpenChange(false);
    }
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border-2 border-[#0f172a] shadow-neo-sm select-none",
        containerClassName,
      )}
    >
      {/* Behind Action Tray — flush inside outer border, zero cutoff */}
      <div
        className="absolute inset-y-0 right-0 z-0 flex"
        style={{ width: `${ACTION_WIDTH}px` }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenChange(false);
            onEdit();
          }}
          className={cn(
            "flex h-full w-1/2 items-center justify-center border-l-2 border-[#0f172a] text-xs font-black uppercase tracking-wide transition active:opacity-80",
            isRedAccent
              ? "bg-[var(--accent-soft)] text-[var(--accent-text-dark)]"
              : "bg-[var(--accent-primary)] text-[var(--accent-contrast)]",
          )}
        >
          Edit
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenChange(false);
            onDelete();
          }}
          className="flex h-full w-1/2 items-center justify-center border-l-2 border-[#0f172a] bg-red-600 text-xs font-black uppercase tracking-wide text-white transition hover:bg-red-700 active:opacity-80"
        >
          Del
        </button>
      </div>

      {/* Sliding Front Card */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Swipe and long-press gesture surface */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard actions are exposed via Edit/Del buttons */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        onClick={handleFrontClick}
        onContextMenu={(e) => e.preventDefault()}
        className={cn(
          "relative z-10 w-full touch-pan-y cursor-pointer",
          !isDragging && "transition-transform duration-300 ease-out",
          frontClassName,
        )}
        style={{
          transform: `translateX(${offset}px)`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
