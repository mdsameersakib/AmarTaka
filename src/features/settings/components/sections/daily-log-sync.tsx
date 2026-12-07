"use client";

import { useState } from "react";
import { MaskedAmount } from "@/components/ui/masked-amount";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useMoney } from "@/providers/money-provider";
import {
  buildAiPromptSnapshot,
  type DailyLogPreview,
  parseDailyLogPatch,
  previewDailyLogPatch,
} from "@/services/daily-log-service";

export function DailyLogSync() {
  const {
    state,
    showCents,
    currencySymbol,
    applyDailyLog,
    undoLastDailyLog,
    canUndoDailyLog,
  } = useMoney();

  const [copied, setCopied] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<DailyLogPreview | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCopyForAi = async () => {
    const prompt = buildAiPromptSnapshot(state);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Please allow clipboard access.");
    }
  };

  const handleCheck = () => {
    setError(null);
    setStatusMessage(null);
    const parsed = parseDailyLogPatch(rawJson);
    if (!parsed.ok) {
      setPreview(null);
      setError(parsed.error);
      return;
    }
    const result = previewDailyLogPatch(state, parsed.patch);
    setPreview(result);
  };

  const handleApply = () => {
    if (!preview) return;
    applyDailyLog(preview.nextState);
    setRawJson("");
    setPreview(null);
    setError(null);
    setStatusMessage("Daily log applied.");
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleUndo = () => {
    const ok = undoLastDailyLog();
    if (ok) {
      setPreview(null);
      setError(null);
      setStatusMessage("Last log undone.");
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const summaryParts = preview
    ? [
        preview.counts.transactions > 0 &&
          `+${preview.counts.transactions} ${preview.counts.transactions === 1 ? "entry" : "entries"}`,
        preview.counts.newLoans > 0 &&
          `+${preview.counts.newLoans} ${preview.counts.newLoans === 1 ? "IOU" : "IOUs"}`,
        preview.counts.settleLoans > 0 &&
          `${preview.counts.settleLoans} settled`,
        preview.counts.payRecurring > 0 &&
          `${preview.counts.payRecurring} recurring paid`,
        preview.counts.reconcileWallets > 0 &&
          `${preview.counts.reconcileWallets} matched`,
      ].filter(Boolean)
    : [];

  return (
    <section className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-4 sm:p-6 shadow-neo">
      {/* Header */}
      <div className="mb-4 flex items-start sm:items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#0f172a]">
            Daily Log (AI)
          </h2>
          <p className="text-xs text-[#0f172a]/70">
            Copy start state to Gemini, then paste back today&apos;s JSON.
          </p>
        </div>
        {state.syncKey && (
          <span className="rounded-full border-2 border-[#0f172a] bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-black text-[var(--accent-text-dark)]">
            {state.syncKey}
          </span>
        )}
      </div>

      {/* Step 1: Copy Starting Snapshot */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleCopyForAi}
          className="btn-neo flex-1 sm:flex-none rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] px-5 py-3 text-xs sm:text-sm font-black uppercase text-[var(--accent-contrast)] shadow-neo-sm transition hover:opacity-90 active:scale-95"
        >
          {copied ? "Copied for AI ✓" : "1. Copy for AI"}
        </button>

        {canUndoDailyLog && (
          <button
            type="button"
            onClick={handleUndo}
            className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 text-xs font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
          >
            Undo Last Log
          </button>
        )}
      </div>

      {/* Step 2: Paste AI JSON */}
      <div className="mt-4 space-y-2.5">
        <Textarea
          value={rawJson}
          onChange={(e) => {
            setRawJson(e.target.value);
            setPreview(null);
            setError(null);
          }}
          placeholder="2. Paste AI JSON here..."
          className="min-h-[100px] rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-subtle)] px-3.5 py-3 font-mono text-xs font-semibold shadow-neo-sm"
        />

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCheck}
            disabled={!rawJson.trim()}
            className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-white px-5 py-2.5 text-xs font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] disabled:opacity-40 transition"
          >
            Check Log
          </button>
          {rawJson && (
            <button
              type="button"
              onClick={() => {
                setRawJson("");
                setPreview(null);
                setError(null);
              }}
              className="text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-xl border-2 border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/70 px-3.5 py-2 text-xs font-bold text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {statusMessage && (
        <p className="mt-3 rounded-xl border-2 border-[#0f172a] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-black uppercase text-[var(--accent-text-dark)]">
          {statusMessage}
        </p>
      )}

      {/* Step 3: Preview & Apply */}
      {preview && (
        <div className="mt-4 space-y-3 rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-subtle)] p-4 shadow-neo-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase",
                preview.keyMatches
                  ? "border-green-300 bg-green-100 text-green-800 dark:border-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300"
                  : "border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950/80 dark:text-amber-300",
              )}
            >
              {preview.keyMatches
                ? "Key Matched"
                : "Key Mismatch (Old or Already Applied)"}
            </span>
            <span className="text-xs font-black uppercase text-[#0f172a]">
              {summaryParts.join(" · ")}
            </span>
          </div>

          {!preview.keyMatches && (
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Expected <span className="font-mono">{preview.expectedKey}</span>,
              got <span className="font-mono">{preview.providedKey}</span>.
            </p>
          )}

          {preview.walletDiffs.length > 0 && (
            <div className="space-y-1.5 border-t-2 border-[#0f172a]/10 pt-2.5">
              {preview.walletDiffs.map((w) => (
                <div
                  key={w.wallet}
                  className="flex items-center justify-between text-xs font-bold"
                >
                  <span className="uppercase text-[#0f172a]/70">
                    {w.wallet}
                  </span>
                  <span className="font-black text-[#0f172a]">
                    <MaskedAmount
                      amount={w.before}
                      showCents={showCents}
                      currencySymbol={currencySymbol}
                    />{" "}
                    →{" "}
                    <MaskedAmount
                      amount={w.after}
                      showCents={showCents}
                      currencySymbol={currencySymbol}
                    />
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleApply}
            className={cn(
              "btn-neo w-full rounded-2xl border-2 border-[#0f172a] py-3.5 text-sm font-black uppercase shadow-neo-sm transition",
              preview.keyMatches
                ? "bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                : "bg-amber-400 text-[#0f172a]",
            )}
          >
            {preview.keyMatches ? "Apply Daily Log" : "Apply Anyway"}
          </button>
        </div>
      )}
    </section>
  );
}
