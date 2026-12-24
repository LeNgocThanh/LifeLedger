import { skipRecurringExpenseSchema } from "@qlts/validation";

import { advanceRecurringExpense } from "@/lib/recurring";
import { authorizeRecurringWrite, recurringConflict } from "@/lib/recurring-authorization";

/** Bỏ qua một kỳ: chuyển sang kỳ sau mà không ghi khoản chi. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, context, recurring } = await authorizeRecurringWrite(params);
  if (error) return error;
  const parsedInput = skipRecurringExpenseSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) return Response.json({ message: "Kỳ cần bỏ qua chưa hợp lệ." }, { status: 400 });
  const result = await advanceRecurringExpense(recurring, parsedInput.data.dueDate, { space: context.space, userId: context.session.user.id });
  return result ? Response.json({ data: result }) : recurringConflict();
}
