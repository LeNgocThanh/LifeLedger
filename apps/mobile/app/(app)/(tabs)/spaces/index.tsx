import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { KeyboardSafeView } from "../../../../src/components/keyboard-safe-view";
import { Button, ErrorMessage, Field, ScreenHeader, Section } from "../../../../src/components/ui";
import { getActiveSpaceId, setActiveSpaceId } from "../../../../src/lib/active-space";
import { apiFetch } from "../../../../src/lib/api";
import { authClient } from "../../../../src/lib/auth-client";
import type { SpaceSummary } from "../../../../src/lib/types";
import { findActiveSpace } from "../../../../src/lib/use-active-space";
import { colors, controlHeight, listStyles } from "../../../../src/theme";

const roleLabels = { owner: "Chủ không gian", manager: "Quản lý", viewer: "Người xem" } as const;

export default function SpacesScreen() {
  const { data: session } = authClient.useSession();
  const [spaces, setSpaces] = useState<SpaceSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [loadedSpaces, savedId] = await Promise.all([apiFetch<SpaceSummary[]>("/api/v1/spaces"), getActiveSpaceId()]);
      setSpaces(loadedSpaces);
      setActiveId(findActiveSpace(loadedSpaces, savedId)?.id ?? null);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể tải không gian.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function select(spaceId: string) {
    await setActiveSpaceId(spaceId);
    setActiveId(spaceId);
    router.navigate("/assets");
  }

  async function create() {
    if (!name.trim()) {
      setError("Hãy nhập tên không gian.");
      return;
    }
    setError("");
    setIsCreating(true);
    try {
      const result = await apiFetch<{ id: string }>("/api/v1/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), defaultCurrency: "VND", timezone: "Asia/Bangkok" }),
      });
      setName("");
      await select(result.id);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể tạo không gian.");
    } finally {
      setIsCreating(false);
    }
  }

  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
  }

  return (
    <View style={listStyles.page}>
      <ScreenHeader eyebrow="Chọn dữ liệu đang xem trên điện thoại này" title="Không gian" />
      <KeyboardSafeView style={styles.body}>
      <ScrollView contentContainerStyle={listStyles.content} keyboardShouldPersistTaps="handled">
        <ErrorMessage message={error} />
        {isLoading ? <ActivityIndicator size="large" style={listStyles.loader} /> : null}
        {spaces.map((space) => {
          const isActive = space.id === activeId;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              key={space.id}
              onPress={() => void select(space.id)}
              style={({ pressed }) => [listStyles.row, isActive && styles.activeRow, pressed && listStyles.rowPressed]}
            >
              <View style={listStyles.rowContent}>
                <Text numberOfLines={2} style={listStyles.rowTitle}>{space.name}</Text>
                <Text style={listStyles.rowMeta}>{space.type === "personal" ? "Cá nhân" : "Gia đình"} · {roleLabels[space.role]}</Text>
              </View>
              <Ionicons color={isActive ? colors.brand : colors.input} name={isActive ? "checkmark-circle" : "ellipse-outline"} size={24} />
            </Pressable>
          );
        })}

        <Section title="Tạo không gian gia đình">
          <Field label="Tên không gian" onChangeText={setName} placeholder="Ví dụ: Gia đình Minh" value={name} />
          <Button disabled={isCreating} icon="add" label={isCreating ? "Đang tạo..." : "Tạo không gian"} onPress={() => void create()} variant="secondary" />
        </Section>

        <Section title="Tài khoản">
          <View style={styles.account}>
            <Text numberOfLines={1} style={listStyles.rowTitle}>{session?.user.name}</Text>
            <Text numberOfLines={1} style={listStyles.rowMeta}>{session?.user.email}</Text>
          </View>
          <Button icon="log-out-outline" label="Đăng xuất" onPress={() => void signOut()} variant="secondary" />
        </Section>
      </ScrollView>
      </KeyboardSafeView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  activeRow: { borderColor: colors.brand },
  account: { minHeight: controlHeight, marginBottom: 8 },
});
