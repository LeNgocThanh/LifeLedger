import { EXPENSE_CATEGORIES, formatMoneyInput, parseMoneyInput } from "@qlts/domain";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";

import { FormScreen } from "../../../src/components/form-screen";
import { Field, LoadingScreen, Section } from "../../../src/components/ui";
import { apiFetch } from "../../../src/lib/api";
import type { Budgets, SpendingReport } from "../../../src/lib/types";
import { colors } from "../../../src/theme";

const TOTAL = "";

export default function BudgetScreen() {
  const [amounts, setAmounts] = useState<Record<string, string> | null>(null);
  const [previous, setPrevious] = useState<SpendingReport | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<Budgets>("/api/v1/budgets")
      .then((budgets) => setAmounts(Object.fromEntries([
        [TOTAL, budgets.total === null ? "" : formatMoneyInput(String(Math.round(budgets.total)))],
        ...budgets.categories.map((budget) => [budget.category, formatMoneyInput(String(Math.round(budget.amount)))]),
      ])))
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Không thể tải ngân sách."));
    // Số chi tháng trước chỉ để tham khảo; lỗi thì bỏ qua.
    apiFetch<SpendingReport>("/api/v1/reports/spending")
      .then((report) => apiFetch<SpendingReport>(`/api/v1/reports/spending?month=${report.previousMonth}`))
      .then(setPrevious)
      .catch(() => undefined);
  }, []);

  if (!amounts) return <LoadingScreen error={error} />;
  const values = amounts;
  const categories = [...new Set<string>([...EXPENSE_CATEGORIES, ...Object.keys(values).filter((key) => key !== TOTAL)])];

  async function submit() {
    setError("");
    const entries = [TOTAL, ...categories].filter((key) => values[key]?.trim()).map((key) => ({ category: key, amount: parseMoneyInput(values[key]) }));
    const invalid = entries.find((entry) => Number.isNaN(entry.amount));
    if (invalid) { setError(`Số tiền của ${invalid.category || "tổng ngân sách"} chưa đúng.`); return; }
    // Nhập 0 cũng là bỏ ngân sách của mục đó.
    const set = entries.filter((entry) => entry.amount > 0);
    setIsSubmitting(true);
    try {
      await apiFetch("/api/v1/budgets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ total: set.find((entry) => entry.category === TOTAL)?.amount ?? null, categories: set.filter((entry) => entry.category !== TOTAL) }),
      });
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Không thể lưu ngân sách.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function renderField(key: string, label: string, previousAmount: number | undefined) {
    return (
      <Field
        key={key}
        keyboardType="number-pad"
        label={previousAmount === undefined ? label : `${label} · tháng trước ${previousAmount.toLocaleString("vi-VN")} ₫`}
        onChangeText={(value) => setAmounts({ ...values, [key]: formatMoneyInput(value) })}
        placeholder="Không đặt"
        value={values[key] ?? ""}
      />
    );
  }

  return (
    <FormScreen error={error} isSubmitting={isSubmitting} onSubmit={() => void submit()} submitLabel="Lưu ngân sách">
      <Text style={styles.hint}>Đặt một lần, áp dụng cho mọi tháng. Để trống là không theo dõi.</Text>
      <Section>{renderField(TOTAL, "Tổng mỗi tháng", previous?.total)}</Section>
      <Section title="Theo nhóm chi">
        {categories.map((category) => renderField(category, category, previous ? previous.categories.find((group) => group.key === category)?.amount ?? 0 : undefined))}
      </Section>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ hint: { color: colors.muted, fontSize: 14 } });
