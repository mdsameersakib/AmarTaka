"use client";

import { ArrowDownRight, ArrowLeftRight, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { SwipeableActionRow } from "@/components/ui/swipeable-action-row";
import { TransactionActionSheet } from "@/features/transactions/components/transaction-action-sheet";
import { formatDisplayDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/types/money";

type TransactionItemProps = {
  transaction: Transaction;
  isSwipeOpen?: boolean;
  onSwipeOpenChange?: (open: boolean) => void;
};

export function TransactionItem({
  transaction,
  isSwipeOpen = false,
  onSwipeOpenChange,
}: TransactionItemProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetInitialView, setSheetInitialView] = useState<
    "menu" | "edit" | "delete-confirm"
  >("menu");
  const [localSwipeOpen, setLocalSwipeOpen] = useState(false);

  const isIncome = transaction.type === "income";
  const isTransfer = transaction.type === "transfer";

  const swipeOpen = onSwipeOpenChange ? isSwipeOpen : localSwipeOpen;
  const setSwipeOpen = onSwipeOpenChange ?? setLocalSwipeOpen;

  const openSheet = (view: "menu" | "edit" | "delete-confirm") => {
    setSheetInitialView(view);
    setSheetOpen(true);
  };

  return (
    <>
      <SwipeableActionRow
        isOpen={swipeOpen}
        onOpenChange={setSwipeOpen}
        onEdit={() => openSheet("edit")}
        onDelete={() => openSheet("delete-confirm")}
        onLongPress={() => openSheet("menu")}
        frontClassName={cn(
          "px-3.5 py-3 sm:px-4",
          isIncome && "bg-[#dcfce7]",
          !isIncome && !isTransfer && "bg-[#fee2e2]",
          isTransfer && "bg-[#f0f9ff]",
        )}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <div
              className={cn(
                "rounded-full p-1 border-2 border-[#0f172a] flex-shrink-0",
                isIncome &&
                  "bg-green-100 dark:bg-emerald-950 dark:border-emerald-800",
                !isIncome &&
                  !isTransfer &&
                  "bg-red-100 dark:bg-rose-950 dark:border-rose-800",
                isTransfer && "bg-blue-100 dark:bg-sky-950 dark:border-sky-800",
              )}
            >
              {isTransfer ? (
                <ArrowLeftRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-blue-600 dark:text-sky-400" />
              ) : isIncome ? (
                <ArrowDownRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-green-600 dark:text-emerald-400" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-red-500 dark:text-rose-400" />
              )}
            </div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0f172a] truncate">
              {transaction.note
                ? `${transaction.category} - ${transaction.note}`
                : transaction.category}
            </p>
          </div>
          <div
            className={cn(
              "text-xs sm:text-sm font-black whitespace-nowrap flex-shrink-0",
              isIncome && "text-green-700 dark:text-emerald-400",
              !isIncome && !isTransfer && "text-red-600 dark:text-rose-400",
              isTransfer && "text-blue-700 dark:text-sky-400",
            )}
          >
            <MaskedAmount
              amount={transaction.amount}
              prefix={isIncome ? "+" : isTransfer ? "⇄ " : "-"}
            />
          </div>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-[#0f172a]/70 pl-7 sm:pl-9">
          <span>{formatDisplayDate(transaction.date)}</span>
          <span className="truncate max-w-[140px] sm:max-w-[200px] text-right">
            {isTransfer
              ? `${transaction.wallet} → ${transaction.toWallet ?? "Wallet"}`
              : transaction.wallet}
          </span>
        </div>
      </SwipeableActionRow>

      <TransactionActionSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        transaction={transaction}
        initialView={sheetInitialView}
      />
    </>
  );
}
