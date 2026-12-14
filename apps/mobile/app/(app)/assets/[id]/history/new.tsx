import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { EventFormScreen } from "../../../../../src/components/event-form-screen";
import { apiFetch } from "../../../../../src/lib/api";
import type { CatalogItem } from "../../../../../src/lib/types";
import { colors } from "../../../../../src/theme";

export default function NewHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [catalog, setCatalog] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { apiFetch<CatalogItem[]>("/api/v1/admin/catalog").then(setCatalog).catch((value) => setError(value instanceof Error ? value.message : "Không thể tải danh mục.")); }, []);
  if (error) return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>;
  if (!catalog || !id) return <View style={styles.center}><ActivityIndicator color={colors.brand} size="large" /></View>;
  return <EventFormScreen assetId={id} catalogItems={catalog} />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }, error: { color: colors.danger } });
