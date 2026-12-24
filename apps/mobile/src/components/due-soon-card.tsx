import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatDate } from "../lib/format";
import type { Reminder } from "../lib/types";
import { colors, radius, spacing } from "../theme";

/** Mục "Sắp đến hạn" ở đầu tab Tài sản: hạn đã quá hoặc còn trong 30 ngày. */
export function DueSoonCard({ reminders }: { reminders: Reminder[] }) {
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Ionicons color={colors.brand} name="notifications-outline" size={18} />
        <Text style={styles.title}>Sắp đến hạn</Text>
      </View>
      {reminders.map((reminder) => {
        const isOverdue = reminder.daysLeft < 0;
        return (
          <Pressable
            accessibilityRole="button"
            key={`${reminder.kind}-${reminder.deadlineId ?? reminder.assetId}`}
            onPress={() => router.push(`/assets/${reminder.assetId}`)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.icon, isOverdue && styles.iconOverdue]}>
              <Ionicons color={isOverdue ? colors.warning : colors.brand} name={reminder.kind === "warranty" ? "shield-checkmark-outline" : reminder.kind === "document" ? "document-text-outline" : "construct-outline"} size={18} />
            </View>
            <View style={styles.text}>
              <Text numberOfLines={1} style={styles.asset}>{reminder.assetName}</Text>
              <Text numberOfLines={1} style={[styles.label, isOverdue && styles.labelOverdue]}>{reminder.label}</Text>
            </View>
            <Text style={styles.date}>{formatDate(`${reminder.dueDate}T00:00:00`)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: spacing.card, paddingTop: 14, paddingBottom: 4, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.surface },
  heading: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  title: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  icon: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.brandSoft },
  iconOverdue: { backgroundColor: colors.warningSoft },
  text: { flex: 1, minWidth: 0 },
  asset: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  label: { marginTop: 2, color: colors.muted, fontSize: 13 },
  labelOverdue: { color: colors.warning, fontWeight: "600" },
  date: { color: colors.muted, fontSize: 12, fontVariant: ["tabular-nums"] },
});
