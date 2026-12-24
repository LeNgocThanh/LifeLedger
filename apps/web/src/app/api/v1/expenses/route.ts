import { createExpenseSchema } from "@qlts/validation";

import { getDatabase } from "@/db/client";
import { validateExpenseReferences } from "@/lib/authorization";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { areCatalogItemsAvailable } from "@/lib/catalog";
import { getCurrentContext } from "@/lib/current-context";
import { insertExpense, listExpensesForSpace } from "@/lib/expenses";
import { isLinkedAssetConflict, linkedAssetConflictMessage } from "@/lib/linked-asset-conflict";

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
  const transaction = await getDatabase().transaction((database) => insertExpense(database, {
    input,
    space: context.space,
    userId: context.session.user.id,
  })).catch((error: unknown) => {
    if (isLinkedAssetConflict(error)) return null;
    throw error;
  });

  if (!transaction) return Response.json({ message: linkedAssetConflictMessage }, { status: 409 });

  return Response.json({
    data: { id: transaction.id, itemIds: transaction.itemIds },
    warning: transaction.expectedTotal !== input.actualPaidAmount
      ? `Tổng dự kiến là ${transaction.expectedTotal}, khác số thực trả ${input.actualPaidAmount}.`
      : undefined,
  }, { status: 201 });
}
