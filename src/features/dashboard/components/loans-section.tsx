"use client";

import { Calendar, ChevronDown, Clock, Plus } from "lucide-react";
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

const PRESET_MONTHS = [3, 6, 12, 24, 36];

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
    showCents,
    currencySymbol,
    addLoan,
    deleteLoan,
    payLoan,
    state,
  } = useMoney();

  const [localExpandedId, setLocalExpandedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedWallets, setSelectedWallets] = useState<
    Record<number, string>
  >({});
  const [payModes, setPayModes] = useState<Record<number, "emi" | "full">>({});

  // Long-press action sheet state (text-only, no exposed delete icons)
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

  const handleCardPointerDown = (loan: Loan, e: React.PointerEvent) => {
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

  const handleCardPointerMove = (e: React.PointerEvent) => {
    if (!startCoords.current) return;
    const dx = Math.abs(e.clientX - startCoords.current.x);
    const dy = Math.abs(e.clientY - startCoords.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const today = formatLocalYMD();

  // Add loan form state
  const [lenderName, setLenderName] = useState("");
  const [direction, setDirection] = useState<"borrowed" | "lent">("borrowed");
  const [principal, setPrincipal] = useState("");
  const [interestRate, setInterestRate] = useState("0");
  const [durationMonths, setDurationMonths] = useState("12");
  const [startDate, setStartDate] = useState(today);
  const [customEmi, setCustomEmi] = useState("");
  const [walletName, setWalletName] = useState(state.wallets[0] ?? "");
  const [note, setNote] = useState("");

  const parsedPrincipal = Number.parseFloat(principal) || 0;
  const parsedInterest = Number.parseFloat(interestRate) || 0;
  const parsedMonths = Math.max(1, Number.parseInt(durationMonths, 10) || 12);

  const autoEmi = useMemo(
    () => calculateMonthlyEmi(parsedPrincipal, parsedInterest, parsedMonths),
    [parsedPrincipal, parsedInterest, parsedMonths],
  );

  const previewDueDate = useMemo(
    () => computeNextLoanDueDate(startDate || today, parsedMonths),
    [startDate, today, parsedMonths],
  );

  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number.parseFloat(principal);
    if (!lenderName.trim() || Number.isNaN(p) || p <= 0) return;

    const months = Math.max(1, Number.parseInt(durationMonths, 10) || 12);
    const start = startDate || today;
    const finalEmi = customEmi.trim()
      ? Number.parseFloat(customEmi) || autoEmi
      : autoEmi;
    const computedDue = computeNextLoanDueDate(start, months);

    addLoan({
      lenderName: lenderName.trim(),
      direction,
      principal: p,
      remaining: p,
      interestRate: Number.parseFloat(interestRate) || 0,
      durationMonths: months,
      startDate: start,
      emiAmount: finalEmi,
      dueDate: computedDue,
      walletName: walletName || state.wallets[0] || "Cash",
      note,
    });

    setAddOpen(false);
    setLenderName("");
    setPrincipal("");
    setInterestRate("0");
    setDurationMonths("12");
    setStartDate(today);
    setCustomEmi("");
    setNote("");
  };

  const handleCustomPay = () => {
    if (!actionLoan) return;
    const amt = Number.parseFloat(customPayAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    const chosenWallet =
      selectedWallets[actionLoan.id] ?? actionLoan.walletName;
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
          {loans.length > 0 && (
            <span className="rounded-full border-2 border-[#0f172a] bg-[var(--accent-pill-bg)] px-2 py-0.5 text-xs font-black text-[var(--accent-text-dark)]">
              {loans.length}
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
        {loans.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-[#0f172a]/30 bg-[var(--accent-subtle)] px-4 py-8 text-center text-xs font-semibold uppercase text-[#0f172a]/50">
            No loans tracked. Add one above.
          </p>
        ) : (
          loans.map((loan) => {
            const accordionKey = `loan-${loan.id}`;
            const isExpanded = currentExpanded === accordionKey;
            const pct =
              loan.principal > 0
                ? Math.min(
                    100,
                    Math.round(
                      ((loan.principal - loan.remaining) / loan.principal) *
                        100,
                    ),
                  )
                : 100;
            const isOverdue = loan.remaining > 0 && loan.dueDate < today;
            const isBorrowed = loan.direction === "borrowed";
            const months = loan.durationMonths || 12;
            const start = loan.startDate || loan.dueDate;
            const payWallet = selectedWallets[loan.id] ?? loan.walletName;
            const hasEmiChoice =
              loan.emiAmount > 0 && loan.emiAmount < loan.remaining;
            const currentMode =
              payModes[loan.id] ?? (hasEmiChoice ? "emi" : "full");
            const slideAmount =
              currentMode === "emi" && hasEmiChoice
                ? loan.emiAmount
                : loan.remaining;

            return (
              <div
                key={loan.id}
                className="rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-sm transition-colors select-none"
              >
                {/* Collapsed / Header Row */}
                <button
                  type="button"
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => handleCardPointerDown(loan, e)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onClick={() => {
                    if (isLongPressTriggered.current) {
                      isLongPressTriggered.current = false;
                      return;
                    }
                    toggleItem(accordionKey);
                  }}
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-black uppercase text-[#0f172a]">
                        {loan.lenderName}
                      </p>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase whitespace-nowrap",
                          isBorrowed
                            ? "border-red-300 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/80 dark:text-red-300"
                            : "border-green-300 bg-green-50 text-green-700 dark:border-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300",
                        )}
                      >
                        {isBorrowed ? "I owe" : "Owes me"}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mt-0.5 truncate text-[11px] font-semibold",
                        isOverdue
                          ? "font-bold text-red-600 dark:text-red-400"
                          : "text-[#0f172a]/60",
                      )}
                    >
                      {loan.remaining <= 0
                        ? "Settled"
                        : `${isOverdue ? "Overdue · " : "Due "}${loan.dueDate}`}
                      {loan.note ? ` · ${loan.note}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="text-right">
                      <p
                        className={cn(
                          "text-sm font-black whitespace-nowrap",
                          isBorrowed
                            ? "text-red-600 dark:text-rose-400"
                            : "text-green-700 dark:text-emerald-400",
                        )}
                      >
                        <MaskedAmount
                          amount={loan.remaining}
                          showCents={showCents}
                          currencySymbol={currencySymbol}
                        />
                      </p>
                      <p className="text-[10px] font-bold text-[#0f172a]/50">
                        {pct}% paid
                      </p>
                    </div>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-[#0f172a]/60 transition-transform duration-200",
                        isExpanded && "rotate-180",
                      )}
                    />
                  </div>
                </button>

                {/* Expanded Drawer */}
                {isExpanded && (
                  <div className="space-y-3 border-t-2 border-[#0f172a]/15 px-3.5 pb-3.5 pt-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-[#0f172a]/70">
                        <span>
                          {months} mos · Started {start}
                          {loan.interestRate > 0
                            ? ` · ${loan.interestRate}%`
                            : ""}
                        </span>
                        <span>
                          of{" "}
                          <MaskedAmount
                            amount={loan.principal}
                            showCents={showCents}
                            currencySymbol={currencySymbol}
                          />
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full border-2 border-[#0f172a] bg-[var(--accent-soft)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {loan.remaining > 0 ? (
                      <>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-bold uppercase tracking-wide text-[#0f172a]/70">
                            {isBorrowed ? "Pay from" : "Receive in"}
                          </span>
                          <WalletSelectPopover
                            value={payWallet}
                            onChange={(wallet) =>
                              setSelectedWallets((prev) => ({
                                ...prev,
                                [loan.id]: wallet,
                              }))
                            }
                          />
                        </div>

                        {hasEmiChoice && (
                          <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-[#0f172a] bg-white p-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPayModes((prev) => ({
                                  ...prev,
                                  [loan.id]: "emi",
                                }))
                              }
                              className={cn(
                                "rounded-lg py-1.5 text-[11px] font-black uppercase transition",
                                currentMode === "emi"
                                  ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)]"
                                  : "text-[#0f172a]/70 hover:text-[#0f172a]",
                              )}
                            >
                              EMI (
                              <MaskedAmount
                                amount={loan.emiAmount}
                                showCents={showCents}
                                currencySymbol={currencySymbol}
                              />
                              )
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPayModes((prev) => ({
                                  ...prev,
                                  [loan.id]: "full",
                                }))
                              }
                              className={cn(
                                "rounded-lg py-1.5 text-[11px] font-black uppercase transition",
                                currentMode === "full"
                                  ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)]"
                                  : "text-[#0f172a]/70 hover:text-[#0f172a]",
                              )}
                            >
                              Settle All
                            </button>
                          </div>
                        )}

                        <SlideToConfirm
                          label={
                            <span>
                              Slide to {isBorrowed ? "Pay" : "Receive"}{" "}
                              <MaskedAmount
                                amount={slideAmount}
                                showCents={showCents}
                                currencySymbol={currencySymbol}
                              />
                            </span>
                          }
                          onConfirm={() => {
                            payLoan(loan.id, slideAmount, payWallet);
                            toggleItem(accordionKey);
                          }}
                        />
                      </>
                    ) : (
                      <p className="rounded-xl border-2 border-[#0f172a]/20 bg-white px-3 py-2 text-center text-xs font-black uppercase text-[var(--accent-text-dark)]">
                        Fully Settled
                      </p>
                    )}

                    <p className="text-center text-[10px] font-semibold uppercase tracking-wide text-[#0f172a]/50">
                      Hold card for custom payment or delete
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Loan Sheet */}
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
            {/* Lender Name */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="loan-lender"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Lender / Borrower name
              </label>
              <Input
                id="loan-lender"
                value={lenderName}
                onChange={(e) => setLenderName(e.target.value)}
                required
                placeholder="e.g. Abba, City Bank, Friend"
                className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
              />
            </div>

            {/* Direction */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase text-[#0f172a]/70">
                Direction
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-2xl border-2 border-[#0f172a] bg-white p-1 shadow-neo-sm">
                <button
                  type="button"
                  onClick={() => setDirection("borrowed")}
                  className={cn(
                    "rounded-xl py-2.5 text-xs font-black uppercase transition select-none",
                    direction === "borrowed"
                      ? "border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-sm"
                      : "border-2 border-transparent text-[#0f172a]/70 hover:text-[#0f172a]",
                  )}
                >
                  I Borrowed
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("lent")}
                  className={cn(
                    "rounded-xl py-2.5 text-xs font-black uppercase transition select-none",
                    direction === "lent"
                      ? "border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-sm"
                      : "border-2 border-transparent text-[#0f172a]/70 hover:text-[#0f172a]",
                  )}
                >
                  I Lent
                </button>
              </div>
            </div>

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

            {/* Principal & Interest */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="loan-principal"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Principal Amount
                </label>
                <Input
                  id="loan-principal"
                  type="text"
                  inputMode="decimal"
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  required
                  placeholder="0.00"
                  className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="loan-interest"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Interest % / yr
                </label>
                <Input
                  id="loan-interest"
                  type="text"
                  inputMode="decimal"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  placeholder="0"
                  className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
                />
              </div>
            </div>

            {/* Starting Date & Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase text-[#0f172a]/70 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Starting Date
                </span>
                <DatePicker
                  id="loan-startdate"
                  label="Loan Starting Date"
                  value={startDate}
                  onChange={setStartDate}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="loan-duration"
                  className="text-xs font-bold uppercase text-[#0f172a]/70 flex items-center gap-1"
                >
                  <Clock className="h-3 w-3" /> Duration (Months)
                </label>
                <Input
                  id="loan-duration"
                  type="number"
                  min="1"
                  max="360"
                  required
                  value={durationMonths}
                  onChange={(e) => setDurationMonths(e.target.value)}
                  placeholder="12"
                  className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
                />
              </div>
            </div>

            {/* Preset month chips */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase text-[#0f172a]/60">
                Quick term:
              </span>
              <div className="flex gap-1.5 flex-wrap">
                {PRESET_MONTHS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMonths(String(m))}
                    className={`rounded-xl border-2 border-[#0f172a] px-2.5 py-1 text-xs font-black transition ${
                      durationMonths === String(m)
                        ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)] shadow-neo-sm"
                        : "bg-white text-[#0f172a] hover:bg-[var(--accent-soft)]"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {/* Monthly EMI calculation */}
            <div className="rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black uppercase text-[var(--accent-text-dark)]">
                    Calculated Monthly EMI
                  </p>
                  <p className="text-xs text-[#0f172a]/60">
                    Next due: {previewDueDate}
                  </p>
                </div>
                <p className="text-xl font-black text-[#0f172a]">
                  {formatCurrency(autoEmi, showCents, currencySymbol)}
                  <span className="text-xs font-bold text-[#0f172a]/60">
                    /mo
                  </span>
                </p>
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <label
                  htmlFor="loan-custom-emi"
                  className="text-[11px] font-bold uppercase text-[#0f172a]/70 whitespace-nowrap"
                >
                  Custom EMI (opt):
                </label>
                <Input
                  id="loan-custom-emi"
                  type="text"
                  inputMode="decimal"
                  value={customEmi}
                  onChange={(e) => setCustomEmi(e.target.value)}
                  placeholder={String(autoEmi)}
                  className="h-8 rounded-xl border border-[#0f172a] bg-white px-2 py-1 text-xs font-semibold"
                />
              </div>
            </div>

            {/* Note */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="loan-note"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Note (optional)
              </label>
              <Input
                id="loan-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Car purchase, home renovation"
                className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
              />
            </div>

            <Button
              type="submit"
              className="btn-neo rounded-3xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-6 text-lg font-black uppercase tracking-wide shadow-neo-lg"
            >
              Save Loan
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Long-Press Loan Action Sheet (Text-only, no icons) */}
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
                  {actionLoan.direction === "borrowed" ? "I owe" : "Owes me"}
                </p>
                <SheetTitle className="text-2xl font-black uppercase text-[#0f172a]">
                  {actionLoan.lenderName}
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
                {actionLoan.remaining > 0 && (
                  <button
                    type="button"
                    onClick={() => setActionView("custom-pay")}
                    className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-white py-4 text-sm font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
                  >
                    Custom Pay
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActionView("delete-confirm")}
                  className={cn(
                    "btn-neo rounded-2xl border-2 border-[#0f172a] bg-red-50 py-4 text-sm font-black uppercase text-red-600 shadow-neo-sm hover:bg-red-100 transition",
                    actionLoan.remaining <= 0 && "col-span-2",
                  )}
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
                  ? "Custom Payment"
                  : "Record Repayment"}
              </SheetTitle>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-[#0f172a]/70">
                  {actionLoan.direction === "borrowed"
                    ? "Pay from"
                    : "Receive in"}
                </span>
                <WalletSelectPopover
                  value={
                    selectedWallets[actionLoan.id] ?? actionLoan.walletName
                  }
                  onChange={(wallet) =>
                    setSelectedWallets((prev) => ({
                      ...prev,
                      [actionLoan.id]: wallet,
                    }))
                  }
                />
              </div>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="loan-custom-pay-amount"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Amount
                </label>
                <Input
                  id="loan-custom-pay-amount"
                  type="text"
                  inputMode="decimal"
                  value={customPayAmount}
                  onChange={(e) => setCustomPayAmount(e.target.value)}
                  placeholder="0.00"
                  className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-5 text-2xl font-black shadow-neo-sm"
                />
              </div>
              <Button
                type="button"
                onClick={handleCustomPay}
                className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-5 text-base font-black uppercase shadow-neo-lg"
              >
                {actionLoan.direction === "borrowed"
                  ? "Confirm Payment"
                  : "Confirm Received"}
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
                Delete Loan?
              </SheetTitle>
              <p className="text-sm text-[#0f172a]/70">
                Delete <strong>{actionLoan.lenderName}</strong> (remaining{" "}
                <strong>
                  <MaskedAmount
                    amount={actionLoan.remaining}
                    showCents={showCents}
                    currencySymbol={currencySymbol}
                  />
                </strong>
                )? This cannot be undone.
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
