import { formatLocalYMD } from "@/lib/date";
import { AnalyticsService } from "@/services/analytics-service";
import { LoanService } from "@/services/loan-service";
import {
  isRecurringPaidThisCycle,
  RecurringService,
} from "@/services/recurring-service";
import type {
  CashFlowDirection,
  MoneyState,
  Transaction,
  TransactionType,
} from "@/types/money";

export interface DailyLogTransaction {
  type: TransactionType;
  amount: number;
  wallet: string;
  category?: string;
  date?: string;
  note?: string;
  direction?: CashFlowDirection;
  person?: string;
  toWallet?: string;
  transferFee?: number;
}

export interface DailyLogNewLoan {
  person: string;
  direction: "borrowed" | "lent";
  amount: number;
  wallet?: string;
  note?: string;
  durationMonths?: number;
  interestRate?: number;
}

export interface DailyLogSettlement {
  person: string;
  direction: "borrowed" | "lent";
  amount: number;
  wallet?: string;
}

export interface DailyLogRecurringPaid {
  id?: number;
  name?: string;
  wallet?: string;
}

export interface DailyLogPatch {
  baseSyncKey: string;
  date?: string;
  transactions?: DailyLogTransaction[];
  newLoans?: DailyLogNewLoan[];
  settleLoans?: DailyLogSettlement[];
  payRecurring?: DailyLogRecurringPaid[];
  reconcileWallets?: Record<string, number>;
}

export interface DailyLogPreview {
  keyMatches: boolean;
  expectedKey: string;
  providedKey: string;
  counts: {
    transactions: number;
    newLoans: number;
    settleLoans: number;
    payRecurring: number;
    reconcileWallets: number;
  };
  walletDiffs: {
    wallet: string;
    before: number;
    after: number;
  }[];
  nextState: MoneyState;
}

export function generateSyncKey(): string {
  const datePart = formatLocalYMD().replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AT-${datePart}-${rand}`;
}

export function buildAiPromptSnapshot(state: MoneyState): string {
  const today = formatLocalYMD();
  const { walletBalances } = AnalyticsService.calculateTotalsAndWallets(state);

  const walletsObj: Record<string, number> = {};
  for (const w of walletBalances) {
    walletsObj[w.wallet] = Number(w.balance.toFixed(2));
  }

  const activeLoans = state.loans
    .filter((l) => l.remaining > 0)
    .map((l) => ({
      person: l.lenderName,
      direction: l.direction,
      remaining: l.remaining,
      note: l.note || undefined,
    }));

  const unpaidRecurring = state.recurring
    .filter((r) => !isRecurringPaidThisCycle(r, today))
    .map((r) => ({
      id: r.id,
      name: r.name,
      amount: r.amount,
      wallet: r.walletName,
    }));

  const snapshot = {
    syncKey: state.syncKey || generateSyncKey(),
    today,
    wallets: walletsObj,
    categories: state.categories,
    activeLoans,
    unpaidRecurring,
  };

  return [
    "Amar Taka — Starting State Snapshot:",
    JSON.stringify(snapshot, null, 2),
    "",
    "When I describe my day, reply ONLY with a valid JSON object matching this exact format (include only fields that changed):",
    "{",
    `  "baseSyncKey": "${snapshot.syncKey}",`,
    `  "date": "${today}",`,
    '  "transactions": [',
    '    { "type": "expense", "amount": 80, "wallet": "Cash", "category": "Food", "note": "Tea" },',
    '    { "type": "income", "amount": 5000, "wallet": "Bank", "category": "Salary", "note": "Payout" },',
    '    { "type": "transfer", "amount": 2000, "wallet": "Bank", "toWallet": "Cash", "transferFee": 0, "note": "ATM" },',
    '    { "type": "pass_through", "direction": "in", "amount": 500, "wallet": "Cash", "person": "Mother", "note": "Held for groceries" }',
    "  ],",
    '  "newLoans": [ { "person": "Rimi", "direction": "borrowed", "amount": 200, "wallet": "Cash", "note": "Kebab" } ],',
    '  "settleLoans": [ { "person": "Rimi", "direction": "borrowed", "amount": 200, "wallet": "Cash" } ],',
    '  "payRecurring": [ { "name": "Electricity", "wallet": "Bank" } ],',
    '  "reconcileWallets": { "Cash": 1190 }',
    "}",
  ].join("\n");
}

export function parseDailyLogPatch(
  rawText: string,
): { ok: true; patch: DailyLogPatch } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: "Paste the AI JSON first." };
  }

  // Strip optional markdown code fences (```json ... ```)
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(unfenced) as Partial<DailyLogPatch>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "JSON must be an object." };
    }
    if (typeof parsed.baseSyncKey !== "string" || !parsed.baseSyncKey.trim()) {
      return { ok: false, error: 'Missing "baseSyncKey" in JSON.' };
    }

    const patch: DailyLogPatch = {
      baseSyncKey: parsed.baseSyncKey.trim(),
      date: typeof parsed.date === "string" ? parsed.date : undefined,
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : [],
      newLoans: Array.isArray(parsed.newLoans) ? parsed.newLoans : [],
      settleLoans: Array.isArray(parsed.settleLoans) ? parsed.settleLoans : [],
      payRecurring: Array.isArray(parsed.payRecurring)
        ? parsed.payRecurring
        : [],
      reconcileWallets:
        parsed.reconcileWallets &&
        typeof parsed.reconcileWallets === "object" &&
        !Array.isArray(parsed.reconcileWallets)
          ? parsed.reconcileWallets
          : {},
    };

    const totalOps =
      (patch.transactions?.length ?? 0) +
      (patch.newLoans?.length ?? 0) +
      (patch.settleLoans?.length ?? 0) +
      (patch.payRecurring?.length ?? 0) +
      Object.keys(patch.reconcileWallets ?? {}).length;

    if (totalOps === 0) {
      return { ok: false, error: "No updates found in JSON." };
    }

    return { ok: true, patch };
  } catch {
    return { ok: false, error: "Invalid JSON format." };
  }
}

export function applyDailyLogPatch(
  state: MoneyState,
  patch: DailyLogPatch,
): MoneyState {
  const defaultDate = patch.date || formatLocalYMD();
  const baseId = Date.now();
  let idOffset = 0;
  const nextId = () => baseId + ++idOffset;

  let next: MoneyState = {
    ...state,
    wallets: [...state.wallets],
    categories: [...state.categories],
    transactions: [...state.transactions],
    loans: [...state.loans],
    recurring: [...state.recurring],
  };

  const ensureWallet = (name?: string): string => {
    const trimmed = name?.trim();
    if (!trimmed) return next.wallets[0] || "Cash";
    const existing = next.wallets.find(
      (w) => w.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) return existing;
    next.wallets.push(trimmed);
    return trimmed;
  };

  const ensureCategory = (name?: string, fallback = "Other"): string => {
    const trimmed = name?.trim() || fallback;
    const existing = next.categories.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) return existing;
    if (
      trimmed !== "Transfer" &&
      trimmed !== "Held" &&
      trimmed !== "Settlement" &&
      trimmed !== "Adjustment"
    ) {
      next.categories.push(trimmed);
    }
    return trimmed;
  };

  // 1. Append new transactions
  const validTypes: TransactionType[] = [
    "income",
    "expense",
    "transfer",
    "pass_through",
    "settlement",
    "adjustment",
  ];
  const addedTxs: Transaction[] = [];
  for (const item of patch.transactions ?? []) {
    const amt = Number(item.amount);
    if (Number.isNaN(amt) || amt <= 0) continue;
    const type: TransactionType = validTypes.includes(item.type)
      ? item.type
      : "expense";
    const wallet = ensureWallet(item.wallet);
    const toWallet =
      type === "transfer" && item.toWallet
        ? ensureWallet(item.toWallet)
        : undefined;
    const defaultCat =
      type === "transfer"
        ? "Transfer"
        : type === "pass_through"
          ? "Held"
          : type === "settlement"
            ? "Settlement"
            : type === "adjustment"
              ? "Adjustment"
              : "Other";
    const category = ensureCategory(item.category, defaultCat);

    addedTxs.push({
      id: nextId(),
      type,
      amount: Number(amt.toFixed(2)),
      wallet,
      category,
      date: item.date || defaultDate,
      note: item.note?.trim() || undefined,
      direction:
        type === "pass_through" ||
        type === "settlement" ||
        type === "adjustment"
          ? item.direction === "in"
            ? "in"
            : "out"
          : undefined,
      person: item.person?.trim() || undefined,
      toWallet,
      transferFee:
        type === "transfer" && item.transferFee && Number(item.transferFee) > 0
          ? Number(item.transferFee)
          : undefined,
    });
  }
  if (addedTxs.length > 0) {
    next = {
      ...next,
      transactions: [...addedTxs.reverse(), ...next.transactions],
    };
  }

  // 2. Add new loans / IOUs
  for (const l of patch.newLoans ?? []) {
    const amt = Number(l.amount);
    if (!l.person?.trim() || Number.isNaN(amt) || amt <= 0) continue;
    const walletName = ensureWallet(l.wallet);
    const months = Math.max(1, Number(l.durationMonths) || 1);
    const rate = Number(l.interestRate) || 0;
    next = LoanService.add(next, {
      lenderName: l.person.trim(),
      direction: l.direction === "lent" ? "lent" : "borrowed",
      principal: amt,
      remaining: amt,
      interestRate: rate,
      durationMonths: months,
      startDate: defaultDate,
      emiAmount: Math.round(amt / months),
      dueDate: defaultDate,
      walletName,
      note: l.note?.trim() || undefined,
    });
    // Ensure unique ID
    if (next.loans[0]) {
      next.loans[0] = { ...next.loans[0], id: nextId() };
    }
  }

  // 3. Apply loan settlements
  for (const s of patch.settleLoans ?? []) {
    const amt = Number(s.amount);
    if (!s.person?.trim() || Number.isNaN(amt) || amt <= 0) continue;
    const walletName = s.wallet ? ensureWallet(s.wallet) : undefined;
    next = LoanService.settlePerson(
      next,
      s.person.trim(),
      s.direction === "lent" ? "lent" : "borrowed",
      amt,
      walletName,
    );
    if (next.transactions[0]) {
      next.transactions[0] = { ...next.transactions[0], id: nextId() };
    }
  }

  // 4. Mark recurring bills paid
  for (const rec of patch.payRecurring ?? []) {
    const target = next.recurring.find(
      (r) =>
        (rec.id !== undefined && r.id === rec.id) ||
        (rec.name &&
          r.name.trim().toLowerCase() === rec.name.trim().toLowerCase()),
    );
    if (!target) continue;
    const walletName = rec.wallet ? ensureWallet(rec.wallet) : undefined;
    next = RecurringService.pay(next, target.id, walletName);
    if (next.transactions[0]) {
      next.transactions[0] = { ...next.transactions[0], id: nextId() };
    }
  }

  // 5. Reconcile wallets (match actual end-of-day balance)
  for (const [walletKey, actualVal] of Object.entries(
    patch.reconcileWallets ?? {},
  )) {
    const actual = Number(actualVal);
    if (Number.isNaN(actual)) continue;
    const walletName = ensureWallet(walletKey);
    const { walletBalances } = AnalyticsService.calculateTotalsAndWallets(next);
    const current =
      walletBalances.find((w) => w.wallet === walletName)?.balance ?? 0;
    const diff = Number((actual - current).toFixed(2));
    if (Math.abs(diff) < 0.005) continue;

    const adj: Transaction = {
      id: nextId(),
      type: "adjustment",
      direction: diff > 0 ? "in" : "out",
      amount: Math.abs(diff),
      wallet: walletName,
      category: "Adjustment",
      date: defaultDate,
      note: "Balance match",
    };
    next = { ...next, transactions: [adj, ...next.transactions] };
  }

  return {
    ...next,
    syncKey: generateSyncKey(),
    lastSyncAt: new Date().toISOString(),
  };
}

export function previewDailyLogPatch(
  state: MoneyState,
  patch: DailyLogPatch,
): DailyLogPreview {
  const beforeMap = new Map(
    AnalyticsService.calculateTotalsAndWallets(state).walletBalances.map(
      (w) => [w.wallet, w.balance],
    ),
  );
  const nextState = applyDailyLogPatch(state, patch);
  const afterWallets =
    AnalyticsService.calculateTotalsAndWallets(nextState).walletBalances;

  const walletDiffs = afterWallets
    .map((w) => ({
      wallet: w.wallet,
      before: beforeMap.get(w.wallet) ?? 0,
      after: w.balance,
    }))
    .filter((d) => Math.abs(d.after - d.before) >= 0.005);

  return {
    keyMatches: patch.baseSyncKey === (state.syncKey ?? ""),
    expectedKey: state.syncKey ?? "",
    providedKey: patch.baseSyncKey,
    counts: {
      transactions: patch.transactions?.length ?? 0,
      newLoans: patch.newLoans?.length ?? 0,
      settleLoans: patch.settleLoans?.length ?? 0,
      payRecurring: patch.payRecurring?.length ?? 0,
      reconcileWallets: Object.keys(patch.reconcileWallets ?? {}).length,
    },
    walletDiffs,
    nextState,
  };
}
