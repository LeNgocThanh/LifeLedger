"use client";

import { EXPENSE_CATEGORIES, formatMoneyInput, parseMoneyInput } from "@qlts/domain";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Budgets } from "@/lib/budget-policy";

const TOTAL = "";

/** `previousSpending` là số đã chi tháng trước theo nhóm, để ước lượng mức đặt. */
export function BudgetForm({ budgets, previousTotal, previousSpending }: { budgets: Budgets; previousTotal: number; previousSpending: Record<string, number> }) {
  const router = useRouter();
  const categories = [...new Set<string>([...EXPENSE_CATEGORIES, ...budgets.categories.map((budget) => budget.category)])];
  const [amounts, setAmounts] = useState<Record<string, string>>(() => Object.fromEntries([
    [TOTAL, budgets.total === null ? "" : formatMoneyInput(String(Math.round(budgets.total)))],
    ...budgets.categories.map((budget) => [budget.category, formatMoneyInput(String(Math.round(budget.amount)))]),
  ]));
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const categorySum = categories.reduce((sum, category) => sum + (parseMoneyInput(amounts[category] ?? "") || 0), 0);
  const total = parseMoneyInput(amounts[TOTAL] ?? "") || 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const entries = [TOTAL, ...categories].filter((key) => amounts[key]?.trim()).map((key) => ({ category: key, amount: parseMoneyInput(amounts[key]) }));
    const invalid = entries.find((entry) => Number.isNaN(entry.amount));
    if (invalid) { setError(`Số tiền của ${invalid.category || "tổng ngân sách"} chưa đúng, ví dụ 3000000 hoặc 3tr.`); return; }
    // Nhập 0 cũng là bỏ ngân sách của mục đó.
    const set = entries.filter((entry) => entry.amount > 0);
    setIsPending(true);
    try {
      const response = await fetch("/api/v1/budgets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ total: set.find((entry) => entry.category === TOTAL)?.amount ?? null, categories: set.filter((entry) => entry.category !== TOTAL) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.message ?? "Không thể lưu ngân sách.");
        return;
      }
      router.push("/expenses/summary");
      router.refresh();
    } catch {
      setError("Không thể kết nối tới hệ thống.");
    } finally {
      setIsPending(false);
    }
  }

  function renderField(key: string, label: string, previous: number) {
    return (
      <label className="grid content-start gap-1.5 text-sm font-medium" key={key}>
        {label}
        <Input inputMode="numeric" onChange={(event) => setAmounts((current) => ({ ...current, [key]: formatMoneyInput(event.target.value) }))} placeholder="Không đặt" value={amounts[key] ?? ""} />
        <small className="text-muted-foreground font-normal">Tháng trước: {previous.toLocaleString("vi-VN")} ₫</small>
      </label>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Card className="gap-3 p-4">
        {renderField(TOTAL, "Tổng ngân sách mỗi tháng", previousTotal)}
      </Card>
      <Card className="gap-4 p-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Theo nhóm chi</h2>
          <p className="text-muted-foreground text-sm">Chỉ cần đặt cho nhóm bạn muốn theo dõi. Gõ 3000000, 500k hoặc 1tr5.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => renderField(category, category, previousSpending[category] ?? 0))}
        </div>
        {categorySum > 0 ? (
          <p className={total > 0 && categorySum > total ? "text-sm font-medium text-amber-700" : "text-muted-foreground text-sm"}>
            Cộng các nhóm: {categorySum.toLocaleString("vi-VN")} ₫{total > 0 && categorySum > total ? ", nhiều hơn tổng ngân sách" : ""}
          </p>
        ) : null}
      </Card>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="flex gap-2">
        <Button isDisabled={isPending} type="submit">{isPending ? "Đang lưu..." : "Lưu ngân sách"}</Button>
        <LinkButton href="/expenses/summary" variant="ghost">Hủy</LinkButton>
      </div>
    </form>
  );
}
