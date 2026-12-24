import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { apiFetch } from "../lib/api";
import { attachExpenseImage, type ExpenseDocument, pickReceiptImage } from "../lib/receipt";
import { colors, radius } from "../theme";
import { Button, ErrorMessage, Section, TextAction } from "./ui";

/** Ảnh hóa đơn đính kèm khoản chi: xem, thêm, xóa. Đường dẫn ảnh do máy chủ ký, hết hạn sau 10 phút. */
export function ExpenseImages({ expenseId }: { expenseId: string }) {
  const [documents, setDocuments] = useState<ExpenseDocument[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiFetch<ExpenseDocument[]>(`/api/v1/expenses/${expenseId}/documents`)
      .then(setDocuments)
      .catch((value) => { setDocuments([]); setError(value instanceof Error ? value.message : "Không tải được ảnh."); });
  }, [expenseId]);

  useEffect(load, [load]);

  async function add(source: "camera" | "library") {
    setError("");
    try {
      const image = await pickReceiptImage(source);
      if (!image) return;
      setBusy(true);
      const problem = await attachExpenseImage(expenseId, image.uri);
      if (problem) setError(problem); else load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không xử lý được ảnh.");
    } finally {
      setBusy(false);
    }
  }

  function remove(document: ExpenseDocument) {
    Alert.alert("Xóa ảnh?", "Ảnh sẽ bị xóa khỏi khoản chi.", [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: () => {
        setBusy(true);
        apiFetch(`/api/v1/expenses/${expenseId}/documents/${document.id}`, { method: "DELETE" })
          .then(load)
          .catch((value) => setError(value instanceof Error ? value.message : "Không xóa được ảnh."))
          .finally(() => setBusy(false));
      } },
    ]);
  }

  return (
    <Section title="Ảnh hóa đơn">
      {documents === null ? <ActivityIndicator color={colors.brand} /> : documents.length === 0 ? <Text style={styles.empty}>Chưa có ảnh nào.</Text> : (
        <View style={styles.grid}>
          {documents.map((document) => (
            <View key={document.id} style={styles.item}>
              <Pressable accessibilityLabel={`Mở ${document.documentType}`} accessibilityRole="imagebutton" disabled={!document.url} onPress={() => document.url && void Linking.openURL(document.url)}>
                {document.url && document.mimeType.startsWith("image/")
                  ? <Image source={{ uri: document.url }} style={styles.image} />
                  : <View style={[styles.image, styles.file]}><Text numberOfLines={3} style={styles.fileName}>{document.fileName}</Text></View>}
              </Pressable>
              <Text numberOfLines={1} style={styles.type}>{document.documentType}</Text>
              <TextAction danger label="Xóa" onPress={() => remove(document)} />
            </View>
          ))}
        </View>
      )}
      <ErrorMessage message={error} />
      <View style={styles.actions}>
        <Button compact disabled={busy} icon="camera-outline" label={busy ? "Đang tải…" : "Chụp ảnh"} onPress={() => void add("camera")} style={styles.action} variant="secondary" />
        <Button compact disabled={busy} icon="images-outline" label="Chọn ảnh" onPress={() => void add("library")} style={styles.action} variant="secondary" />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  empty: { color: colors.muted, fontSize: 14, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 10 },
  item: { width: 104, gap: 4 },
  image: { width: 104, height: 104, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
  file: { alignItems: "center", justifyContent: "center", padding: 6 },
  fileName: { color: colors.ink, fontSize: 12, textAlign: "center" },
  type: { color: colors.muted, fontSize: 12 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1 },
});
