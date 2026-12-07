"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";
import type {
  BillSplitInput,
  TransactionInput,
  TransactionType,
} from "@/types/money";

type AddTransactionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formType: TransactionType;
  formData: TransactionInput;
  setFormData: (data: TransactionInput) => void;
  wallets: string[];
  categories: string[];
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onBillSplitSubmit?: (input: BillSplitInput) => void;
};

export function AddTransactionSheet({
  open,
  onOpenChange,
  formType,
  formData,
  setFormData,
  wallets,
  categories,
  onSubmit,
  onBillSplitSubmit,
}: AddTransactionSheetProps) {
  const { people, showCents, currencySymbol } = useMoney();

  const [amountStr, setAmountStr] = useState(
    formData.amount === 0 ? "" : String(formData.amount),
  );

  // Cash Change Helper (Expense only, collapsed by default)
  const [showChange, setShowChange] = useState(false);
  const [paidStr, setPaidStr] = useState("");
  const [changeStr, setChangeStr] = useState("");

  // Bill Split (Expense only, collapsed by default)
  const [showSplit, setShowSplit] = useState(false);
  const [splitPeople, setSplitPeople] = useState<string[]>([]);
  const [newPersonName, setNewPersonName] = useState("");

  useEffect(() => {
    if (open) {
      setAmountStr(formData.amount === 0 ? "" : String(formData.amount));
      setShowChange(false);
      setPaidStr("");
      setChangeStr("");
      setShowSplit(false);
      setSplitPeople([]);
      setNewPersonName("");
    }
  }, [formData.amount, open]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (/^[0-9]*\.?[0-9]*$/.test(val)) {
      setAmountStr(val);
      const num = Number.parseFloat(val);
      setFormData({
        ...formData,
        amount: Number.isNaN(num) ? 0 : num,
      });
    }
  };

  const applyChangeCalc = (nextPaid: string, nextChange: string) => {
    setPaidStr(nextPaid);
    setChangeStr(nextChange);
    const paid = Number.parseFloat(nextPaid) || 0;
    const change = Number.parseFloat(nextChange) || 0;
    if (paid > 0) {
      const net = Math.max(0, Number((paid - change).toFixed(2)));
      setAmountStr(String(net));
      setFormData({ ...formData, amount: net });
    }
  };

  const addSplitPerson = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (!splitPeople.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
      setSplitPeople((prev) => [...prev, trimmed]);
    }
    setNewPersonName("");
  };

  const removeSplitPerson = (name: string) => {
    setSplitPeople((prev) => prev.filter((p) => p !== name));
  };

  const isPassThrough = formType === "pass_through";
  const isExpense = formType === "expense";
  const totalAmt = Number(formData.amount) || 0;
  const splitCount = splitPeople.length + 1;
  const perPersonShare =
    showSplit && splitPeople.length > 0 && totalAmt > 0
      ? Number((totalAmt / splitCount).toFixed(2))
      : totalAmt;

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (
      isExpense &&
      showSplit &&
      splitPeople.length > 0 &&
      onBillSplitSubmit &&
      totalAmt > 0
    ) {
      e.preventDefault();
      const each = Number((totalAmt / splitCount).toFixed(2));
      const othersSum = Number((each * splitPeople.length).toFixed(2));
      const myShare = Math.max(0, Number((totalAmt - othersSum).toFixed(2)));
      onBillSplitSubmit({
        totalAmount: totalAmt,
        myShare,
        wallet: formData.wallet,
        category: formData.category || "Food",
        date: formData.date,
        note: formData.note,
        splits: splitPeople.map((person) => ({ person, amount: each })),
      });
      return;
    }
    onSubmit(e);
  };

  const heading = isPassThrough
    ? "Held Money"
    : formType === "income"
      ? "Income"
      : "Spend";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[90vh] rounded-t-[48px] border-4 border-[#0f172a] bg-[#fefce8] shadow-neo-lg flex flex-col overflow-y-auto"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="text-3xl font-black tracking-tight text-[#0f172a]">
            {heading}
          </SheetTitle>
        </SheetHeader>

        <form
          onSubmit={handleFormSubmit}
          className="mt-5 flex flex-col gap-4 pb-6"
        >
          {/* Pass-Through Direction */}
          {isPassThrough && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-[#0f172a] bg-white p-1 shadow-neo-sm">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, direction: "in" })}
                className={cn(
                  "rounded-xl py-2.5 text-xs font-black uppercase transition",
                  (formData.direction ?? "in") === "in"
                    ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                    : "text-[#0f172a]/70",
                )}
              >
                Received (+)
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, direction: "out" })}
                className={cn(
                  "rounded-xl py-2.5 text-xs font-black uppercase transition",
                  formData.direction === "out"
                    ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                    : "text-[#0f172a]/70",
                )}
              >
                Paid Out (-)
              </button>
            </div>
          )}

          {/* Amount */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tx-amount"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Amount
              </label>
              {isExpense && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowChange((v) => !v)}
                    className={cn(
                      "rounded-full border-2 border-[#0f172a] px-2.5 py-0.5 text-[10px] font-black uppercase transition",
                      showChange
                        ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)]"
                        : "bg-white text-[#0f172a]",
                    )}
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSplit((v) => !v)}
                    className={cn(
                      "rounded-full border-2 border-[#0f172a] px-2.5 py-0.5 text-[10px] font-black uppercase transition",
                      showSplit
                        ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)]"
                        : "bg-white text-[#0f172a]",
                    )}
                  >
                    Split
                  </button>
                </div>
              )}
            </div>
            <Input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              value={amountStr}
              onChange={handleAmountChange}
              placeholder="0.00"
              className="rounded-3xl border-2 border-[#0f172a] bg-white px-4 py-6 text-3xl font-black shadow-neo-sm"
            />
          </div>

          {/* Optional Cash Change Helper */}
          {isExpense && showChange && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] p-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="tx-paid"
                  className="text-[10px] font-black uppercase text-[var(--accent-text-dark)]"
                >
                  Paid
                </label>
                <Input
                  id="tx-paid"
                  type="text"
                  inputMode="decimal"
                  value={paidStr}
                  onChange={(e) => applyChangeCalc(e.target.value, changeStr)}
                  placeholder="100"
                  className="rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 font-black"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="tx-change"
                  className="text-[10px] font-black uppercase text-[var(--accent-text-dark)]"
                >
                  Change Back
                </label>
                <Input
                  id="tx-change"
                  type="text"
                  inputMode="decimal"
                  value={changeStr}
                  onChange={(e) => applyChangeCalc(paidStr, e.target.value)}
                  placeholder="20"
                  className="rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 font-black"
                />
              </div>
            </div>
          )}

          {/* Optional Bill Split */}
          {isExpense && showSplit && (
            <div className="space-y-2.5 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-[var(--accent-text-dark)]">
                  Split With
                </span>
                {splitPeople.length > 0 && totalAmt > 0 && (
                  <span className="text-[11px] font-black text-[#0f172a]">
                    Each:{" "}
                    {formatCurrency(perPersonShare, showCents, currencySymbol)}
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <Input
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSplitPerson(newPersonName);
                    }
                  }}
                  placeholder="Name"
                  className="rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() => addSplitPerson(newPersonName)}
                  className="btn-neo rounded-xl border-2 border-[#0f172a] bg-[var(--accent-primary)] px-4 text-xs font-black uppercase text-[var(--accent-contrast)]"
                >
                  Add
                </button>
              </div>

              {people.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {people
                    .filter(
                      (p) =>
                        !splitPeople.some(
                          (sp) => sp.toLowerCase() === p.toLowerCase(),
                        ),
                    )
                    .map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => addSplitPerson(p)}
                        className="rounded-full border border-[#0f172a] bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0f172a]"
                      >
                        + {p}
                      </button>
                    ))}
                </div>
              )}

              {splitPeople.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {splitPeople.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => removeSplitPerson(p)}
                      className="rounded-full border-2 border-[#0f172a] bg-[var(--accent-primary)] px-3 py-1 text-xs font-black uppercase text-[var(--accent-contrast)]"
                    >
                      {p} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Wallet */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="tx-wallet"
              className="text-xs font-bold uppercase text-[#0f172a]/70"
            >
              Wallet
            </label>
            <Select
              id="tx-wallet"
              value={formData.wallet}
              onChange={(e) =>
                setFormData({ ...formData, wallet: e.target.value })
              }
              className="h-12"
              required
            >
              {wallets.map((wallet) => (
                <option key={wallet}>{wallet}</option>
              ))}
            </Select>
          </div>

          {/* Person (Pass-Through) */}
          {isPassThrough && (
            <div className="flex flex-col gap-2">
              <label
                htmlFor="tx-person"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Person
              </label>
              <Input
                id="tx-person"
                value={formData.person ?? ""}
                onChange={(e) =>
                  setFormData({ ...formData, person: e.target.value })
                }
                placeholder="e.g. Mother, Rimi"
                className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
              />
              {people.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {people.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setFormData({ ...formData, person: p })}
                      className={cn(
                        "rounded-full border-2 border-[#0f172a] px-3 py-1 text-xs font-black uppercase transition",
                        formData.person === p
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
          )}

          {/* Category chips (Expense / Income only) */}
          {!isPassThrough && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase text-[#0f172a]/70">
                Category
              </span>
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFormData({ ...formData, category: cat })}
                    className={cn(
                      "flex-shrink-0 rounded-full border-2 border-[#0f172a] px-4 py-2 text-xs font-black uppercase transition",
                      formData.category === cat
                        ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)] border-[var(--accent-primary)] shadow-neo-sm"
                        : "bg-white text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)]",
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Date */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase text-[#0f172a]/70">
              Date
            </span>
            <DatePicker
              id="tx-date"
              label="Transaction Date"
              value={formData.date}
              onChange={(date) => setFormData({ ...formData, date })}
            />
          </div>

          {/* Note */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="tx-note"
              className="text-xs font-bold uppercase text-[#0f172a]/70"
            >
              Note
            </label>
            <Textarea
              id="tx-note"
              value={formData.note}
              onChange={(e) =>
                setFormData({ ...formData, note: e.target.value })
              }
              placeholder="Optional"
              className="min-h-[68px] rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
            />
          </div>

          <Button
            type="submit"
            className="btn-neo rounded-3xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-6 text-lg font-black uppercase tracking-wide shadow-neo-lg"
          >
            {isExpense && showSplit && splitPeople.length > 0
              ? "Save Split"
              : "Save"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
