import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { ExpenseFormScreen } from "../../../../src/components/expense-form-screen";
import { LoadingScreen } from "../../../../src/components/ui";
import { apiFetch } from "../../../../src/lib/api";
import type { AssetSummary, CatalogItem, ExpenseTransaction } from "../../../../src/lib/types";

export default function EditExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [expense, setExpense] = useState<ExpenseTransaction | null>(null);
  const [assets, setAssets] = useState<AssetSummary[] | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([apiFetch<ExpenseTransaction>(`/api/v1/expenses/${id}`), apiFetch<AssetSummary[]>("/api/v1/assets"), apiFetch<CatalogItem[]>("/api/v1/admin/catalog")])
      .then(([loadedExpense, loadedAssets, loadedCatalog]) => { setExpense(loadedExpense); setAssets(loadedAssets); setCatalogItems(loadedCatalog); })
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải khoản chi."));
  }, [id]);

  if (error || !expense || !assets || !catalogItems) return <LoadingScreen error={error} />;
  return <ExpenseFormScreen assets={assets} catalogItems={catalogItems} expense={expense} />;
}
