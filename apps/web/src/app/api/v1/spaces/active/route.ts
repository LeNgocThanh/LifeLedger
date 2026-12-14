import { cookies } from "next/headers";

import { getCurrentContext } from "@/lib/current-context";
import { getSpaceMembership } from "@/lib/spaces";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const spaceId = typeof body === "object" && body && "spaceId" in body && typeof body.spaceId === "string" ? body.spaceId : "";
  if (!uuidPattern.test(spaceId) || !await getSpaceMembership(spaceId, context.session.user.id)) {
    return Response.json({ message: "Bạn không thuộc không gian này." }, { status: 403 });
  }
  (await cookies()).set("qlts-active-space-id", spaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return Response.json({ data: { id: spaceId } });
}
