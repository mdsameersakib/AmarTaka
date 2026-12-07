"use client";

import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatDisplayDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";
import type {
  Transaction,
  TransactionInput,
  TransactionType,
} from "@/types/money";

type TransactionActionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: Transaction | null;
  initialView?: SheetView;
};

type SheetView = "menu" | "edit" | "delete-confirm";

export function TransactionActionSheet({
  open,
  onOpenChange,
  transaction,
  initialView = "menu",
}: TransactionActionSheetProps) {
  const { state, updateTransaction, deleteTransaction } = useMoney();
  const [view, setView] = useState<SheetView>(initialView);

  // Edit form state
  const [type, setType] = useState<TransactionType>("expense");
  const [amountStr, setAmountStr] = useState("");
  const [wallet, setWallet] = useState("");
  const [toWallet, setToWallet] = useState("");
  const [transferFee, setTransferFee] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [person, setPerson] = useState("");

  useEffect(() => {
    if (transaction && open) {
      setView(initialView);
      setType(transaction.type);
      setAmountStr(String(transaction.amount));
      setWallet(transaction.wallet);
      setToWallet(transaction.toWallet ?? state.wallets[0] ?? "");
      setTransferFee(
        transaction.transferFee ? String(transaction.transferFee) : "",
      );
      setCategory(transaction.category);
      setDate(transaction.date);
      setNote(transaction.note ?? "");
      setDirection(transaction.direction ?? "out");
      setPerson(transaction.person ?? "");
    }
  }, [transaction, open, initialView, state.wallets]);

  if (!transaction) return null;

  const isIncome = transaction.type === "income";
  const isExpense = transaction.type === "expense";
  const isTransfer = transaction.type === "transfer";
  const isNonStat = !isIncome && !isExpense && !isTransfer;
  const isPositiveFlow =
    isIncome || (isNonStat && transaction.direction === "in");
  const typeLabel =
    transaction.type === "transfer"
      ? "Transfer"
      : transaction.type === "income"
        ? "Income"
        : transaction.type === "expense"
          ? "Expense"
          : transaction.type === "pass_through"
            ? "Held"
            : transaction.type === "settlement"
              ? "Settled"
              : "Match";

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => {
      setView("menu");
    }, 300);
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (/^[0-9]*\.?[0-9]*$/.test(val)) {
      setAmountStr(val);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(amountStr);
    if (Number.isNaN(num) || num <= 0) return;

    const input: TransactionInput = {
      type,
      amount: num,
      wallet,
      category: type === "transfer" ? "Transfer" : category,
      date,
      note,
      direction:
        type === "pass_through" ||
        type === "settlement" ||
        type === "adjustment"
          ? direction
          : undefined,
      person: person.trim() || undefined,
      toWallet: type === "transfer" ? toWallet : undefined,
      transferFee:
        type === "transfer" && transferFee
          ? Number.parseFloat(transferFee) || 0
          : undefined,
    };

    updateTransaction(transaction.id, input);
    handleClose();
  };

  const handleDelete = () => {
    deleteTransaction(transaction.id);
    handleClose();
  };

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent
        side="bottom"
        className="max-h-[90vh] rounded-t-[48px] border-4 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-lg flex flex-col overflow-y-auto"
      >
        {/* VIEW: MENU */}
        {view === "menu" && (
          <div className="flex flex-col gap-5 pb-6 pt-2">
            <SheetHeader className="text-left">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border-2 border-[#0f172a]",
                    isIncome &&
                      "bg-[#dcfce7] text-[#14532d] dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
                    isExpense &&
                      "bg-[#fee2e2] text-red-700 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800",
                    isTransfer &&
                      "bg-[#f0f9ff] text-blue-700 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800",
                    isNonStat &&
                      "bg-[var(--accent-soft)] text-[var(--accent-text-dark)]",
                  )}
                >
                  {typeLabel}
                </span>
                <span className="text-xs font-bold text-[#0f172a]/60">
                  {formatDisplayDate(transaction.date)}
                </span>
              </div>
              <SheetTitle className="text-3xl font-black text-[#0f172a] mt-1">
                {transaction.category}
              </SheetTitle>
            </SheetHeader>

            {/* Amount card */}
            <div className="rounded-3xl border-3 border-[#0f172a] bg-white p-5 shadow-neo-sm">
              <p className="text-xs font-bold uppercase text-[#0f172a]/60">
                Amount
              </p>
              <p
                className={cn(
                  "text-4xl font-black mt-1",
                  isTransfer
                    ? "text-blue-700 dark:text-sky-400"
                    : isPositiveFlow
                      ? "text-green-700 dark:text-emerald-400"
                      : "text-red-600 dark:text-rose-400",
                )}
              >
                <MaskedAmount
                  amount={transaction.amount}
                  prefix={isTransfer ? "⇄ " : isPositiveFlow ? "+" : "-"}
                />
              </p>
              <div className="mt-4 flex flex-col gap-1.5 text-xs text-[#0f172a]/80 font-semibold border-t-2 border-[#0f172a]/10 pt-3">
                <span>
                  {isTransfer
                    ? `${transaction.wallet} → ${transaction.toWallet ?? "Wallet"}`
                    : `Wallet: ${transaction.wallet}`}
                </span>
                {transaction.note && (
                  <p className="italic text-[#0f172a]/70">
                    "{transaction.note}"
                  </p>
                )}
              </div>
            </div>

            {/* Actions Grid: Edit & Delete (text-only, no icons) */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setView("edit")}
                className="btn-neo flex items-center justify-center rounded-2xl border-2 border-[#0f172a] bg-white py-4 shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
              >
                <span className="text-sm font-black uppercase text-[#0f172a]">
                  Edit
                </span>
              </button>

              <button
                type="button"
                onClick={() => setView("delete-confirm")}
                className="btn-neo flex items-center justify-center rounded-2xl border-2 border-[#0f172a] bg-red-50 py-4 shadow-neo-sm hover:bg-red-100 transition"
              >
                <span className="text-sm font-black uppercase text-red-600">
                  Delete
                </span>
              </button>
            </div>
          </div>
        )}

        {/* VIEW: EDIT */}
        {view === "edit" && (
          <div className="flex flex-col gap-4 pb-6 pt-2">
            <button
              type="button"
              onClick={() => setView("menu")}
              className="self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
            >
              ← Back
            </button>
            <SheetHeader className="text-left">
              <SheetTitle className="text-2xl font-black text-[#0f172a]">
                Edit Transaction
              </SheetTitle>
            </SheetHeader>

            <form
              onSubmit={handleSaveEdit}
              className="mt-2 flex flex-col gap-4"
            >
              {/* Type Switcher */}
              <div className="grid grid-cols-3 gap-2">
                {(["expense", "income", "transfer"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={cn(
                      "rounded-xl border-2 border-[#0f172a] py-2 text-xs font-black uppercase transition",
                      type === t
                        ? "bg-[var(--accent-tab)] text-[var(--accent-tab-contrast)] shadow-neo-sm"
                        : "bg-white text-[#0f172a]/70 hover:bg-black/5",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* Amount */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="edit-tx-amount"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Amount
                </label>
                <Input
                  id="edit-tx-amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountStr}
                  onChange={handleAmountChange}
                  placeholder="0.00"
                  className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-5 text-2xl font-black shadow-neo-sm"
                />
              </div>

              {/* Wallet(s) */}
              {type === "transfer" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="edit-from-wallet"
                      className="text-xs font-bold uppercase text-[#0f172a]/70"
                    >
                      From Wallet
                    </label>
                    <Select
                      id="edit-from-wallet"
                      value={wallet}
                      onChange={(e) => setWallet(e.target.value)}
                      className="h-11 text-xs font-bold"
                    >
                      {state.wallets.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="edit-to-wallet"
                      className="text-xs font-bold uppercase text-[#0f172a]/70"
                    >
                      To Wallet
                    </label>
                    <Select
                      id="edit-to-wallet"
                      value={toWallet}
                      onChange={(e) => setToWallet(e.target.value)}
                      className="h-11 text-xs font-bold"
                    >
                      {state.wallets
                        .filter((w) => w !== wallet)
                        .map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="edit-tx-wallet"
                    className="text-xs font-bold uppercase text-[#0f172a]/70"
                  >
                    Wallet
                  </label>
                  <Select
                    id="edit-tx-wallet"
                    value={wallet}
                    onChange={(e) => setWallet(e.target.value)}
                    className="h-11 text-xs font-bold"
                  >
                    {state.wallets.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {/* Category (if not transfer) */}
              {type !== "transfer" && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold uppercase text-[#0f172a]/70">
                    Category
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {state.categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={cn(
                          "flex-shrink-0 rounded-full border-2 border-[#0f172a] px-3 py-1.5 text-xs font-black uppercase transition",
                          category === cat
                            ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-neo-sm"
                            : "bg-white text-[#0f172a] hover:bg-[var(--accent-soft)]",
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
                  id="edit-tx-date"
                  label="Edit Transaction Date"
                  value={date}
                  onChange={setDate}
                />
              </div>

              {/* Note */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="edit-tx-note"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Note (optional)
                </label>
                <Textarea
                  id="edit-tx-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Description..."
                  className="min-h-[70px] rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-2.5 font-semibold shadow-neo-sm"
                />
              </div>

              <Button
                type="submit"
                className="btn-neo mt-2 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-5 text-base font-black uppercase shadow-neo-lg"
              >
                Save Changes
              </Button>
            </form>
          </div>
        )}

        {/* VIEW: DELETE CONFIRM */}
        {view === "delete-confirm" && (
          <div className="flex flex-col gap-4 pb-6 pt-2">
            <button
              type="button"
              onClick={() => setView("menu")}
              className="self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
            >
              ← Back
            </button>
            <SheetTitle className="text-2xl font-black text-[#0f172a]">
              Delete Transaction?
            </SheetTitle>
            <p className="text-sm text-[#0f172a]/70 mt-1">
              Are you sure you want to delete this{" "}
              <strong>{transaction.category}</strong> transaction of{" "}
              <strong>
                <MaskedAmount amount={transaction.amount} />
              </strong>
              ? This action cannot be undone.
            </p>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setView("menu")}
                className="rounded-2xl border-2 border-[#0f172a] bg-white py-4 font-black uppercase text-[#0f172a]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleDelete}
                className="rounded-2xl border-2 border-[#0f172a] bg-red-600 py-4 font-black uppercase text-white shadow-neo-sm hover:bg-red-700"
              >
                Yes, Delete
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
