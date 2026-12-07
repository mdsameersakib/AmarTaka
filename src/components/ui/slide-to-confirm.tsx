"use client";

import { ChevronsRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type SlideToConfirmProps = {
  label: ReactNode;
  confirmedLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
};

export function SlideToConfirm({
  label,
  confirmedLabel = "Confirmed",
  onConfirm,
  disabled = false,
  className,
}: SlideToConfirmProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const [dragX, setDragX] = useState(0);
  const [maxDrag, setMaxDrag] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const dxRef = useRef(0);
  const maxDragRef = useRef(1);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || confirmed) return;
    e.stopPropagation();
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;

    const computedMax = Math.max(40, track.clientWidth - thumb.clientWidth - 8);
    maxDragRef.current = computedMax;
    setMaxDrag(computedMax);

    draggingRef.current = true;
    setIsDragging(true);
    startXRef.current = e.clientX - dxRef.current;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    const next = Math.max(
      0,
      Math.min(e.clientX - startXRef.current, maxDragRef.current),
    );
    dxRef.current = next;
    setDragX(next);
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    setIsDragging(false);

    if (dxRef.current >= maxDragRef.current * 0.82) {
      dxRef.current = maxDragRef.current;
      setDragX(maxDragRef.current);
      setConfirmed(true);
      resetTimerRef.current = setTimeout(() => {
        onConfirm();
        dxRef.current = 0;
        setDragX(0);
        setConfirmed(false);
      }, 180);
    } else {
      dxRef.current = 0;
      setDragX(0);
    }
  };

  const labelOpacity = confirmed
    ? 1
    : Math.max(0.18, 1 - dragX / Math.max(1, maxDrag * 0.72));

  return (
    <div
      ref={trackRef}
      className={cn(
        "relative flex h-12 w-full select-none items-center justify-center overflow-hidden rounded-full border-2 border-[#0f172a] bg-white shadow-neo-sm touch-pan-y",
        disabled && "opacity-50 pointer-events-none",
        className,
      )}
    >
      {/* Accent Fill */}
      <div
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 rounded-full bg-[var(--accent-soft)]",
          !isDragging && "transition-[width] duration-300 ease-out",
        )}
        style={{
          width: confirmed ? "100%" : `${dragX + 44}px`,
        }}
      />

      {/* Label */}
      <span
        className="pointer-events-none relative z-10 truncate px-12 text-[11px] font-black uppercase tracking-wide text-[#0f172a]"
        style={{ opacity: labelOpacity }}
      >
        {confirmed ? confirmedLabel : label}
      </span>

      {/* Draggable Thumb */}
      <div
        ref={thumbRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Slide to confirm"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((dragX / Math.max(1, maxDrag)) * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handleRelease}
        onPointerCancel={handleRelease}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onConfirm();
          }
        }}
        className={cn(
          "absolute left-1 top-1 z-20 flex h-9 w-9 cursor-grab items-center justify-center rounded-full border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-sm touch-none active:cursor-grabbing",
          !isDragging && "transition-transform duration-300 ease-out",
        )}
        style={{
          transform: `translateX(${dragX}px)`,
        }}
      >
        <ChevronsRight className="h-4 w-4" />
      </div>
    </div>
  );
}
