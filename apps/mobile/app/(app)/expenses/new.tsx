import { useEffect, useState } from "react";

import { ExpenseFormScreen } from "../../../src/components/expense-form-screen";
import { LoadingScreen } from "../../../src/components/ui";
import { apiFetch } from "../../../src/lib/api";
import type { AssetSummary, CatalogItem } from "../../../src/lib/types";

export default function NewExpenseScreen() {
  const [assets, setAssets] = useState<AssetSummary[] | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch<AssetSummary[]>("/api/v1/assets"), apiFetch<CatalogItem[]>("/api/v1/admin/catalog")])
      .then(([loadedAssets, loadedCatalog]) => { setAssets(loadedAssets); setCatalogItems(loadedCatalog); })
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải dữ liệu."));
  }, []);

  if (error || !assets || !catalogItems) return <LoadingScreen error={error} />;
  return <ExpenseFormScreen assets={assets} catalogItems={catalogItems} />;
}
