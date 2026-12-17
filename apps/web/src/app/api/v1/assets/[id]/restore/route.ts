import { restoreAsset } from "@/lib/asset-trash";
import { getCurrentContext } from "@/lib/current-context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (context.role !== "owner") return Response.json({ message: "Chỉ chủ không gian được khôi phục tài sản." }, { status: 403 });
  const { id } = await params;
  if (!uuidPattern.test(id) || !await restoreAsset(id, context.space.id)) {
    return Response.json({ message: "Không tìm thấy tài sản trong thùng rác." }, { status: 404 });
  }
  return Response.json({ data: { id } });
}
