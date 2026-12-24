import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { ExpenseFormScreen } from "../../../../src/components/expense-form-screen";
import { ExpenseImages } from "../../../../src/components/expense-images";
import { LoadingScreen } from "../../../../src/components/ui";
import { apiFetch } from "../../../../src/lib/api";
import { loadActiveSpaceMembers } from "../../../../src/lib/space-members";
import type { AssetSummary, CatalogItem, ExpenseTransaction, SpaceMember } from "../../../../src/lib/types";

export default function EditExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [expense, setExpense] = useState<ExpenseTransaction | null>(null);
  const [assets, setAssets] = useState<AssetSummary[] | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[] | null>(null);
  const [members, setMembers] = useState<SpaceMember[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([apiFetch<ExpenseTransaction>(`/api/v1/expenses/${id}`), apiFetch<AssetSummary[]>("/api/v1/assets"), apiFetch<CatalogItem[]>("/api/v1/admin/catalog"), loadActiveSpaceMembers().catch(() => [])])
      .then(([loadedExpense, loadedAssets, loadedCatalog, loadedMembers]) => { setExpense(loadedExpense); setAssets(loadedAssets); setCatalogItems(loadedCatalog); setMembers(loadedMembers); })
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải khoản chi."));
  }, [id]);

  if (error || !expense || !assets || !catalogItems) return <LoadingScreen error={error} />;
  return <ExpenseFormScreen assets={assets} catalogItems={catalogItems} expense={expense} footer={<ExpenseImages expenseId={expense.id} />} members={members} />;
}
