import { ASSET_EVENT_TYPES } from "@qlts/domain";
import { router } from "expo-router";
import { useState } from "react";

import { apiFetch } from "../lib/api";
import { toNumberInput } from "../lib/format";
import type { AssetEvent, CatalogItem } from "../lib/types";
import { FormScreen } from "./form-screen";
import { Button, Field, FieldRow, Section, SelectField, TextAction, toSelectOptions } from "./ui";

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
  const [usageValue, setUsageValue] = useState(toNumberInput(event?.usageValue));
  const [usageUnit, setUsageUnit] = useState(event?.usageUnit ?? "");
  const [laborCost, setLaborCost] = useState(toNumberInput(event?.laborCost));
  const [otherCost, setOtherCost] = useState(toNumberInput(event?.otherCost));
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState(event?.nextMaintenanceDate ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [items, setItems] = useState<EventItemDraft[]>(event?.items.map((item, index) => ({
    key: index + 1, catalogItemId: item.catalogItemId ?? "", name: item.name, partNumber: item.partNumber ?? "",
    quantity: toNumberInput(item.quantity), unit: item.unit ?? "", unitPrice: toNumberInput(item.unitPrice),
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
      router.dismissTo(`/assets/${assetId}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu lịch sử.");
    } finally { setIsSubmitting(false); }
  }

  const catalogOptions = [
    { label: "Tự nhập", value: "" },
    ...catalogItems.map((item) => ({ label: `${item.name}${item.partNumber ? ` · ${item.partNumber}` : ""}`, value: item.id })),
  ];

  function selectCatalogItem(key: number, catalogItemId: string) {
    const selected = catalogItems.find((item) => item.id === catalogItemId);
    updateItem(key, selected ? { catalogItemId, name: selected.name, partNumber: selected.partNumber ?? "", unit: selected.unit ?? "" } : { catalogItemId: "" });
  }

  return (
    <FormScreen error={error} isSubmitting={isSubmitting} onSubmit={() => void submit()} submitLabel="Lưu lịch sử">
      <Section title="Nội dung">
        <SelectField label="Loại lịch sử" onChange={setType} options={toSelectOptions(ASSET_EVENT_TYPES)} value={type} />
        <Field label="Ngày thực hiện" onChangeText={setOccurredAt} placeholder="YYYY-MM-DD" value={occurredAt} />
        <Field label="Nội dung *" onChangeText={setTitle} value={title} />
        <Field label="Đơn vị thực hiện" onChangeText={setServiceProvider} value={serviceProvider} />
        <Field label="Địa điểm" onChangeText={setServiceLocation} value={serviceLocation} />
        <FieldRow>
          <Field keyboardType="numeric" label="Chỉ số sử dụng" onChangeText={setUsageValue} value={usageValue} />
          <Field label="Đơn vị chỉ số" onChangeText={setUsageUnit} placeholder="km, giờ..." value={usageUnit} />
        </FieldRow>
        <FieldRow>
          <Field keyboardType="numeric" label="Tiền công" onChangeText={setLaborCost} value={laborCost} />
          <Field keyboardType="numeric" label="Chi phí khác" onChangeText={setOtherCost} value={otherCost} />
        </FieldRow>
        <Field label="Lịch bảo trì tiếp theo" onChangeText={setNextMaintenanceDate} placeholder="YYYY-MM-DD" value={nextMaintenanceDate} />
        <Field label="Ghi chú" multiline onChangeText={setDescription} value={description} />
      </Section>
      {items.map((item, index) => (
        <Section
          action={<TextAction danger label="Xóa" onPress={() => setItems((current) => current.filter((value) => value.key !== item.key))} />}
          key={item.key}
          title={`Linh kiện ${index + 1}`}
        >
          <SelectField label="Danh mục chuẩn" onChange={(value) => selectCatalogItem(item.key, value)} options={catalogOptions} value={item.catalogItemId} />
          <Field label="Tên *" onChangeText={(value) => updateItem(item.key, { name: value })} value={item.name} />
          <Field label="Mã linh kiện" onChangeText={(value) => updateItem(item.key, { partNumber: value })} value={item.partNumber} />
          <FieldRow>
            <Field keyboardType="numeric" label="Số lượng" onChangeText={(value) => updateItem(item.key, { quantity: value })} value={item.quantity} />
            <Field label="Đơn vị" onChangeText={(value) => updateItem(item.key, { unit: value })} value={item.unit} />
          </FieldRow>
          <Field keyboardType="numeric" label="Đơn giá" onChangeText={(value) => updateItem(item.key, { unitPrice: value })} value={item.unitPrice} />
          <Field label="Bảo hành đến" onChangeText={(value) => updateItem(item.key, { warrantyUntil: value })} placeholder="YYYY-MM-DD" value={item.warrantyUntil} />
          <Field label="Ghi chú" onChangeText={(value) => updateItem(item.key, { notes: value })} value={item.notes} />
        </Section>
      ))}
      <Button icon="add" label="Thêm linh kiện hoặc vật tư" onPress={addItem} variant="secondary" />
    </FormScreen>
  );
}
