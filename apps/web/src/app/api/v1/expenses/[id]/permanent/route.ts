import { eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { expenseTransactions } from "@/db/schema";
import { getCurrentContext } from "@/lib/current-context";
import { destroyExpenseFiles } from "@/lib/expense-documents";
import { getExpenseForSpace } from "@/lib/expenses";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (context.role !== "owner") return Response.json({ message: "Chỉ chủ không gian được xóa vĩnh viễn." }, { status: 403 });
  const { id } = await params;
  const existing = await getExpenseForSpace(id, context.space.id, true);
  if (!existing?.deletedAt) return Response.json({ message: "Không tìm thấy khoản chi trong thùng rác." }, { status: 404 });
  if (!(await destroyExpenseFiles([id])).length) {
    return Response.json({ message: "Không xóa được ảnh hóa đơn trên Cloudinary. Hãy thử lại." }, { status: 502 });
  }
  await getDatabase().delete(expenseTransactions).where(eq(expenseTransactions.id, id));
  return Response.json({ data: { id } });
}
