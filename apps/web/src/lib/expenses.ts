import "server-only";

import type { ExpenseStatus } from "@qlts/domain";
import type { CreateExpenseInput } from "@qlts/validation";
import { and, desc, eq, exists, ilike, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assets, expenseItems, expenseTransactions } from "@/db/schema";
import { calculateExpense } from "@/lib/expense-calculation";
import { destroyExpenseFiles } from "@/lib/expense-documents";
import { buildLinkedAssetPurchaseUpdate } from "@/lib/linked-asset-purchase";
import { toDateInputValue } from "@/lib/space-time";
export { calculateExpense } from "@/lib/expense-calculation";

type DatabaseTransaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export const expenseStatusByLabel = {
  "Hoàn tất": "completed",
  "Hoàn tiền một phần": "partially_refunded",
  "Đã hoàn tiền": "refunded",
  "Đã hủy": "canceled",
} as const;

export const expenseStatusLabelByDatabase = Object.fromEntries(
  Object.entries(expenseStatusByLabel).map(([label, value]) => [value, label]),
) as Record<(typeof expenseStatusByLabel)[ExpenseStatus], ExpenseStatus>;

export async function listExpensesForSpace(spaceId: string, options: { query?: string; trash?: boolean; limit?: number } = {}) {
  const expired = await getDatabase().select({ id: expenseTransactions.id }).from(expenseTransactions).where(and(
    eq(expenseTransactions.spaceId, spaceId),
    isNotNull(expenseTransactions.purgeAfter),
    lt(expenseTransactions.purgeAfter, new Date()),
  ));
  const purgeable = await destroyExpenseFiles(expired.map((row) => row.id));
  if (purgeable.length) await getDatabase().delete(expenseTransactions).where(inArray(expenseTransactions.id, purgeable));
  const query = options.query?.trim();
  const matchingItems = query
    ? getDatabase().select({ id: expenseItems.id }).from(expenseItems).where(
        and(
          eq(expenseItems.transactionId, expenseTransactions.id),
          or(
            ilike(expenseItems.name, `%${query}%`),
            ilike(expenseItems.category, `%${query}%`),
            ilike(expenseItems.notes, `%${query}%`),
          ),
        ),
      )
    : undefined;
  const transactions = await getDatabase()
    .select()
    .from(expenseTransactions)
    .where(and(
      eq(expenseTransactions.spaceId, spaceId),
      options.trash ? isNotNull(expenseTransactions.deletedAt) : isNull(expenseTransactions.deletedAt),
      query ? or(
        ilike(expenseTransactions.title, `%${query}%`),
        ilike(expenseTransactions.merchantName, `%${query}%`),
        ilike(expenseTransactions.notes, `%${query}%`),
        matchingItems ? exists(matchingItems) : undefined,
      ) : undefined,
    ))
    .orderBy(desc(expenseTransactions.occurredAt), desc(expenseTransactions.createdAt))
    .limit(options.limit ?? Number.MAX_SAFE_INTEGER);

  if (transactions.length === 0) return [];

  const items = await getDatabase().select().from(expenseItems).where(
    inArray(expenseItems.transactionId, transactions.map((transaction) => transaction.id)),
  );

  const itemsByTransaction = Map.groupBy(items, (item) => item.transactionId);

  return transactions.map((transaction) => ({
    ...transaction,
    statusLabel: expenseStatusLabelByDatabase[transaction.status],
    items: itemsByTransaction.get(transaction.id) ?? [],
  }));
}

export async function getExpenseForSpace(id: string, spaceId: string, includeDeleted = false) {
  const [transaction] = await getDatabase().select().from(expenseTransactions).where(and(
    eq(expenseTransactions.id, id),
    eq(expenseTransactions.spaceId, spaceId),
    includeDeleted ? undefined : isNull(expenseTransactions.deletedAt),
  )).limit(1);

  if (!transaction) return null;

  const items = await getDatabase().select().from(expenseItems).where(eq(expenseItems.transactionId, id));
  return { ...transaction, statusLabel: expenseStatusLabelByDatabase[transaction.status], items };
}

export async function getExpenseItemForSpace(id: string, spaceId: string) {
  const [row] = await getDatabase()
    .select({ item: expenseItems, transaction: expenseTransactions })
    .from(expenseItems)
    .innerJoin(expenseTransactions, eq(expenseTransactions.id, expenseItems.transactionId))
    .where(and(
      eq(expenseItems.id, id),
      eq(expenseTransactions.spaceId, spaceId),
      isNull(expenseTransactions.deletedAt),
    ))
    .limit(1);

  return row ?? null;
}

/** Ghi khoản chi cùng các mặt hàng. Nơi gọi phải kiểm tra quyền và các tham chiếu trước. */
export async function insertExpense(database: DatabaseTransaction, { input, space, userId }: {
  input: CreateExpenseInput;
  space: { id: string; timezone: string };
  userId: string;
}) {
  const totals = calculateExpense(input.items, input.discountAmount, input.feeAmount, input.actualPaidAmount);
  const purchaseDate = toDateInputValue(new Date(input.occurredAt), space.timezone);
  const [created] = await database.insert(expenseTransactions).values({
    spaceId: space.id,
    createdByUserId: userId,
    paidByUserId: input.paidByUserId || userId,
    lastEditedByUserId: userId,
    title: input.title,
    occurredAt: new Date(input.occurredAt),
    merchantName: input.merchantName,
    merchantAddress: input.merchantAddress,
    merchantPhone: input.merchantPhone,
    paymentMethod: input.paymentMethod,
    orderNumber: input.orderNumber,
    status: expenseStatusByLabel[input.status],
    currency: input.currency,
    subtotal: totals.subtotal.toString(),
    itemDiscountAmount: totals.itemDiscountAmount.toString(),
    discountAmount: input.discountAmount.toString(),
    feeAmount: input.feeAmount.toString(),
    expectedTotal: totals.expectedTotal.toString(),
    actualPaidAmount: input.actualPaidAmount.toString(),
    notes: input.notes,
  }).returning();

  const createdItems = await database.insert(expenseItems).values(input.items.map((item, index) => ({
    transactionId: created.id,
    catalogItemId: item.catalogItemId || undefined,
    linkedAssetId: item.linkedAssetId || undefined,
    linkedAssetEventId: item.linkedAssetEventId || undefined,
    name: item.name,
    category: item.category,
    quantity: item.quantity.toString(),
    unit: item.unit,
    unitPrice: item.unitPrice.toString(),
    discountAmount: item.discountAmount.toString(),
    lineTotal: totals.lineTotals[index].toString(),
    allocatedAmount: totals.allocations[index].toString(),
    notes: item.notes,
  }))).returning({ id: expenseItems.id });

  for (const [index, item] of input.items.entries()) {
    if (!item.linkedAssetId) continue;
    await database.update(assets).set({
      ...buildLinkedAssetPurchaseUpdate({ ...input, purchaseDate }, totals.allocations[index]),
      updatedAt: new Date(),
    }).where(eq(assets.id, item.linkedAssetId));
  }

  return { id: created.id, itemIds: createdItems.map((item) => item.id), expectedTotal: totals.expectedTotal };
}
