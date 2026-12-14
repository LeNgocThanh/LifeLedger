import { createSpaceInvitationSchema } from "@qlts/validation";
import { and, eq, isNull } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { spaceInvitations, spaceMembers, spaces, users } from "@/db/schema";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { getSpaceMembership } from "@/lib/spaces";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const membership = await getSpaceMembership(id, context.session.user.id);
  if (!membership || !canWriteToSpace(membership.role)) {
    return Response.json({ message: "Bạn không có quyền mời thành viên." }, { status: 403 });
  }
  const space = await getDatabase().query.spaces.findFirst({ where: eq(spaces.id, id) });
  if (space?.type !== "family") {
    return Response.json({ message: "Chỉ không gian gia đình mới có thể mời thành viên." }, { status: 409 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const parsedInput = createSpaceInvitationSchema.safeParse(body);
  if (!parsedInput.success) return Response.json({ message: "Thông tin lời mời chưa hợp lệ.", issues: parsedInput.error.flatten() }, { status: 400 });
  const [existingUser] = await getDatabase().select({ id: users.id }).from(users).where(eq(users.email, parsedInput.data.email)).limit(1);
  if (existingUser) {
    const existingMembership = await getDatabase().query.spaceMembers.findFirst({
      where: and(eq(spaceMembers.spaceId, id), eq(spaceMembers.userId, existingUser.id)),
    });
    if (existingMembership) return Response.json({ message: "Người dùng này đã là thành viên." }, { status: 409 });
  }
  const existingInvitation = await getDatabase().query.spaceInvitations.findFirst({
    where: and(
      eq(spaceInvitations.spaceId, id),
      eq(spaceInvitations.email, parsedInput.data.email),
      isNull(spaceInvitations.acceptedAt),
    ),
  });
  if (existingInvitation && existingInvitation.expiresAt > new Date()) {
    return Response.json({ data: { token: existingInvitation.token, expiresAt: existingInvitation.expiresAt.toISOString() } });
  }
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  const [invitation] = await getDatabase().insert(spaceInvitations).values({
    spaceId: id,
    email: parsedInput.data.email,
    role: parsedInput.data.role,
    invitedByUserId: context.session.user.id,
    expiresAt,
  }).returning();
  return Response.json({ data: { token: invitation.token, expiresAt: invitation.expiresAt.toISOString() } }, { status: 201 });
}
