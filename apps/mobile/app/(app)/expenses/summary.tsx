import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { MonthSummaryCard, SpendingBar } from "../../../src/components/spending";
import { EmptyNote, ErrorMessage, Section } from "../../../src/components/ui";
import { apiFetch } from "../../../src/lib/api";
import { formatCurrency, formatDayMonth } from "../../../src/lib/format";
import type { SpendingReport } from "../../../src/lib/types";
import { colors, listStyles, spacing } from "../../../src/theme";

export default function SpendingSummaryScreen() {
  const [month, setMonth] = useState<string | null>(null);
  const [report, setReport] = useState<SpendingReport | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async (refreshing = false) => {
    if (refreshing) setIsRefreshing(true);
    setError("");
    try {
      setReport(await apiFetch<SpendingReport>(`/api/v1/reports/spending${month ? `?month=${month}` : ""}`));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải báo cáo.");
    } finally {
      setIsRefreshing(false);
    }
  }, [month]);

  useEffect(() => { void load(); }, [load]);

  function changeMonth(value: string) {
    setSelectedCategory("");
    setReport(null);
    setMonth(value);
  }

  const canGoNext = report ? report.nextMonth <= report.currentMonth : false;

  return (
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl onRefresh={() => void load(true)} refreshing={isRefreshing} />} style={listStyles.page}>
      <View style={styles.monthBar}>
        <Pressable accessibilityLabel="Tháng trước" accessibilityRole="button" disabled={!report} hitSlop={8} onPress={() => report && changeMonth(report.previousMonth)} style={styles.monthButton}>
          <Ionicons color={colors.brand} name="chevron-back" size={22} />
        </Pressable>
        <Text style={styles.monthLabel}>{report?.monthLabel ?? " "}</Text>
        <Pressable accessibilityLabel="Tháng sau" accessibilityRole="button" disabled={!canGoNext} hitSlop={8} onPress={() => report && changeMonth(report.nextMonth)} style={[styles.monthButton, !canGoNext && styles.disabled]}>
          <Ionicons color={colors.brand} name="chevron-forward" size={22} />
        </Pressable>
      </View>
      <ErrorMessage message={error} />

      {!report ? (error ? null : <ActivityIndicator size="large" style={listStyles.loader} />) : (
        <>
          <MonthSummaryCard report={{ ...report, categories: [] }} />
          {report.count === 0 ? <EmptyNote>Chưa có khoản chi nào trong tháng này.</EmptyNote> : (
            <>
              <Section title="Theo nhóm chi">
                <Text style={styles.hint}>Bấm một nhóm để xem các khoản trong nhóm.</Text>
                <View style={styles.bars}>
                  {report.categories.map((group) => (
                    <View key={group.key}>
                      <SpendingBar
                        amount={group.amount}
                        count={group.count}
                        currency={report.currency}
                        isSelected={group.key === selectedCategory}
                        label={group.key}
                        max={report.categories[0].amount}
                        onPress={() => setSelectedCategory(group.key === selectedCategory ? "" : group.key)}
                        total={report.total}
                      />
                      {group.key === selectedCategory ? (
                        <View style={styles.entries}>
                          {report.entries.filter((entry) => entry.category === group.key).map((entry, index) => (
                            <Pressable accessibilityRole="button" key={`${entry.id}-${index}`} onPress={() => router.push(`/expenses/${entry.id}/edit`)} style={({ pressed }) => [styles.entry, pressed && styles.disabled]}>
                              <Text numberOfLines={1} style={styles.entryTitle}><Text style={styles.entryDate}>{formatDayMonth(entry.occurredAt)} · </Text>{entry.title}</Text>
                              <Text style={styles.entryAmount}>{formatCurrency(entry.amount, report.currency)}</Text>
                            </Pressable>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </Section>
              {report.payers.length > 1 ? (
                <Section title="Theo người chi">
                  <View style={styles.bars}>
                    {report.payers.map((payer) => (
                      <SpendingBar amount={payer.amount} count={payer.count} currency={report.currency} key={payer.key} label={payer.name} max={report.payers[0].amount} total={report.total} />
                    ))}
                  </View>
                </Section>
              ) : null}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.gap, padding: spacing.page, paddingBottom: 32 },
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  monthButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  monthLabel: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  disabled: { opacity: 0.4 },
  hint: { marginTop: -4, marginBottom: 4, color: colors.muted, fontSize: 13 },
  bars: { marginHorizontal: -10 },
  entries: { marginLeft: 12, marginRight: 4, marginBottom: 6, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: colors.brandSoft },
  entry: { flexDirection: "row", alignItems: "baseline", gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  entryTitle: { flex: 1, color: colors.ink, fontSize: 14 },
  entryDate: { color: colors.muted, fontVariant: ["tabular-nums"] },
  entryAmount: { color: colors.ink, fontSize: 14, fontVariant: ["tabular-nums"] },
});
