/** Quy tắc ngân sách tháng. Không đọc cơ sở dữ liệu để kiểm thử được. */

/** Dùng từ ngần này phần trăm trở lên thì báo sắp hết. */
export const BUDGET_NEAR_PERCENT = 80;

/** `total` là mức chung cho mọi khoản chi; `null` là không đặt. */
export type Budgets = { total: number | null; categories: Array<{ category: string; amount: number }> };

export type BudgetProgress = {
  /** `null` là ngân sách chung. */
  category: string | null;
  amount: number;
  spent: number;
  /** Âm là đã vượt. */
  remaining: number;
  percent: number;
  level: "ok" | "near" | "over";
};

function measure(category: string | null, amount: number, spent: number): BudgetProgress {
  const remaining = Math.round((amount - spent) * 100) / 100;
  // Làm tròn xuống để 99,6% không hiện thành 100% khi vẫn còn tiền.
  const percent = Math.floor((spent / amount) * 100);
  return { category, amount, spent, remaining, percent, level: remaining < 0 ? "over" : percent >= BUDGET_NEAR_PERCENT ? "near" : "ok" };
}

/** So mức đặt với số đã chi; nhóm chưa chi vẫn có mặt. Nhóm dùng nhiều phần trăm nhất đứng trước. */
export function buildBudgetProgress(budgets: Budgets, spending: { total: number; categories: Array<{ key: string; amount: number }> }) {
  const spentByCategory = new Map(spending.categories.map((group) => [group.key, group.amount]));
  return {
    total: budgets.total === null ? null : measure(null, budgets.total, spending.total),
    categories: budgets.categories
      .map((budget) => measure(budget.category, budget.amount, spentByCategory.get(budget.category) ?? 0))
      .sort((left, right) => right.spent / right.amount - left.spent / left.amount || (left.category ?? "").localeCompare(right.category ?? "", "vi")),
  };
}

export type BudgetReport = ReturnType<typeof buildBudgetProgress>;

/** Các mức sắp hết hoặc đã vượt, ngân sách chung đứng trước. */
export function getBudgetWarnings(report: BudgetReport) {
  return [...(report.total ? [report.total] : []), ...report.categories].filter((item) => item.level !== "ok");
}
