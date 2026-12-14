import { ASSET_EVENT_TYPES } from "@qlts/domain";
import { Picker } from "@react-native-picker/picker";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { apiFetch } from "../lib/api";
import type { AssetEvent, CatalogItem } from "../lib/types";
import { colors } from "../theme";

type EventItemDraft = {
  key: number;
  catalogItemId: string;
  name: string;
  partNumber: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  warrantyUntil: string;
  notes: string;
};

function today() {
  const value = new Date();
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function EventFormScreen({ assetId, event, catalogItems }: { assetId: string; event?: AssetEvent; catalogItems: CatalogItem[] }) {
  const [type, setType] = useState(event?.type ?? "Bảo trì hoặc bảo dưỡng");
  const [occurredAt, setOccurredAt] = useState(event?.occurredAt ?? today());
  const [title, setTitle] = useState(event?.title ?? "");
  const [serviceProvider, setServiceProvider] = useState(event?.serviceProvider ?? "");
  const [serviceLocation, setServiceLocation] = useState(event?.serviceLocation ?? "");
  const [usageValue, setUsageValue] = useState(event?.usageValue ?? "");
  const [usageUnit, setUsageUnit] = useState(event?.usageUnit ?? "");
  const [laborCost, setLaborCost] = useState(event?.laborCost ?? "");
  const [otherCost, setOtherCost] = useState(event?.otherCost ?? "");
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState(event?.nextMaintenanceDate ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [items, setItems] = useState<EventItemDraft[]>(event?.items.map((item, index) => ({
    key: index + 1, catalogItemId: item.catalogItemId ?? "", name: item.name, partNumber: item.partNumber ?? "",
    quantity: item.quantity, unit: item.unit ?? "", unitPrice: item.unitPrice ?? "",
    warrantyUntil: item.warrantyUntil ?? "", notes: item.notes ?? "",
  })) ?? []);
  const [nextKey, setNextKey] = useState(items.length + 1);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateItem(key: number, values: Partial<EventItemDraft>) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...values } : item));
  }

  function addItem() {
    setItems((current) => [...current, { key: nextKey, catalogItemId: "", name: "", partNumber: "", quantity: "1", unit: "", unitPrice: "", warrantyUntil: "", notes: "" }]);
    setNextKey((value) => value + 1);
  }

  async function submit() {
    if (!title.trim()) { setError("Nội dung sự kiện là bắt buộc."); return; }
    if (items.some((item) => !item.name.trim())) { setError("Tên linh kiện hoặc vật tư là bắt buộc."); return; }
    setError(""); setIsSubmitting(true);
    try {
      await apiFetch(event ? `/api/v1/assets/${assetId}/events/${event.id}` : `/api/v1/assets/${assetId}/events`, {
        method: event ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type, occurredAt, title, serviceProvider, serviceLocation,
          usageValue: usageValue ? Number(usageValue) : undefined, usageUnit,
          laborCost: laborCost ? Number(laborCost) : undefined,
          otherCost: otherCost ? Number(otherCost) : undefined,
          currency: "VND", nextMaintenanceDate, description,
          items: items.map((item) => ({ ...item, key: undefined, quantity: Number(item.quantity), unitPrice: item.unitPrice ? Number(item.unitPrice) : undefined })),
        }),
      });
      router.replace(`/assets/${assetId}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu lịch sử.");
    } finally { setIsSubmitting(false); }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>{event ? "CHỈNH SỬA LỊCH SỬ" : "LỊCH SỬ MỚI"}</Text>
      <Text style={styles.title}>{event?.title ?? "Thêm lịch sử"}</Text>
      <View style={styles.section}>
        <Text style={styles.label}>Loại lịch sử</Text><View style={styles.picker}><Picker onValueChange={setType} selectedValue={type}>{ASSET_EVENT_TYPES.map((item) => <Picker.Item key={item} label={item} value={item} />)}</Picker></View>
        <Field label="Ngày thực hiện (YYYY-MM-DD)" onChangeText={setOccurredAt} value={occurredAt} />
        <Field label="Nội dung *" onChangeText={setTitle} value={title} />
        <Field label="Đơn vị thực hiện" onChangeText={setServiceProvider} value={serviceProvider} />
        <Field label="Địa điểm" onChangeText={setServiceLocation} value={serviceLocation} />
        <Field keyboardType="numeric" label="Chỉ số sử dụng" onChangeText={setUsageValue} value={usageValue} />
        <Field label="Đơn vị chỉ số" onChangeText={setUsageUnit} value={usageUnit} />
        <Field keyboardType="numeric" label="Tiền công" onChangeText={setLaborCost} value={laborCost} />
        <Field keyboardType="numeric" label="Chi phí khác" onChangeText={setOtherCost} value={otherCost} />
        <Field label="Lịch bảo trì tiếp theo (YYYY-MM-DD)" onChangeText={setNextMaintenanceDate} value={nextMaintenanceDate} />
        <Field label="Ghi chú" multiline onChangeText={setDescription} value={description} />
      </View>
      <View style={styles.section}>
        <View style={styles.itemsHeader}><Text style={styles.sectionTitle}>Linh kiện và vật tư</Text><Pressable onPress={addItem}><Text style={styles.addText}>＋ Thêm</Text></Pressable></View>
        {items.map((item, index) => (
          <View key={item.key} style={styles.itemCard}>
            <View style={styles.itemsHeader}><Text style={styles.itemTitle}>Hạng mục {index + 1}</Text><Pressable onPress={() => setItems((current) => current.filter((value) => value.key !== item.key))}><Text style={styles.remove}>Xóa</Text></Pressable></View>
            <Text style={styles.label}>Danh mục chuẩn</Text>
            <View style={styles.picker}><Picker selectedValue={item.catalogItemId} onValueChange={(value) => {
              const selected = catalogItems.find((catalogItem) => catalogItem.id === value);
              updateItem(item.key, selected ? { catalogItemId: value, name: selected.name, partNumber: selected.partNumber ?? "", unit: selected.unit ?? "" } : { catalogItemId: "" });
            }}><Picker.Item label="Tự nhập" value="" />{catalogItems.map((catalogItem) => <Picker.Item key={catalogItem.id} label={`${catalogItem.name}${catalogItem.partNumber ? ` · ${catalogItem.partNumber}` : ""}`} value={catalogItem.id} />)}</Picker></View>
            <Field label="Tên *" onChangeText={(value) => updateItem(item.key, { name: value })} value={item.name} />
            <Field label="Mã linh kiện" onChangeText={(value) => updateItem(item.key, { partNumber: value })} value={item.partNumber} />
            <Field keyboardType="numeric" label="Số lượng" onChangeText={(value) => updateItem(item.key, { quantity: value })} value={item.quantity} />
            <Field label="Đơn vị" onChangeText={(value) => updateItem(item.key, { unit: value })} value={item.unit} />
            <Field keyboardType="numeric" label="Đơn giá" onChangeText={(value) => updateItem(item.key, { unitPrice: value })} value={item.unitPrice} />
            <Field label="Bảo hành đến (YYYY-MM-DD)" onChangeText={(value) => updateItem(item.key, { warrantyUntil: value })} value={item.warrantyUntil} />
            <Field label="Ghi chú" onChangeText={(value) => updateItem(item.key, { notes: value })} value={item.notes} />
          </View>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={isSubmitting} onPress={submit} style={styles.button}><Text style={styles.buttonText}>{isSubmitting ? "Đang lưu..." : "Lưu lịch sử"}</Text></Pressable>
    </ScrollView>
  );
}

function Field({ label, multiline, ...props }: { label: string; multiline?: boolean } & React.ComponentProps<typeof TextInput>) { return <View><Text style={styles.label}>{label}</Text><TextInput multiline={multiline} style={[styles.input, multiline && styles.textarea]} {...props} /></View>; }

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 50 }, eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 }, title: { marginTop: 6, marginBottom: 18, color: colors.ink, fontSize: 28, fontWeight: "900" },
  section: { padding: 17, marginBottom: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.surface }, sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "900" },
  label: { marginBottom: 7, color: colors.ink, fontSize: 13, fontWeight: "800" }, input: { minHeight: 45, paddingHorizontal: 12, marginBottom: 14, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10 }, textarea: { minHeight: 84, paddingTop: 12, textAlignVertical: "top" }, picker: { marginBottom: 14, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10, overflow: "hidden" },
  itemsHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }, addText: { color: colors.brand, fontWeight: "900" }, itemCard: { padding: 14, marginTop: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 13, backgroundColor: colors.canvas }, itemTitle: { color: colors.ink, fontWeight: "900" }, remove: { color: colors.danger, fontWeight: "800" },
  error: { padding: 12, marginBottom: 14, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" }, button: { minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.brand }, buttonText: { color: "white", fontWeight: "900" },
});
