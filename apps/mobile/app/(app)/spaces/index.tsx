import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { setActiveSpaceId } from "../../../src/lib/active-space";
import { apiFetch } from "../../../src/lib/api";
import type { SpaceSummary } from "../../../src/lib/types";
import { colors } from "../../../src/theme";

export default function SpacesScreen() {
  const [spaces, setSpaces] = useState<SpaceSummary[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setError("");
    try { setSpaces(await apiFetch<SpaceSummary[]>("/api/v1/spaces")); }
    catch (value) { setError(value instanceof Error ? value.message : "Không thể tải không gian."); }
    finally { setIsLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function select(spaceId: string) {
    await setActiveSpaceId(spaceId);
    router.replace("/assets");
  }

  async function create() {
    if (!name.trim()) return;
    setError("");
    try {
      const result = await apiFetch<{ id: string }>("/api/v1/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), defaultCurrency: "VND", timezone: "Asia/Bangkok" }),
      });
      await select(result.id);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể tạo không gian.");
    }
  }

  return <FlatList
    contentContainerStyle={styles.container}
    data={spaces}
    keyExtractor={(item) => item.id}
    ListHeaderComponent={<View style={styles.header}><Text style={styles.title}>Không gian của bạn</Text><Text style={styles.description}>Chọn dữ liệu hiện hành trên thiết bị này.</Text>{error ? <Text style={styles.error}>{error}</Text> : null}{isLoading ? <ActivityIndicator color={colors.brand} /> : null}<View style={styles.createRow}><TextInput onChangeText={setName} placeholder="Tên không gian gia đình" style={styles.input} value={name} /><Pressable onPress={() => void create()} style={styles.createButton}><Text style={styles.buttonText}>Tạo</Text></Pressable></View></View>}
    renderItem={({ item }) => <Pressable onPress={() => void select(item.id)} style={styles.card}><View><Text style={styles.spaceName}>{item.name}</Text><Text style={styles.meta}>{item.type === "personal" ? "Cá nhân" : "Gia đình"}</Text></View><Text style={styles.role}>{item.role === "owner" ? "Chủ" : item.role === "manager" ? "Quản lý" : "Người xem"}</Text></Pressable>}
  />;
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 50, backgroundColor: colors.canvas },
  header: { gap: 8, marginBottom: 18 },
  title: { color: colors.ink, fontSize: 28, fontWeight: "900" },
  description: { color: colors.muted },
  error: { padding: 12, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" },
  createRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  input: { flex: 1, minHeight: 46, paddingHorizontal: 13, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 11, backgroundColor: colors.surface },
  createButton: { minWidth: 70, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.brand },
  buttonText: { color: "white", fontWeight: "900" },
  card: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  spaceName: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  meta: { marginTop: 4, color: colors.muted, fontSize: 12 },
  role: { color: colors.brand, fontSize: 12, fontWeight: "800" },
});
