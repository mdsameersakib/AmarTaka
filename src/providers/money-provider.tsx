"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { formatLocalYMD } from "@/lib/date";
import { applyThemeToDocument, findThemeByColor } from "@/lib/theme";
import { AnalyticsService } from "@/services/analytics-service";
import { CategoryService } from "@/services/category-service";
import { generateSyncKey } from "@/services/daily-log-service";
import { LoanService } from "@/services/loan-service";
import { RecurringService } from "@/services/recurring-service";
import { TransactionService } from "@/services/transaction-service";
import { WalletService } from "@/services/wallet-service";
import type {
  BillSplitInput,
  BudgetGoal,
  CategorySpending,
  Loan,
  MoneyState,
  MoneyTotals,
  RecurringPayment,
  Transaction,
  TransactionInput,
  TrendPoint,
  WalletBalance,
} from "@/types/money";

const STORAGE_KEY = "amarTakaData_v5";
const PRE_SYNC_KEY = "amarTaka_lastPreSync_v5";

const withFreshSyncKey = (next: MoneyState): MoneyState => ({
  ...next,
  syncKey: generateSyncKey(),
});

const DEMO_STATE: MoneyState = {
  wallets: ["Cash", "Bank"],
  walletInitialBalances: { Cash: 0, Bank: 0 },
  categories: [
    "Food",
    "Transport",
    "Salary",
    "Entertainment",
    "Shopping",
    "Bills",
    "Health",
    "Rent",
  ],
  transactions: [],
  recurring: [],
  loans: [],
  budgetGoals: [],
  showCents: true,
  currencySymbol: "৳",
  accentColor: "#22c55e",
  balanceHidden: false,
  themeMode: "system",
};

const cloneDemoState = (): MoneyState =>
  JSON.parse(JSON.stringify(DEMO_STATE)) as MoneyState;

interface MoneyContextValue {
  state: MoneyState;
  totals: MoneyTotals;
  walletBalances: WalletBalance[];
  spendingByCategory: CategorySpending[];
  topCategory?: CategorySpending;
  trend: TrendPoint[];
  recentTransactions: Transaction[];
  allTransactions: Transaction[];
  recurring: RecurringPayment[];
  loans: Loan[];
  people: string[];
  showCents: boolean;
  currencySymbol: string;
  accentColor: string;
  balanceHidden: boolean;
  themeMode: "light" | "dark" | "system";
  isDarkMode: boolean;
  setThemeMode: (mode: "light" | "dark" | "system") => void;
  toggleThemeMode: () => void;
  // Transactions
  addTransaction: (input: TransactionInput) => void;
  addBillSplit: (input: BillSplitInput) => void;
  addTransfer: (
    fromWallet: string,
    toWallet: string,
    amount: number,
    fee?: number,
    note?: string,
  ) => void;
  reconcileWallet: (walletName: string, actualBalance: number) => void;
  deleteTransaction: (id: number) => void;
  updateTransaction: (id: number, input: TransactionInput) => void;
  // Categories
  addCategory: (name: string) => void;
  deleteCategory: (name: string) => void;
  renameCategory: (oldName: string, newName: string) => void;
  // Wallets
  addWallet: (name: string) => void;
  deleteWallet: (name: string) => void;
  deleteWalletWithStrategy: (
    name: string,
    strategy: "cascade" | "move",
    targetWallet?: string,
  ) => void;
  updateWalletInitialBalance: (walletName: string, newBalance: number) => void;
  // Recurring
  addRecurring: (input: Omit<RecurringPayment, "id" | "nextDueDate">) => void;
  updateRecurring: (
    id: number,
    patch: Partial<Omit<RecurringPayment, "id">>,
  ) => void;
  deleteRecurring: (id: number) => void;
  payRecurring: (id: number, walletOverride?: string) => void;
  undoPayRecurring: (id: number) => void;
  // Loans
  addLoan: (input: Omit<Loan, "id">) => void;
  deleteLoan: (id: number) => void;
  payLoan: (loanId: number, amount: number, walletOverride?: string) => void;
  settlePersonLoans: (
    personName: string,
    direction: "borrowed" | "lent",
    amount: number,
    walletOverride?: string,
  ) => void;
  // Budget goals
  budgetGoals: BudgetGoal[];
  setBudgetGoal: (category: string, monthlyLimit: number) => void;
  removeBudgetGoal: (category: string) => void;
  // Settings
  resetDemoData: () => void;
  setShowCents: (value: boolean) => void;
  toggleShowCents: () => void;
  setCurrencySymbol: (value: string) => void;
  setAccentColor: (hex: string) => void;
  toggleBalanceHidden: () => void;
  exportBackup: () => void;
  importBackup: (json: string) => boolean;
  applyDailyLog: (nextState: MoneyState) => void;
  undoLastDailyLog: () => boolean;
  canUndoDailyLog: boolean;
  isReady: boolean;
}

const MoneyContext = createContext<MoneyContextValue | null>(null);

export function MoneyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MoneyState>(() => cloneDemoState());
  const [isReady, setIsReady] = useState(false);
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [canUndoDailyLog, setCanUndoDailyLog] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemPrefersDark(media.matches);
    const listener = (e: MediaQueryListEvent) =>
      setSystemPrefersDark(e.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  const isDarkMode = useMemo(() => {
    if (state.themeMode === "dark") return true;
    if (state.themeMode === "light") return false;
    return systemPrefersDark;
  }, [state.themeMode, systemPrefersDark]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MoneyState;
        const base = cloneDemoState();
        const nextState: MoneyState = {
          ...base,
          ...parsed,
          showCents: parsed.showCents ?? base.showCents,
          currencySymbol: parsed.currencySymbol ?? base.currencySymbol,
          accentColor: parsed.accentColor ?? base.accentColor,
          balanceHidden: parsed.balanceHidden ?? base.balanceHidden,
          themeMode: parsed.themeMode ?? base.themeMode ?? "system",
          syncKey: parsed.syncKey ?? generateSyncKey(),
          lastSyncAt: parsed.lastSyncAt,
          loans: (parsed.loans ?? []).map((l) => {
            const loan = l as Partial<Loan>;
            const durationMonths = loan.durationMonths || 12;
            const startDate = loan.startDate || formatLocalYMD();
            return {
              id: loan.id ?? Date.now(),
              lenderName: loan.lenderName ?? "Loan",
              direction: loan.direction ?? ("borrowed" as const),
              principal: loan.principal ?? 0,
              remaining: loan.remaining ?? loan.principal ?? 0,
              interestRate: loan.interestRate ?? 0,
              durationMonths,
              startDate,
              emiAmount: loan.emiAmount ?? 0,
              dueDate: loan.dueDate ?? startDate,
              walletName: loan.walletName ?? "Cash",
              note: loan.note,
            };
          }),
          budgetGoals: parsed.budgetGoals ?? [],
          recurring: (parsed.recurring ?? []).map((r) => {
            const rec = r as Partial<RecurringPayment>;
            return {
              id: rec.id ?? Date.now(),
              name: rec.name ?? "",
              amount: rec.amount ?? 0,
              walletName: rec.walletName ?? "Cash",
              category: rec.category ?? "Bills",
              type: rec.type ?? ("expense" as const),
              lastPaidDate: rec.lastPaidDate ?? null,
              nextDueDate: rec.nextDueDate ?? formatLocalYMD(),
              frequency: rec.frequency ?? ("monthly" as const),
              dueDay: rec.dueDay ?? 1,
            };
          }),
        };
        setState(nextState);
        const isDark =
          nextState.themeMode === "dark" ||
          (nextState.themeMode !== "light" &&
            window.matchMedia("(prefers-color-scheme: dark)").matches);
        applyThemeToDocument(findThemeByColor(nextState.accentColor), isDark);
      } else {
        const demo = { ...cloneDemoState(), syncKey: generateSyncKey() };
        setState(demo);
        const isDark = window.matchMedia(
          "(prefers-color-scheme: dark)",
        ).matches;
        applyThemeToDocument(findThemeByColor(demo.accentColor), isDark);
      }
      setCanUndoDailyLog(Boolean(window.localStorage.getItem(PRE_SYNC_KEY)));
    } catch {
      // ignore
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isReady || typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    applyThemeToDocument(findThemeByColor(state.accentColor), isDarkMode);
  }, [state, isReady, isDarkMode]);

  const sortedTransactions = useMemo(
    () => TransactionService.getAll(state),
    [state],
  );
  const { totals, walletBalances } = useMemo(
    () => AnalyticsService.calculateTotalsAndWallets(state),
    [state],
  );
  const spendingByCategory = useMemo(
    () => AnalyticsService.calculateSpendingByCategory(state),
    [state],
  );
  const trend = useMemo(() => AnalyticsService.calculateTrend(state), [state]);

  const people = useMemo(() => {
    const map = new Map<string, string>();
    for (const loan of state.loans) {
      const name = loan.lenderName.trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    }
    for (const tx of state.transactions) {
      const name = tx.person?.trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [state.loans, state.transactions]);

  const addTransaction = useCallback((input: TransactionInput) => {
    setState((prev) => withFreshSyncKey(TransactionService.add(prev, input)));
  }, []);

  const addBillSplit = useCallback((input: BillSplitInput) => {
    setState((prev) => {
      const baseId = Date.now();
      const validSplits = input.splits.filter(
        (s) => s.person.trim() && s.amount > 0,
      );
      const othersTotal = validSplits.reduce((sum, s) => sum + s.amount, 0);
      const newTransactions: Transaction[] = [];

      if (input.myShare > 0) {
        newTransactions.push({
          id: baseId,
          type: "expense",
          amount: Number(input.myShare.toFixed(2)),
          wallet: input.wallet,
          category: input.category,
          date: input.date,
          note: input.note
            ? `${input.note} (my share)`
            : `${input.category} (my share)`,
        });
      }

      if (othersTotal > 0) {
        const names = validSplits.map((s) => s.person.trim()).join(", ");
        newTransactions.push({
          id: baseId + 1,
          type: "pass_through",
          direction: "out",
          amount: Number(othersTotal.toFixed(2)),
          wallet: input.wallet,
          category: "Split",
          person: names,
          date: input.date,
          note: input.note
            ? `${input.note} (paid for ${names})`
            : `Paid for ${names}`,
        });
      }

      const newLoans: Loan[] = validSplits.map((s, idx) => ({
        id: baseId + 10 + idx,
        lenderName: s.person.trim(),
        direction: "lent",
        principal: Number(s.amount.toFixed(2)),
        remaining: Number(s.amount.toFixed(2)),
        interestRate: 0,
        durationMonths: 1,
        startDate: input.date,
        emiAmount: Number(s.amount.toFixed(2)),
        dueDate: input.date,
        walletName: input.wallet,
        note: input.note || input.category,
      }));

      return withFreshSyncKey({
        ...prev,
        transactions: [...newTransactions, ...prev.transactions],
        loans: [...newLoans, ...prev.loans],
      });
    });
  }, []);

  const reconcileWallet = useCallback(
    (walletName: string, actualBalance: number) => {
      setState((prev) => {
        const { walletBalances: currentWallets } =
          AnalyticsService.calculateTotalsAndWallets(prev);
        const current =
          currentWallets.find((w) => w.wallet === walletName)?.balance ?? 0;
        const diff = Number((actualBalance - current).toFixed(2));
        if (Math.abs(diff) < 0.005) return prev;

        const adjustmentTx: Transaction = {
          id: Date.now(),
          type: "adjustment",
          direction: diff > 0 ? "in" : "out",
          amount: Math.abs(diff),
          wallet: walletName,
          category: "Adjustment",
          date: formatLocalYMD(),
          note: "Balance match",
        };
        return withFreshSyncKey({
          ...prev,
          transactions: [adjustmentTx, ...prev.transactions],
        });
      });
    },
    [],
  );

  const addTransfer = useCallback(
    (
      fromWallet: string,
      toWallet: string,
      amount: number,
      fee = 0,
      note = "",
    ) => {
      setState((prev) => {
        const tx = {
          id: Date.now(),
          type: "transfer" as const,
          amount,
          wallet: fromWallet,
          toWallet,
          transferFee: fee,
          category: "Transfer",
          date: formatLocalYMD(),
          note: note || `${fromWallet} → ${toWallet}`,
        };
        return withFreshSyncKey({
          ...prev,
          transactions: [tx, ...prev.transactions],
        });
      });
    },
    [],
  );

  const deleteTransaction = useCallback((id: number) => {
    setState((prev) => withFreshSyncKey(TransactionService.delete(prev, id)));
  }, []);

  const updateTransaction = useCallback(
    (id: number, input: TransactionInput) => {
      setState((prev) =>
        withFreshSyncKey({
          ...prev,
          transactions: prev.transactions.map((tx) =>
            tx.id === id ? { ...tx, ...input, id } : tx,
          ),
        }),
      );
    },
    [],
  );

  const addCategory = useCallback((name: string) => {
    setState((prev) => CategoryService.add(prev, name));
  }, []);

  const deleteCategory = useCallback((name: string) => {
    setState((prev) => CategoryService.delete(prev, name));
  }, []);

  const renameCategory = useCallback((oldName: string, newName: string) => {
    setState((prev) => {
      let next = CategoryService.rename(prev, oldName, newName);
      next = TransactionService.updateCategoryName(next, oldName, newName);
      return next;
    });
  }, []);

  const addWallet = useCallback((name: string) => {
    setState((prev) => WalletService.add(prev, name));
  }, []);

  const deleteWallet = useCallback((name: string) => {
    setState((prev) => WalletService.delete(prev, name));
  }, []);

  const deleteWalletWithStrategy = useCallback(
    (name: string, strategy: "cascade" | "move", targetWallet?: string) => {
      setState((prev) => {
        let next = prev;
        const fallbackWallet =
          targetWallet || prev.wallets.find((w) => w !== name) || "Cash";
        if (strategy === "cascade") {
          next = TransactionService.deleteByWallet(next, name);
        } else if (strategy === "move" && targetWallet) {
          next = TransactionService.updateWalletName(next, name, targetWallet);
        }
        next = {
          ...next,
          loans: next.loans.map((l) =>
            l.walletName === name ? { ...l, walletName: fallbackWallet } : l,
          ),
          recurring: next.recurring.map((r) =>
            r.walletName === name ? { ...r, walletName: fallbackWallet } : r,
          ),
        };
        next = WalletService.delete(next, name);
        return next;
      });
    },
    [],
  );

  const updateWalletInitialBalance = useCallback(
    (walletName: string, newBalance: number) => {
      setState((prev) => ({
        ...prev,
        walletInitialBalances: {
          ...(prev.walletInitialBalances ?? {}),
          [walletName]: newBalance,
        },
      }));
    },
    [],
  );

  // Recurring
  const addRecurring = useCallback(
    (input: Omit<RecurringPayment, "id" | "nextDueDate">) => {
      setState((prev) => RecurringService.add(prev, input));
    },
    [],
  );

  const updateRecurring = useCallback(
    (id: number, patch: Partial<Omit<RecurringPayment, "id">>) => {
      setState((prev) => RecurringService.update(prev, id, patch));
    },
    [],
  );

  const deleteRecurring = useCallback((id: number) => {
    setState((prev) => RecurringService.delete(prev, id));
  }, []);

  const payRecurring = useCallback((id: number, walletOverride?: string) => {
    setState((prev) =>
      withFreshSyncKey(RecurringService.pay(prev, id, walletOverride)),
    );
  }, []);

  const undoPayRecurring = useCallback((id: number) => {
    setState((prev) => withFreshSyncKey(RecurringService.undoPay(prev, id)));
  }, []);

  // Loans
  const addLoan = useCallback((input: Omit<Loan, "id">) => {
    setState((prev) => withFreshSyncKey(LoanService.add(prev, input)));
  }, []);

  const deleteLoan = useCallback((id: number) => {
    setState((prev) => withFreshSyncKey(LoanService.delete(prev, id)));
  }, []);

  const payLoan = useCallback(
    (loanId: number, amount: number, walletOverride?: string) => {
      setState((prev) =>
        withFreshSyncKey(LoanService.pay(prev, loanId, amount, walletOverride)),
      );
    },
    [],
  );

  const settlePersonLoans = useCallback(
    (
      personName: string,
      direction: "borrowed" | "lent",
      amount: number,
      walletOverride?: string,
    ) => {
      setState((prev) =>
        withFreshSyncKey(
          LoanService.settlePerson(
            prev,
            personName,
            direction,
            amount,
            walletOverride,
          ),
        ),
      );
    },
    [],
  );

  const applyDailyLog = useCallback((nextState: MoneyState) => {
    setState((prev) => {
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(PRE_SYNC_KEY, JSON.stringify(prev));
        } catch {
          // ignore storage quota errors
        }
      }
      setCanUndoDailyLog(true);
      return nextState;
    });
  }, []);

  const undoLastDailyLog = useCallback((): boolean => {
    if (typeof window === "undefined") return false;
    try {
      const raw = window.localStorage.getItem(PRE_SYNC_KEY);
      if (!raw) return false;
      const previous = JSON.parse(raw) as MoneyState;
      window.localStorage.removeItem(PRE_SYNC_KEY);
      setCanUndoDailyLog(false);
      setState(previous);
      return true;
    } catch {
      return false;
    }
  }, []);

  // Budget goals
  const setBudgetGoal = useCallback(
    (category: string, monthlyLimit: number) => {
      setState((prev) => {
        const existing = prev.budgetGoals.filter(
          (g) => g.category !== category,
        );
        return {
          ...prev,
          budgetGoals: [...existing, { category, monthlyLimit }],
        };
      });
    },
    [],
  );

  const removeBudgetGoal = useCallback((category: string) => {
    setState((prev) => ({
      ...prev,
      budgetGoals: prev.budgetGoals.filter((g) => g.category !== category),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setState(cloneDemoState());
  }, []);

  const setShowCents = useCallback((value: boolean) => {
    setState((prev) => ({ ...prev, showCents: value }));
  }, []);

  const toggleShowCents = useCallback(() => {
    setState((prev) => ({ ...prev, showCents: !prev.showCents }));
  }, []);

  const setCurrencySymbol = useCallback((value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setState((prev) => ({ ...prev, currencySymbol: trimmed }));
  }, []);

  const setAccentColor = useCallback((hex: string) => {
    setState((prev) => ({ ...prev, accentColor: hex }));
  }, []);

  const toggleBalanceHidden = useCallback(() => {
    setState((prev) => ({ ...prev, balanceHidden: !prev.balanceHidden }));
  }, []);

  const setThemeMode = useCallback((mode: "light" | "dark" | "system") => {
    setState((prev) => ({ ...prev, themeMode: mode }));
  }, []);

  const toggleThemeMode = useCallback(() => {
    setState((prev) => {
      const currentlyDark =
        prev.themeMode === "dark" ||
        (prev.themeMode !== "light" &&
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      return {
        ...prev,
        themeMode: currentlyDark ? "light" : "dark",
      };
    });
  }, []);

  const exportBackup = useCallback(() => {
    if (typeof window === "undefined") return;
    const data = JSON.stringify(state, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `amartaka-backup-${formatLocalYMD()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importBackup = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json) as MoneyState;
      if (!parsed.wallets || !parsed.transactions) return false;
      const base = cloneDemoState();
      const nextState: MoneyState = {
        ...base,
        ...parsed,
        loans: (parsed.loans ?? []).map((l) => {
          const loan = l as Partial<Loan>;
          const durationMonths = loan.durationMonths || 12;
          const startDate = loan.startDate || formatLocalYMD();
          return {
            id: loan.id ?? Date.now(),
            lenderName: loan.lenderName ?? "Loan",
            direction: loan.direction ?? ("borrowed" as const),
            principal: loan.principal ?? 0,
            remaining: loan.remaining ?? loan.principal ?? 0,
            interestRate: loan.interestRate ?? 0,
            durationMonths,
            startDate,
            emiAmount: loan.emiAmount ?? 0,
            dueDate: loan.dueDate ?? startDate,
            walletName: loan.walletName ?? "Cash",
            note: loan.note,
          };
        }),
        budgetGoals: parsed.budgetGoals ?? [],
        accentColor: parsed.accentColor ?? base.accentColor,
        balanceHidden: false,
        recurring: (parsed.recurring ?? []).map((r) => {
          const rec = r as Partial<RecurringPayment>;
          return {
            id: rec.id ?? Date.now(),
            name: rec.name ?? "",
            amount: rec.amount ?? 0,
            walletName: rec.walletName ?? "Cash",
            category: rec.category ?? "Bills",
            type: rec.type ?? ("expense" as const),
            lastPaidDate: rec.lastPaidDate ?? null,
            nextDueDate: rec.nextDueDate ?? formatLocalYMD(),
            frequency: rec.frequency ?? ("monthly" as const),
            dueDay: rec.dueDay ?? 1,
          };
        }),
      };
      setState(nextState);
      applyThemeToDocument(findThemeByColor(nextState.accentColor));
      return true;
    } catch {
      return false;
    }
  }, []);

  const value: MoneyContextValue = useMemo(
    () => ({
      state,
      totals,
      walletBalances,
      spendingByCategory,
      topCategory: spendingByCategory[0],
      trend,
      recentTransactions: sortedTransactions.slice(0, 10),
      allTransactions: sortedTransactions,
      recurring: state.recurring,
      loans: state.loans,
      people,
      showCents: state.showCents,
      currencySymbol: state.currencySymbol,
      accentColor: state.accentColor,
      balanceHidden: state.balanceHidden,
      themeMode: state.themeMode ?? "system",
      isDarkMode,
      setThemeMode,
      toggleThemeMode,
      budgetGoals: state.budgetGoals,
      addTransaction,
      addBillSplit,
      addTransfer,
      reconcileWallet,
      deleteTransaction,
      updateTransaction,
      addCategory,
      deleteCategory,
      renameCategory,
      addWallet,
      deleteWallet,
      deleteWalletWithStrategy,
      updateWalletInitialBalance,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      payRecurring,
      undoPayRecurring,
      addLoan,
      deleteLoan,
      payLoan,
      settlePersonLoans,
      setBudgetGoal,
      removeBudgetGoal,
      resetDemoData,
      setShowCents,
      toggleShowCents,
      setCurrencySymbol,
      setAccentColor,
      toggleBalanceHidden,
      exportBackup,
      importBackup,
      applyDailyLog,
      undoLastDailyLog,
      canUndoDailyLog,
      isReady,
    }),
    [
      state,
      totals,
      walletBalances,
      spendingByCategory,
      trend,
      sortedTransactions,
      people,
      isDarkMode,
      setThemeMode,
      toggleThemeMode,
      addTransaction,
      addBillSplit,
      addTransfer,
      reconcileWallet,
      deleteTransaction,
      updateTransaction,
      addCategory,
      deleteCategory,
      renameCategory,
      addWallet,
      deleteWallet,
      deleteWalletWithStrategy,
      updateWalletInitialBalance,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      payRecurring,
      undoPayRecurring,
      addLoan,
      deleteLoan,
      payLoan,
      settlePersonLoans,
      setBudgetGoal,
      removeBudgetGoal,
      resetDemoData,
      setShowCents,
      toggleShowCents,
      setCurrencySymbol,
      setAccentColor,
      toggleBalanceHidden,
      exportBackup,
      importBackup,
      applyDailyLog,
      undoLastDailyLog,
      canUndoDailyLog,
      isReady,
    ],
  );

  return (
    <MoneyContext.Provider value={value}>{children}</MoneyContext.Provider>
  );
}

export function useMoney() {
  const context = useContext(MoneyContext);
  if (!context) throw new Error("useMoney must be used within a MoneyProvider");
  return context;
}
