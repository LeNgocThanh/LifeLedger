import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";

import { getDatabase } from "@/db/client";
import { spaceInvitations, spaceMembers } from "@/db/schema";
import { getCurrentContext } from "@/lib/current-context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { token } = await params;
  if (!uuidPattern.test(token)) return Response.json({ message: "Lời mời không hợp lệ." }, { status: 404 });
  const invitation = await getDatabase().query.spaceInvitations.findFirst({
    where: and(
      eq(spaceInvitations.token, token),
      eq(spaceInvitations.email, context.session.user.email.toLowerCase()),
      isNull(spaceInvitations.acceptedAt),
      gt(spaceInvitations.expiresAt, new Date()),
    ),
  });
  if (!invitation) return Response.json({ message: "Lời mời không tồn tại, đã hết hạn hoặc không dành cho tài khoản này." }, { status: 404 });
  await getDatabase().transaction(async (database) => {
    await database.insert(spaceMembers).values({
      spaceId: invitation.spaceId,
      userId: context.session.user.id,
      role: invitation.role,
    }).onConflictDoNothing();
    await database.update(spaceInvitations).set({ acceptedAt: new Date() }).where(eq(spaceInvitations.id, invitation.id));
  });
  (await cookies()).set("qlts-active-space-id", invitation.spaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return Response.json({ data: { spaceId: invitation.spaceId } });
}
