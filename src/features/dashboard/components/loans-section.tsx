"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import { WalletSelectPopover } from "@/components/ui/wallet-select-popover";
import { formatCurrency } from "@/lib/currency";
import { formatLocalYMD } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";
import {
  calculateMonthlyEmi,
  computeNextLoanDueDate,
} from "@/services/loan-service";
import type { Loan } from "@/types/money";

const PRESET_MONTHS = [3, 6, 12, 24];

type PersonGroup = {
  key: string;
  person: string;
  items: Loan[];
  borrowedTotal: number;
  lentTotal: number;
  net: number; // positive = owes me, negative = I owe
  defaultWallet: string;
};

type LoansSectionProps = {
  activeAccordionId?: string | null;
  onToggleAccordion?: (id: string) => void;
};

export function LoansSection({
  activeAccordionId,
  onToggleAccordion,
}: LoansSectionProps) {
  const {
    loans,
    people,
    showCents,
    currencySymbol,
    addLoan,
    deleteLoan,
    payLoan,
    settlePersonLoans,
    state,
  } = useMoney();

  const [localExpandedId, setLocalExpandedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedWallets, setSelectedWallets] = useState<
    Record<string, string>
  >({});

  // Long-press action sheet for an individual loan item
  const [actionLoan, setActionLoan] = useState<Loan | null>(null);
  const [actionView, setActionView] = useState<
    "menu" | "custom-pay" | "delete-confirm"
  >("menu");
  const [customPayAmount, setCustomPayAmount] = useState("");

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startCoords = useRef<{ x: number; y: number } | null>(null);
  const isLongPressTriggered = useRef(false);

  const currentExpanded =
    onToggleAccordion !== undefined ? activeAccordionId : localExpandedId;
  const toggleItem = (key: string) => {
    if (onToggleAccordion) {
      onToggleAccordion(key);
    } else {
      setLocalExpandedId((prev) => (prev === key ? null : key));
    }
  };

  const clearLongPress = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startCoords.current = null;
  };

  const handleItemPointerDown = (loan: Loan, e: React.PointerEvent) => {
    isLongPressTriggered.current = false;
    startCoords.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    timerRef.current = setTimeout(() => {
      isLongPressTriggered.current = true;
      setActionLoan(loan);
      setActionView("menu");
      setCustomPayAmount(
        loan.emiAmount > 0 && loan.remaining >= loan.emiAmount
          ? String(loan.emiAmount)
          : String(loan.remaining),
      );
      clearLongPress();
    }, 450);
  };

  const handleItemPointerMove = (e: React.PointerEvent) => {
    if (!startCoords.current) return;
    const dx = Math.abs(e.clientX - startCoords.current.x);
    const dy = Math.abs(e.clientY - startCoords.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const today = formatLocalYMD();

  // Group active loans by person (Khata)
  const personGroups = useMemo<PersonGroup[]>(() => {
    const map = new Map<string, PersonGroup>();
    for (const loan of loans) {
      if (loan.remaining <= 0) continue;
      const key = loan.lenderName.trim().toLowerCase();
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          person: loan.lenderName.trim(),
          items: [],
          borrowedTotal: 0,
          lentTotal: 0,
          net: 0,
          defaultWallet: loan.walletName || state.wallets[0] || "Cash",
        };
        map.set(key, group);
      }
      group.items.push(loan);
      if (loan.direction === "borrowed") {
        group.borrowedTotal += loan.remaining;
      } else {
        group.lentTotal += loan.remaining;
      }
      group.net = group.lentTotal - group.borrowedTotal;
    }
    return Array.from(map.values());
  }, [loans, state.wallets]);

  // Add Loan / IOU form state (simple by default, optional EMI toggle)
  const [lenderName, setLenderName] = useState("");
  const [direction, setDirection] = useState<"borrowed" | "lent">("borrowed");
  const [principal, setPrincipal] = useState("");
  const [showEmi, setShowEmi] = useState(false);
  const [interestRate, setInterestRate] = useState("0");
  const [durationMonths, setDurationMonths] = useState("1");
  const [startDate, setStartDate] = useState(today);
  const [walletName, setWalletName] = useState(state.wallets[0] ?? "");
  const [note, setNote] = useState("");

  const parsedPrincipal = Number.parseFloat(principal) || 0;
  const parsedInterest = showEmi ? Number.parseFloat(interestRate) || 0 : 0;
  const parsedMonths = showEmi
    ? Math.max(1, Number.parseInt(durationMonths, 10) || 1)
    : 1;

  const autoEmi = useMemo(
    () => calculateMonthlyEmi(parsedPrincipal, parsedInterest, parsedMonths),
    [parsedPrincipal, parsedInterest, parsedMonths],
  );

  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number.parseFloat(principal);
    if (!lenderName.trim() || Number.isNaN(p) || p <= 0) return;

    const start = startDate || today;
    const computedDue = showEmi
      ? computeNextLoanDueDate(start, parsedMonths)
      : start;

    addLoan({
      lenderName: lenderName.trim(),
      direction,
      principal: p,
      remaining: p,
      interestRate: parsedInterest,
      durationMonths: parsedMonths,
      startDate: start,
      emiAmount: showEmi ? autoEmi : p,
      dueDate: computedDue,
      walletName: walletName || state.wallets[0] || "Cash",
      note,
    });

    setAddOpen(false);
    setLenderName("");
    setPrincipal("");
    setShowEmi(false);
    setInterestRate("0");
    setDurationMonths("1");
    setStartDate(today);
    setNote("");
  };

  const handleCustomPay = () => {
    if (!actionLoan) return;
    const amt = Number.parseFloat(customPayAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    const key = actionLoan.lenderName.trim().toLowerCase();
    const chosenWallet = selectedWallets[key] ?? actionLoan.walletName;
    payLoan(actionLoan.id, amt, chosenWallet);
    setActionLoan(null);
  };

  return (
    <div className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-4 sm:p-6 shadow-neo">
      <div className="mb-4 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight text-[#0f172a]">
            Loans, IOUs & EMIs
          </h2>
          {personGroups.length > 0 && (
            <span className="rounded-full border-2 border-[#0f172a] bg-[var(--accent-pill-bg)] px-2 py-0.5 text-xs font-black text-[var(--accent-text-dark)]">
              {personGroups.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="btn-neo flex items-center gap-1 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] px-3 py-1.5 text-xs font-black uppercase shadow-neo-sm hover:opacity-90 active:scale-95 transition"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>

      <div className="space-y-2.5">
        {personGroups.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-[#0f172a]/30 bg-[var(--accent-subtle)] px-4 py-6 text-center text-xs font-semibold uppercase text-[#0f172a]/50">
            All clear — no active loans or IOUs.
          </p>
        ) : (
          personGroups.map((group) => {
            const accordionKey = `khata-${group.key}`;
            const isExpanded = currentExpanded === accordionKey;
            const payWallet = selectedWallets[group.key] ?? group.defaultWallet;
            const netBorrowed = group.net < 0;
            const settleDirection: "borrowed" | "lent" = netBorrowed
              ? "borrowed"
              : "lent";
            const settleAmount =
              group.net === 0 ? group.borrowedTotal : Math.abs(group.net);

            return (
              <div
                key={group.key}
                className="rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-sm transition-colors select-none"
              >
                {/* Collapsed Person Summary Row */}
                <button
                  type="button"
                  onClick={() => toggleItem(accordionKey)}
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-black uppercase text-[#0f172a]">
                        {group.person}
                      </p>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase whitespace-nowrap",
                          netBorrowed
                            ? "border-red-300 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/80 dark:text-red-300"
                            : "border-green-300 bg-green-50 text-green-700 dark:border-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300",
                        )}
                      >
                        {group.net === 0
                          ? "Even"
                          : netBorrowed
                            ? "I owe"
                            : "Owes me"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#0f172a]/60">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "item" : "items"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <p
                      className={cn(
                        "text-sm font-black whitespace-nowrap",
                        netBorrowed
                          ? "text-red-600 dark:text-rose-400"
                          : "text-green-700 dark:text-emerald-400",
                      )}
                    >
                      <MaskedAmount
                        amount={Math.abs(group.net)}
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

                {/* Expanded Khata Drawer */}
                {isExpanded && (
                  <div className="space-y-3 border-t-2 border-[#0f172a]/15 px-3.5 pb-3.5 pt-3">
                    {/* Itemized Breakdown (hold any item for custom pay or delete) */}
                    <div className="space-y-2">
                      {group.items.map((loan) => {
                        const isEmi = loan.durationMonths > 1;
                        const pct =
                          loan.principal > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  ((loan.principal - loan.remaining) /
                                    loan.principal) *
                                    100,
                                ),
                              )
                            : 100;

                        return (
                          // biome-ignore lint/a11y/noStaticElementInteractions: Long-press for custom pay or delete
                          <div
                            key={loan.id}
                            onPointerDown={(e) =>
                              handleItemPointerDown(loan, e)
                            }
                            onPointerMove={handleItemPointerMove}
                            onPointerUp={clearLongPress}
                            onPointerLeave={clearLongPress}
                            onPointerCancel={clearLongPress}
                            onContextMenu={(e) => e.preventDefault()}
                            className="rounded-xl border-2 border-[#0f172a]/25 bg-white px-3 py-2.5 cursor-pointer transition active:scale-[0.99]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-black text-[#0f172a]">
                                  {loan.note ||
                                    (loan.direction === "borrowed"
                                      ? "Borrowed"
                                      : "Lent")}
                                </p>
                                <p className="text-[10px] font-semibold text-[#0f172a]/60">
                                  {loan.startDate}
                                  {isEmi
                                    ? ` · ${loan.durationMonths}m · ${pct}% paid`
                                    : ""}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "text-xs font-black whitespace-nowrap",
                                  loan.direction === "borrowed"
                                    ? "text-red-600 dark:text-rose-400"
                                    : "text-green-700 dark:text-emerald-400",
                                )}
                              >
                                <MaskedAmount
                                  amount={loan.remaining}
                                  showCents={showCents}
                                  currencySymbol={currencySymbol}
                                />
                              </span>
                            </div>
                            {isEmi && (
                              <div className="mt-2 h-2 overflow-hidden rounded-full border border-[#0f172a]/40 bg-[var(--accent-soft)]">
                                <div
                                  className="h-full rounded-full bg-[var(--accent-primary)]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {settleAmount > 0 && (
                      <>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-bold uppercase tracking-wide text-[#0f172a]/70">
                            {netBorrowed ? "Pay from" : "Receive in"}
                          </span>
                          <WalletSelectPopover
                            value={payWallet}
                            onChange={(wallet) =>
                              setSelectedWallets((prev) => ({
                                ...prev,
                                [group.key]: wallet,
                              }))
                            }
                          />
                        </div>

                        <SlideToConfirm
                          label={
                            <span>
                              Slide to {netBorrowed ? "Pay" : "Receive"}{" "}
                              <MaskedAmount
                                amount={settleAmount}
                                showCents={showCents}
                                currencySymbol={currencySymbol}
                              />
                            </span>
                          }
                          onConfirm={() => {
                            settlePersonLoans(
                              group.person,
                              settleDirection,
                              settleAmount,
                              payWallet,
                            );
                            toggleItem(accordionKey);
                          }}
                        />
                      </>
                    )}

                    <p className="text-center text-[10px] font-semibold uppercase tracking-wide text-[#0f172a]/50">
                      Hold an item for partial pay or delete
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Loan / IOU Sheet (Minimal text, EMI optional) */}
      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[90vh] rounded-t-[48px] border-4 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-lg flex flex-col overflow-y-auto"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="text-3xl font-black text-[#0f172a]">
              Add Loan / IOU
            </SheetTitle>
          </SheetHeader>
          <form
            onSubmit={handleAddLoan}
            className="mt-5 flex flex-col gap-4 pb-6"
          >
            {/* Direction */}
            <div className="grid grid-cols-2 gap-1 rounded-2xl border-2 border-[#0f172a] bg-white p-1 shadow-neo-sm">
              <button
                type="button"
                onClick={() => setDirection("borrowed")}
                className={cn(
                  "rounded-xl py-2.5 text-xs font-black uppercase transition select-none",
                  direction === "borrowed"
                    ? "border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-sm"
                    : "border-2 border-transparent text-[#0f172a]/70",
                )}
              >
                I Owe
              </button>
              <button
                type="button"
                onClick={() => setDirection("lent")}
                className={cn(
                  "rounded-xl py-2.5 text-xs font-black uppercase transition select-none",
                  direction === "lent"
                    ? "border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-sm"
                    : "border-2 border-transparent text-[#0f172a]/70",
                )}
              >
                Owes Me
              </button>
            </div>

            {/* Person */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="loan-lender"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Person
              </label>
              <Input
                id="loan-lender"
                value={lenderName}
                onChange={(e) => setLenderName(e.target.value)}
                required
                placeholder="e.g. Rimi, Mother"
                className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
              />
              {people.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {people.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setLenderName(p)}
                      className={cn(
                        "rounded-full border-2 border-[#0f172a] px-3 py-1 text-xs font-black uppercase transition",
                        lenderName === p
                          ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                          : "bg-white text-[#0f172a]",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Amount */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="loan-principal"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Amount
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowEmi((v) => !v);
                    if (!showEmi && durationMonths === "1") {
                      setDurationMonths("6");
                    }
                  }}
                  className={cn(
                    "rounded-full border-2 border-[#0f172a] px-2.5 py-0.5 text-[10px] font-black uppercase transition",
                    showEmi
                      ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)]"
                      : "bg-white text-[#0f172a]",
                  )}
                >
                  Monthly EMI
                </button>
              </div>
              <Input
                id="loan-principal"
                type="text"
                inputMode="decimal"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                required
                placeholder="0.00"
                className="rounded-3xl border-2 border-[#0f172a] bg-white px-4 py-5 text-3xl font-black shadow-neo-sm"
              />
            </div>

            {/* Optional EMI Details */}
            {showEmi && (
              <div className="space-y-3 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="loan-duration"
                      className="text-[10px] font-black uppercase text-[var(--accent-text-dark)]"
                    >
                      Months
                    </label>
                    <Input
                      id="loan-duration"
                      type="number"
                      min="1"
                      max="360"
                      value={durationMonths}
                      onChange={(e) => setDurationMonths(e.target.value)}
                      className="rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 font-black"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="loan-interest"
                      className="text-[10px] font-black uppercase text-[var(--accent-text-dark)]"
                    >
                      Interest %
                    </label>
                    <Input
                      id="loan-interest"
                      type="text"
                      inputMode="decimal"
                      value={interestRate}
                      onChange={(e) => setInterestRate(e.target.value)}
                      placeholder="0"
                      className="rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 font-black"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex gap-1.5">
                    {PRESET_MONTHS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDurationMonths(String(m))}
                        className={cn(
                          "rounded-lg border-2 border-[#0f172a] px-2 py-0.5 text-[11px] font-black",
                          durationMonths === String(m)
                            ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                            : "bg-white text-[#0f172a]",
                        )}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-black text-[#0f172a]">
                    EMI: {formatCurrency(autoEmi, showCents, currencySymbol)}/mo
                  </span>
                </div>
                <DatePicker
                  id="loan-startdate"
                  label="Start Date"
                  value={startDate}
                  onChange={setStartDate}
                />
              </div>
            )}

            {/* Wallet */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="loan-wallet"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Wallet
              </label>
              <Select
                id="loan-wallet"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                className="h-12"
              >
                {state.wallets.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </Select>
            </div>

            {/* Note */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="loan-note"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Note
              </label>
              <Input
                id="loan-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional"
                className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
              />
            </div>

            <Button
              type="submit"
              className="btn-neo rounded-3xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-6 text-lg font-black uppercase tracking-wide shadow-neo-lg"
            >
              Save
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Long-Press Item Action Sheet (Text-only, no icons) */}
      <Sheet
        open={Boolean(actionLoan)}
        onOpenChange={(open) => {
          if (!open) setActionLoan(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="rounded-t-[40px] border-4 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-lg flex flex-col"
        >
          {actionLoan && actionView === "menu" && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <SheetHeader className="text-left">
                <p className="text-[11px] font-bold uppercase text-[#0f172a]/60">
                  {actionLoan.direction === "borrowed" ? "I owe" : "Owes me"} ·{" "}
                  {actionLoan.lenderName}
                </p>
                <SheetTitle className="text-2xl font-black text-[#0f172a]">
                  {actionLoan.note || actionLoan.lenderName}
                </SheetTitle>
              </SheetHeader>

              <div className="rounded-2xl border-2 border-[#0f172a] bg-white p-4 shadow-neo-sm">
                <p className="text-xs font-bold uppercase text-[#0f172a]/60">
                  Remaining
                </p>
                <p className="mt-1 text-2xl font-black text-[#0f172a]">
                  <MaskedAmount
                    amount={actionLoan.remaining}
                    showCents={showCents}
                    currencySymbol={currencySymbol}
                  />
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActionView("custom-pay")}
                  className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-white py-4 text-sm font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
                >
                  Partial Pay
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

          {actionLoan && actionView === "custom-pay" && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <button
                type="button"
                onClick={() => setActionView("menu")}
                className="self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
              >
                ← Back
              </button>
              <SheetTitle className="text-2xl font-black text-[#0f172a]">
                {actionLoan.direction === "borrowed"
                  ? "Partial Payment"
                  : "Partial Received"}
              </SheetTitle>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-[#0f172a]/70">
                  {actionLoan.direction === "borrowed"
                    ? "Pay from"
                    : "Receive in"}
                </span>
                <WalletSelectPopover
                  value={
                    selectedWallets[
                      actionLoan.lenderName.trim().toLowerCase()
                    ] ?? actionLoan.walletName
                  }
                  onChange={(wallet) =>
                    setSelectedWallets((prev) => ({
                      ...prev,
                      [actionLoan.lenderName.trim().toLowerCase()]: wallet,
                    }))
                  }
                />
              </div>
              <Input
                type="text"
                inputMode="decimal"
                value={customPayAmount}
                onChange={(e) => setCustomPayAmount(e.target.value)}
                placeholder="0.00"
                className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-5 text-2xl font-black shadow-neo-sm"
              />
              <Button
                type="button"
                onClick={handleCustomPay}
                className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-5 text-base font-black uppercase shadow-neo-lg"
              >
                Confirm
              </Button>
            </div>
          )}

          {actionLoan && actionView === "delete-confirm" && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <button
                type="button"
                onClick={() => setActionView("menu")}
                className="self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
              >
                ← Back
              </button>
              <SheetTitle className="text-2xl font-black text-[#0f172a]">
                Delete Item?
              </SheetTitle>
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
                    deleteLoan(actionLoan.id);
                    setActionLoan(null);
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
    </div>
  );
}
