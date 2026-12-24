import "server-only";

import { and, eq, gte, inArray, isNull, lt } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { expenseItems, expenseTransactions } from "@/db/schema";
import { buildBudgetProgress } from "@/lib/budget-policy";
import { getBudgets } from "@/lib/budgets";
import { listSpaceMembers } from "@/lib/spaces";
import { getSpendingQueryRange, summarizeSpending } from "@/lib/spending-summary";

/** Báo cáo chi tiêu một tháng của không gian, kèm tên người chi và mức dùng ngân sách. */
export async function getSpendingReport(spaceId: string, month: string, timeZone: string) {
  const range = getSpendingQueryRange(month);
  const [transactions, members, budgets] = await Promise.all([
    getDatabase().select({
      id: expenseTransactions.id,
      title: expenseTransactions.title,
      occurredAt: expenseTransactions.occurredAt,
      status: expenseTransactions.status,
      paidByUserId: expenseTransactions.paidByUserId,
    }).from(expenseTransactions).where(and(
      eq(expenseTransactions.spaceId, spaceId),
      isNull(expenseTransactions.deletedAt),
      gte(expenseTransactions.occurredAt, range.from),
      lt(expenseTransactions.occurredAt, range.to),
    )),
    listSpaceMembers(spaceId),
    getBudgets(spaceId),
  ]);
  const items = transactions.length === 0 ? [] : await getDatabase().select({
    transactionId: expenseItems.transactionId,
    category: expenseItems.category,
    allocatedAmount: expenseItems.allocatedAmount,
  }).from(expenseItems).where(inArray(expenseItems.transactionId, transactions.map((transaction) => transaction.id)));

  const summary = summarizeSpending(
    transactions.map((transaction) => ({ ...transaction, items: items.filter((item) => item.transactionId === transaction.id) })),
    month,
    timeZone,
  );
  const names = new Map(members.map((member) => [member.userId, member.displayName]));
  return {
    ...summary,
    budget: buildBudgetProgress(budgets, summary),
    payers: summary.payers.map((payer) => ({ ...payer, name: names.get(payer.key) ?? "Thành viên đã rời" })),
  };
}

export type SpendingReport = Awaited<ReturnType<typeof getSpendingReport>>;
