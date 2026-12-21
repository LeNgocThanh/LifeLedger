import { ASSET_STATUSES, ASSET_TYPES } from "@qlts/domain";
import { router } from "expo-router";
import { useState } from "react";

import { apiFetch } from "../lib/api";
import { toNumberInput } from "../lib/format";
import type { AssetDetail } from "../lib/types";
import { FormScreen } from "./form-screen";
import { Field, Section, SelectField, toSelectOptions } from "./ui";

type AssetValues = Partial<AssetDetail> & {
  purchasePlace?: string | null;
  purchaseAddress?: string | null;
  sellerPhone?: string | null;
  paymentMethod?: string | null;
  orderNumber?: string | null;
};

export function AssetFormScreen({ assetId, initialValues }: { assetId?: string; initialValues?: AssetValues }) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [type, setType] = useState(initialValues?.type ?? "Khác");
  const [status, setStatus] = useState(initialValues?.status ?? "Đang sử dụng");
  const [brand, setBrand] = useState(initialValues?.brand ?? "");
  const [model, setModel] = useState(initialValues?.model ?? "");
  const [serialNumber, setSerialNumber] = useState(initialValues?.serialNumber ?? "");
  const [location, setLocation] = useState(initialValues?.location ?? "");
  const [purchaseDate, setPurchaseDate] = useState(initialValues?.purchaseDate ?? "");
  const [warrantyExpiresAt, setWarrantyExpiresAt] = useState(initialValues?.warrantyExpiresAt ?? "");
  const [purchasePrice, setPurchasePrice] = useState(toNumberInput(initialValues?.purchasePrice));
  const [purchasePlace, setPurchasePlace] = useState(initialValues?.purchasePlace ?? "");
  const [purchaseAddress, setPurchaseAddress] = useState(initialValues?.purchaseAddress ?? "");
  const [sellerPhone, setSellerPhone] = useState(initialValues?.sellerPhone ?? "");
  const [paymentMethod, setPaymentMethod] = useState(initialValues?.paymentMethod ?? "");
  const [orderNumber, setOrderNumber] = useState(initialValues?.orderNumber ?? "");
  const [description, setDescription] = useState(initialValues?.description ?? "");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError("");
    if (!name.trim()) {
      setError("Tên tài sản là bắt buộc.");
      return;
    }
    if (warrantyExpiresAt.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(warrantyExpiresAt.trim())) {
      setError("Ngày hết hạn bảo hành chưa đúng. Hãy nhập theo dạng YYYY-MM-DD.");
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await apiFetch<{ id: string }>(assetId ? `/api/v1/assets/${assetId}` : "/api/v1/assets", {
        method: assetId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, type, status, brand, model, serialNumber, location, purchaseDate, warrantyExpiresAt: warrantyExpiresAt.trim(),
          purchasePrice: purchasePrice.trim() ? Number(purchasePrice) : undefined,
          currency: "VND", purchasePlace, purchaseAddress, sellerPhone, paymentMethod,
          orderNumber, description,
        }),
      });
      router.dismissTo(`/assets/${result.id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu tài sản.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FormScreen error={error} isSubmitting={isSubmitting} onSubmit={() => void submit()} submitLabel="Lưu tài sản">
      <Section title="Thông tin cơ bản">
        <Field label="Tên tài sản *" onChangeText={setName} value={name} />
        <SelectField label="Loại tài sản" onChange={setType} options={toSelectOptions(ASSET_TYPES)} value={type} />
        <SelectField label="Trạng thái" onChange={setStatus} options={toSelectOptions(ASSET_STATUSES)} value={status} />
        <Field label="Vị trí" onChangeText={setLocation} value={location} />
        <Field label="Hãng" onChangeText={setBrand} value={brand} />
        <Field label="Model" onChangeText={setModel} value={model} />
        <Field label="Số sê-ri" onChangeText={setSerialNumber} value={serialNumber} />
        <Field label="Mô tả" multiline onChangeText={setDescription} value={description} />
      </Section>
      <Section title="Thông tin mua">
        <Field label="Ngày mua" onChangeText={setPurchaseDate} placeholder="YYYY-MM-DD" value={purchaseDate} />
        <Field label="Hết hạn bảo hành" onChangeText={setWarrantyExpiresAt} placeholder="YYYY-MM-DD, app sẽ nhắc trước" value={warrantyExpiresAt} />
        <Field keyboardType="numeric" label="Giá mua (VND)" onChangeText={setPurchasePrice} value={purchasePrice} />
        <Field label="Nơi mua" onChangeText={setPurchasePlace} value={purchasePlace} />
        <Field label="Địa chỉ mua" multiline onChangeText={setPurchaseAddress} value={purchaseAddress} />
        <Field keyboardType="phone-pad" label="Số điện thoại cửa hàng" onChangeText={setSellerPhone} value={sellerPhone} />
        <Field label="Hình thức thanh toán" onChangeText={setPaymentMethod} value={paymentMethod} />
        <Field label="Mã đơn hàng" onChangeText={setOrderNumber} value={orderNumber} />
      </Section>
    </FormScreen>
  );
}
