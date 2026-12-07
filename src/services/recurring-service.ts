import { formatLocalYMD } from "@/lib/date";
import type {
  MoneyState,
  RecurringFrequency,
  RecurringPayment,
} from "@/types/money";

function computeNextDueDate(
  frequency: RecurringFrequency,
  dueDay: number,
  from: Date,
  isAdvance = false,
): string {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);

  if (frequency === "monthly") {
    const candidate = new Date(d.getFullYear(), d.getMonth(), dueDay);
    candidate.setHours(0, 0, 0, 0);
    if (isAdvance ? candidate <= d : candidate < d) {
      candidate.setMonth(candidate.getMonth() + 1);
    }
    return formatLocalYMD(candidate);
  }
  if (frequency === "yearly") {
    const candidate = new Date(d.getFullYear(), d.getMonth(), dueDay);
    candidate.setHours(0, 0, 0, 0);
    if (isAdvance ? candidate <= d : candidate < d) {
      candidate.setFullYear(candidate.getFullYear() + 1);
    }
    return formatLocalYMD(candidate);
  }
  // weekly: dueDay = 0 (Sun) ... 6 (Sat)
  let diff = (dueDay - d.getDay() + 7) % 7;
  if (isAdvance && diff === 0) diff = 7;
  const next = new Date(d);
  next.setDate(d.getDate() + diff);
  return formatLocalYMD(next);
}

export function isRecurringPaidThisCycle(
  item: RecurringPayment,
  todayStr = formatLocalYMD(),
): boolean {
  if (!item.lastPaidDate) return false;
  const paidYMD = item.lastPaidDate.slice(0, 10);
  if (item.frequency === "monthly") {
    return paidYMD.slice(0, 7) === todayStr.slice(0, 7);
  }
  if (item.frequency === "yearly") {
    return paidYMD.slice(0, 4) === todayStr.slice(0, 4);
  }
  // weekly: check if paid within the same Sunday-Saturday calendar week
  const [py, pm, pd] = paidYMD.split("-").map(Number);
  const [ty, tm, td] = todayStr.split("-").map(Number);
  if (!py || !pm || !pd || !ty || !tm || !td) return false;
  const paidDate = new Date(py, pm - 1, pd);
  const todayDate = new Date(ty, tm - 1, td);
  const startOfWeek = new Date(todayDate);
  startOfWeek.setDate(todayDate.getDate() - todayDate.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);
  return paidDate >= startOfWeek && paidDate <= endOfWeek;
}

export const RecurringService = {
  add: (
    state: MoneyState,
    input: Omit<RecurringPayment, "id" | "nextDueDate">,
  ): MoneyState => {
    const nextDueDate = computeNextDueDate(
      input.frequency,
      input.dueDay,
      input.lastPaidDate ? new Date(input.lastPaidDate) : new Date(),
      Boolean(input.lastPaidDate),
    );
    const item: RecurringPayment = {
      ...input,
      id: Date.now(),
      nextDueDate,
    };
    return { ...state, recurring: [item, ...state.recurring] };
  },

  delete: (state: MoneyState, id: number): MoneyState => ({
    ...state,
    recurring: state.recurring.filter((r) => r.id !== id),
  }),

  update: (
    state: MoneyState,
    id: number,
    patch: Partial<Omit<RecurringPayment, "id">>,
  ): MoneyState => ({
    ...state,
    recurring: state.recurring.map((r) => {
      if (r.id !== id) return r;
      const updated = { ...r, ...patch };
      updated.nextDueDate = computeNextDueDate(
        updated.frequency,
        updated.dueDay,
        updated.lastPaidDate ? new Date(updated.lastPaidDate) : new Date(),
        Boolean(updated.lastPaidDate),
      );
      return updated;
    }),
  }),

  pay: (state: MoneyState, id: number, walletOverride?: string): MoneyState => {
    const item = state.recurring.find((r) => r.id === id);
    if (!item) return state;

    const today = formatLocalYMD();
    const chosenWallet = walletOverride || item.walletName;

    // create a transaction
    const newTx = {
      id: Date.now(),
      type: item.type,
      amount: item.amount,
      wallet: chosenWallet,
      category: item.category,
      date: today,
      note: `Recurring: ${item.name}`,
    };

    const nextDueDate = computeNextDueDate(
      item.frequency,
      item.dueDay,
      new Date(),
      true,
    );

    return {
      ...state,
      transactions: [newTx, ...state.transactions],
      recurring: state.recurring.map((r) =>
        r.id === id ? { ...r, lastPaidDate: today, nextDueDate } : r,
      ),
    };
  },

  undoPay: (state: MoneyState, id: number): MoneyState => {
    const item = state.recurring.find((r) => r.id === id);
    if (!item || !item.lastPaidDate) return state;

    const paidDate = item.lastPaidDate;
    const expectedNote = `Recurring: ${item.name}`;
    let removed = false;
    const transactions = state.transactions.filter((tx) => {
      if (
        !removed &&
        tx.note === expectedNote &&
        tx.date.slice(0, 10) === paidDate.slice(0, 10) &&
        tx.amount === item.amount
      ) {
        removed = true;
        return false;
      }
      return true;
    });

    const nextDueDate = computeNextDueDate(
      item.frequency,
      item.dueDay,
      new Date(),
      false,
    );

    return {
      ...state,
      transactions,
      recurring: state.recurring.map((r) =>
        r.id === id ? { ...r, lastPaidDate: null, nextDueDate } : r,
      ),
    };
  },

  getOverdue: (recurring: RecurringPayment[]): RecurringPayment[] => {
    const today = formatLocalYMD();
    return recurring.filter((r) => r.nextDueDate <= today);
  },

  getDueSoon: (recurring: RecurringPayment[], days = 5): RecurringPayment[] => {
    const today = new Date();
    const soon = new Date();
    soon.setDate(today.getDate() + days);
    const soonStr = formatLocalYMD(soon);
    const todayStr = formatLocalYMD(today);
    return recurring.filter(
      (r) => r.nextDueDate > todayStr && r.nextDueDate <= soonStr,
    );
  },
};
