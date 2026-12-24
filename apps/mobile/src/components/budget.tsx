import { StyleSheet, Text, View } from "react-native";

import { formatCurrency } from "../lib/format";
import type { BudgetProgress, SpendingReport } from "../lib/types";
import { colors } from "../theme";

const barColors = { ok: colors.brand, near: colors.warning, over: colors.danger };

export function describeBudget(item: BudgetProgress, currency: string) {
  if (item.level === "over") return `Vượt ${formatCurrency(-item.remaining, currency)}`;
  return `${item.level === "near" ? "Sắp hết, còn" : "Còn"} ${formatCurrency(item.remaining, currency)}`;
}

/** Một mức ngân sách: đã chi trên mức đặt, thanh tiến độ và phần còn lại hoặc đã vượt. */
export function BudgetBar({ item, currency }: { item: BudgetProgress; currency: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.heading}>
        <Text numberOfLines={1} style={[styles.label, item.category === null && styles.total]}>{item.category ?? "Tổng ngân sách"}</Text>
        <Text style={styles.amount}>{formatCurrency(item.spent, currency)} / {formatCurrency(item.amount, currency)}</Text>
      </View>
      <View style={styles.track}><View style={[styles.bar, { width: `${Math.min(100, item.percent)}%`, backgroundColor: barColors[item.level] }]} /></View>
      <Text style={[styles.meta, item.level !== "ok" && { color: barColors[item.level], fontWeight: "600" }]}>{item.percent}% · {describeBudget(item, currency)}</Text>
    </View>
  );
}

/** Dòng ngân sách trong thẻ tháng: mức chung và các nhóm sắp hết hoặc đã vượt. */
export function BudgetNotice({ report }: { report: SpendingReport }) {
  const warnings = report.budget?.categories.filter((item) => item.level !== "ok") ?? [];
  if (!report.budget?.total && warnings.length === 0) return null;
  return (
    <View style={styles.notice}>
      {report.budget?.total ? <BudgetBar currency={report.currency} item={report.budget.total} /> : null}
      {warnings.map((item) => (
        <Text key={item.category} style={[styles.warning, { color: barColors[item.level] }]}>{item.category}: {describeBudget(item, report.currency).toLowerCase()}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 10 },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12 },
  label: { flexShrink: 1, color: colors.ink, fontSize: 15, fontWeight: "500" },
  total: { fontWeight: "700" },
  amount: { color: colors.muted, fontSize: 13, fontVariant: ["tabular-nums"] },
  track: { height: 8, marginTop: 8, overflow: "hidden", borderRadius: 4, backgroundColor: colors.canvas },
  bar: { height: "100%", borderRadius: 4 },
  meta: { marginTop: 6, color: colors.muted, fontSize: 12 },
  notice: { marginTop: 8, paddingBottom: 6, borderTopWidth: 1, borderTopColor: colors.line },
  warning: { marginTop: 6, fontSize: 13, fontWeight: "600" },
});
