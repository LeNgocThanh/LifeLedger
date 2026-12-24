import { recordRecurringExpenseSchema } from "@qlts/validation";

import { advanceRecurringExpense } from "@/lib/recurring";
import { authorizeRecurringWrite, recurringConflict } from "@/lib/recurring-authorization";

/** Xác nhận đã trả một kỳ: tạo khoản chi và chuyển sang kỳ sau. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, context, recurring } = await authorizeRecurringWrite(params);
  if (error) return error;
  const parsedInput = recordRecurringExpenseSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) {
    return Response.json({ message: "Số tiền hoặc ngày chi chưa hợp lệ." }, { status: 400 });
  }
  const { dueDate, ...payment } = parsedInput.data;
  const result = await advanceRecurringExpense(recurring, dueDate, { space: context.space, userId: context.session.user.id }, payment);
  return result ? Response.json({ data: result }, { status: 201 }) : recurringConflict();
}
