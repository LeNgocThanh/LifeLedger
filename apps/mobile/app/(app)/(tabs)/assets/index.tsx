import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { DueSoonCard } from "../../../../src/components/due-soon-card";
import { AssetStatusBadge, Button, EmptyNote, ErrorMessage, ScreenHeader, SearchBar } from "../../../../src/components/ui";
import { apiFetch } from "../../../../src/lib/api";
import { formatCurrency } from "../../../../src/lib/format";
import type { AssetSummary, Reminder } from "../../../../src/lib/types";
import { useActiveSpace } from "../../../../src/lib/use-active-space";
import { colors, listStyles } from "../../../../src/theme";

export default function AssetsScreen() {
  const space = useActiveSpace();
  const [assets, setAssets] = useState<AssetSummary[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAssets = useCallback(async (refreshing = false) => {
    if (refreshing) setIsRefreshing(true);
    setError("");
    try {
      const suffix = appliedQuery ? `?q=${encodeURIComponent(appliedQuery)}` : "";
      const [loadedAssets, loadedReminders] = await Promise.all([
        apiFetch<AssetSummary[]>(`/api/v1/assets${suffix}`),
        // Mục nhắc hạn chỉ là phần phụ; lỗi thì vẫn hiện danh sách tài sản.
        apiFetch<{ items: Reminder[] }>("/api/v1/reminders").catch(() => ({ items: [] })),
      ]);
      setAssets(loadedAssets);
      setReminders(loadedReminders.items.filter((reminder) => reminder.isDueSoon));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải tài sản.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [appliedQuery]);

  useFocusEffect(useCallback(() => { void loadAssets(); }, [loadAssets]));

  return (
    <View style={listStyles.page}>
      <ScreenHeader
        action={space && space.role !== "viewer" ? <Button compact icon="add" label="Thêm" onPress={() => router.push("/assets/new")} /> : null}
        eyebrow={space?.name ?? " "}
        title="Tài sản"
      />
      <View style={listStyles.toolbar}>
        <SearchBar
          onChangeText={setQuery}
          onClear={() => { setQuery(""); setAppliedQuery(""); }}
          onSubmit={() => setAppliedQuery(query.trim())}
          placeholder="Tài sản, lịch sử hoặc linh kiện"
          value={query}
        />
        <ErrorMessage message={error} />
      </View>
      <FlatList
        contentContainerStyle={listStyles.content}
        data={assets}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListHeaderComponent={reminders.length > 0 && !appliedQuery ? <DueSoonCard reminders={reminders} /> : undefined}
        ListEmptyComponent={isLoading
          ? <ActivityIndicator size="large" style={listStyles.loader} />
          : error ? undefined : <EmptyNote>{appliedQuery ? "Không tìm thấy tài sản phù hợp." : "Chưa có tài sản nào."}</EmptyNote>}
        refreshControl={<RefreshControl onRefresh={() => void loadAssets(true)} refreshing={isRefreshing} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/assets/${item.id}`)}
            style={({ pressed }) => [listStyles.row, pressed && listStyles.rowPressed]}
          >
            <View style={styles.avatar}><Text style={styles.avatarText}>{item.type.slice(0, 1)}</Text></View>
            <View style={listStyles.rowContent}>
              <Text numberOfLines={2} style={listStyles.rowTitle}>{item.name}</Text>
              <Text numberOfLines={1} style={listStyles.rowMeta}>{item.type}{item.location ? ` · ${item.location}` : ""}</Text>
              <View style={styles.footer}>
                <View style={styles.badge}><AssetStatusBadge status={item.status} /></View>
                <Text style={item.purchasePrice === undefined ? listStyles.rowMeta : listStyles.rowAmount}>
                  {item.purchasePrice === undefined ? "Chưa có giá" : formatCurrency(item.purchasePrice)}
                </Text>
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.brandSoft },
  avatarText: { color: colors.brand, fontSize: 17, fontWeight: "700" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8 },
  badge: { flexShrink: 1 },
});
