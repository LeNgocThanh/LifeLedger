import { Redirect } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardSafeView } from "../src/components/keyboard-safe-view";
import { Button, Card, ErrorMessage, Field } from "../src/components/ui";
import { authClient } from "../src/lib/auth-client";
import { API_URL, CONNECTION_TIMEOUT, connectionErrorMessage } from "../src/lib/config";
import { colors, spacing } from "../src/theme";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { data: session, refetch } = authClient.useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Chỉ vào app khi đã có phiên đăng nhập. Chuyển trang sớm hơn sẽ bị layout của app đẩy ngược về đây.
  if (session) return <Redirect href="/assets" />;

  async function signIn() {
    setError("");
    setIsSubmitting(true);

    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
        fetchOptions: { timeout: CONNECTION_TIMEOUT },
      });

      if (result.error) {
        setError(result.error.code === "INVALID_EMAIL_OR_PASSWORD" ? "Email hoặc mật khẩu chưa đúng." : result.error.message ?? "Không thể đăng nhập.");
        return;
      }

      await refetch();
    } catch {
      setError(connectionErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardSafeView style={styles.page}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>T</Text></View>
          <Text style={styles.brandName}>Tài sản</Text>
        </View>
        <Card>
          <Text style={styles.title}>Đăng nhập</Text>
          <Text style={styles.description}>Dùng cùng tài khoản và dữ liệu với phiên bản web.</Text>
          <Field autoCapitalize="none" autoComplete="email" keyboardType="email-address" label="Email" onChangeText={setEmail} value={email} />
          <Field autoCapitalize="none" autoComplete="current-password" label="Mật khẩu" onChangeText={setPassword} onSubmitEditing={() => void signIn()} secureTextEntry value={password} />
          <View style={styles.submit}>
            <ErrorMessage message={error} />
            <Button disabled={isSubmitting} label={isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"} onPress={() => void signIn()} />
          </View>
        </Card>
        <Text style={styles.server}>Máy chủ: {API_URL}</Text>
      </ScrollView>
    </KeyboardSafeView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: spacing.page },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 },
  brandMark: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.gold },
  brandMarkText: { color: colors.brandDark, fontSize: 19, fontWeight: "700" },
  brandName: { color: colors.ink, fontSize: 20, fontWeight: "700" },
  title: { color: colors.ink, fontSize: 24, fontWeight: "700" },
  description: { marginTop: 4, marginBottom: 20, color: colors.muted, fontSize: 14, lineHeight: 20 },
  submit: { gap: 12, marginTop: 4 },
  server: { marginTop: 16, color: colors.muted, fontSize: 12, textAlign: "center" },
});
