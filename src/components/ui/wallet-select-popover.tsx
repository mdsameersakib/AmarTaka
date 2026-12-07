"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";

type WalletSelectPopoverProps = {
  value: string;
  onChange: (wallet: string) => void;
  className?: string;
};

export function WalletSelectPopover({
  value,
  onChange,
  className,
}: WalletSelectPopoverProps) {
  const { walletBalances, showCents, currencySymbol } = useMoney();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const selectedBalance =
    walletBalances.find((w) => w.wallet === value)?.balance ?? 0;

  const openMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 228;
    const estHeight = Math.min(280, walletBalances.length * 52 + 16);

    let left = rect.right - menuWidth;
    if (left < 12) left = 12;
    if (left + menuWidth > window.innerWidth - 12) {
      left = window.innerWidth - menuWidth - 12;
    }

    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estHeight + 16 && rect.top > estHeight + 16;
    const top = openUp
      ? Math.max(12, rect.top - estHeight - 8)
      : rect.bottom + 8;

    setCoords({ top, left, openUp });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openMenu}
        className={cn(
          "btn-neo inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0f172a] bg-white px-3 py-1.5 text-xs font-black text-[#0f172a] shadow-neo-sm transition hover:bg-[var(--accent-soft)] max-w-full",
          className,
        )}
      >
        <span className="truncate max-w-[96px] uppercase">{value}</span>
        <span className="text-[#0f172a]/40">·</span>
        <span className="text-[var(--accent-text-dark)] whitespace-nowrap">
          <MaskedAmount
            amount={selectedBalance}
            showCents={showCents}
            currencySymbol={currencySymbol}
          />
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 flex-shrink-0 text-[#0f172a]/70 transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50">
            <button
              type="button"
              aria-label="Close wallet menu"
              className="fixed inset-0 h-full w-full cursor-default"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <div
              role="listbox"
              aria-label="Choose wallet"
              style={{
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: "228px",
              }}
              className="fixed z-50 max-h-[280px] overflow-y-auto rounded-2xl border-3 border-[#0f172a] bg-white p-1.5 shadow-neo"
            >
              <div className="flex flex-col gap-1">
                {walletBalances.map((w) => {
                  const isSelected = w.wallet === value;
                  return (
                    <button
                      key={w.wallet}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange(w.wallet);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left transition",
                        isSelected
                          ? "border-[#0f172a] bg-[var(--accent-soft)]"
                          : "border-transparent hover:bg-black/5 dark:hover:bg-white/10",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black uppercase text-[#0f172a]">
                          {w.wallet}
                        </p>
                        <p className="text-[11px] font-bold text-[#0f172a]/70">
                          <MaskedAmount
                            amount={w.balance}
                            showCents={showCents}
                            currencySymbol={currencySymbol}
                          />
                        </p>
                      </div>
                      {isSelected && (
                        <span className="text-[10px] font-black uppercase text-[var(--accent-text-dark)]">
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
