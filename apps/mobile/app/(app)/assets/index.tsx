import { type Href, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";

import { apiFetch } from "../../../src/lib/api";
import { authClient } from "../../../src/lib/auth-client";
import type { AssetSummary } from "../../../src/lib/types";
import { colors } from "../../../src/theme";

function formatCurrency(value?: number) {
  return value === undefined ? "Chưa có giá" : `${value.toLocaleString("vi-VN")} ₫`;
}

export default function AssetsScreen() {
  const [assets, setAssets] = useState<AssetSummary[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAssets = useCallback(async (search = appliedQuery, refreshing = false) => {
    refreshing ? setIsRefreshing(true) : setIsLoading(true);
    setError("");
    try {
      const suffix = search ? `?q=${encodeURIComponent(search)}` : "";
      setAssets(await apiFetch<AssetSummary[]>(`/api/v1/assets${suffix}`));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải tài sản.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [appliedQuery]);

  useFocusEffect(useCallback(() => { void loadAssets(); }, [loadAssets]));

  function search() {
    const value = query.trim();
    setAppliedQuery(value);
    void loadAssets(value);
  }

  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <FlatList
        contentContainerStyle={styles.container}
        data={assets}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={(
          <>
            <View style={styles.header}>
              <View><Text style={styles.eyebrow}>KHÔNG GIAN CÁ NHÂN</Text><Text style={styles.title}>Tài sản</Text></View>
              <View style={styles.headerActions}><Pressable onPress={() => router.push("/spaces" as Href)}><Text style={styles.add}>Không gian</Text></Pressable><Pressable onPress={() => router.push("/expenses" as Href)}><Text style={styles.add}>Lịch sử chi</Text></Pressable><Pressable onPress={() => router.push("/assets/new")}><Text style={styles.add}>＋ Thêm</Text></Pressable><Pressable onPress={signOut}><Text style={styles.signOut}>Đăng xuất</Text></Pressable></View>
            </View>
            <View style={styles.searchBar}>
              <TextInput onChangeText={setQuery} onSubmitEditing={search} placeholder="Tài sản, lịch sử hoặc linh kiện" returnKeyType="search" style={styles.searchInput} value={query} />
              <Pressable onPress={search} style={styles.searchButton}><Text style={styles.searchButtonText}>Tìm</Text></Pressable>
            </View>
            {appliedQuery ? <Text style={styles.resultLabel}>Kết quả cho “{appliedQuery}”</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {isLoading ? <ActivityIndicator color={colors.brand} size="large" style={styles.loader} /> : null}
          </>
        )}
        ListEmptyComponent={!isLoading ? <Text style={styles.empty}>Không tìm thấy tài sản.</Text> : undefined}
        refreshControl={<RefreshControl onRefresh={() => void loadAssets(appliedQuery, true)} refreshing={isRefreshing} tintColor={colors.brand} />}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/assets/${item.id}`)} style={styles.card}>
            <View style={styles.badge}><Text style={styles.badgeText}>{item.type.slice(0, 1)}</Text></View>
            <View style={styles.cardContent}>
              <Text style={styles.assetName}>{item.name}</Text>
              <Text style={styles.meta}>{item.type}{item.location ? ` · ${item.location}` : ""}</Text>
              <Text style={styles.status}>{item.status}</Text>
            </View>
            <View><Text style={styles.price}>{formatCurrency(item.purchasePrice)}</Text><Text style={styles.chevron}>›</Text></View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  container: { padding: 20, paddingBottom: 50 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
  title: { marginTop: 5, color: colors.ink, fontSize: 32, fontWeight: "900" },
  signOut: { color: colors.brand, fontSize: 13, fontWeight: "800" },
  headerActions: { alignItems: "flex-end", gap: 10 }, add: { color: colors.brand, fontSize: 14, fontWeight: "900" },
  searchBar: { flexDirection: "row", gap: 8, marginBottom: 18 },
  searchInput: { flex: 1, minHeight: 46, paddingHorizontal: 13, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 11, backgroundColor: colors.surface },
  searchButton: { minWidth: 66, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.brand },
  searchButtonText: { color: "white", fontWeight: "900" },
  resultLabel: { marginBottom: 12, color: colors.muted, fontSize: 13 },
  error: { padding: 12, marginBottom: 12, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" },
  loader: { marginVertical: 32 },
  empty: { paddingVertical: 50, color: colors.muted, textAlign: "center" },
  card: { flexDirection: "row", alignItems: "center", padding: 15, marginBottom: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface },
  badge: { width: 46, height: 46, alignItems: "center", justifyContent: "center", marginRight: 12, borderRadius: 13, backgroundColor: "#e4f0eb" },
  badgeText: { color: colors.brand, fontSize: 17, fontWeight: "900" },
  cardContent: { flex: 1 },
  assetName: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  meta: { marginTop: 4, color: colors.muted, fontSize: 12 },
  status: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, marginTop: 8, color: colors.brand, borderRadius: 999, backgroundColor: "#e5f2ed", fontSize: 11, fontWeight: "800", overflow: "hidden" },
  price: { maxWidth: 100, color: colors.ink, fontSize: 12, fontWeight: "800", textAlign: "right" },
  chevron: { marginTop: 7, color: colors.muted, fontSize: 24, textAlign: "right" },
});
