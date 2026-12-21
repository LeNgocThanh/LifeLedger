import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, spacing } from "../theme";
import { KeyboardSafeView, useKeyboardVisible } from "./keyboard-safe-view";
import { Button, ErrorMessage } from "./ui";

/** Khung chung của các biểu mẫu: nội dung cuộn phía trên, nút lưu cố định phía dưới và không bị bàn phím che. */
export function FormScreen({ children, error, submitLabel, isSubmitting, onSubmit }: { children: ReactNode; error: string; submitLabel: string; isSubmitting: boolean; onSubmit: () => void }) {
  const isKeyboardVisible = useKeyboardVisible();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardSafeView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: isKeyboardVisible ? 10 : insets.bottom + 10 }]}>
        <ErrorMessage message={error} />
        <Button disabled={isSubmitting} label={isSubmitting ? "Đang lưu..." : submitLabel} onPress={onSubmit} />
      </View>
    </KeyboardSafeView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: spacing.gap, padding: spacing.page },
  footer: { gap: 10, paddingTop: 10, paddingHorizontal: spacing.page, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
});
