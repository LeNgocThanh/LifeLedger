import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatCurrency } from "../lib/format";
import type { SpendingReport } from "../lib/types";
import { colors, radius, spacing } from "../theme";
import { BudgetNotice } from "./budget";

/** Một dòng của biểu đồ thanh ngang: tên, số tiền, thanh tỉ lệ so với dòng lớn nhất, phần trăm tổng chi. */
export function SpendingBar({ label, amount, count, max, total, currency, isSelected = false, onPress }: {
  label: string; amount: number; count: number; max: number; total: number; currency: string; isSelected?: boolean; onPress?: () => void;
}) {
  const share = total > 0 && amount > 0 ? Math.round((amount / total) * 100) : 0;
  const percent = share === 0 && amount > 0 ? "<1%" : `${share}%`;
  const width = max > 0 ? Math.max(2, (amount / max) * 100) : 0;
  return (
    <Pressable
      accessibilityLabel={`${label}: ${formatCurrency(amount, currency)}, ${percent} tổng chi, ${count} khoản`}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityState={onPress ? { expanded: isSelected } : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, isSelected && styles.rowSelected, pressed && styles.pressed]}
    >
      <View style={styles.rowHeading}>
        <Text numberOfLines={1} style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowAmount}>{formatCurrency(amount, currency)}</Text>
      </View>
      <View style={styles.track}><View style={[styles.bar, { width: `${width}%` }]} /></View>
      <Text style={styles.rowMeta}>{percent} · {count} khoản</Text>
    </Pressable>
  );
}

/** Thẻ tóm tắt một tháng. Có `onPress` thì là lối vào báo cáo tháng (đầu tab Chi tiêu). */
export function MonthSummaryCard({ report, onPress }: { report: SpendingReport; onPress?: () => void }) {
  const top = report.categories.slice(0, 3);
  return (
    <Pressable accessibilityHint={onPress ? "Mở báo cáo chi tiêu theo tháng" : undefined} accessibilityRole={onPress ? "button" : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.cardHeading}>
        <Text style={styles.cardLabel}>Chi {report.monthLabel.toLowerCase()}</Text>
        {onPress ? (
          <View style={styles.cardLink}>
            <Text style={styles.cardLinkText}>Báo cáo</Text>
            <Ionicons color={colors.brand} name="chevron-forward" size={16} />
          </View>
        ) : null}
      </View>
      <Text style={styles.cardTotal}>{formatCurrency(report.total, report.currency)}</Text>
      <Text style={styles.cardNote}>{report.count} khoản · {report.changeLabel}</Text>
      {onPress ? <BudgetNotice report={report} /> : null}
      {top.length > 0 ? (
        <View style={styles.cardBars}>
          {top.map((group) => (
            <SpendingBar amount={group.amount} count={group.count} currency={report.currency} key={group.key} label={group.key} max={top[0].amount} total={report.total} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  row: { paddingHorizontal: 10, paddingVertical: 10, borderRadius: radius.control },
  rowSelected: { backgroundColor: colors.brandSoft },
  rowHeading: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  rowLabel: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: "500" },
  rowAmount: { color: colors.ink, fontSize: 15, fontVariant: ["tabular-nums"] },
  track: { height: 8, marginTop: 8, overflow: "hidden", borderRadius: 4, backgroundColor: colors.canvas },
  bar: { height: "100%", borderRadius: 4, backgroundColor: colors.brand },
  rowMeta: { marginTop: 6, color: colors.muted, fontSize: 12 },
  card: { padding: spacing.card, paddingBottom: 6, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.surface },
  cardHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardLabel: { color: colors.muted, fontSize: 14 },
  cardLink: { flexDirection: "row", alignItems: "center", gap: 2 },
  cardLinkText: { color: colors.brand, fontSize: 14, fontWeight: "600" },
  cardTotal: { marginTop: 4, color: colors.ink, fontSize: 28, fontWeight: "700", fontVariant: ["tabular-nums"] },
  cardNote: { marginTop: 2, color: colors.muted, fontSize: 13 },
  cardBars: { marginTop: 8, marginHorizontal: -10 },
});
