import {
  buildQuickExpenseInput,
  EXPENSE_CATEGORIES,
  type ExpenseSuggestion,
  formatMoneyInput,
  parseMoneyInput,
  QUICK_PAYMENT_METHODS,
} from "@qlts/domain";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { apiFetch } from "../lib/api";
import { formatCurrency } from "../lib/format";
import type { SpaceMember } from "../lib/types";
import { colors, controlHeight, radius } from "../theme";
import { FormScreen } from "./form-screen";
import { ChoiceChips, Field, Section, SelectField, TextAction } from "./ui";

export type QuickExpenseValues = {
  title: string;
  amount: number;
  category: string;
  date: string;
  merchantName: string;
  paymentMethod: string;
  paidByUserId: string;
};

export function toLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Hôm nay ghi đúng giờ hiện tại; ngày khác ghi 12 giờ trưa để không lệch sang ngày bên cạnh. */
export function toOccurredAt(date: string) {
  return date === toLocalDate(new Date()) ? new Date() : new Date(`${date}T12:00:00`);
}

const TODAY = "Hôm nay";
const YESTERDAY = "Hôm qua";
const OTHER_DAY = "Ngày khác";

export function QuickExpenseScreen({ suggestions, members, currentUserId, onOpenDetails }: {
  suggestions: ExpenseSuggestion[];
  members: SpaceMember[];
  currentUserId: string;
  onOpenDetails: (values: QuickExpenseValues) => void;
}) {
  const today = toLocalDate(new Date());
  const yesterday = toLocalDate(new Date(Date.now() - 86_400_000));
  const [amountText, setAmountText] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [dayChoice, setDayChoice] = useState(TODAY);
  const [otherDate, setOtherDate] = useState(yesterday);
  const [merchantName, setMerchantName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paidByUserId, setPaidByUserId] = useState(currentUserId);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const date = dayChoice === TODAY ? today : dayChoice === YESTERDAY ? yesterday : otherDate.trim();

  function currentValues(): QuickExpenseValues {
    const amount = parseMoneyInput(amountText);
    return { title, amount: Number.isNaN(amount) ? 0 : amount, category: category || "Khác", date, merchantName, paymentMethod, paidByUserId };
  }

  function applySuggestion(suggestion: ExpenseSuggestion) {
    setTitle(suggestion.title);
    setAmountText(formatMoneyInput(String(suggestion.amount)));
    setCategory(suggestion.category);
    setMerchantName(suggestion.merchantName);
    setPaymentMethod(suggestion.paymentMethod);
  }

  async function submit() {
    setError("");
    const amount = parseMoneyInput(amountText);
    if (Number.isNaN(amount) || amount <= 0) { setError("Hãy nhập số tiền lớn hơn 0."); return; }
    if (!title.trim()) { setError("Hãy nhập nội dung khoản chi."); return; }
    if (!category) { setError("Hãy chọn nhóm chi."); return; }
    const occurredAt = toOccurredAt(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(occurredAt.getTime())) { setError("Ngày chi không hợp lệ. Hãy nhập theo dạng YYYY-MM-DD."); return; }
    setIsSubmitting(true);
    try {
      await apiFetch<{ id: string }>("/api/v1/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildQuickExpenseInput({ title, amount, category, merchantName, paymentMethod, paidByUserId, occurredAt: occurredAt.toISOString() })),
      });
      router.dismissTo("/expenses");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể lưu khoản chi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FormScreen error={error} isSubmitting={isSubmitting} onSubmit={() => void submit()} submitLabel="Lưu khoản chi">
      {suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          <Text style={styles.label}>Hay ghi</Text>
          <View style={styles.suggestionList}>
            {suggestions.map((suggestion) => (
              <Pressable accessibilityRole="button" key={suggestion.title} onPress={() => applySuggestion(suggestion)} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                <Text numberOfLines={1} style={styles.suggestionTitle}>{suggestion.title}</Text>
                <Text style={styles.suggestionAmount}>{formatCurrency(suggestion.amount)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <Section>
        <Text style={styles.label}>Số tiền *</Text>
        <View style={styles.amountRow}>
          <TextInput
            accessibilityLabel="Số tiền"
            autoFocus
            keyboardType="number-pad"
            onChangeText={(value) => setAmountText(formatMoneyInput(value))}
            placeholder="0"
            placeholderTextColor={colors.placeholder}
            style={styles.amountInput}
            value={amountText}
          />
          <Pressable accessibilityLabel="Thêm ba số 0" accessibilityRole="button" onPress={() => setAmountText((value) => formatMoneyInput(`${value.replace(/\D/g, "") || "0"}000`))} style={({ pressed }) => [styles.zeros, pressed && styles.pressed]}>
            <Text style={styles.zerosText}>000</Text>
          </Pressable>
        </View>
        <Field label="Nội dung *" maxLength={200} onChangeText={setTitle} placeholder="Ví dụ: Cà phê, Đổ xăng" value={title} />
        <ChoiceChips label="Nhóm chi *" onChange={setCategory} options={EXPENSE_CATEGORIES} value={category} />
        <ChoiceChips label="Ngày chi" onChange={setDayChoice} options={[TODAY, YESTERDAY, OTHER_DAY]} value={dayChoice} />
        {dayChoice === OTHER_DAY ? <Field label="Ngày khác" onChangeText={setOtherDate} placeholder="YYYY-MM-DD" value={otherDate} /> : null}
      </Section>

      <Section title="Không bắt buộc">
        <Field label="Nơi mua" maxLength={200} onChangeText={setMerchantName} value={merchantName} />
        <ChoiceChips allowClear label="Thanh toán" onChange={setPaymentMethod} options={QUICK_PAYMENT_METHODS} value={paymentMethod} />
        {members.length > 1 ? (
          <SelectField label="Người chi" onChange={setPaidByUserId} options={members.map((member) => ({ label: member.displayName, value: member.userId }))} value={paidByUserId} />
        ) : null}
      </Section>

      <View style={styles.details}>
        <TextAction label="Nhập chi tiết: nhiều mặt hàng, liên kết tài sản" onPress={() => onOpenDetails(currentValues())} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 6, color: colors.ink, fontSize: 14, fontWeight: "500" },
  suggestions: { gap: 2 },
  suggestionList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  suggestion: { maxWidth: "48%", paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surface },
  suggestionTitle: { color: colors.ink, fontSize: 14, fontWeight: "500" },
  suggestionAmount: { color: colors.muted, fontSize: 12, marginTop: 2 },
  pressed: { opacity: 0.6 },
  amountRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  amountInput: { flex: 1, minHeight: controlHeight + 8, paddingHorizontal: 12, color: colors.ink, fontSize: 26, fontWeight: "700", borderWidth: 1, borderColor: colors.input, borderRadius: radius.control, backgroundColor: colors.surface },
  zeros: { minWidth: 64, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.brandSoft },
  zerosText: { color: colors.brand, fontSize: 16, fontWeight: "700" },
  details: { alignItems: "center", paddingBottom: 8 },
});
