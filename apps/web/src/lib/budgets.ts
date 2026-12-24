import "server-only";

import type { BudgetInput } from "@qlts/validation";
import { and, eq, notInArray, sql } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { spendingBudgets } from "@/db/schema";
import type { Budgets } from "@/lib/budget-policy";

/** Ngân sách chung được lưu với tên nhóm rỗng để mỗi không gian chỉ có một dòng. */
const TOTAL_KEY = "";

export async function getBudgets(spaceId: string): Promise<Budgets> {
  const rows = await getDatabase()
    .select({ category: spendingBudgets.category, amount: spendingBudgets.amount })
    .from(spendingBudgets)
    .where(eq(spendingBudgets.spaceId, spaceId));
  const total = rows.find((row) => row.category === TOTAL_KEY);
  return {
    total: total ? Number(total.amount) : null,
    categories: rows.filter((row) => row.category !== TOTAL_KEY).map((row) => ({ category: row.category, amount: Number(row.amount) })),
  };
}

/** Thay toàn bộ ngân sách của không gian; nhóm không gửi lên là bỏ ngân sách. */
export async function saveBudgets(spaceId: string, userId: string, input: BudgetInput) {
  const values = [
    ...(input.total === null ? [] : [{ category: TOTAL_KEY, amount: input.total }]),
    ...input.categories,
  ].map((budget) => ({ spaceId, category: budget.category, amount: budget.amount.toString(), updatedByUserId: userId }));

  await getDatabase().transaction(async (database) => {
    await database.delete(spendingBudgets).where(and(
      eq(spendingBudgets.spaceId, spaceId),
      values.length > 0 ? notInArray(spendingBudgets.category, values.map((value) => value.category)) : undefined,
    ));
    if (values.length === 0) return;
    await database.insert(spendingBudgets).values(values).onConflictDoUpdate({
      target: [spendingBudgets.spaceId, spendingBudgets.category],
      set: { amount: sql`excluded.amount`, updatedByUserId: userId, updatedAt: new Date() },
    });
  });
}
