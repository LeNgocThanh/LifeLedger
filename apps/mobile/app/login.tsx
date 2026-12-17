import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { authClient } from "../src/lib/auth-client";
import { API_URL } from "../src/lib/config";
import { colors } from "../src/theme";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function signIn() {
    setError("");
    setIsSubmitting(true);
    const result = await authClient.signIn.email({ email: email.trim(), password });
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error.message ?? "Không thể đăng nhập.");
      return;
    }

    router.replace("/assets");
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.page}>
      <View style={styles.brand}><Text style={styles.brandMark}>T</Text><Text style={styles.brandName}>Tài sản</Text></View>
      <View style={styles.panel}>
        <Text style={styles.eyebrow}>ỨNG DỤNG MOBILE</Text>
        <Text style={styles.title}>Đăng nhập</Text>
        <Text style={styles.description}>Dùng cùng tài khoản và dữ liệu với phiên bản web.</Text>
        <Text style={styles.label}>Email</Text>
        <TextInput autoCapitalize="none" autoComplete="email" keyboardType="email-address" onChangeText={setEmail} style={styles.input} value={email} />
        <Text style={styles.label}>Mật khẩu</Text>
        <TextInput onChangeText={setPassword} secureTextEntry style={styles.input} value={password} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable disabled={isSubmitting} onPress={signIn} style={styles.button}>
          <Text style={styles.buttonText}>{isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}</Text>
        </Pressable>
        <Text style={styles.server}>Máy chủ: {API_URL}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: colors.canvas },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 28 },
  brandMark: { width: 40, height: 40, paddingTop: 8, color: colors.brandDark, borderRadius: 12, backgroundColor: "#d9b65f", textAlign: "center", fontSize: 18, fontWeight: "900", overflow: "hidden" },
  brandName: { color: colors.ink, fontSize: 21, fontWeight: "900" },
  panel: { padding: 24, borderWidth: 1, borderColor: colors.line, borderRadius: 20, backgroundColor: colors.surface },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
  title: { marginTop: 7, color: colors.ink, fontSize: 32, fontWeight: "900" },
  description: { marginTop: 8, marginBottom: 24, color: colors.muted, lineHeight: 21 },
  label: { marginBottom: 7, color: colors.ink, fontSize: 14, fontWeight: "800" },
  input: { minHeight: 48, paddingHorizontal: 13, marginBottom: 16, color: colors.ink, borderWidth: 1, borderColor: "#cdd5d0", borderRadius: 11, backgroundColor: colors.surface },
  error: { padding: 11, marginBottom: 14, color: colors.danger, borderRadius: 9, backgroundColor: "#fff0ed" },
  button: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.brand },
  buttonText: { color: "white", fontWeight: "900" },
  server: { marginTop: 16, color: colors.muted, fontSize: 11, textAlign: "center" },
});
