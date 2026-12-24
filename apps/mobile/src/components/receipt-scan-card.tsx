import type { ReceiptScan, ReceiptScanStatus } from "@qlts/domain";
import { useState } from "react";
import { Image, StyleSheet, Switch, Text, View } from "react-native";

import { ApiError } from "../lib/api";
import { pickReceiptImage, scanReceiptImage } from "../lib/receipt";
import { colors, radius } from "../theme";
import { Button, ErrorMessage, TextAction } from "./ui";

export type ReceiptCapture = { uri: string; scan: ReceiptScan | null };

/**
 * Chụp hoặc chọn ảnh hóa đơn. Nếu Administrator đã bật AI thì gửi ảnh để đọc; nếu chưa thì chỉ giữ ảnh để đính kèm.
 * Kết quả chỉ điền sẵn form, người dùng vẫn phải xem lại và bấm Lưu.
 */
export function ReceiptScanCard({ status, keepImage, onKeepImageChange, onCaptured, onCleared }: {
  status: ReceiptScanStatus | null;
  keepImage: boolean;
  onKeepImageChange: (keep: boolean) => void;
  onCaptured: (capture: ReceiptCapture) => void;
  onCleared: () => void;
}) {
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [remaining, setRemaining] = useState(status?.remainingToday ?? 0);
  const aiReady = Boolean(status?.enabled) && remaining > 0;

  async function capture(source: "camera" | "library") {
    setProblem("");
    setMessage("");
    let image;
    try {
      image = await pickReceiptImage(source);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Không mở được ảnh.");
      return;
    }
    if (!image) return;
    setUri(image.uri);
    if (!aiReady) {
      onCaptured({ uri: image.uri, scan: null });
      setMessage(status?.enabled ? "Đã hết lượt đọc hóa đơn hôm nay. Ảnh vẫn được đính kèm, hãy nhập tay." : "Ảnh sẽ được đính kèm vào khoản chi.");
      return;
    }
    setBusy(true);
    setMessage("Đang đọc hóa đơn…");
    try {
      const result = await scanReceiptImage(image.uri);
      if (result.remainingToday !== null) setRemaining(result.remainingToday);
      onCaptured({ uri: image.uri, scan: result.scan });
      if (!result.scan.readable) {
        setMessage("");
        setProblem("Không đọc được số tiền từ ảnh này. Hãy chụp thẳng, đủ sáng, hoặc nhập tay.");
        return;
      }
      setMessage(["Đã điền từ hóa đơn. Hãy kiểm tra lại số tiền và nhóm chi trước khi lưu.", result.scan.note].filter(Boolean).join(" "));
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) setRemaining(0);
      onCaptured({ uri: image.uri, scan: null });
      setMessage("");
      setProblem(error instanceof Error ? error.message : "Chưa đọc được hóa đơn. Bạn vẫn có thể nhập tay.");
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    setUri(null);
    setMessage("");
    setProblem("");
    onCleared();
  }

  return (
    <View style={styles.card}>
      {uri ? (
        <View style={styles.preview}>
          <Image accessibilityLabel="Ảnh hóa đơn đã chọn" source={{ uri }} style={styles.thumb} />
          <View style={styles.previewText}>
            <View style={styles.keepRow}>
              <Switch accessibilityLabel="Lưu ảnh vào khoản chi" onValueChange={onKeepImageChange} thumbColor={colors.surface} trackColor={{ false: colors.input, true: colors.brand }} value={keepImage} />
              <Text style={styles.keepLabel}>Lưu ảnh vào khoản chi</Text>
            </View>
            {!busy ? <TextAction label="Bỏ ảnh" onPress={clear} /> : null}
          </View>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button compact disabled={busy} icon="camera-outline" label={busy ? "Đang đọc…" : aiReady ? "Chụp hóa đơn" : "Chụp ảnh"} onPress={() => void capture("camera")} style={styles.action} variant="secondary" />
        <Button compact disabled={busy} icon="images-outline" label="Chọn ảnh" onPress={() => void capture("library")} style={styles.action} variant="secondary" />
      </View>
      <Text style={styles.hint}>
        {aiReady ? `AI tự điền số tiền, nơi mua, ngày. Còn ${remaining} lượt hôm nay.` : status?.enabled ? "Hôm nay đã hết lượt đọc bằng AI, ảnh vẫn được đính kèm." : "Đính kèm ảnh hóa đơn hoặc ảnh chuyển khoản."}
      </Text>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}
      <ErrorMessage message={problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 14, borderWidth: 1, borderStyle: "dashed", borderColor: colors.brand, borderRadius: radius.card, backgroundColor: colors.brandSoft },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1 },
  hint: { color: colors.muted, fontSize: 13 },
  message: { color: colors.ink, fontSize: 14 },
  preview: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 64, height: 64, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  previewText: { flex: 1, minWidth: 0, gap: 6 },
  keepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  keepLabel: { flex: 1, color: colors.ink, fontSize: 14 },
});
