import { assetDeadlineSchema } from "@qlts/validation";

import { getDatabase } from "@/db/client";
import { assetDeadlines } from "@/db/schema";
import { getAssetWriteAuthorization } from "@/lib/authorization";
import { getCurrentContext } from "@/lib/current-context";

/** `POST /api/v1/assets/:id/deadlines`: thêm một hạn giấy tờ, không cần tệp đính kèm. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const authorization = await getAssetWriteAuthorization(id, context.space.id, context.session.user.id);
  if (!authorization) return Response.json({ message: "Không tìm thấy tài sản." }, { status: 404 });
  if (!authorization.canWrite) return Response.json({ message: "Bạn không có quyền thêm hạn giấy tờ trong không gian quản lý gốc." }, { status: 403 });

  const parsedInput = assetDeadlineSchema.safeParse(await request.json().catch(() => null));
  if (!parsedInput.success) {
    return Response.json({ message: parsedInput.error.issues[0]?.message ?? "Hạn giấy tờ chưa hợp lệ." }, { status: 400 });
  }

  const [deadline] = await getDatabase()
    .insert(assetDeadlines)
    .values({ assetId: id, createdByUserId: context.session.user.id, ...parsedInput.data })
    .returning({ id: assetDeadlines.id });
  return Response.json({ data: deadline }, { status: 201 });
}
