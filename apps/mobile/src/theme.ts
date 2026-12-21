import { StyleSheet } from "react-native";

export const colors = {
  ink: "#18231f",
  muted: "#5c6b64",
  placeholder: "#8a9690",
  line: "#dfe5e1",
  input: "#cdd5d0",
  canvas: "#f3f6f4",
  surface: "#ffffff",
  brand: "#0f684d",
  brandDark: "#123c31",
  brandSoft: "#e5f2ed",
  gold: "#d9b65f",
  danger: "#8b2d24",
  dangerSoft: "#fff0ed",
  warning: "#a75b16",
  warningSoft: "#fdf3e4",
};

/** Khoảng cách dùng chung. Mọi màn hình lấy lề từ `page` để các khối thẳng hàng với nhau. */
export const spacing = { page: 16, card: 16, gap: 12 };

export const radius = { control: 10, card: 14 };

/** Chiều cao chung của ô nhập, ô chọn và nút bấm. */
export const controlHeight = 48;

/** Kiểu chung của ba màn hình danh sách. */
export const listStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  toolbar: { gap: spacing.gap, paddingHorizontal: spacing.page, paddingBottom: spacing.gap },
  content: { gap: 10, paddingHorizontal: spacing.page, paddingBottom: 24 },
  loader: { marginVertical: 32 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.gap, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.surface },
  rowPressed: { backgroundColor: colors.canvas },
  rowContent: { flex: 1, minWidth: 0 },
  rowTitle: { color: colors.ink, fontSize: 16, fontWeight: "600" },
  rowMeta: { marginTop: 2, color: colors.muted, fontSize: 13 },
  rowAmount: { color: colors.ink, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
