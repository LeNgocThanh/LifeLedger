import "server-only";

import { addMonthsToDate, buildQuickExpenseInput } from "@qlts/domain";
import { createExpenseSchema, type RecurringExpenseInput } from "@qlts/validation";
import { and, asc, eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { recurringExpenses, type RecurringExpense } from "@/db/schema";
import { insertExpense } from "@/lib/expenses";
import { describeRecurring, isRecurringFinished } from "@/lib/recurring-policy";
import { toDateInputValue } from "@/lib/space-time";
import { getSpaceMembership } from "@/lib/spaces";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function listRecurringExpenses(spaceId: string, timeZone: string, now = new Date()) {
  const rows = await getDatabase().select().from(recurringExpenses)
    .where(eq(recurringExpenses.spaceId, spaceId))
    .orderBy(asc(recurringExpenses.nextDueDate), asc(recurringExpenses.title));
  const today = toDateInputValue(now, timeZone);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    amount: Number(row.amount),
    merchantName: row.merchantName,
    paymentMethod: row.paymentMethod,
    paidByUserId: row.paidByUserId,
    intervalMonths: row.intervalMonths,
    nextDueDate: row.nextDueDate,
    endDate: row.endDate,
    ...describeRecurring(row, today),
  })).sort((left, right) => Number(left.isFinished) - Number(right.isFinished));
}

export type RecurringExpenseSummary = Awaited<ReturnType<typeof listRecurringExpenses>>[number];

export async function getRecurringExpense(id: string, spaceId: string) {
  if (!uuidPattern.test(id)) return null;
  const [row] = await getDatabase().select().from(recurringExpenses)
    .where(and(eq(recurringExpenses.id, id), eq(recurringExpenses.spaceId, spaceId)))
    .limit(1);
  return row ?? null;
}

/** Các cột người dùng nhập. Giữ ngày gốc trong tháng khi sửa mà không đổi kỳ tới. */
export function toRecurringValues(input: RecurringExpenseInput, userId: string, existing?: RecurringExpense) {
  return {
    title: input.title,
    category: input.category,
    amount: input.amount.toString(),
    merchantName: input.merchantName ?? null,
    paymentMethod: input.paymentMethod ?? null,
    paidByUserId: input.paidByUserId || userId,
    intervalMonths: input.intervalMonths,
    anchorDay: existing?.nextDueDate === input.nextDueDate ? existing.anchorDay : Number(input.nextDueDate.slice(8)),
    nextDueDate: input.nextDueDate,
    endDate: input.endDate || null,
  };
}

/**
 * Chuyển sang kỳ sau; có `payment` thì ghi luôn khoản chi trong cùng transaction.
 * Chỉ thành công khi kỳ đang chờ đúng là `dueDate`, nên hai yêu cầu trùng nhau không ghi thành hai khoản.
 */
export async function advanceRecurringExpense(recurring: RecurringExpense, dueDate: string, context: {
  space: { id: string; timezone: string };
  userId: string;
}, payment?: { amount: number; occurredAt: string }) {
  if (isRecurringFinished(recurring)) return null;
  // Người chi đã rời không gian thì tính cho người đang ghi.
  const paidByUserId = await getSpaceMembership(context.space.id, recurring.paidByUserId) ? recurring.paidByUserId : context.userId;

  return getDatabase().transaction(async (database) => {
    const nextDueDate = addMonthsToDate(dueDate, recurring.intervalMonths, recurring.anchorDay);
    const [updated] = await database.update(recurringExpenses)
      .set({ nextDueDate, updatedAt: new Date() })
      .where(and(eq(recurringExpenses.id, recurring.id), eq(recurringExpenses.nextDueDate, dueDate)))
      .returning({ id: recurringExpenses.id });
    if (!updated) return null;
    if (!payment) return { nextDueDate, expenseId: null };

    const expense = await insertExpense(database, {
      input: createExpenseSchema.parse(buildQuickExpenseInput({
        title: recurring.title,
        amount: payment.amount,
        category: recurring.category,
        occurredAt: payment.occurredAt,
        merchantName: recurring.merchantName ?? undefined,
        paymentMethod: recurring.paymentMethod ?? undefined,
        paidByUserId,
      })),
      space: context.space,
      userId: context.userId,
    });
    return { nextDueDate, expenseId: expense.id };
  });
}
