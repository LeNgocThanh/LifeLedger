import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { deleteExpenseDocument } from "@/lib/expense-documents";
import { getExpenseForSpace } from "@/lib/expenses";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; documentId: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (!canWriteToSpace(context.role)) return Response.json({ message: "Bạn không có quyền sửa khoản chi." }, { status: 403 });
  const { id, documentId } = await params;
  if (!uuidPattern.test(id) || !uuidPattern.test(documentId) || !await getExpenseForSpace(id, context.space.id)) {
    return Response.json({ message: "Không tìm thấy ảnh." }, { status: 404 });
  }
  try {
    return await deleteExpenseDocument(id, documentId)
      ? Response.json({ data: { id: documentId } })
      : Response.json({ message: "Không tìm thấy ảnh." }, { status: 404 });
  } catch {
    return Response.json({ message: "Không xóa được ảnh trên Cloudinary. Hãy thử lại." }, { status: 502 });
  }
}
