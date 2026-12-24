import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardSafeView } from "../../../src/components/keyboard-safe-view";
import { intervalLabel, RecordForm, RecurringForm } from "../../../src/components/recurring";
import { Button, Card, EmptyNote, ErrorMessage, Section, TextAction } from "../../../src/components/ui";
import { apiFetch } from "../../../src/lib/api";
import { formatCurrency, formatDate } from "../../../src/lib/format";
import { syncReminderNotifications } from "../../../src/lib/reminder-notifications";
import { loadActiveSpaceMembers } from "../../../src/lib/space-members";
import type { RecurringExpense, SpaceMember } from "../../../src/lib/types";
import { useActiveSpace } from "../../../src/lib/use-active-space";
import { colors, listStyles, spacing } from "../../../src/theme";

type Panel = { id: string; mode: "record" | "edit" | "new" } | null;

function formatDay(date: string) {
  return formatDate(`${date}T00:00:00`);
}

export default function RecurringExpensesScreen() {
  const insets = useSafeAreaInsets();
  const space = useActiveSpace();
  const canManage = space !== null && space.role !== "viewer";
  const [items, setItems] = useState<RecurringExpense[] | null>(null);
  const [members, setMembers] = useState<SpaceMember[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [loadedItems, loadedMembers] = await Promise.all([
        apiFetch<RecurringExpense[]>("/api/v1/recurring-expenses"),
        // Không tải được thành viên thì vẫn ghi được, người chi là người đang lưu.
        loadActiveSpaceMembers().catch(() => []),
      ]);
      setItems(loadedItems);
      setMembers(loadedMembers);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải khoản chi định kỳ.");
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setError("");
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  function open(next: Panel) {
    setError("");
    setPanel(next);
  }

  async function send(method: "POST" | "PATCH" | "DELETE", path: string, body?: object) {
    setError("");
    setIsSaving(true);
    try {
      await apiFetch(`/api/v1/recurring-expenses${path}`, {
        method,
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      setPanel(null);
      await load();
      void syncReminderNotifications().catch(() => undefined);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Không thể lưu khoản chi định kỳ.";
      setError(message);
      Alert.alert("Chưa lưu được", message);
    } finally {
      setIsSaving(false);
    }
  }

  function confirmSkip(item: RecurringExpense) {
    Alert.alert("Bỏ qua kỳ này?", `Kỳ ${formatDay(item.nextDueDate)} của "${item.title}" sẽ không được ghi thành khoản chi.`, [
      { text: "Hủy", style: "cancel" },
      { text: "Bỏ qua", onPress: () => void send("POST", `/${item.id}/skip`, { dueDate: item.nextDueDate }) },
    ]);
  }

  function confirmDelete(item: RecurringExpense) {
    Alert.alert("Xóa khoản định kỳ?", `Sẽ không nhắc "${item.title}" nữa. Các khoản chi đã ghi vẫn được giữ.`, [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: () => void send("DELETE", `/${item.id}`) },
    ]);
  }

  return (
    <KeyboardSafeView style={listStyles.page}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl onRefresh={() => void refresh()} refreshing={isRefreshing} />}
      >
        <ErrorMessage message={error} />
        {canManage && panel?.mode !== "new" ? <Button disabled={isSaving} icon="add" label="Thêm khoản định kỳ" onPress={() => open({ id: "", mode: "new" })} /> : null}
        {panel?.mode === "new" ? (
          <Section title="Khoản định kỳ mới">
            <RecurringForm isSaving={isSaving} members={members} onCancel={() => open(null)} onSubmit={(values) => void send("POST", "", values)} />
          </Section>
        ) : null}
        {!items ? (error ? null : <ActivityIndicator size="large" style={listStyles.loader} />) : items.map((item) => {
          const mode = panel?.id === item.id ? panel.mode : null;
          if (mode === "edit") {
            return (
              <Section key={item.id} title="Sửa khoản định kỳ">
                <RecurringForm isSaving={isSaving} item={item} members={members} onCancel={() => open(null)} onSubmit={(values) => void send("PATCH", `/${item.id}`, values)} />
              </Section>
            );
          }
          return (
            <Card key={item.id}>
              <View style={styles.heading}>
                <Text style={[listStyles.rowTitle, styles.title]}>{item.title}</Text>
                <Text style={listStyles.rowAmount}>{formatCurrency(item.amount)}</Text>
              </View>
              <Text style={listStyles.rowMeta}>{intervalLabel(item.intervalMonths)} · {item.category}</Text>
              <Text style={[listStyles.rowMeta, item.isDue && styles.due]}>{item.label}{item.isFinished ? "" : ` · ${formatDay(item.nextDueDate)}`}</Text>
              {item.endDate ? <Text style={listStyles.rowMeta}>Kết thúc {formatDay(item.endDate)}</Text> : null}
              {canManage && mode === "record" ? (
                <RecordForm isSaving={isSaving} item={item} onCancel={() => open(null)} onSubmit={(values) => void send("POST", `/${item.id}/record`, { ...values, dueDate: item.nextDueDate })} />
              ) : canManage && !isSaving ? (
                <View style={styles.actions}>
                  {item.isFinished ? null : (
                    <>
                      <Button compact label="Ghi chi" onPress={() => open({ id: item.id, mode: "record" })} variant={item.isDue ? "primary" : "secondary"} />
                      <TextAction label="Bỏ qua" onPress={() => confirmSkip(item)} />
                    </>
                  )}
                  <TextAction label="Sửa" onPress={() => open({ id: item.id, mode: "edit" })} />
                  <TextAction danger label="Xóa" onPress={() => confirmDelete(item)} />
                </View>
              ) : null}
            </Card>
          );
        })}
        {items?.length === 0 && !panel ? <EmptyNote>Thêm tiền điện, internet, học phí hoặc trả góp để được nhắc khi đến kỳ.</EmptyNote> : null}
      </ScrollView>
    </KeyboardSafeView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.gap, padding: spacing.page },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { flex: 1 },
  due: { color: colors.warning, fontWeight: "600" },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 20, marginTop: 12 },
});
