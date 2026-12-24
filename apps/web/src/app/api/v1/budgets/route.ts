import { budgetSchema } from "@qlts/validation";

import { canWriteToSpace } from "@/lib/authorization-policy";
import { getBudgets, saveBudgets } from "@/lib/budgets";
import { getCurrentContext } from "@/lib/current-context";

/** `GET /api/v1/budgets`: ngân sách tháng của không gian hiện hành, áp dụng cho mọi tháng. */
export async function GET() {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  return Response.json({ data: await getBudgets(context.space.id) });
}

/** `PUT /api/v1/budgets`: gửi toàn bộ ngân sách; nhóm không có trong danh sách sẽ bị bỏ. */
export async function PUT(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (!canWriteToSpace(context.role)) return Response.json({ message: "Bạn không có quyền đặt ngân sách." }, { status: 403 });

  const parsedInput = budgetSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) {
    return Response.json({ message: parsedInput.error.issues[0]?.message ?? "Ngân sách chưa hợp lệ." }, { status: 400 });
  }
  await saveBudgets(context.space.id, context.session.user.id, parsedInput.data);
  return Response.json({ data: await getBudgets(context.space.id) });
}
