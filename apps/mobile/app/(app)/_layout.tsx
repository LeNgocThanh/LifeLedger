import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { authClient } from "../../src/lib/auth-client";
import { colors } from "../../src/theme";

export default function AppLayout() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <View style={styles.loading}><ActivityIndicator color={colors.brand} size="large" /></View>;
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: colors.canvas }, headerShadowVisible: false }}>
      <Stack.Screen name="assets/index" options={{ headerShown: false }} />
      <Stack.Screen name="assets/[id]" options={{ title: "Chi tiết tài sản" }} />
      <Stack.Screen name="assets/new" options={{ title: "Thêm tài sản" }} />
      <Stack.Screen name="assets/[id]/edit" options={{ title: "Chỉnh sửa tài sản" }} />
      <Stack.Screen name="assets/[id]/history/new" options={{ title: "Thêm lịch sử" }} />
      <Stack.Screen name="assets/[id]/history/[eventId]/edit" options={{ title: "Chỉnh sửa lịch sử" }} />
      <Stack.Screen name="expenses/index" options={{ headerShown: false }} />
      <Stack.Screen name="expenses/new" options={{ title: "Ghi khoản chi" }} />
      <Stack.Screen name="expenses/[id]/edit" options={{ title: "Sửa khoản chi" }} />
      <Stack.Screen name="spaces/index" options={{ title: "Không gian" }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
});
