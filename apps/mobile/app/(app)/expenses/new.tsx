import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { ExpenseFormScreen } from "../../../src/components/expense-form-screen";
import { apiFetch } from "../../../src/lib/api";
import type { AssetSummary, CatalogItem } from "../../../src/lib/types";
import { colors } from "../../../src/theme";

export default function NewExpenseScreen() {
  const [assets, setAssets] = useState<AssetSummary[] | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch<AssetSummary[]>("/api/v1/assets"), apiFetch<CatalogItem[]>("/api/v1/admin/catalog")])
      .then(([loadedAssets, loadedCatalog]) => { setAssets(loadedAssets); setCatalogItems(loadedCatalog); })
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải dữ liệu."));
  }, []);

  if (error) return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>;
  if (!assets || !catalogItems) return <View style={styles.center}><ActivityIndicator color={colors.brand} size="large" /></View>;
  return <ExpenseFormScreen assets={assets} catalogItems={catalogItems} />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: colors.canvas }, error: { color: colors.danger, textAlign: "center" } });
