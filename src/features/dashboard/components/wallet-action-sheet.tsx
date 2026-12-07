"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";

const FEE_PRESETS = [
  { label: "No Fee", pct: 0 },
  { label: "1.49%", pct: 1.49 },
  { label: "1.85%", pct: 1.85 },
];

type WalletActionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  walletName: string;
  walletBalance: number;
  onDeleteRequest: () => void;
};

type SheetView = "menu" | "reconcile" | "transfer";

export function WalletActionSheet({
  open,
  onOpenChange,
  walletName,
  walletBalance,
  onDeleteRequest,
}: WalletActionSheetProps) {
  const {
    state,
    showCents,
    currencySymbol,
    reconcileWallet,
    updateWalletInitialBalance,
    addTransfer,
  } = useMoney();
  const [view, setView] = useState<SheetView>("menu");

  // Reconcile state
  const [newBalance, setNewBalance] = useState("");

  // Transfer state
  const [toWallet, setToWallet] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferFee, setTransferFee] = useState("");
  const [transferNote, setTransferNote] = useState("");

  const otherWallets = state.wallets.filter((w) => w !== walletName);

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => {
      setView("menu");
      setNewBalance("");
      setToWallet("");
      setTransferAmount("");
      setTransferFee("");
      setTransferNote("");
    }, 300);
  };

  const parsedNewBalance = Number.parseFloat(newBalance);
  const diff = Number.isNaN(parsedNewBalance)
    ? 0
    : Number((parsedNewBalance - walletBalance).toFixed(2));

  const handleReconcile = () => {
    if (Number.isNaN(parsedNewBalance)) return;
    reconcileWallet(walletName, parsedNewBalance);
    handleClose();
  };

  const handleSilentInitialBalance = () => {
    if (Number.isNaN(parsedNewBalance)) return;
    const currentInitial = state.walletInitialBalances?.[walletName] ?? 0;
    const targetInitial = Number((currentInitial + diff).toFixed(2));
    updateWalletInitialBalance(walletName, targetInitial);
    handleClose();
  };

  const applyFeePreset = (pct: number) => {
    if (pct === 0) {
      setTransferFee("");
      return;
    }
    const amt = Number.parseFloat(transferAmount) || 0;
    if (amt <= 0) return;
    const fee = Number(((amt * pct) / 100).toFixed(2));
    setTransferFee(String(fee));
  };

  const handleTransfer = () => {
    const amt = Number.parseFloat(transferAmount);
    if (!toWallet || Number.isNaN(amt) || amt <= 0) return;
    const fee = Number.parseFloat(transferFee) || 0;
    addTransfer(walletName, toWallet, amt, fee, transferNote);
    handleClose();
  };

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent
        side="bottom"
        className="max-h-[85vh] rounded-t-[48px] border-4 border-[#0f172a] bg-[#fefce8] shadow-neo-lg flex flex-col overflow-y-auto"
      >
        {view === "menu" && (
          <div className="pb-6">
            <SheetTitle className="text-2xl font-black uppercase text-[#0f172a] mt-2">
              {walletName}
            </SheetTitle>
            <p className="text-4xl font-black text-[#0f172a] mt-1">
              <MaskedAmount
                amount={walletBalance}
                showCents={showCents}
                currencySymbol={currencySymbol}
              />
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setNewBalance(walletBalance.toString());
                  setView("reconcile");
                }}
                className="btn-neo flex items-center justify-center rounded-2xl border-2 border-[#0f172a] bg-white py-5 text-sm font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)]"
              >
                Match Cash
              </button>
              <button
                type="button"
                onClick={() => {
                  setToWallet(otherWallets[0] ?? "");
                  setView("transfer");
                }}
                disabled={otherWallets.length === 0}
                className="btn-neo flex items-center justify-center rounded-2xl border-2 border-[#0f172a] bg-white py-5 text-sm font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] disabled:opacity-40"
              >
                Move Money
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                handleClose();
                setTimeout(() => onDeleteRequest(), 350);
              }}
              className="mt-4 w-full rounded-2xl border-2 border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/60 py-3.5 text-sm font-black uppercase text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60"
            >
              Delete Wallet
            </button>
          </div>
        )}

        {view === "reconcile" && (
          <div className="pb-6">
            <button
              type="button"
              onClick={() => setView("menu")}
              className="mb-2 self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
            >
              ← Back
            </button>
            <SheetTitle className="text-2xl font-black text-[#0f172a]">
              Match {walletName}
            </SheetTitle>

            <div className="mt-4 flex flex-col gap-2">
              <label
                htmlFor="edit-balance-input"
                className="text-xs font-bold uppercase text-[#0f172a]/70"
              >
                Actual Balance
              </label>
              <Input
                id="edit-balance-input"
                type="text"
                inputMode="decimal"
                value={newBalance}
                onChange={(e) => setNewBalance(e.target.value)}
                placeholder="0.00"
                className="rounded-3xl border-2 border-[#0f172a] bg-white px-4 py-6 text-3xl font-black shadow-neo-sm"
              />
              {diff !== 0 && (
                <p
                  className={cn(
                    "text-xs font-black uppercase",
                    diff > 0
                      ? "text-green-700 dark:text-emerald-400"
                      : "text-red-600 dark:text-rose-400",
                  )}
                >
                  Difference: {diff > 0 ? "+" : "-"}
                  {formatCurrency(Math.abs(diff), showCents, currencySymbol)}
                </p>
              )}
            </div>

            <Button
              type="button"
              onClick={handleReconcile}
              className="mt-5 w-full btn-neo rounded-3xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-6 text-lg font-black uppercase tracking-wide shadow-neo-lg"
            >
              Match Balance
            </Button>

            <button
              type="button"
              onClick={handleSilentInitialBalance}
              className="mt-3 w-full py-2 text-center text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
            >
              Or set as starting balance
            </button>
          </div>
        )}

        {view === "transfer" && (
          <div className="pb-6">
            <button
              type="button"
              onClick={() => setView("menu")}
              className="mb-2 self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
            >
              ← Back
            </button>
            <SheetTitle className="text-2xl font-black text-[#0f172a]">
              Move from {walletName}
            </SheetTitle>

            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="transfer-to"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  To
                </label>
                <Select
                  id="transfer-to"
                  value={toWallet}
                  onChange={(e) => setToWallet(e.target.value)}
                  className="h-12"
                >
                  {otherWallets.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="transfer-amount"
                    className="text-xs font-bold uppercase text-[#0f172a]/70"
                  >
                    Amount
                  </label>
                  <Input
                    id="transfer-amount"
                    type="text"
                    inputMode="decimal"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="0.00"
                    className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 text-xl font-black shadow-neo-sm"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="transfer-fee"
                    className="text-xs font-bold uppercase text-[#0f172a]/70"
                  >
                    Fee
                  </label>
                  <Input
                    id="transfer-fee"
                    type="text"
                    inputMode="decimal"
                    value={transferFee}
                    onChange={(e) => setTransferFee(e.target.value)}
                    placeholder="0"
                    className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 text-xl font-black shadow-neo-sm"
                  />
                </div>
              </div>

              {/* 1-Tap Cash-Out Fee Presets */}
              <div className="flex flex-wrap items-center gap-2">
                {FEE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyFeePreset(preset.pct)}
                    className="rounded-full border-2 border-[#0f172a] bg-white px-3 py-1 text-xs font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] active:scale-95 transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="transfer-note"
                  className="text-xs font-bold uppercase text-[#0f172a]/70"
                >
                  Note
                </label>
                <Input
                  id="transfer-note"
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Optional"
                  className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
                />
              </div>

              <Button
                type="button"
                onClick={handleTransfer}
                className="btn-neo rounded-3xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] py-6 text-lg font-black uppercase tracking-wide shadow-neo-lg"
              >
                Move Money
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
