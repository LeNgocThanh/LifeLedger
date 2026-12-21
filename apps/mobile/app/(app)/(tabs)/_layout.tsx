import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";

import type { IconName } from "../../../src/components/ui";
import { colors } from "../../../src/theme";

function tabOptions(title: string, icon: IconName, activeIcon: IconName) {
  return {
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => <Ionicons color={focused ? colors.brand : colors.muted} name={focused ? activeIcon : icon} size={23} />,
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
        tabBarActiveTintColor: colors.brand,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "500" },
        tabBarStyle: { borderTopColor: colors.line, backgroundColor: colors.surface },
      }}
    >
      <Tabs.Screen name="assets/index" options={tabOptions("Tài sản", "cube-outline", "cube")} />
      <Tabs.Screen name="expenses/index" options={tabOptions("Chi tiêu", "receipt-outline", "receipt")} />
      <Tabs.Screen name="spaces/index" options={tabOptions("Không gian", "people-outline", "people")} />
    </Tabs>
  );
}
