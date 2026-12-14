import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { EventFormScreen } from "../../../../../../src/components/event-form-screen";
import { apiFetch } from "../../../../../../src/lib/api";
import type { AssetDetail, AssetEvent, CatalogItem } from "../../../../../../src/lib/types";
import { colors } from "../../../../../../src/theme";

export default function EditHistoryScreen() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId: string }>();
  const [event, setEvent] = useState<AssetEvent | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!id || !eventId) return;
    Promise.all([apiFetch<AssetDetail>(`/api/v1/assets/${id}`), apiFetch<CatalogItem[]>("/api/v1/admin/catalog")])
      .then(([asset, items]) => { const selected = asset.events.find((value) => value.id === eventId); if (!selected) throw new Error("Không tìm thấy lịch sử."); setEvent(selected); setCatalog(items); })
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải lịch sử."));
  }, [id, eventId]);
  if (error) return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>;
  if (!event || !catalog || !id) return <View style={styles.center}><ActivityIndicator color={colors.brand} size="large" /></View>;
  return <EventFormScreen assetId={id} catalogItems={catalog} event={event} />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }, error: { color: colors.danger } });
