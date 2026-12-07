"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import { WalletSelectPopover } from "@/components/ui/wallet-select-popover";
import { formatLocalYMD } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";
import { isRecurringPaidThisCycle } from "@/services/recurring-service";

type RecurringSectionProps = {
  activeAccordionId?: string | null;
  onToggleAccordion?: (id: string) => void;
};

export function RecurringSection({
  activeAccordionId,
  onToggleAccordion,
}: RecurringSectionProps) {
  const {
    recurring,
    showCents,
    currencySymbol,
    payRecurring,
    undoPayRecurring,
  } = useMoney();
  const [localExpandedId, setLocalExpandedId] = useState<string | null>(null);
  const [selectedWallets, setSelectedWallets] = useState<
    Record<number, string>
  >({});
  const [payAgainIds, setPayAgainIds] = useState<Record<number, boolean>>({});

  const currentExpanded =
    onToggleAccordion !== undefined ? activeAccordionId : localExpandedId;
  const toggleItem = (key: string) => {
    if (onToggleAccordion) {
      onToggleAccordion(key);
    } else {
      setLocalExpandedId((prev) => (prev === key ? null : key));
    }
  };

  const today = formatLocalYMD();

  const { sortedRecurring, paidCount, monthlyFixedSpendings } = useMemo(() => {
    let paid = 0;
    let fixed = 0;
    const unpaidItems: typeof recurring = [];
    const paidItems: typeof recurring = [];

    for (const item of recurring) {
      if (item.type === "expense") {
        if (item.frequency === "monthly") fixed += item.amount;
        else if (item.frequency === "weekly") fixed += item.amount * (52 / 12);
        else if (item.frequency === "yearly") fixed += item.amount / 12;
        else fixed += item.amount;
      }
      if (isRecurringPaidThisCycle(item, today)) {
        paid += 1;
        paidItems.push(item);
      } else {
        unpaidItems.push(item);
      }
    }

    return {
      sortedRecurring: [...unpaidItems, ...paidItems],
      paidCount: paid,
      monthlyFixedSpendings: fixed,
    };
  }, [recurring, today]);

  if (recurring.length === 0) {
    return (
      <div>
        <h2 className="mb-3 text-base sm:text-lg font-black uppercase tracking-tight text-[#0f172a]">
          Recurring Bills
        </h2>
        <p className="rounded-2xl border-2 border-dashed border-[#0f172a]/30 bg-[#fefce8] px-4 py-6 text-center text-xs font-semibold uppercase text-[#0f172a]/50">
          No recurring payments. Add them in Settings.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#0f172a]">
            Recurring Bills
          </h2>
          <span className="rounded-full border-2 border-[#0f172a] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-black uppercase text-[var(--accent-text-dark)]">
            {paidCount}/{recurring.length} Paid
          </span>
        </div>
        {monthlyFixedSpendings > 0 && (
          <div className="flex items-center gap-1.5 rounded-full border-2 border-[#0f172a] bg-[var(--accent-pill-bg)] px-3 py-1 shadow-neo-sm">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-text-dark)]">
              Fixed:
            </span>
            <span className="text-xs font-black text-[var(--accent-text-dark)]">
              <MaskedAmount
                amount={monthlyFixedSpendings}
                showCents={showCents}
                currencySymbol={currencySymbol}
              />
              <span className="text-[10px] opacity-75">/mo</span>
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {sortedRecurring.map((item) => {
          const accordionKey = `recurring-${item.id}`;
          const isExpanded = currentExpanded === accordionKey;
          const isPaid = isRecurringPaidThisCycle(item, today);
          const isDue = !isPaid && item.nextDueDate <= today;
          const payWallet = selectedWallets[item.id] ?? item.walletName;
          const allowPayAgain = Boolean(payAgainIds[item.id]);

          return (
            <div
              key={item.id}
              className={cn(
                "rounded-2xl border-2 border-[#0f172a] shadow-neo-sm transition-colors",
                isPaid
                  ? "bg-white/80 dark:bg-white/[0.03] opacity-85"
                  : "bg-[var(--accent-subtle)]",
              )}
            >
              <button
                type="button"
                onClick={() => {
                  if (isExpanded) {
                    setPayAgainIds((prev) => ({ ...prev, [item.id]: false }));
                  }
                  toggleItem(accordionKey);
                }}
                aria-expanded={isExpanded}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p
                      className={cn(
                        "truncate text-sm font-black uppercase",
                        isPaid
                          ? "text-[#0f172a]/70 line-through decoration-2"
                          : "text-[var(--accent-text-dark)]",
                      )}
                    >
                      {item.name}
                    </p>
                    {isPaid && (
                      <span className="flex-shrink-0 rounded-full border border-[#0f172a]/40 bg-[var(--accent-pill-bg)] px-2 py-0.5 text-[9px] font-black uppercase text-[var(--accent-text-dark)]">
                        Paid
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-md border border-[#0f172a]/20 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0f172a]/70">
                      {item.category}
                    </span>
                    <span
                      className={cn(
                        isPaid
                          ? "text-[var(--accent-text-dark)]"
                          : isDue
                            ? "font-bold text-red-600 dark:text-red-400"
                            : "text-[#0f172a]/60",
                      )}
                    >
                      {isPaid
                        ? `Paid ${item.lastPaidDate}`
                        : isDue
                          ? "Due now"
                          : `Due ${item.nextDueDate}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <p
                    className={cn(
                      "text-sm font-black whitespace-nowrap",
                      isPaid ? "text-[#0f172a]/60" : "text-[#0f172a]",
                    )}
                  >
                    <MaskedAmount
                      amount={item.amount}
                      showCents={showCents}
                      currencySymbol={currencySymbol}
                    />
                  </p>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-[#0f172a]/60 transition-transform duration-200",
                      isExpanded && "rotate-180",
                    )}
                  />
                </div>
              </button>

              {isExpanded && (
                <div className="space-y-3 border-t-2 border-[#0f172a]/15 px-3.5 pb-3.5 pt-3">
                  {isPaid && !allowPayAgain ? (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-[#0f172a]/70">
                        Paid on{" "}
                        <span className="text-[#0f172a]">
                          {item.lastPaidDate}
                        </span>{" "}
                        · Next due{" "}
                        <span className="text-[#0f172a]">
                          {item.nextDueDate}
                        </span>
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            undoPayRecurring(item.id);
                            toggleItem(accordionKey);
                          }}
                          className="btn-neo rounded-xl border-2 border-[#0f172a] bg-red-50 py-2 text-xs font-black uppercase text-red-600 shadow-neo-sm hover:bg-red-100 transition"
                        >
                          Undo Paid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPayAgainIds((prev) => ({
                              ...prev,
                              [item.id]: true,
                            }))
                          }
                          className="btn-neo rounded-xl border-2 border-[#0f172a] bg-white py-2 text-xs font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
                        >
                          Pay Again
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase tracking-wide text-[#0f172a]/70">
                          {item.type === "income" ? "Receive in" : "Pay from"}
                        </span>
                        <WalletSelectPopover
                          value={payWallet}
                          onChange={(wallet) =>
                            setSelectedWallets((prev) => ({
                              ...prev,
                              [item.id]: wallet,
                            }))
                          }
                        />
                      </div>

                      <SlideToConfirm
                        label={
                          <span>
                            Slide to{" "}
                            {item.type === "income" ? "Receive" : "Pay"}{" "}
                            <MaskedAmount
                              amount={item.amount}
                              showCents={showCents}
                              currencySymbol={currencySymbol}
                            />
                          </span>
                        }
                        onConfirm={() => {
                          payRecurring(item.id, payWallet);
                          setPayAgainIds((prev) => ({
                            ...prev,
                            [item.id]: false,
                          }));
                          toggleItem(accordionKey);
                        }}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
