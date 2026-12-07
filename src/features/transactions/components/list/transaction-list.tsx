"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { formatDisplayDate, formatLocalYMD } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/types/money";
import { EmptyState } from "./empty-state";
import { TransactionItem } from "./transaction-item";

type TransactionListProps = {
  groupedByDate: { date: string; items: Transaction[] }[];
  isEmpty: boolean;
};

export function TransactionList({
  groupedByDate,
  isEmpty,
}: TransactionListProps) {
  const today = formatLocalYMD();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = formatLocalYMD(yesterdayDate);

  // Only current date is expanded by default; rest are collapsed
  const [toggledDates, setToggledDates] = useState<Record<string, boolean>>({});
  const [openSwipeId, setOpenSwipeId] = useState<number | null>(null);

  const isDateExpanded = (date: string) => {
    if (date in toggledDates) return toggledDates[date];
    return date === today;
  };

  const toggleDate = (date: string) => {
    setOpenSwipeId(null);
    setToggledDates((prev) => ({
      ...prev,
      [date]: !(date in prev ? prev[date] : date === today),
    }));
  };

  const getDateLabel = (date: string) => {
    if (date === today) return `Today · ${formatDisplayDate(date)}`;
    if (date === yesterday) return `Yesterday · ${formatDisplayDate(date)}`;
    return formatDisplayDate(date);
  };

  if (isEmpty) {
    return (
      <div className="space-y-3">
        <div className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-6 shadow-neo">
          <EmptyState />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groupedByDate.map((group) => {
        const expanded = isDateExpanded(group.date);
        const dayNet = group.items.reduce((sum, tx) => {
          if (tx.type === "income") return sum + tx.amount;
          if (tx.type === "expense") return sum - tx.amount;
          return sum;
        }, 0);

        return (
          <section
            key={group.date}
            className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-3.5 sm:p-5 shadow-neo"
          >
            <button
              type="button"
              onClick={() => toggleDate(group.date)}
              aria-expanded={expanded}
              className="flex w-full items-center justify-between gap-2 text-left transition active:scale-[0.99]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="truncate text-xs sm:text-sm font-black uppercase tracking-wide text-[#0f172a]">
                  {getDateLabel(group.date)}
                </h3>
                <span className="flex-shrink-0 rounded-full border-2 border-[#0f172a] bg-[var(--accent-pill-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--accent-text-dark)]">
                  {group.items.length}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {dayNet !== 0 && (
                  <span
                    className={cn(
                      "text-xs sm:text-sm font-black whitespace-nowrap",
                      dayNet > 0
                        ? "text-green-700 dark:text-emerald-400"
                        : "text-red-600 dark:text-rose-400",
                    )}
                  >
                    <MaskedAmount
                      amount={Math.abs(dayNet)}
                      prefix={dayNet > 0 ? "+" : "-"}
                    />
                  </span>
                )}
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-[#0f172a]/60 transition-transform duration-200",
                    expanded && "rotate-180",
                  )}
                />
              </div>
            </button>

            {expanded && (
              <div className="mt-3 space-y-2.5 border-t-2 border-[#0f172a]/10 pt-3">
                {group.items.map((tx) => (
                  <TransactionItem
                    key={tx.id}
                    transaction={tx}
                    isSwipeOpen={openSwipeId === tx.id}
                    onSwipeOpenChange={(open) =>
                      setOpenSwipeId(open ? tx.id : null)
                    }
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
