import { recurringExpenseSchema } from "@qlts/validation";
import { eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { recurringExpenses } from "@/db/schema";
import { toRecurringValues } from "@/lib/recurring";
import { authorizeRecurringWrite } from "@/lib/recurring-authorization";
import { getSpaceMembership } from "@/lib/spaces";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const { error, context, recurring } = await authorizeRecurringWrite(params);
  if (error) return error;

  const parsedInput = recurringExpenseSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) {
    return Response.json({ message: parsedInput.error.issues[0]?.message ?? "Khoản chi định kỳ chưa hợp lệ." }, { status: 400 });
  }
  const values = toRecurringValues(parsedInput.data, context.session.user.id, recurring);
  if (!await getSpaceMembership(context.space.id, values.paidByUserId)) {
    return Response.json({ message: "Người chi không thuộc không gian hiện hành." }, { status: 400 });
  }

  await getDatabase().update(recurringExpenses).set({ ...values, updatedAt: new Date() }).where(eq(recurringExpenses.id, recurring.id));
  return Response.json({ data: { id: recurring.id } });
}

/** Chỉ xóa lịch lặp lại; các khoản chi đã ghi được giữ nguyên. */
export async function DELETE(_request: Request, { params }: RouteContext) {
  const { error, recurring } = await authorizeRecurringWrite(params);
  if (error) return error;
  await getDatabase().delete(recurringExpenses).where(eq(recurringExpenses.id, recurring.id));
  return Response.json({ data: { id: recurring.id } });
}
