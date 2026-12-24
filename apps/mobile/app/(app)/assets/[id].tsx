import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AssetDeadlines } from "../../../src/components/asset-deadlines";
import { DocumentUpload } from "../../../src/components/document-upload";
import { AssetStatusBadge, Button, Card, EmptyNote, ErrorMessage, LoadingScreen, Section, TextAction } from "../../../src/components/ui";
import { apiFetch } from "../../../src/lib/api";
import { getDaysLeft } from "../../../src/lib/deadline";
import { formatCurrency, formatDate } from "../../../src/lib/format";
import type { AssetDetail, AssetEvent } from "../../../src/lib/types";
import { colors, spacing } from "../../../src/theme";

function describeWarranty(date: string) {
  const daysLeft = getDaysLeft(date);
  return `${formatDate(`${date}T00:00:00`)} · ${daysLeft < 0 ? "đã hết bảo hành" : `còn ${daysLeft} ngày`}`;
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, !value && styles.detailEmpty]}>{value || "Chưa có"}</Text>
    </View>
  );
}

function EventItem({ assetId, canManage, event }: { assetId: string; canManage: boolean; event: AssetEvent }) {
  const itemCost = event.items.reduce(
    (total, item) => total + Number(item.quantity) * Number(item.unitPrice ?? 0),
    0,
  );
  const totalCost = Number(event.laborCost ?? 0) + Number(event.otherCost ?? 0) + itemCost;

  return (
    <View style={styles.listItem}>
      <Text style={styles.meta}>{formatDate(event.occurredAt)} · {event.type}</Text>
      <Text style={styles.itemTitle}>{event.title}</Text>
      {event.serviceProvider ? <Text style={styles.meta}>{event.serviceProvider}</Text> : null}
      {event.description ? <Text style={styles.description}>{event.description}</Text> : null}
      {event.items.map((item) => (
        <View key={item.id} style={styles.part}>
          <Text style={styles.partName}>{item.name}{item.partNumber ? ` · ${item.partNumber}` : ""}</Text>
          <Text style={styles.meta}>{Number(item.quantity).toLocaleString("vi-VN")} {item.unit ?? "đơn vị"}{item.unitPrice ? ` × ${formatCurrency(item.unitPrice, event.currency)}` : ""}</Text>
        </View>
      ))}
      <View style={styles.eventFooter}>
        {canManage ? <TextAction label="Chỉnh sửa" onPress={() => router.push(`/assets/${assetId}/history/${event.id}/edit`)} /> : <View />}
        <Text style={styles.eventCost}>{formatCurrency(totalCost, event.currency)}</Text>
      </View>
    </View>
  );
}

export default function AssetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadAsset = useCallback(async (refreshing = false) => {
    if (!id) return;
    if (refreshing) setIsRefreshing(true);
    setError("");
    try {
      setAsset(await apiFetch<AssetDetail>(`/api/v1/assets/${id}`));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải tài sản.");
    } finally {
      setIsRefreshing(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void loadAsset(); }, [loadAsset]));

  async function moveToTrash() {
    setIsDeleting(true);
    try {
      await apiFetch(`/api/v1/assets/${id}`, { method: "DELETE" });
      router.dismissTo("/assets");
    } catch (deleteError) {
      setIsDeleting(false);
      Alert.alert("Chưa xóa được tài sản", deleteError instanceof Error ? deleteError.message : "Hãy thử lại sau.");
    }
  }

  function confirmMoveToTrash(name: string) {
    Alert.alert(
      "Đưa vào thùng rác?",
      `"${name}" sẽ ẩn khỏi mọi không gian và bị xóa vĩnh viễn sau 7 ngày. Trong thời gian đó, chủ không gian có thể khôi phục trên web.`,
      [
        { text: "Hủy", style: "cancel" },
        { text: "Đưa vào thùng rác", style: "destructive", onPress: () => void moveToTrash() },
      ],
    );
  }

  if (!asset) return <LoadingScreen error={error} />;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      refreshControl={<RefreshControl onRefresh={() => void loadAsset(true)} refreshing={isRefreshing} />}
    >
      <ErrorMessage message={error} />
      <Card>
        <Text style={styles.meta}>{asset.type}</Text>
        <Text style={styles.title}>{asset.name}</Text>
        <AssetStatusBadge status={asset.status} />
        {asset.canManage ? (
          <View style={styles.actions}>
            <Button icon="create-outline" label="Sửa" onPress={() => router.push(`/assets/${asset.id}/edit`)} style={styles.action} variant="secondary" />
            <Button icon="add" label="Lịch sử" onPress={() => router.push(`/assets/${asset.id}/history/new`)} style={styles.action} />
          </View>
        ) : null}
      </Card>

      <Section title="Thông tin">
        <DetailRow label="Hãng" value={asset.brand} />
        <DetailRow label="Model" value={asset.model} />
        <DetailRow label="Số sê-ri" value={asset.serialNumber} />
        <DetailRow label="Vị trí" value={asset.location} />
        <DetailRow label="Ngày mua" value={asset.purchaseDate ? formatDate(asset.purchaseDate) : null} />
        <DetailRow label="Bảo hành đến" value={asset.warrantyExpiresAt ? describeWarranty(asset.warrantyExpiresAt) : null} />
        <DetailRow label="Giá mua" value={asset.purchasePrice ? formatCurrency(asset.purchasePrice, asset.currency) : null} />
        {asset.description ? <Text style={styles.description}>{asset.description}</Text> : null}
      </Section>

      <Section title="Hạn giấy tờ">
        <AssetDeadlines assetId={asset.id} canManage={asset.canManage} deadlines={asset.deadlines ?? []} onChanged={() => void loadAsset(true)} />
      </Section>

      <Section title={`Lịch sử (${asset.events.length})`}>
        {asset.events.length > 0
          ? asset.events.map((event) => <EventItem assetId={asset.id} canManage={asset.canManage} event={event} key={event.id} />)
          : <EmptyNote>Chưa có lịch sử.</EmptyNote>}
      </Section>

      <Section title={`Giấy tờ và hình ảnh (${asset.documents.length})`}>
        {asset.canManage ? <DocumentUpload assetId={asset.id} onUploaded={() => void loadAsset(true)} /> : null}
        {asset.documents.map((document) => (
          <View key={document.id} style={[styles.listItem, styles.document]}>
            <Ionicons color={colors.brand} name="document-text-outline" size={22} />
            <View style={styles.documentText}>
              <Text style={styles.partName}>{document.documentType}</Text>
              <Text numberOfLines={1} style={styles.meta}>{document.fileName}</Text>
            </View>
            <Text style={styles.meta}>{(document.bytes / 1024 / 1024).toFixed(2)} MB</Text>
          </View>
        ))}
        {asset.documents.length === 0 ? <EmptyNote>Chưa có giấy tờ.</EmptyNote> : null}
      </Section>

      {asset.canManage ? (
        <Button disabled={isDeleting} icon="trash-outline" label={isDeleting ? "Đang chuyển..." : "Đưa vào thùng rác"} onPress={() => confirmMoveToTrash(asset.name)} variant="danger" />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.gap, padding: spacing.page },
  title: { marginTop: 2, marginBottom: 10, color: colors.ink, fontSize: 22, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  action: { flex: 1 },
  meta: { color: colors.muted, fontSize: 13 },
  detailRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.gap, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line },
  detailLabel: { color: colors.muted, fontSize: 14 },
  detailValue: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: "500", textAlign: "right" },
  detailEmpty: { color: colors.placeholder, fontWeight: "400" },
  listItem: { gap: 2, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  itemTitle: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  description: { marginTop: 8, color: colors.ink, fontSize: 14, lineHeight: 20 },
  part: { padding: 10, marginTop: 8, borderRadius: 8, backgroundColor: colors.canvas },
  partName: { color: colors.ink, fontSize: 14, fontWeight: "500" },
  eventFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  eventCost: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  document: { flexDirection: "row", alignItems: "center", gap: 10 },
  documentText: { flex: 1, minWidth: 0 },
});
