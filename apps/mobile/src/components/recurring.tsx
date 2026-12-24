import Ionicons from "@expo/vector-icons/Ionicons";
import { EXPENSE_CATEGORIES, formatMoneyInput, parseMoneyInput, QUICK_PAYMENT_METHODS, RECURRING_INTERVALS } from "@qlts/domain";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getToday } from "../lib/deadline";
import { formatDate } from "../lib/format";
import type { RecurringExpense, SpaceMember } from "../lib/types";
import { colors, radius } from "../theme";
import { toOccurredAt } from "./quick-expense-screen";
import { Button, ChoiceChips, ErrorMessage, Field, SelectField, toSelectOptions } from "./ui";

const intervalLabels = RECURRING_INTERVALS.map((interval) => interval.label);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function intervalLabel(months: number) {
  return RECURRING_INTERVALS.find((interval) => interval.months === months)?.label ?? `Mỗi ${months} tháng`;
}

export type RecurringValues = Pick<RecurringExpense, "title" | "amount" | "category" | "intervalMonths" | "nextDueDate"> & {
  merchantName: string;
  paymentMethod: string;
  paidByUserId: string;
  endDate: string;
};

function FormButtons({ isSaving, submitLabel, onCancel, onSubmit }: { isSaving: boolean; submitLabel: string; onCancel: () => void; onSubmit: () => void }) {
  return (
    <View style={styles.buttons}>
      <Button compact disabled={isSaving} label="Hủy" onPress={onCancel} style={styles.button} variant="secondary" />
      <Button compact disabled={isSaving} label={isSaving ? "Đang lưu..." : submitLabel} onPress={onSubmit} style={styles.button} />
    </View>
  );
}

export function RecurringForm({ item, members, isSaving, onCancel, onSubmit }: {
  item?: RecurringExpense;
  members: SpaceMember[];
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (values: RecurringValues) => void;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [amountText, setAmountText] = useState(item ? formatMoneyInput(String(Math.round(item.amount))) : "");
  const [category, setCategory] = useState(item?.category ?? "Hóa đơn điện nước");
  const [intervalText, setIntervalText] = useState<string>(intervalLabel(item?.intervalMonths ?? 1));
  const [nextDueDate, setNextDueDate] = useState(item?.nextDueDate ?? getToday());
  const [endDate, setEndDate] = useState(item?.endDate ?? "");
  const [merchantName, setMerchantName] = useState(item?.merchantName ?? "");
  const [paymentMethod, setPaymentMethod] = useState(item?.paymentMethod ?? "");
  // Để trống thì máy chủ ghi người chi là người đang lưu.
  const [paidByUserId, setPaidByUserId] = useState(members.some((member) => member.userId === item?.paidByUserId) ? item?.paidByUserId ?? "" : "");
  const [error, setError] = useState("");
  const categories = EXPENSE_CATEGORIES.some((value) => value === category) ? EXPENSE_CATEGORIES : [category, ...EXPENSE_CATEGORIES];

  function submit() {
    const amount = parseMoneyInput(amountText);
    if (!title.trim()) return setError("Hãy nhập nội dung khoản chi.");
    if (Number.isNaN(amount) || amount <= 0) return setError("Hãy nhập số tiền lớn hơn 0.");
    if (!datePattern.test(nextDueDate.trim()) || (endDate.trim() && !datePattern.test(endDate.trim()))) return setError("Ngày cần có dạng YYYY-MM-DD.");
    setError("");
    onSubmit({
      title: title.trim(), amount, category, merchantName, paymentMethod, paidByUserId,
      intervalMonths: RECURRING_INTERVALS.find((option) => option.label === intervalText)?.months ?? 1,
      nextDueDate: nextDueDate.trim(), endDate: endDate.trim(),
    });
  }

  return (
    <View>
      <Field label="Nội dung *" maxLength={200} onChangeText={setTitle} placeholder="Ví dụ: Internet, Học phí" value={title} />
      <Field keyboardType="number-pad" label="Số tiền mỗi kỳ *" onChangeText={(value) => setAmountText(formatMoneyInput(value))} placeholder="250.000" value={amountText} />
      <SelectField label="Nhóm chi" onChange={setCategory} options={toSelectOptions(categories)} value={category} />
      <ChoiceChips label="Chu kỳ" onChange={setIntervalText} options={intervalLabels} value={intervalText} />
      <Field keyboardType="numbers-and-punctuation" label="Kỳ tới *" onChangeText={setNextDueDate} placeholder="YYYY-MM-DD" value={nextDueDate} />
      <Field keyboardType="numbers-and-punctuation" label="Kết thúc (cho trả góp)" onChangeText={setEndDate} placeholder="YYYY-MM-DD, không bắt buộc" value={endDate} />
      <Field label="Nơi nhận tiền" maxLength={200} onChangeText={setMerchantName} placeholder="Không bắt buộc" value={merchantName} />
      <ChoiceChips allowClear label="Thanh toán" onChange={setPaymentMethod} options={QUICK_PAYMENT_METHODS} value={paymentMethod} />
      {members.length > 1 ? (
        <SelectField label="Người chi" onChange={setPaidByUserId} options={[{ label: "Tôi", value: "" }, ...members.map((member) => ({ label: member.displayName, value: member.userId }))]} value={paidByUserId} />
      ) : null}
      <ErrorMessage message={error} />
      <FormButtons isSaving={isSaving} onCancel={onCancel} onSubmit={submit} submitLabel="Lưu" />
    </View>
  );
}

export function RecordForm({ item, isSaving, onCancel, onSubmit }: {
  item: RecurringExpense;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (values: { amount: number; occurredAt: string }) => void;
}) {
  const [amountText, setAmountText] = useState(formatMoneyInput(String(Math.round(item.amount))));
  const [date, setDate] = useState(getToday());
  const [error, setError] = useState("");

  function submit() {
    const amount = parseMoneyInput(amountText);
    if (Number.isNaN(amount) || amount <= 0) return setError("Hãy nhập số tiền lớn hơn 0.");
    const occurredAt = toOccurredAt(date.trim());
    if (!datePattern.test(date.trim()) || Number.isNaN(occurredAt.getTime())) return setError("Ngày chi cần có dạng YYYY-MM-DD.");
    setError("");
    onSubmit({ amount, occurredAt: occurredAt.toISOString() });
  }

  return (
    <View style={styles.record}>
      <Field autoFocus keyboardType="number-pad" label="Số tiền thực trả" onChangeText={(value) => setAmountText(formatMoneyInput(value))} value={amountText} />
      <Field keyboardType="numbers-and-punctuation" label="Ngày chi" onChangeText={setDate} placeholder="YYYY-MM-DD" value={date} />
      <ErrorMessage message={error} />
      <FormButtons isSaving={isSaving} onCancel={onCancel} onSubmit={submit} submitLabel="Lưu khoản chi" />
    </View>
  );
}

/** Lối vào khoản định kỳ ở đầu tab Chi tiêu, nêu rõ có khoản nào sắp hoặc quá kỳ. */
export function RecurringLink({ items, onPress }: { items: RecurringExpense[]; onPress: () => void }) {
  const due = items.filter((item) => item.isDue);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Ionicons color={due.length > 0 ? colors.warning : colors.brand} name="repeat-outline" size={22} />
      <View style={styles.linkText}>
        <Text style={styles.linkTitle}>Khoản chi định kỳ</Text>
        <Text numberOfLines={1} style={[styles.linkMeta, due.length > 0 && styles.linkDue]}>
          {due.length === 1 ? `${due[0].title}: ${due[0].label.toLowerCase()} (${formatDate(`${due[0].nextDueDate}T00:00:00`)})`
            : due.length > 1 ? `${due.length} khoản đến kỳ trong 7 ngày hoặc đã quá kỳ`
            : items.length > 0 ? `${items.length} khoản, chưa có khoản nào đến kỳ`
            : "Tiền điện, internet, học phí, trả góp..."}
        </Text>
      </View>
      <Ionicons color={colors.muted} name="chevron-forward" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: "row", gap: 10, marginTop: 10 },
  button: { flex: 1 },
  record: { paddingTop: 14, marginTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  link: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.surface },
  pressed: { opacity: 0.6 },
  linkText: { flex: 1, minWidth: 0, gap: 2 },
  linkTitle: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  linkMeta: { color: colors.muted, fontSize: 13 },
  linkDue: { color: colors.warning, fontWeight: "600" },
});
