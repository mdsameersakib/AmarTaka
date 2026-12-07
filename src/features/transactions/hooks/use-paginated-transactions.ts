import { useEffect, useMemo, useState } from "react";
import type { Transaction } from "@/types/money";

export function usePaginatedTransactions(
  filteredTransactions: Transaction[],
  daysPerPage = 7,
) {
  const [page, setPage] = useState(1);

  // Reset page when filters change
  // biome-ignore lint/correctness/useExhaustiveDependencies: filteredTransactions is a function argument and critical for this effect
  useEffect(() => {
    setPage(1);
  }, [filteredTransactions]);

  const allGroups = useMemo(() => {
    const groups: { date: string; items: Transaction[] }[] = [];
    const byKey = new Map<string, { date: string; items: Transaction[] }>();

    filteredTransactions.forEach((tx) => {
      const key = tx.date.slice(0, 10);
      let group = byKey.get(key);
      if (!group) {
        group = { date: key, items: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      group.items.push(tx);
    });

    return groups;
  }, [filteredTransactions]);

  const groupedByDate = useMemo(() => {
    return allGroups.slice(0, page * daysPerPage);
  }, [allGroups, page, daysPerPage]);

  const displayedTransactions = useMemo(
    () => groupedByDate.flatMap((g) => g.items),
    [groupedByDate],
  );

  const hasMore = groupedByDate.length < allGroups.length;

  const loadMore = () => {
    if (hasMore) {
      setPage((prev) => prev + 1);
    }
  };

  return { displayedTransactions, groupedByDate, hasMore, loadMore };
}
