import { Redirect, Stack } from "expo-router";

import { LoadingScreen } from "../../src/components/ui";
import { authClient } from "../../src/lib/auth-client";
import { colors } from "../../src/theme";

export default function AppLayout() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending && !session) return <LoadingScreen />;
  if (!session) return <Redirect href="/login" />;

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.canvas },
        headerBackButtonDisplayMode: "minimal",
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontSize: 18, fontWeight: "600" },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="assets/[id]" options={{ title: "Chi tiết tài sản" }} />
      <Stack.Screen name="assets/new" options={{ title: "Thêm tài sản" }} />
      <Stack.Screen name="assets/[id]/edit" options={{ title: "Chỉnh sửa tài sản" }} />
      <Stack.Screen name="assets/[id]/history/new" options={{ title: "Thêm lịch sử" }} />
      <Stack.Screen name="assets/[id]/history/[eventId]/edit" options={{ title: "Chỉnh sửa lịch sử" }} />
      <Stack.Screen name="expenses/summary" options={{ title: "Chi tiêu theo tháng" }} />
      <Stack.Screen name="expenses/new" options={{ title: "Ghi khoản chi" }} />
      <Stack.Screen name="expenses/[id]/edit" options={{ title: "Sửa khoản chi" }} />
    </Stack>
  );
}
