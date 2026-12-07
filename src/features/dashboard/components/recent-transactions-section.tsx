"use client";

import { ArrowLeftRight } from "lucide-react";
import { useState } from "react";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { SwipeableActionRow } from "@/components/ui/swipeable-action-row";
import { formatDateTimeDemo } from "@/features/dashboard/lib/date";
import { TransactionActionSheet } from "@/features/transactions/components/transaction-action-sheet";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/types/money";

type RecentTransactionsSectionProps = {
  recentTransactions: Transaction[];
  showCents: boolean;
  currencySymbol: string;
};

export function RecentTransactionsSection({
  recentTransactions,
  showCents,
  currencySymbol,
}: RecentTransactionsSectionProps) {
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetInitialView, setSheetInitialView] = useState<
    "menu" | "edit" | "delete-confirm"
  >("menu");
  const [openSwipeId, setOpenSwipeId] = useState<number | null>(null);

  const openActionSheet = (
    tx: Transaction,
    view: "menu" | "edit" | "delete-confirm",
  ) => {
    setSelectedTx(tx);
    setSheetInitialView(view);
    setSheetOpen(true);
  };

  return (
    <>
      <div className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-4 sm:p-6 shadow-neo">
        <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight text-[#0f172a]">
            Recent Transactions
          </h2>
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#0f172a]/50">
            Swipe or hold
          </span>
        </div>
        <div className="h-64 space-y-2.5 overflow-y-auto pr-1">
          {recentTransactions.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-[#0f172a]/30 bg-[var(--accent-subtle)] px-4 py-6 text-center text-xs font-semibold uppercase text-[#0f172a]/50">
              No recent transactions.
            </p>
          ) : (
            recentTransactions.map((tx) => {
              const isIncome = tx.type === "income";
              const isExpense = tx.type === "expense";
              const isTransfer = tx.type === "transfer";
              const isNonStat = !isIncome && !isExpense && !isTransfer;
              const isPositiveFlow =
                isIncome || (isNonStat && tx.direction === "in");
              const prefix = isTransfer ? "⇄ " : isPositiveFlow ? "+" : "-";
              const tagLabel =
                tx.type === "pass_through"
                  ? "Held"
                  : tx.type === "settlement"
                    ? "Settled"
                    : tx.type === "adjustment"
                      ? "Match"
                      : null;

              return (
                <SwipeableActionRow
                  key={tx.id}
                  isOpen={openSwipeId === tx.id}
                  onOpenChange={(open) => setOpenSwipeId(open ? tx.id : null)}
                  onEdit={() => openActionSheet(tx, "edit")}
                  onDelete={() => openActionSheet(tx, "delete-confirm")}
                  onLongPress={() => openActionSheet(tx, "menu")}
                  frontClassName={cn(
                    "px-3.5 py-2.5 sm:px-4 sm:py-3",
                    isTransfer ? "bg-[#f0f9ff]" : "bg-[var(--accent-subtle)]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      {isTransfer && (
                        <ArrowLeftRight className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400 flex-shrink-0" />
                      )}
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-text-dark)] truncate">
                        {tx.note
                          ? `${tx.category} - ${tx.note}`
                          : tx.person
                            ? `${tx.category} - ${tx.person}`
                            : tx.category}
                      </p>
                      {tagLabel && (
                        <span className="flex-shrink-0 rounded-md border border-[#0f172a]/30 bg-white px-1.5 py-0.5 text-[9px] font-black uppercase text-[#0f172a]/70">
                          {tagLabel}
                        </span>
                      )}
                    </div>
                    <div
                      className={cn(
                        "text-xs sm:text-sm font-black whitespace-nowrap flex-shrink-0",
                        isTransfer
                          ? "text-blue-700 dark:text-sky-400"
                          : isPositiveFlow
                            ? "text-green-700 dark:text-emerald-400"
                            : "text-red-600 dark:text-rose-400",
                      )}
                    >
                      <MaskedAmount
                        amount={tx.amount}
                        showCents={showCents}
                        currencySymbol={currencySymbol}
                        prefix={prefix}
                      />
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#0f172a]/70">
                    <span>{formatDateTimeDemo(tx.date)}</span>
                    <span className="truncate max-w-[130px] sm:max-w-[200px] text-right">
                      {isTransfer
                        ? `${tx.wallet} → ${tx.toWallet ?? "Wallet"}`
                        : tx.wallet}
                    </span>
                  </div>
                </SwipeableActionRow>
              );
            })
          )}
        </div>
      </div>

      <TransactionActionSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        transaction={selectedTx}
        initialView={sheetInitialView}
      />
    </>
  );
}
