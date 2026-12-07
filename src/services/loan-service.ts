import { formatLocalYMD } from "@/lib/date";
import type { Loan, MoneyState } from "@/types/money";

export function calculateMonthlyEmi(
  principal: number,
  interestRate: number,
  durationMonths: number,
): number {
  if (!principal || durationMonths <= 0) return 0;
  if (interestRate > 0) {
    const total =
      principal * (1 + (interestRate / 100) * (durationMonths / 12));
    return Math.round(total / durationMonths);
  }
  return Math.round(principal / durationMonths);
}

export function computeNextLoanDueDate(
  startDate: string,
  durationMonths: number,
): string {
  if (!startDate) return formatLocalYMD();
  const parts = startDate.split("-").map(Number);
  const startY = parts[0] || new Date().getFullYear();
  const startM = parts[1] || 1;
  const startD = parts[2] || 1;

  const now = new Date();
  const currentY = now.getFullYear();
  const currentM = now.getMonth() + 1;
  const currentD = now.getDate();

  let targetY = currentY;
  let targetM = currentM;
  if (currentD > startD) {
    targetM += 1;
    if (targetM > 12) {
      targetM = 1;
      targetY += 1;
    }
  }

  const totalMonths = startM - 1 + durationMonths;
  const endY = startY + Math.floor(totalMonths / 12);
  const endM = (totalMonths % 12) + 1;

  const pad = (n: number) => String(n).padStart(2, "0");
  const targetStr = `${targetY}-${pad(targetM)}-${pad(startD)}`;
  const endStr = `${endY}-${pad(endM)}-${pad(startD)}`;

  return targetStr > endStr ? endStr : targetStr;
}

export const LoanService = {
  add: (state: MoneyState, input: Omit<Loan, "id">): MoneyState => {
    const durationMonths = input.durationMonths || 12;
    const startDate = input.startDate || formatLocalYMD();
    const dueDate =
      input.dueDate || computeNextLoanDueDate(startDate, durationMonths);
    const emiAmount =
      input.emiAmount ||
      calculateMonthlyEmi(input.principal, input.interestRate, durationMonths);
    const loan: Loan = {
      ...input,
      durationMonths,
      startDate,
      dueDate,
      emiAmount,
      id: Date.now(),
    };
    return { ...state, loans: [loan, ...state.loans] };
  },

  delete: (state: MoneyState, id: number): MoneyState => ({
    ...state,
    loans: state.loans.filter((l) => l.id !== id),
  }),

  pay: (
    state: MoneyState,
    loanId: number,
    payAmount: number,
    walletOverride?: string,
  ): MoneyState => {
    const loan = state.loans.find((l) => l.id === loanId);
    if (!loan || loan.remaining <= 0) return state;

    const today = formatLocalYMD();
    const actualPay = Math.min(payAmount, loan.remaining);
    const chosenWallet = walletOverride || loan.walletName;
    const isBorrowed = loan.direction === "borrowed";

    const newTx = {
      id: Date.now(),
      type: "settlement" as const,
      direction: isBorrowed ? ("out" as const) : ("in" as const),
      amount: actualPay,
      wallet: chosenWallet,
      category: "Settlement",
      person: loan.lenderName,
      date: today,
      note: isBorrowed
        ? `Paid ${loan.lenderName}${loan.note ? ` (${loan.note})` : ""}`
        : `Received from ${loan.lenderName}${loan.note ? ` (${loan.note})` : ""}`,
    };

    const newRemaining = Math.max(0, loan.remaining - actualPay);
    const nextDue = computeNextLoanDueDate(loan.startDate, loan.durationMonths);

    return {
      ...state,
      transactions: [newTx, ...state.transactions],
      loans: state.loans.map((l) =>
        l.id === loanId
          ? { ...l, remaining: newRemaining, dueDate: nextDue }
          : l,
      ),
    };
  },

  settlePerson: (
    state: MoneyState,
    personName: string,
    direction: "borrowed" | "lent",
    payAmount: number,
    walletOverride?: string,
  ): MoneyState => {
    const normalized = personName.trim().toLowerCase();
    // Oldest active loans first (FIFO)
    const matching = state.loans
      .filter(
        (l) =>
          l.lenderName.trim().toLowerCase() === normalized &&
          l.direction === direction &&
          l.remaining > 0,
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    if (matching.length === 0 || payAmount <= 0) return state;

    let leftToApply = payAmount;
    let totalApplied = 0;
    const updatedMap = new Map<number, number>();

    for (const loan of matching) {
      if (leftToApply <= 0) break;
      const take = Math.min(loan.remaining, leftToApply);
      updatedMap.set(loan.id, Math.max(0, loan.remaining - take));
      leftToApply -= take;
      totalApplied += take;
    }

    if (totalApplied <= 0) return state;

    const today = formatLocalYMD();
    const chosenWallet =
      walletOverride || matching[0]?.walletName || state.wallets[0] || "Cash";
    const isBorrowed = direction === "borrowed";

    const newTx = {
      id: Date.now(),
      type: "settlement" as const,
      direction: isBorrowed ? ("out" as const) : ("in" as const),
      amount: totalApplied,
      wallet: chosenWallet,
      category: "Settlement",
      person: personName,
      date: today,
      note: isBorrowed
        ? `Settled with ${personName}`
        : `Received from ${personName}`,
    };

    return {
      ...state,
      transactions: [newTx, ...state.transactions],
      loans: state.loans.map((l) =>
        updatedMap.has(l.id)
          ? {
              ...l,
              remaining: updatedMap.get(l.id) ?? l.remaining,
              dueDate: computeNextLoanDueDate(l.startDate, l.durationMonths),
            }
          : l,
      ),
    };
  },

  update: (
    state: MoneyState,
    id: number,
    patch: Partial<Omit<Loan, "id">>,
  ): MoneyState => ({
    ...state,
    loans: state.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)),
  }),
};
