import { useLastNotificationResponse } from "expo-notifications";
import { Redirect, router, Stack } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { LoadingScreen } from "../../src/components/ui";
import { authClient } from "../../src/lib/auth-client";
import { getNotificationPath, syncReminderNotifications } from "../../src/lib/reminder-notifications";
import { colors } from "../../src/theme";

export default function AppLayout() {
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id;
  const lastResponse = useLastNotificationResponse();
  const handledResponse = useRef<string | null>(null);

  // Hẹn lại thông báo nhắc hạn mỗi lần mở app, vì hạn có thể đổi ở web hoặc máy khác.
  useEffect(() => {
    if (!userId) return;
    const sync = () => void syncReminderNotifications().catch(() => undefined);
    sync();
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active") sync(); });
    return () => subscription.remove();
  }, [userId]);

  useEffect(() => {
    const path = userId ? getNotificationPath(lastResponse) : null;
    const responseId = lastResponse?.notification.request.identifier ?? null;
    if (!path || handledResponse.current === responseId) return;
    handledResponse.current = responseId;
    router.push(path);
  }, [lastResponse, userId]);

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
      <Stack.Screen name="expenses/budget" options={{ title: "Ngân sách tháng" }} />
      <Stack.Screen name="expenses/export" options={{ title: "Xuất dữ liệu" }} />
      <Stack.Screen name="expenses/recurring" options={{ title: "Khoản chi định kỳ" }} />
      <Stack.Screen name="expenses/new" options={{ title: "Ghi khoản chi" }} />
      <Stack.Screen name="expenses/[id]/edit" options={{ title: "Sửa khoản chi" }} />
    </Stack>
  );
}
