import { getCurrentContext } from "@/lib/current-context";
import { listRemindersForSpace } from "@/lib/reminders";

/**
 * `GET /api/v1/reminders`: hạn bảo hành, bảo dưỡng và giấy tờ của không gian hiện hành.
 * Trả cả hạn xa (đến khoảng 400 ngày) để điện thoại hẹn giờ thông báo; `isDueSoon` đánh dấu hạn cần hiện ngay.
 */
export async function GET() {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  return Response.json({ data: await listRemindersForSpace(context.space.id, context.space.timezone) });
}
