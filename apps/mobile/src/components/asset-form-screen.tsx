import { ASSET_STATUSES, ASSET_TYPES } from "@qlts/domain";
import { Picker } from "@react-native-picker/picker";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { apiFetch } from "../lib/api";
import type { AssetDetail } from "../lib/types";
import { colors } from "../theme";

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
  const [purchasePrice, setPurchasePrice] = useState(initialValues?.purchasePrice ?? "");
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
    setIsSubmitting(true);
    try {
      const result = await apiFetch<{ id: string }>(assetId ? `/api/v1/assets/${assetId}` : "/api/v1/assets", {
        method: assetId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, type, status, brand, model, serialNumber, location, purchaseDate,
          purchasePrice: purchasePrice.trim() ? Number(purchasePrice) : undefined,
          currency: "VND", purchasePlace, purchaseAddress, sellerPhone, paymentMethod,
          orderNumber, description,
        }),
      });
      router.replace(`/assets/${result.id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu tài sản.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.page}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>{assetId ? "CHỈNH SỬA" : "TÀI SẢN MỚI"}</Text>
        <Text style={styles.title}>{assetId ? name : "Thêm tài sản"}</Text>
        <View style={styles.section}>
          <Field label="Tên tài sản *" onChangeText={setName} value={name} />
          <Text style={styles.label}>Loại tài sản</Text>
          <View style={styles.picker}><Picker onValueChange={setType} selectedValue={type}>{ASSET_TYPES.map((item) => <Picker.Item key={item} label={item} value={item} />)}</Picker></View>
          <Text style={styles.label}>Trạng thái</Text>
          <View style={styles.picker}><Picker onValueChange={setStatus} selectedValue={status}>{ASSET_STATUSES.map((item) => <Picker.Item key={item} label={item} value={item} />)}</Picker></View>
          <Field label="Vị trí" onChangeText={setLocation} value={location} />
          <Field label="Hãng" onChangeText={setBrand} value={brand} />
          <Field label="Model" onChangeText={setModel} value={model} />
          <Field label="Số sê-ri" onChangeText={setSerialNumber} value={serialNumber} />
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thông tin mua</Text>
          <Field label="Ngày mua (YYYY-MM-DD)" onChangeText={setPurchaseDate} value={purchaseDate} />
          <Field keyboardType="numeric" label="Giá mua (VND)" onChangeText={setPurchasePrice} value={purchasePrice} />
          <Field label="Nơi mua" onChangeText={setPurchasePlace} value={purchasePlace} />
          <Field label="Địa chỉ mua" multiline onChangeText={setPurchaseAddress} value={purchaseAddress} />
          <Field keyboardType="phone-pad" label="Số điện thoại cửa hàng" onChangeText={setSellerPhone} value={sellerPhone} />
          <Field label="Hình thức thanh toán" onChangeText={setPaymentMethod} value={paymentMethod} />
          <Field label="Mã đơn hàng" onChangeText={setOrderNumber} value={orderNumber} />
          <Field label="Mô tả" multiline onChangeText={setDescription} value={description} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable disabled={isSubmitting} onPress={submit} style={styles.button}><Text style={styles.buttonText}>{isSubmitting ? "Đang lưu..." : "Lưu tài sản"}</Text></Pressable>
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
  picker: { marginBottom: 15, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10, overflow: "hidden" }, error: { padding: 12, marginBottom: 14, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" },
  button: { minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.brand }, buttonText: { color: "white", fontWeight: "900" },
});
