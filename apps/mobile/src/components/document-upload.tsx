import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { apiFetch } from "../lib/api";
import { uploadPart } from "../lib/receipt";
import { colors } from "../theme";
import { Button, ErrorMessage, SelectField, toSelectOptions } from "./ui";

const documentTypes = ["Hóa đơn", "Phiếu bảo hành", "Đăng ký xe", "Hợp đồng", "Hướng dẫn sử dụng", "Ảnh tài sản", "Khác"];

export function DocumentUpload({ assetId, onUploaded }: { assetId: string; onUploaded: () => void }) {
  const [documentType, setDocumentType] = useState("Hóa đơn");
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  async function pickAndUpload() {
    setError("");
    const result = await DocumentPicker.getDocumentAsync({
      type: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const file = result.assets[0];
    const formData = new FormData();
    formData.append("documentType", documentType);
    formData.append("file", uploadPart(file.uri, file.name, file.mimeType ?? "application/octet-stream"));
    setIsUploading(true);
    try {
      await apiFetch(`/api/v1/assets/${assetId}/documents`, { method: "POST", body: formData });
      onUploaded();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Không thể tải tệp lên.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <View style={styles.container}>
      <SelectField label="Loại giấy tờ" onChange={setDocumentType} options={toSelectOptions(documentTypes)} value={documentType} />
      <ErrorMessage message={error} />
      <Button disabled={isUploading} icon="cloud-upload-outline" label={isUploading ? "Đang tải..." : "Chọn ảnh hoặc PDF"} onPress={() => void pickAndUpload()} variant="secondary" />
      <Text style={styles.hint}>JPEG, PNG, WebP hoặc PDF · tối đa 10 MB</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 12 },
  hint: { marginTop: 8, color: colors.muted, fontSize: 13 },
});
