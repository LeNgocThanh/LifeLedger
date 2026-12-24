import { canWriteToSpace } from "@/lib/authorization-policy";
import { aiErrorResponse } from "@/lib/ai/http";
import { getTaskStatusForUser, scanReceipt } from "@/lib/ai/tasks";
import { detectImageType } from "@/lib/image-type";
import { getCurrentContext } from "@/lib/current-context";

const MAX_BYTES = 3.5 * 1024 * 1024;

/** Cho giao diện biết có hiện nút chụp hóa đơn không và còn bao nhiêu lượt hôm nay. */
export async function GET() {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  return Response.json({ data: await getTaskStatusForUser("receipt_scan", context.session.user.id, context.space.timezone) });
}

export async function POST(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (!canWriteToSpace(context.role)) return Response.json({ message: "Bạn không có quyền thêm khoản chi." }, { status: 403 });

  let formData: FormData;
  try { formData = await request.formData(); } catch {
    return Response.json({ message: "Ảnh gửi lên không hợp lệ." }, { status: 400 });
  }
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return Response.json({ message: "Bạn chưa chọn ảnh." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ message: "Ảnh quá lớn (tối đa 3,5 MB). Hãy chụp lại hoặc chọn ảnh nhỏ hơn." }, { status: 400 });
  const buffer = Buffer.from(await file.arrayBuffer());
  const mimeType = detectImageType(buffer);
  if (!mimeType) return Response.json({ message: "Chỉ đọc được ảnh JPEG, PNG hoặc WebP." }, { status: 400 });

  try {
    const scanned = await scanReceipt({
      userId: context.session.user.id,
      spaceId: context.space.id,
      timeZone: context.space.timezone,
      image: { base64: buffer.toString("base64"), mimeType },
    });
    return Response.json({ data: scanned.result, connectionName: scanned.connectionName, remainingToday: scanned.remainingToday });
  } catch (error) { return aiErrorResponse(error); }
}
