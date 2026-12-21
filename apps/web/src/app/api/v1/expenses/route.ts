import { createExpenseSchema } from "@qlts/validation";
import { eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assets, expenseItems, expenseTransactions } from "@/db/schema";
import { validateExpenseReferences } from "@/lib/authorization";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { areCatalogItemsAvailable } from "@/lib/catalog";
import { getCurrentContext } from "@/lib/current-context";
import { calculateExpense, expenseStatusByLabel, listExpensesForSpace } from "@/lib/expenses";
import { isLinkedAssetConflict, linkedAssetConflictMessage } from "@/lib/linked-asset-conflict";
import { buildLinkedAssetPurchaseUpdate } from "@/lib/linked-asset-purchase";
import { toDateInputValue } from "@/lib/space-time";

export async function GET(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });

  const searchParams = new URL(request.url).searchParams;
  const limit = Number(searchParams.get("limit"));
  return Response.json({ data: await listExpensesForSpace(context.space.id, {
    query: searchParams.get("q") ?? undefined,
    trash: searchParams.get("trash") === "true",
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 500) : undefined,
  }) });
}

export async function POST(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (!canWriteToSpace(context.role)) return Response.json({ message: "Bạn không có quyền thêm khoản chi." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const parsedInput = createExpenseSchema.safeParse(body);
  if (!parsedInput.success) return Response.json({
    message: "Thông tin khoản chi chưa hợp lệ.",
    issues: parsedInput.error.flatten(),
  }, { status: 400 });

  const input = parsedInput.data;
  if (!await areCatalogItemsAvailable(input.items.map((item) => item.catalogItemId ?? ""))) {
    return Response.json({ message: "Danh mục dùng chung đã chọn không tồn tại hoặc đã ngừng sử dụng." }, { status: 400 });
  }
  const referenceIssue = await validateExpenseReferences({
    spaceId: context.space.id,
    actorUserId: context.session.user.id,
    paidByUserId: input.paidByUserId || context.session.user.id,
    items: input.items,
  });
  if (referenceIssue) {
    return Response.json({ message: "Người thanh toán, tài sản hoặc lịch sử liên kết không thuộc không gian hiện hành." }, { status: 400 });
  }
  const totals = calculateExpense(input.items, input.discountAmount, input.feeAmount, input.actualPaidAmount);
  const purchaseDate = toDateInputValue(new Date(input.occurredAt), context.space.timezone);
  const transaction = await getDatabase().transaction(async (database) => {
    const [created] = await database.insert(expenseTransactions).values({
      spaceId: context.space.id,
      createdByUserId: context.session.user.id,
      paidByUserId: input.paidByUserId || context.session.user.id,
      lastEditedByUserId: context.session.user.id,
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

    return { created, itemIds: createdItems.map((item) => item.id) };
  }).catch((error: unknown) => {
    if (isLinkedAssetConflict(error)) return null;
    throw error;
  });

  if (!transaction) return Response.json({ message: linkedAssetConflictMessage }, { status: 409 });

  return Response.json({
    data: { id: transaction.created.id, itemIds: transaction.itemIds },
    warning: totals.expectedTotal !== input.actualPaidAmount
      ? `Tổng dự kiến là ${totals.expectedTotal}, khác số thực trả ${input.actualPaidAmount}.`
      : undefined,
  }, { status: 201 });
}
