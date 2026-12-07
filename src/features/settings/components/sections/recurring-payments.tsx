"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MaskedAmount } from "@/components/ui/masked-amount";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { RecurringFormSheet } from "@/features/settings/components/sections/recurring-form-sheet";
import { formatLocalYMD } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";
import type { RecurringPayment } from "@/types/money";

export function RecurringPayments() {
  const { recurring, showCents, currencySymbol, deleteRecurring } = useMoney();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringPayment | null>(null);

  // Long-press action sheet state (no exposed edit/delete icons)
  const [actionItem, setActionItem] = useState<RecurringPayment | null>(null);
  const [actionView, setActionView] = useState<"menu" | "delete-confirm">(
    "menu",
  );

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startCoords = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startCoords.current = null;
  };

  const handlePointerDown = (item: RecurringPayment, e: React.PointerEvent) => {
    startCoords.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    timerRef.current = setTimeout(() => {
      setActionItem(item);
      setActionView("menu");
      clearLongPress();
    }, 450);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!startCoords.current) return;
    const dx = Math.abs(e.clientX - startCoords.current.x);
    const dy = Math.abs(e.clientY - startCoords.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const today = formatLocalYMD();

  const getDueStatus = (nextDueDate: string) => {
    if (nextDueDate <= today) return "overdue";
    const diff = Math.ceil(
      (new Date(nextDueDate).getTime() - Date.now()) / 86400000,
    );
    if (diff <= 5) return "soon";
    return "ok";
  };

  return (
    <section className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-4 sm:p-6 shadow-neo">
      <div className="mb-4 flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl sm:text-2xl font-black text-[#0f172a]">
            Recurring Payments
          </h2>
          <p className="text-xs sm:text-sm text-[#0f172a]/70">
            Subscriptions, bills, and regular income. Hold any item to edit or
            delete.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="btn-neo flex flex-shrink-0 items-center gap-1 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] px-3.5 py-2 text-xs font-black uppercase shadow-neo-sm hover:opacity-90 active:scale-95 transition"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>

      <div className="space-y-2.5">
        {recurring.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-[#0f172a]/30 bg-[#fefce8] px-4 py-6 text-center text-xs font-semibold uppercase text-[#0f172a]/50">
            No recurring payments yet.
          </p>
        ) : (
          recurring.map((item) => {
            const status = getDueStatus(item.nextDueDate);
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: Long-press gesture item
              <div
                key={item.id}
                onPointerDown={(e) => handlePointerDown(item, e)}
                onPointerMove={handlePointerMove}
                onPointerUp={clearLongPress}
                onPointerLeave={clearLongPress}
                onPointerCancel={clearLongPress}
                onContextMenu={(e) => e.preventDefault()}
                className="flex flex-col gap-2 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] px-3.5 py-3 sm:px-4 shadow-neo-sm select-none cursor-pointer transition active:scale-[0.99]"
              >
                {/* Top row: Name + Amount */}
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 text-sm font-black uppercase text-[var(--accent-text-dark)] break-words">
                    {item.name}
                  </p>
                  <p className="flex-shrink-0 text-sm font-black text-[#0f172a] whitespace-nowrap">
                    <MaskedAmount
                      amount={item.amount}
                      showCents={showCents}
                      currencySymbol={currencySymbol}
                    />
                  </p>
                </div>

                {/* Bottom row: Frequency / Wallet + Due Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0f172a]/70">
                    {item.frequency} · {item.walletName} · {item.category}
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap",
                      status === "overdue"
                        ? "border-red-300 bg-red-100 text-red-700 dark:border-red-800 dark:bg-red-950/80 dark:text-red-300"
                        : status === "soon"
                          ? "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                          : "border-[#0f172a]/20 bg-white text-[#0f172a]/70",
                    )}
                  >
                    Due {item.nextDueDate}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Long-press Action Sheet (text-only, no icons) */}
      <Sheet
        open={Boolean(actionItem)}
        onOpenChange={(open) => {
          if (!open) setActionItem(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="rounded-t-[40px] border-4 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-lg flex flex-col"
        >
          {actionItem && actionView === "menu" && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <SheetHeader className="text-left">
                <p className="text-[11px] font-bold uppercase text-[#0f172a]/60">
                  {actionItem.frequency} · {actionItem.walletName}
                </p>
                <SheetTitle className="text-2xl font-black uppercase text-[#0f172a]">
                  {actionItem.name}
                </SheetTitle>
              </SheetHeader>

              <div className="rounded-2xl border-2 border-[#0f172a] bg-white p-4 shadow-neo-sm">
                <p className="text-xs font-bold uppercase text-[#0f172a]/60">
                  Amount
                </p>
                <p className="mt-1 text-2xl font-black text-[#0f172a]">
                  <MaskedAmount
                    amount={actionItem.amount}
                    showCents={showCents}
                    currencySymbol={currencySymbol}
                  />
                </p>
                <p className="mt-1 text-xs font-semibold text-[#0f172a]/70">
                  Next due: {actionItem.nextDueDate}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionItem;
                    setActionItem(null);
                    setEditing(target);
                    setFormOpen(true);
                  }}
                  className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-white py-4 text-sm font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setActionView("delete-confirm")}
                  className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-red-50 py-4 text-sm font-black uppercase text-red-600 shadow-neo-sm hover:bg-red-100 transition"
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {actionItem && actionView === "delete-confirm" && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <button
                type="button"
                onClick={() => setActionView("menu")}
                className="self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
              >
                ← Back
              </button>
              <SheetTitle className="text-2xl font-black text-[#0f172a]">
                Delete Recurring Payment?
              </SheetTitle>
              <p className="text-sm text-[#0f172a]/70">
                Delete <strong>{actionItem.name}</strong>? This cannot be
                undone.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActionView("menu")}
                  className="rounded-2xl border-2 border-[#0f172a] bg-white py-4 font-black uppercase text-[#0f172a]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    deleteRecurring(actionItem.id);
                    setActionItem(null);
                  }}
                  className="rounded-2xl border-2 border-[#0f172a] bg-red-600 py-4 font-black uppercase text-white shadow-neo-sm hover:bg-red-700"
                >
                  Delete
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <RecurringFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
      />
    </section>
  );
}
