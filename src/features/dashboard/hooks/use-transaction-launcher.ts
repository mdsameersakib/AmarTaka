import { useState } from "react";
import { formatLocalYMD } from "@/lib/date";
import { useMoney } from "@/providers/money-provider";
import type {
  BillSplitInput,
  TransactionInput,
  TransactionType,
} from "@/types/money";

export function useTransactionLauncher() {
  const { state, addTransaction, addBillSplit } = useMoney();

  const [isTypeSelectorOpen, setIsTypeSelectorOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formType, setFormType] = useState<TransactionType>("expense");
  const [formData, setFormData] = useState<TransactionInput>({
    type: "expense",
    amount: 0,
    wallet: state.wallets[0] ?? "",
    category: state.categories[0] ?? "",
    date: formatLocalYMD(),
    note: "",
    direction: "in",
    person: "",
  });

  const openForm = (type: TransactionType) => {
    setFormType(type);
    setFormData({
      type,
      amount: 0,
      wallet: state.wallets[0] ?? "",
      category:
        type === "pass_through" ? "Held" : (state.categories[0] ?? "Food"),
      date: formatLocalYMD(),
      note: "",
      direction: "in",
      person: "",
    });
    setIsFormOpen(true);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formData.wallet || !formData.date || Number(formData.amount) <= 0) {
      return;
    }
    addTransaction({
      ...formData,
      type: formType,
      category:
        formType === "pass_through" ? "Held" : formData.category || "Other",
      amount: Number(formData.amount),
    });
    setIsFormOpen(false);
  };

  const handleBillSplitSubmit = (input: BillSplitInput) => {
    addBillSplit(input);
    setIsFormOpen(false);
  };

  return {
    isTypeSelectorOpen,
    setIsTypeSelectorOpen,
    isFormOpen,
    setIsFormOpen,
    formType,
    formData,
    setFormData,
    openForm,
    handleSubmit,
    handleBillSplitSubmit,
  };
}
