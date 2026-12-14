import { EXPENSE_CATEGORIES, EXPENSE_STATUSES } from "@qlts/domain";
import { Picker } from "@react-native-picker/picker";
import { type Href, router } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { apiFetch } from "../lib/api";
import type { AssetSummary, CatalogItem, ExpenseTransaction } from "../lib/types";
import { colors } from "../theme";

type FormItem = {
  key: number; id?: string; catalogItemId: string; linkedAssetId: string; name: string;
  category: string; quantity: string; unit: string; unitPrice: string; discountAmount: string; notes: string;
};

function toLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const emptyItem = (key: number): FormItem => ({ key, catalogItemId: "", linkedAssetId: "", name: "", category: "Khác", quantity: "1", unit: "", unitPrice: "", discountAmount: "", notes: "" });

export function ExpenseFormScreen({ expense, assets, catalogItems }: { expense?: ExpenseTransaction; assets: AssetSummary[]; catalogItems: CatalogItem[] }) {
  const [title, setTitle] = useState(expense?.title ?? "");
  const [occurredAt, setOccurredAt] = useState(toLocalDate(expense ? new Date(expense.occurredAt) : new Date()));
  const [merchantName, setMerchantName] = useState(expense?.merchantName ?? "");
  const [merchantAddress, setMerchantAddress] = useState(expense?.merchantAddress ?? "");
  const [merchantPhone, setMerchantPhone] = useState(expense?.merchantPhone ?? "");
  const [paymentMethod, setPaymentMethod] = useState(expense?.paymentMethod ?? "");
  const [orderNumber, setOrderNumber] = useState(expense?.orderNumber ?? "");
  const [status, setStatus] = useState(expense?.statusLabel ?? "Hoàn tất");
  const [discountAmount, setDiscountAmount] = useState(expense?.discountAmount ?? "");
  const [feeAmount, setFeeAmount] = useState(expense?.feeAmount ?? "");
  const [actualPaidAmount, setActualPaidAmount] = useState(expense?.actualPaidAmount ?? "");
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [items, setItems] = useState<FormItem[]>(expense?.items.map((item, index) => ({
    key: index + 1, id: item.id, catalogItemId: item.catalogItemId ?? "", linkedAssetId: item.linkedAssetId ?? "", name: item.name,
    category: item.category ?? "Khác", quantity: item.quantity, unit: item.unit ?? "", unitPrice: item.unitPrice,
    discountAmount: item.discountAmount, notes: item.notes ?? "",
  })) ?? [emptyItem(1)]);
  const [nextKey, setNextKey] = useState((expense?.items.length ?? 1) + 1);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const expectedTotal = useMemo(() => Math.max(0, items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0) - Number(item.discountAmount || 0), 0) - Number(discountAmount || 0) + Number(feeAmount || 0)), [items, discountAmount, feeAmount]);

  function updateItem(key: number, values: Partial<FormItem>) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...values } : item));
  }

  function selectCatalogItem(key: number, catalogItemId: string) {
    const selected = catalogItems.find((item) => item.id === catalogItemId);
    updateItem(key, selected ? { catalogItemId, name: selected.name, category: "Linh kiện và vật tư", unit: selected.unit ?? "" } : { catalogItemId: "" });
  }

  function addItem() {
    setItems((current) => [...current, emptyItem(nextKey)]);
    setNextKey((current) => current + 1);
  }

  async function submit() {
    setError("");
    if (!title.trim() || items.some((item) => !item.name.trim())) {
      setError("Nội dung khoản chi và tên các mặt hàng là bắt buộc.");
      return;
    }
    const date = new Date(`${occurredAt}T12:00:00`);
    if (Number.isNaN(date.getTime())) {
      setError("Ngày chi không hợp lệ. Hãy nhập theo dạng YYYY-MM-DD.");
      return;
    }
    setIsSubmitting(true);
    try {
      await apiFetch<{ id: string }>(expense ? `/api/v1/expenses/${expense.id}` : "/api/v1/expenses", {
        method: expense ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title, occurredAt: date.toISOString(), merchantName, merchantAddress, merchantPhone, paymentMethod, orderNumber,
          status, currency: "VND", discountAmount: Number(discountAmount || 0), feeAmount: Number(feeAmount || 0),
          actualPaidAmount: actualPaidAmount.trim() ? Number(actualPaidAmount) : expectedTotal, notes,
          items: items.map(({ key: _key, ...item }) => ({ ...item, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice || 0), discountAmount: Number(item.discountAmount || 0) })),
        }),
      });
      router.replace("/expenses" as Href);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu khoản chi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.page}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>{expense ? "CHỈNH SỬA" : "KHOẢN CHI MỚI"}</Text>
        <Text style={styles.title}>{expense ? expense.title : "Ghi khoản chi"}</Text>
        <View style={styles.section}>
          <Field label="Nội dung *" onChangeText={setTitle} value={title} />
          <Field label="Ngày chi (YYYY-MM-DD)" onChangeText={setOccurredAt} value={occurredAt} />
          <Text style={styles.label}>Trạng thái</Text>
          <View style={styles.picker}><Picker onValueChange={setStatus} selectedValue={status}>{EXPENSE_STATUSES.map((value) => <Picker.Item key={value} label={value} value={value} />)}</Picker></View>
          <Field label="Nơi mua" onChangeText={setMerchantName} value={merchantName} />
          <Field label="Địa chỉ mua" multiline onChangeText={setMerchantAddress} value={merchantAddress} />
          <Field keyboardType="phone-pad" label="Số điện thoại" onChangeText={setMerchantPhone} value={merchantPhone} />
          <Field label="Hình thức thanh toán" onChangeText={setPaymentMethod} value={paymentMethod} />
          <Field label="Mã đơn hàng" onChangeText={setOrderNumber} value={orderNumber} />
        </View>

        {items.map((item, index) => <View key={item.key} style={styles.section}>
          <Text style={styles.sectionTitle}>Mặt hàng {index + 1}</Text>
          <Text style={styles.label}>Danh mục dùng chung</Text>
          <View style={styles.picker}><Picker onValueChange={(value) => selectCatalogItem(item.key, value)} selectedValue={item.catalogItemId}><Picker.Item label="Nhập tự do" value="" />{catalogItems.map((catalogItem) => <Picker.Item key={catalogItem.id} label={`${catalogItem.name}${catalogItem.category ? ` · ${catalogItem.category}` : ""}`} value={catalogItem.id} />)}</Picker></View>
          <Field label="Tên mặt hàng hoặc dịch vụ *" onChangeText={(value) => updateItem(item.key, { name: value })} value={item.name} />
          <Text style={styles.label}>Nhóm chi tiêu</Text>
          <View style={styles.picker}><Picker onValueChange={(value) => updateItem(item.key, { category: value })} selectedValue={item.category}>{EXPENSE_CATEGORIES.map((value) => <Picker.Item key={value} label={value} value={value} />)}</Picker></View>
          <Text style={styles.label}>Liên kết tài sản</Text>
          <View style={styles.picker}><Picker enabled={!item.id || !item.linkedAssetId} onValueChange={(value) => updateItem(item.key, { linkedAssetId: value })} selectedValue={item.linkedAssetId}><Picker.Item label="Không liên kết" value="" />{assets.map((asset) => <Picker.Item key={asset.id} label={asset.name} value={asset.id} />)}</Picker></View>
          <View style={styles.row}><View style={styles.half}><Field keyboardType="decimal-pad" label="Số lượng" onChangeText={(value) => updateItem(item.key, { quantity: value })} value={item.quantity} /></View><View style={styles.half}><Field label="Đơn vị" onChangeText={(value) => updateItem(item.key, { unit: value })} value={item.unit} /></View></View>
          <Field keyboardType="numeric" label="Đơn giá" onChangeText={(value) => updateItem(item.key, { unitPrice: value })} value={item.unitPrice} />
          <Field keyboardType="numeric" label="Giảm giá mặt hàng" onChangeText={(value) => updateItem(item.key, { discountAmount: value })} value={item.discountAmount} />
          <Field label="Ghi chú" onChangeText={(value) => updateItem(item.key, { notes: value })} value={item.notes} />
          {items.length > 1 && !item.linkedAssetId ? <Pressable onPress={() => setItems((current) => current.filter((value) => value.key !== item.key))}><Text style={styles.remove}>Xóa mặt hàng</Text></Pressable> : null}
        </View>)}
        <Pressable onPress={addItem} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>＋ Thêm mặt hàng hoặc dịch vụ</Text></Pressable>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tổng tiền</Text>
          <Field keyboardType="numeric" label="Giảm giá chung" onChangeText={setDiscountAmount} value={discountAmount} />
          <Field keyboardType="numeric" label="Phụ phí" onChangeText={setFeeAmount} value={feeAmount} />
          <Text style={styles.total}>Dự kiến: {expectedTotal.toLocaleString("vi-VN")} ₫</Text>
          <Field keyboardType="numeric" label="Thực trả (để trống nếu bằng dự kiến)" onChangeText={setActualPaidAmount} value={actualPaidAmount} />
          <Field label="Ghi chú chung" multiline onChangeText={setNotes} value={notes} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable disabled={isSubmitting} onPress={submit} style={styles.button}><Text style={styles.buttonText}>{isSubmitting ? "Đang lưu..." : "Lưu khoản chi"}</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, multiline, ...props }: { label: string; multiline?: boolean } & React.ComponentProps<typeof TextInput>) {
  return <View><Text style={styles.label}>{label}</Text><TextInput multiline={multiline} style={[styles.input, multiline && styles.textarea]} {...props} /></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas }, container: { padding: 20, paddingBottom: 50 },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 }, title: { marginTop: 6, marginBottom: 18, color: colors.ink, fontSize: 29, fontWeight: "900" },
  section: { padding: 18, marginBottom: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.surface }, sectionTitle: { marginBottom: 16, color: colors.ink, fontSize: 19, fontWeight: "900" },
  label: { marginBottom: 7, color: colors.ink, fontSize: 13, fontWeight: "800" }, input: { minHeight: 46, paddingHorizontal: 12, marginBottom: 15, color: colors.ink, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10, backgroundColor: colors.surface }, textarea: { minHeight: 88, paddingTop: 12, textAlignVertical: "top" },
  picker: { marginBottom: 15, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10, overflow: "hidden" }, row: { flexDirection: "row", gap: 10 }, half: { flex: 1 }, total: { marginBottom: 15, color: colors.brand, fontSize: 17, fontWeight: "900" },
  error: { padding: 12, marginBottom: 14, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" }, remove: { color: colors.danger, fontWeight: "800" },
  button: { minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.brand }, buttonText: { color: "white", fontWeight: "900" },
  secondaryButton: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, marginBottom: 14, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 12, backgroundColor: colors.surface }, secondaryButtonText: { color: colors.ink, fontWeight: "900" },
});
