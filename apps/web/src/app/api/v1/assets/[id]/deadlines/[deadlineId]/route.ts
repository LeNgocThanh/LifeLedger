import { assetDeadlineSchema } from "@qlts/validation";
import { and, eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assetDeadlines } from "@/db/schema";
import { getAssetWriteAuthorization } from "@/lib/authorization";
import { getCurrentContext } from "@/lib/current-context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RouteContext = { params: Promise<{ id: string; deadlineId: string }> };

function notFound() {
  return Response.json({ message: "Không tìm thấy hạn giấy tờ." }, { status: 404 });
}

/** Trả về điều kiện chọn đúng hạn của đúng tài sản, hoặc câu trả lời lỗi. */
async function authorize({ params }: RouteContext) {
  const context = await getCurrentContext();
  if (!context) return { error: Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 }) };
  const { id, deadlineId } = await params;
  if (!uuidPattern.test(deadlineId)) return { error: notFound() };
  const authorization = await getAssetWriteAuthorization(id, context.space.id, context.session.user.id);
  if (!authorization) return { error: notFound() };
  if (!authorization.canWrite) {
    return { error: Response.json({ message: "Bạn không có quyền sửa hạn giấy tờ trong không gian quản lý gốc." }, { status: 403 }) };
  }
  return { filter: and(eq(assetDeadlines.id, deadlineId), eq(assetDeadlines.assetId, id)) };
}

/** Sửa hoặc gia hạn: gửi lại tên và ngày hết hạn mới. */
export async function PATCH(request: Request, routeContext: RouteContext) {
  const { error, filter } = await authorize(routeContext);
  if (error) return error;

  const parsedInput = assetDeadlineSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) {
    return Response.json({ message: parsedInput.error.issues[0]?.message ?? "Hạn giấy tờ chưa hợp lệ." }, { status: 400 });
  }

  const [deadline] = await getDatabase()
    .update(assetDeadlines)
    .set({ ...parsedInput.data, updatedAt: new Date() })
    .where(filter)
    .returning({ id: assetDeadlines.id });
  return deadline ? Response.json({ data: deadline }) : notFound();
}

export async function DELETE(_request: Request, routeContext: RouteContext) {
  const { error, filter } = await authorize(routeContext);
  if (error) return error;
  const [deadline] = await getDatabase().delete(assetDeadlines).where(filter).returning({ id: assetDeadlines.id });
  return deadline ? Response.json({ data: deadline }) : notFound();
}
