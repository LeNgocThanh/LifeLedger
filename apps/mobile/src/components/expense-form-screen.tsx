import { buildReceiptDetailedDraft, EXPENSE_CATEGORIES, EXPENSE_STATUSES } from "@qlts/domain";
import { router } from "expo-router";
import { type ReactNode, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { apiFetch } from "../lib/api";
import { attachExpenseImage } from "../lib/receipt";
import { formatCurrency, toNumberInput } from "../lib/format";
import type { AssetSummary, CatalogItem, ExpenseTransaction, SpaceMember } from "../lib/types";
import { colors } from "../theme";
import { FormScreen } from "./form-screen";
import { type QuickExpenseValues, toOccurredAt } from "./quick-expense-screen";
import { Button, Field, FieldRow, Section, SelectField, TextAction, toSelectOptions } from "./ui";

type FormItem = {
  key: number; id?: string; catalogItemId: string; linkedAssetId: string; name: string;
  category: string; quantity: string; unit: string; unitPrice: string; discountAmount: string; notes: string;
};

function toLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const emptyItem = (key: number): FormItem => ({ key, catalogItemId: "", linkedAssetId: "", name: "", category: "Khác", quantity: "1", unit: "", unitPrice: "", discountAmount: "", notes: "" });

/** Mục của form chi tiết lấy từ hóa đơn khi người dùng chọn "Tách theo từng dòng". */
function itemsFromDraft(draft: QuickExpenseValues): FormItem[] {
  if (draft.splitLines && draft.receipt?.readable) {
    return buildReceiptDetailedDraft(draft.receipt).items.map((item, index) => ({
      ...emptyItem(index + 1), name: item.name, category: item.category, quantity: String(item.quantity), unitPrice: String(item.unitPrice),
    }));
  }
  return [{ ...emptyItem(1), name: draft.title, category: draft.category, unitPrice: draft.amount ? String(draft.amount) : "" }];
}

export function ExpenseFormScreen({ expense, draft, assets, catalogItems, members, footer }: { expense?: ExpenseTransaction; draft?: QuickExpenseValues; assets: AssetSummary[]; catalogItems: CatalogItem[]; members: SpaceMember[]; footer?: ReactNode }) {
  const receiptTotals = draft?.splitLines && draft.receipt?.readable ? buildReceiptDetailedDraft(draft.receipt) : null;
  const [title, setTitle] = useState(expense?.title ?? draft?.title ?? "");
  const [occurredAt, setOccurredAt] = useState(expense ? toLocalDate(new Date(expense.occurredAt)) : draft?.date ?? toLocalDate(new Date()));
  const [paidByUserId, setPaidByUserId] = useState(expense?.paidByUserId ?? draft?.paidByUserId ?? "");
  const [merchantName, setMerchantName] = useState(expense?.merchantName ?? draft?.merchantName ?? "");
  const [merchantAddress, setMerchantAddress] = useState(expense?.merchantAddress ?? draft?.merchantAddress ?? "");
  const [merchantPhone, setMerchantPhone] = useState(expense?.merchantPhone ?? "");
  const [paymentMethod, setPaymentMethod] = useState(expense?.paymentMethod ?? draft?.paymentMethod ?? "");
  const [orderNumber, setOrderNumber] = useState(expense?.orderNumber ?? draft?.orderNumber ?? "");
  const [status, setStatus] = useState(expense?.statusLabel ?? "Hoàn tất");
  const [discountAmount, setDiscountAmount] = useState(toNumberInput(expense?.discountAmount ?? (receiptTotals?.discountAmount || undefined)));
  const [feeAmount, setFeeAmount] = useState(toNumberInput(expense?.feeAmount ?? (receiptTotals?.feeAmount || undefined)));
  const [actualPaidAmount, setActualPaidAmount] = useState(toNumberInput(expense?.actualPaidAmount ?? receiptTotals?.actualPaidAmount));
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [items, setItems] = useState<FormItem[]>(expense?.items.map((item, index) => ({
    key: index + 1, id: item.id, catalogItemId: item.catalogItemId ?? "", linkedAssetId: item.linkedAssetId ?? "", name: item.name,
    category: item.category ?? "Khác", quantity: toNumberInput(item.quantity), unit: item.unit ?? "", unitPrice: toNumberInput(item.unitPrice),
    discountAmount: toNumberInput(item.discountAmount), notes: item.notes ?? "",
  })) ?? (draft ? itemsFromDraft(draft) : [emptyItem(1)]));
  const [nextKey, setNextKey] = useState(items.length + 1);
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
    // Giữ giờ trên hóa đơn nếu người dùng không đổi ngày.
    const date = !expense && draft?.time && occurredAt === draft.date ? toOccurredAt(occurredAt, draft.time) : new Date(`${occurredAt}T12:00:00`);
    if (Number.isNaN(date.getTime())) {
      setError("Ngày chi không hợp lệ. Hãy nhập theo dạng YYYY-MM-DD.");
      return;
    }
    setIsSubmitting(true);
    try {
      const saved = await apiFetch<{ id: string }>(expense ? `/api/v1/expenses/${expense.id}` : "/api/v1/expenses", {
        method: expense ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title, occurredAt: date.toISOString(), paidByUserId, merchantName, merchantAddress, merchantPhone, paymentMethod, orderNumber,
          status, currency: "VND", discountAmount: Number(discountAmount || 0), feeAmount: Number(feeAmount || 0),
          actualPaidAmount: actualPaidAmount.trim() ? Number(actualPaidAmount) : expectedTotal, notes,
          items: items.map(({ key: _key, ...item }) => ({ ...item, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice || 0), discountAmount: Number(item.discountAmount || 0) })),
        }),
      });
      if (!expense && draft?.receiptImageUri) {
        const uploadError = await attachExpenseImage(saved.id, draft.receiptImageUri);
        if (uploadError) Alert.alert("Đã lưu khoản chi", `Nhưng chưa lưu được ảnh: ${uploadError} Bạn có thể thêm lại ảnh khi sửa khoản chi.`);
      }
      router.dismissTo("/expenses");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu khoản chi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const catalogOptions = [
    { label: "Nhập tự do", value: "" },
    ...catalogItems.map((item) => ({ label: `${item.name}${item.category ? ` · ${item.category}` : ""}`, value: item.id })),
  ];

  function getAssetOptions(linkedAssetId: string) {
    const isMissing = linkedAssetId && !assets.some((asset) => asset.id === linkedAssetId);
    return [
      { label: "Không liên kết", value: "" },
      ...(isMissing ? [{ label: "Tài sản đã liên kết (không còn trong danh sách)", value: linkedAssetId }] : []),
      ...assets.map((asset) => ({ label: asset.name, value: asset.id })),
    ];
  }

  return (
    <FormScreen error={error} isSubmitting={isSubmitting} onSubmit={() => void submit()} submitLabel="Lưu khoản chi">
      <Section title="Thông tin khoản chi">
        <Field label="Nội dung *" onChangeText={setTitle} value={title} />
        <Field label="Ngày chi" onChangeText={setOccurredAt} placeholder="YYYY-MM-DD" value={occurredAt} />
        {members.length > 1 ? <SelectField label="Người chi" onChange={setPaidByUserId} options={members.map((member) => ({ label: member.displayName, value: member.userId }))} value={paidByUserId} /> : null}
        <SelectField label="Trạng thái" onChange={setStatus} options={toSelectOptions(EXPENSE_STATUSES)} value={status} />
        <Field label="Nơi mua" onChangeText={setMerchantName} value={merchantName} />
        <Field label="Địa chỉ mua" multiline onChangeText={setMerchantAddress} value={merchantAddress} />
        <Field keyboardType="phone-pad" label="Số điện thoại" onChangeText={setMerchantPhone} value={merchantPhone} />
        <Field label="Hình thức thanh toán" onChangeText={setPaymentMethod} value={paymentMethod} />
        <Field label="Mã đơn hàng" onChangeText={setOrderNumber} value={orderNumber} />
      </Section>

      {items.map((item, index) => (
        <Section
          action={items.length > 1 && !item.linkedAssetId ? <TextAction danger label="Xóa" onPress={() => setItems((current) => current.filter((value) => value.key !== item.key))} /> : null}
          key={item.key}
          title={`Mặt hàng ${index + 1}`}
        >
          <SelectField label="Danh mục dùng chung" onChange={(value) => selectCatalogItem(item.key, value)} options={catalogOptions} value={item.catalogItemId} />
          <Field label="Tên mặt hàng hoặc dịch vụ *" onChangeText={(value) => updateItem(item.key, { name: value })} value={item.name} />
          <SelectField label="Nhóm chi tiêu" onChange={(value) => updateItem(item.key, { category: value })} options={toSelectOptions(EXPENSE_CATEGORIES)} value={item.category} />
          <SelectField disabled={Boolean(item.id && item.linkedAssetId)} label="Liên kết tài sản" onChange={(value) => updateItem(item.key, { linkedAssetId: value })} options={getAssetOptions(item.linkedAssetId)} value={item.linkedAssetId} />
          <FieldRow>
            <Field keyboardType="decimal-pad" label="Số lượng" onChangeText={(value) => updateItem(item.key, { quantity: value })} value={item.quantity} />
            <Field label="Đơn vị" onChangeText={(value) => updateItem(item.key, { unit: value })} value={item.unit} />
          </FieldRow>
          <FieldRow>
            <Field keyboardType="numeric" label="Đơn giá" onChangeText={(value) => updateItem(item.key, { unitPrice: value })} value={item.unitPrice} />
            <Field keyboardType="numeric" label="Giảm giá" onChangeText={(value) => updateItem(item.key, { discountAmount: value })} value={item.discountAmount} />
          </FieldRow>
          <Field label="Ghi chú" onChangeText={(value) => updateItem(item.key, { notes: value })} value={item.notes} />
        </Section>
      ))}
      <Button icon="add" label="Thêm mặt hàng hoặc dịch vụ" onPress={addItem} variant="secondary" />

      <Section title="Tổng tiền">
        <FieldRow>
          <Field keyboardType="numeric" label="Giảm giá chung" onChangeText={setDiscountAmount} value={discountAmount} />
          <Field keyboardType="numeric" label="Phụ phí" onChangeText={setFeeAmount} value={feeAmount} />
        </FieldRow>
        <View style={styles.total}>
          <Text style={styles.totalLabel}>Dự kiến</Text>
          <Text style={styles.totalValue}>{formatCurrency(expectedTotal)}</Text>
        </View>
        <Field keyboardType="numeric" label="Thực trả" onChangeText={setActualPaidAmount} placeholder="Để trống nếu bằng dự kiến" value={actualPaidAmount} />
        <Field label="Ghi chú chung" multiline onChangeText={setNotes} value={notes} />
      </Section>
      {footer}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  total: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  totalLabel: { color: colors.muted, fontSize: 14 },
  totalValue: { color: colors.brand, fontSize: 18, fontWeight: "700" },
});
