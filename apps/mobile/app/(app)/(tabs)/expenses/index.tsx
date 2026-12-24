import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { RecurringLink } from "../../../../src/components/recurring";
import { MonthSummaryCard } from "../../../../src/components/spending";
import { Button, EmptyNote, ErrorMessage, ScreenHeader, SearchBar } from "../../../../src/components/ui";
import { apiFetch } from "../../../../src/lib/api";
import { formatCurrency, formatDate } from "../../../../src/lib/format";
import type { ExpenseTransaction, RecurringExpense, SpendingReport } from "../../../../src/lib/types";
import { useActiveSpace } from "../../../../src/lib/use-active-space";
import { colors, listStyles } from "../../../../src/theme";

export default function ExpensesScreen() {
  const space = useActiveSpace();
  const [expenses, setExpenses] = useState<ExpenseTransaction[]>([]);
  const [report, setReport] = useState<SpendingReport | null>(null);
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadExpenses = useCallback(async (refreshing = false) => {
    if (refreshing) setIsRefreshing(true);
    setError("");
    try {
      const suffix = appliedQuery ? `?q=${encodeURIComponent(appliedQuery)}` : "";
      const [loadedExpenses, loadedReport, loadedRecurring] = await Promise.all([
        apiFetch<ExpenseTransaction[]>(`/api/v1/expenses${suffix}`),
        // Thẻ tháng này chỉ là phần phụ; lỗi thì vẫn hiện danh sách.
        apiFetch<SpendingReport>("/api/v1/reports/spending").catch(() => null),
        apiFetch<RecurringExpense[]>("/api/v1/recurring-expenses").catch(() => []),
      ]);
      setExpenses(loadedExpenses);
      setReport(loadedReport);
      setRecurring(loadedRecurring);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải lịch sử chi.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [appliedQuery]);

  useFocusEffect(useCallback(() => { void loadExpenses(); }, [loadExpenses]));

  return (
    <View style={listStyles.page}>
      <ScreenHeader
        action={space && space.role !== "viewer" ? <Button compact icon="add" label="Thêm" onPress={() => router.push("/expenses/new")} /> : null}
        eyebrow={space?.name ?? " "}
        title="Chi tiêu"
      />
      <View style={listStyles.toolbar}>
        <SearchBar
          onChangeText={setQuery}
          onClear={() => { setQuery(""); setAppliedQuery(""); }}
          onSubmit={() => setAppliedQuery(query.trim())}
          placeholder="Nội dung, nơi mua hoặc mặt hàng"
          value={query}
        />
        <ErrorMessage message={error} />
      </View>
      <FlatList
        contentContainerStyle={listStyles.content}
        data={expenses}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListHeaderComponent={appliedQuery ? undefined : (
          <View style={styles.header}>
            {report ? <MonthSummaryCard onPress={() => router.push("/expenses/summary")} report={report} /> : null}
            <RecurringLink items={recurring} onPress={() => router.push("/expenses/recurring")} />
          </View>
        )}
        ListEmptyComponent={isLoading
          ? <ActivityIndicator size="large" style={listStyles.loader} />
          : error ? undefined : <EmptyNote>{appliedQuery ? "Không tìm thấy khoản chi phù hợp." : "Chưa có khoản chi nào."}</EmptyNote>}
        refreshControl={<RefreshControl onRefresh={() => void loadExpenses(true)} refreshing={isRefreshing} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/expenses/${item.id}/edit`)}
            style={({ pressed }) => [listStyles.row, pressed && listStyles.rowPressed]}
          >
            <View style={listStyles.rowContent}>
              <View style={styles.heading}>
                <Text numberOfLines={2} style={[listStyles.rowTitle, styles.title]}>{item.title}</Text>
                <Text style={listStyles.rowAmount}>{formatCurrency(item.actualPaidAmount, item.currency)}</Text>
              </View>
              <Text numberOfLines={1} style={listStyles.rowMeta}>{formatDate(item.occurredAt)}{item.merchantName ? ` · ${item.merchantName}` : ""}</Text>
              <Text numberOfLines={1} style={listStyles.rowMeta}>{item.items.map((value) => value.name).join(", ")}</Text>
              {item.statusLabel !== "Hoàn tất" ? <Text style={styles.status}>{item.statusLabel}</Text> : null}
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 10 },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { flex: 1 },
  status: { marginTop: 4, color: colors.warning, fontSize: 13, fontWeight: "600" },
});
