import { Picker } from "@react-native-picker/picker";
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { apiFetch } from "../lib/api";
import { colors } from "../theme";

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
    formData.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" } as unknown as Blob);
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
    <View>
      <View style={styles.picker}><Picker onValueChange={setDocumentType} selectedValue={documentType}>{documentTypes.map((item) => <Picker.Item key={item} label={item} value={item} />)}</Picker></View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={isUploading} onPress={pickAndUpload} style={styles.button}><Text style={styles.buttonText}>{isUploading ? "Đang tải..." : "Chọn ảnh hoặc PDF"}</Text></Pressable>
      <Text style={styles.hint}>JPEG, PNG, WebP hoặc PDF · tối đa 10 MB</Text>
    </View>
  );
}

const styles = StyleSheet.create({ picker: { marginBottom: 10, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 10, overflow: "hidden" }, error: { marginBottom: 10, color: colors.danger }, button: { minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.brand }, buttonText: { color: "white", fontWeight: "900" }, hint: { marginTop: 8, color: colors.muted, fontSize: 11 } });
