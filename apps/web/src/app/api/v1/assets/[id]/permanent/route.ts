import { deleteTrashedAsset } from "@/lib/asset-trash";
import { getCurrentContext } from "@/lib/current-context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (context.role !== "owner") return Response.json({ message: "Chỉ chủ không gian được xóa vĩnh viễn." }, { status: 403 });
  const { id } = await params;

  try {
    if (!uuidPattern.test(id) || !await deleteTrashedAsset(id, context.space.id)) {
      return Response.json({ message: "Không tìm thấy tài sản trong thùng rác." }, { status: 404 });
    }
  } catch (error) {
    console.error("Không thể xóa vĩnh viễn tài sản.", error);
    return Response.json(
      { message: "Không xóa được ảnh hoặc giấy tờ của tài sản. Tài sản vẫn còn trong thùng rác, hãy thử lại sau." },
      { status: 502 },
    );
  }
  return Response.json({ data: { id } });
}
