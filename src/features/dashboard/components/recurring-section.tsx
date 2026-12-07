"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import { WalletSelectPopover } from "@/components/ui/wallet-select-popover";
import { formatLocalYMD } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";

type RecurringSectionProps = {
  activeAccordionId?: string | null;
  onToggleAccordion?: (id: string) => void;
};

export function RecurringSection({
  activeAccordionId,
  onToggleAccordion,
}: RecurringSectionProps) {
  const { recurring, showCents, currencySymbol, payRecurring } = useMoney();
  const [localExpandedId, setLocalExpandedId] = useState<string | null>(null);
  const [selectedWallets, setSelectedWallets] = useState<
    Record<number, string>
  >({});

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

  const monthlyFixedSpendings = useMemo(() => {
    return recurring.reduce((sum, item) => {
      if (item.type !== "expense") return sum;
      if (item.frequency === "monthly") return sum + item.amount;
      if (item.frequency === "weekly") return sum + item.amount * (52 / 12);
      if (item.frequency === "yearly") return sum + item.amount / 12;
      return sum + item.amount;
    }, 0);
  }, [recurring]);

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
        <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#0f172a]">
          Recurring Bills
        </h2>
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
        {recurring.map((item) => {
          const accordionKey = `recurring-${item.id}`;
          const isExpanded = currentExpanded === accordionKey;
          const isDue = item.nextDueDate <= today;
          const payWallet = selectedWallets[item.id] ?? item.walletName;

          return (
            <div
              key={item.id}
              className="rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-sm transition-colors"
            >
              <button
                type="button"
                onClick={() => toggleItem(accordionKey)}
                aria-expanded={isExpanded}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black uppercase text-[var(--accent-text-dark)]">
                    {item.name}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-md border border-[#0f172a]/20 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0f172a]/70">
                      {item.category}
                    </span>
                    <span
                      className={cn(
                        isDue
                          ? "font-bold text-red-600 dark:text-red-400"
                          : "text-[#0f172a]/60",
                      )}
                    >
                      {isDue ? "Due now" : `Due ${item.nextDueDate}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <p className="text-sm font-black text-[#0f172a] whitespace-nowrap">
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
                        Slide to {item.type === "income" ? "Receive" : "Pay"}{" "}
                        <MaskedAmount
                          amount={item.amount}
                          showCents={showCents}
                          currencySymbol={currencySymbol}
                        />
                      </span>
                    }
                    onConfirm={() => {
                      payRecurring(item.id, payWallet);
                      toggleItem(accordionKey);
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
