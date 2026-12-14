import { updateSpaceMemberSchema } from "@qlts/validation";
import { and, count, eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { spaceMembers } from "@/db/schema";
import { getCurrentContext } from "@/lib/current-context";
import { getSpaceMembership } from "@/lib/spaces";

async function canChangeMember(spaceId: string, actorId: string, targetId: string) {
  const [actor, target] = await Promise.all([
    getSpaceMembership(spaceId, actorId),
    getSpaceMembership(spaceId, targetId),
  ]);
  return actor?.role === "owner" && target ? target : null;
}

async function isLastOwner(spaceId: string, role: string) {
  if (role !== "owner") return false;
  const [result] = await getDatabase().select({ value: count() }).from(spaceMembers).where(and(
    eq(spaceMembers.spaceId, spaceId),
    eq(spaceMembers.role, "owner"),
  ));
  return result.value <= 1;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; userId: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id, userId } = await params;
  const target = await canChangeMember(id, context.session.user.id, userId);
  if (!target) return Response.json({ message: "Chỉ chủ không gian được thay đổi vai trò." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const parsedInput = updateSpaceMemberSchema.safeParse(body);
  if (!parsedInput.success) return Response.json({ message: "Vai trò không hợp lệ." }, { status: 400 });
  if (parsedInput.data.role !== "owner" && await isLastOwner(id, target.role)) {
    return Response.json({ message: "Không thể hạ vai trò của chủ sở hữu cuối cùng." }, { status: 409 });
  }
  await getDatabase().update(spaceMembers).set({ role: parsedInput.data.role }).where(and(
    eq(spaceMembers.spaceId, id),
    eq(spaceMembers.userId, userId),
  ));
  return Response.json({ data: { userId, role: parsedInput.data.role } });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; userId: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id, userId } = await params;
  const target = await canChangeMember(id, context.session.user.id, userId);
  if (!target) return Response.json({ message: "Chỉ chủ không gian được xóa thành viên." }, { status: 403 });
  if (await isLastOwner(id, target.role)) {
    return Response.json({ message: "Không thể xóa chủ sở hữu cuối cùng." }, { status: 409 });
  }
  await getDatabase().delete(spaceMembers).where(and(eq(spaceMembers.spaceId, id), eq(spaceMembers.userId, userId)));
  return Response.json({ data: { userId } });
}
