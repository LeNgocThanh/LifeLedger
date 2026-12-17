import { type Href, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";

import { apiFetch } from "../../../src/lib/api";
import type { ExpenseTransaction } from "../../../src/lib/types";
import { colors } from "../../../src/theme";

export default function ExpensesScreen() {
  const [expenses, setExpenses] = useState<ExpenseTransaction[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadExpenses = useCallback(async (search = appliedQuery, refreshing = false) => {
    refreshing ? setIsRefreshing(true) : setIsLoading(true);
    setError("");
    try {
      setExpenses(await apiFetch<ExpenseTransaction[]>(`/api/v1/expenses${search ? `?q=${encodeURIComponent(search)}` : ""}`));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải lịch sử chi.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [appliedQuery]);

  useFocusEffect(useCallback(() => { void loadExpenses(); }, [loadExpenses]));

  function search() {
    const value = query.trim();
    setAppliedQuery(value);
    void loadExpenses(value);
  }

  return <SafeAreaView style={styles.safeArea}><FlatList
    contentContainerStyle={styles.container}
    data={expenses}
    keyExtractor={(item) => item.id}
    ListHeaderComponent={<>
      <View style={styles.header}><View><Text style={styles.eyebrow}>LỊCH SỬ DÙNG TIỀN</Text><Text style={styles.title}>Khoản chi</Text></View><View style={styles.actions}><Pressable onPress={() => router.push("/assets")}><Text style={styles.link}>Tài sản</Text></Pressable><Pressable onPress={() => router.push("/expenses/new" as Href)}><Text style={styles.link}>＋ Thêm</Text></Pressable></View></View>
      <View style={styles.searchBar}><TextInput onChangeText={setQuery} onSubmitEditing={search} placeholder="Nội dung, nơi mua hoặc mặt hàng" returnKeyType="search" style={styles.searchInput} value={query} /><Pressable onPress={search} style={styles.searchButton}><Text style={styles.searchButtonText}>Tìm</Text></Pressable></View>
      {error ? <Text style={styles.error}>{error}</Text> : null}{isLoading ? <ActivityIndicator color={colors.brand} size="large" style={styles.loader} /> : null}
    </>}
    ListEmptyComponent={!isLoading ? <Text style={styles.empty}>Chưa có khoản chi.</Text> : undefined}
    refreshControl={<RefreshControl onRefresh={() => void loadExpenses(appliedQuery, true)} refreshing={isRefreshing} tintColor={colors.brand} />}
    renderItem={({ item }) => <Pressable onPress={() => router.push(`/expenses/${item.id}/edit` as Href)} style={styles.card}><View style={styles.cardContent}><Text style={styles.expenseTitle}>{item.title}</Text><Text style={styles.meta}>{new Date(item.occurredAt).toLocaleDateString("vi-VN")}{item.merchantName ? ` · ${item.merchantName}` : ""}</Text><Text style={styles.meta}>{item.items.map((value) => value.name).join(", ")}</Text></View><View><Text style={styles.amount}>{Number(item.actualPaidAmount).toLocaleString("vi-VN")} ₫</Text><Text style={styles.status}>{item.statusLabel}</Text></View></Pressable>}
  /></SafeAreaView>;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas }, container: { padding: 20, paddingBottom: 50 }, header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 }, title: { marginTop: 5, color: colors.ink, fontSize: 32, fontWeight: "900" }, actions: { alignItems: "flex-end", gap: 10 }, link: { color: colors.brand, fontSize: 14, fontWeight: "900" },
  searchBar: { flexDirection: "row", gap: 8, marginBottom: 18 }, searchInput: { flex: 1, minHeight: 46, paddingHorizontal: 13, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 11, backgroundColor: colors.surface }, searchButton: { minWidth: 66, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.brand }, searchButtonText: { color: "white", fontWeight: "900" },
  error: { padding: 12, marginBottom: 12, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" }, loader: { marginVertical: 32 }, empty: { paddingVertical: 50, color: colors.muted, textAlign: "center" },
  card: { flexDirection: "row", alignItems: "center", padding: 15, marginBottom: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface }, cardContent: { flex: 1, paddingRight: 10 }, expenseTitle: { color: colors.ink, fontSize: 16, fontWeight: "900" }, meta: { marginTop: 4, color: colors.muted, fontSize: 12 }, amount: { color: colors.ink, fontSize: 13, fontWeight: "900", textAlign: "right" }, status: { marginTop: 7, color: colors.brand, fontSize: 11, fontWeight: "800", textAlign: "right" },
});
