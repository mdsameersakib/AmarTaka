"use client";

import { ArrowDownRight, ArrowUpRight, PlusIcon } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { TransactionType } from "@/types/money";

type FloatingActionLauncherProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectType: (type: TransactionType) => void;
};

export function FloatingActionLauncher({
  open,
  onOpenChange,
  onSelectType,
}: FloatingActionLauncherProps) {
  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-label="Add transaction"
        className="fab-animate fixed bottom-5 right-5 sm:bottom-8 sm:right-8 z-40 inline-flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-3 sm:border-4 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-lg active:scale-90 transition"
      >
        <PlusIcon className="h-6 w-6 sm:h-7 sm:w-7" />
      </button>

      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          className="rounded-t-[32px] border-4 border-[#0f172a] bg-white pb-8 shadow-neo-lg"
        >
          <SheetTitle className="sr-only">Choose action</SheetTitle>
          <div className="mx-auto mb-5 h-1.5 w-12 rounded-full bg-[#e5e7eb] dark:bg-slate-700" />
          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              className="btn-neo group flex h-36 flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-[#0f172a] bg-[#dcfce7] dark:bg-[#062816] p-4 shadow-neo-sm hover:bg-[#bbf7d0] dark:hover:bg-[#0c3820]"
              onClick={() => {
                onSelectType("income");
                onOpenChange(false);
              }}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#0f172a] bg-[#22c55e] text-white shadow-neo-sm transition-transform group-hover:scale-110">
                <ArrowDownRight className="h-7 w-7" />
              </div>
              <span className="text-base font-black uppercase text-[#16a34a] dark:text-[#4ade80]">
                Income
              </span>
            </button>

            <button
              type="button"
              className="btn-neo group flex h-36 flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-[#0f172a] bg-[#fee2e2] dark:bg-[#2b0d12] p-4 shadow-neo-sm hover:bg-[#fecaca] dark:hover:bg-[#3d131a]"
              onClick={() => {
                onSelectType("expense");
                onOpenChange(false);
              }}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#0f172a] bg-[#ef4444] text-white shadow-neo-sm transition-transform group-hover:scale-110">
                <ArrowUpRight className="h-7 w-7" />
              </div>
              <span className="text-base font-black uppercase text-[#b91c1c] dark:text-[#f87171]">
                Spend
              </span>
            </button>
          </div>

          <button
            type="button"
            className="btn-neo mt-3.5 w-full rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] py-4 text-sm font-black uppercase text-[var(--accent-text-dark)] shadow-neo-sm hover:opacity-90 transition"
            onClick={() => {
              onSelectType("pass_through");
              onOpenChange(false);
            }}
          >
            Held Money (Not Mine)
          </button>
        </SheetContent>
      </Sheet>
    </>
  );
}
