import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { DocumentUpload } from "../../../src/components/document-upload";
import { apiFetch } from "../../../src/lib/api";
import type { AssetDetail, AssetEvent } from "../../../src/lib/types";
import { colors } from "../../../src/theme";

function EventCard({ assetId, canManage, event }: { assetId: string; canManage: boolean; event: AssetEvent }) {
  const itemCost = event.items.reduce(
    (total, item) => total + Number(item.quantity) * Number(item.unitPrice ?? 0),
    0,
  );
  const totalCost = Number(event.laborCost ?? 0) + Number(event.otherCost ?? 0) + itemCost;

  return (
    <View style={styles.eventCard}>
      <Text style={styles.eventDate}>{new Date(event.occurredAt).toLocaleDateString("vi-VN")} · {event.type}</Text>
      <Text style={styles.eventTitle}>{event.title}</Text>
      {event.serviceProvider ? <Text style={styles.meta}>{event.serviceProvider}</Text> : null}
      {event.description ? <Text style={styles.description}>{event.description}</Text> : null}
      {event.items.map((item) => (
        <View key={item.id} style={styles.itemRow}>
          <Text style={styles.itemName}>{item.name}{item.partNumber ? ` · ${item.partNumber}` : ""}</Text>
          <Text style={styles.meta}>{Number(item.quantity).toLocaleString("vi-VN")} {item.unit ?? "đơn vị"}{item.unitPrice ? ` × ${Number(item.unitPrice).toLocaleString("vi-VN")} ₫` : ""}</Text>
        </View>
      ))}
      <Text style={styles.eventCost}>{totalCost.toLocaleString("vi-VN")} {event.currency}</Text>
      {canManage ? <Pressable onPress={() => router.push(`/assets/${assetId}/history/${event.id}/edit`)}><Text style={styles.editLink}>Chỉnh sửa lịch sử</Text></Pressable> : null}
    </View>
  );
}

export default function AssetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAsset = useCallback(async (refreshing = false) => {
    if (!id) return;
    refreshing ? setIsRefreshing(true) : setIsLoading(true);
    setError("");
    try {
      setAsset(await apiFetch<AssetDetail>(`/api/v1/assets/${id}`));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải tài sản.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void loadAsset(); }, [loadAsset]));

  if (isLoading && !asset) {
    return <View style={styles.loading}><ActivityIndicator color={colors.brand} size="large" /></View>;
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl onRefresh={() => void loadAsset(true)} refreshing={isRefreshing} tintColor={colors.brand} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {asset ? (
        <>
          <Text style={styles.eyebrow}>{asset.type}</Text>
          <Text style={styles.title}>{asset.name}</Text>
          <Text style={styles.status}>{asset.status}</Text>
          {asset.canManage ? <View style={styles.actions}>
            <Pressable onPress={() => router.push(`/assets/${asset.id}/edit`)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Chỉnh sửa</Text></Pressable>
            <Pressable onPress={() => router.push(`/assets/${asset.id}/history/new`)} style={styles.primaryButton}><Text style={styles.primaryButtonText}>＋ Thêm lịch sử</Text></Pressable>
          </View> : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin</Text>
            <Text style={styles.detail}>Hãng: {asset.brand ?? "Chưa có"}</Text>
            <Text style={styles.detail}>Model: {asset.model ?? "Chưa có"}</Text>
            <Text style={styles.detail}>Số sê-ri: {asset.serialNumber ?? "Chưa có"}</Text>
            <Text style={styles.detail}>Vị trí: {asset.location ?? "Chưa có"}</Text>
            <Text style={styles.detail}>Giá mua: {asset.purchasePrice ? `${Number(asset.purchasePrice).toLocaleString("vi-VN")} ${asset.currency}` : "Chưa có"}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Lịch sử ({asset.events.length})</Text>
            {asset.events.length > 0 ? asset.events.map((event) => <EventCard assetId={asset.id} canManage={asset.canManage} event={event} key={event.id} />) : <Text style={styles.empty}>Chưa có lịch sử.</Text>}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Giấy tờ và hình ảnh ({asset.documents.length})</Text>
            {asset.canManage ? <DocumentUpload assetId={asset.id} onUploaded={() => void loadAsset(true)} /> : null}
            {asset.documents.map((document) => (
              <View key={document.id} style={styles.documentRow}>
                <View><Text style={styles.itemName}>{document.documentType}</Text><Text style={styles.meta}>{document.fileName}</Text></View>
                <Text style={styles.meta}>{(document.bytes / 1024 / 1024).toFixed(2)} MB</Text>
              </View>
            ))}
            {asset.documents.length === 0 ? <Text style={styles.empty}>Chưa có giấy tờ.</Text> : null}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  container: { padding: 20, paddingBottom: 50 },
  error: { padding: 12, marginBottom: 14, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase" },
  title: { marginTop: 6, color: colors.ink, fontSize: 30, fontWeight: "900" },
  status: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 6, marginTop: 12, color: colors.brand, borderRadius: 999, backgroundColor: "#e5f2ed", fontSize: 12, fontWeight: "800", overflow: "hidden" },
  actions: { flexDirection: "row", gap: 9, marginTop: 16 }, primaryButton: { flex: 1, minHeight: 45, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.brand }, primaryButtonText: { color: "white", fontWeight: "900" }, secondaryButton: { flex: 1, minHeight: 45, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10, backgroundColor: colors.surface }, secondaryButtonText: { color: colors.ink, fontWeight: "900" },
  section: { padding: 18, marginTop: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.surface },
  sectionTitle: { marginBottom: 14, color: colors.ink, fontSize: 19, fontWeight: "900" },
  detail: { paddingVertical: 8, color: colors.ink, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  eventCard: { paddingVertical: 15, borderTopWidth: 1, borderTopColor: colors.line },
  eventDate: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  eventTitle: { marginTop: 5, color: colors.ink, fontSize: 16, fontWeight: "900" },
  description: { marginTop: 8, color: colors.ink, lineHeight: 20 },
  meta: { marginTop: 4, color: colors.muted, fontSize: 12 },
  itemRow: { padding: 10, marginTop: 9, borderRadius: 9, backgroundColor: colors.canvas },
  itemName: { color: colors.ink, fontWeight: "800" },
  eventCost: { marginTop: 12, color: colors.brand, fontWeight: "900", textAlign: "right" },
  editLink: { marginTop: 9, color: colors.brand, fontSize: 12, fontWeight: "800", textAlign: "right" },
  documentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 11, borderTopWidth: 1, borderTopColor: colors.line },
  empty: { color: colors.muted },
});
