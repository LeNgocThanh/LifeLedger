import "server-only";

import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { getRecurringExpense } from "@/lib/recurring";

/** Khoản định kỳ người dùng được phép thay đổi trong không gian hiện hành, hoặc câu trả lời lỗi. */
export async function authorizeRecurringWrite(params: Promise<{ id: string }>) {
  const context = await getCurrentContext();
  if (!context) return { error: Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 }) };
  const recurring = await getRecurringExpense((await params).id, context.space.id);
  if (!recurring) return { error: Response.json({ message: "Không tìm thấy khoản chi định kỳ." }, { status: 404 }) };
  if (!canWriteToSpace(context.role)) {
    return { error: Response.json({ message: "Bạn không có quyền thay đổi khoản chi định kỳ." }, { status: 403 }) };
  }
  return { context, recurring };
}

export function recurringConflict() {
  return Response.json({ message: "Kỳ này đã được ghi hoặc đã thay đổi. Hãy tải lại trang." }, { status: 409 });
}
