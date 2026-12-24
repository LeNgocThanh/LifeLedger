import { recurringExpenseSchema } from "@qlts/validation";

import { getDatabase } from "@/db/client";
import { recurringExpenses } from "@/db/schema";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { listRecurringExpenses, toRecurringValues } from "@/lib/recurring";
import { getSpaceMembership } from "@/lib/spaces";

/** `GET /api/v1/recurring-expenses`: khoản chi định kỳ của không gian hiện hành, gần đến kỳ nhất trước. */
export async function GET() {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  return Response.json({ data: await listRecurringExpenses(context.space.id, context.space.timezone) });
}

export async function POST(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (!canWriteToSpace(context.role)) return Response.json({ message: "Bạn không có quyền thêm khoản chi định kỳ." }, { status: 403 });

  const parsedInput = recurringExpenseSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) {
    return Response.json({ message: parsedInput.error.issues[0]?.message ?? "Khoản chi định kỳ chưa hợp lệ." }, { status: 400 });
  }
  const values = toRecurringValues(parsedInput.data, context.session.user.id);
  if (!await getSpaceMembership(context.space.id, values.paidByUserId)) {
    return Response.json({ message: "Người chi không thuộc không gian hiện hành." }, { status: 400 });
  }

  const [created] = await getDatabase().insert(recurringExpenses)
    .values({ ...values, spaceId: context.space.id, createdByUserId: context.session.user.id })
    .returning({ id: recurringExpenses.id });
  return Response.json({ data: created }, { status: 201 });
}
