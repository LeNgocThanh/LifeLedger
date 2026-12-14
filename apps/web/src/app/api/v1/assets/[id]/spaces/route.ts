import { and, eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assetSpaces } from "@/db/schema";
import { getAssetWriteAuthorization } from "@/lib/authorization";
import { getCurrentContext } from "@/lib/current-context";
import { getSpaceMembership, listSpacesForUser } from "@/lib/spaces";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readSpaceId(body: unknown) {
  return typeof body === "object" && body && "spaceId" in body && typeof body.spaceId === "string" ? body.spaceId : "";
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const authorization = await getAssetWriteAuthorization(id, context.space.id, context.session.user.id);
  if (!authorization) return Response.json({ message: "Không tìm thấy tài sản." }, { status: 404 });
  const [userSpaces, assignedSpaces] = await Promise.all([
    listSpacesForUser(context.session.user.id),
    getDatabase().select({ spaceId: assetSpaces.spaceId }).from(assetSpaces).where(eq(assetSpaces.assetId, id)),
  ]);
  return Response.json({ data: {
    managingSpaceId: authorization.asset.managingSpaceId,
    canManage: authorization.canWrite,
    spaces: userSpaces.map((space) => ({ ...space, assigned: assignedSpaces.some((item) => item.spaceId === space.id) })),
  } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const authorization = await getAssetWriteAuthorization(id, context.space.id, context.session.user.id);
  if (!authorization?.canWrite) return Response.json({ message: "Bạn không có quyền chia sẻ tài sản này." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const spaceId = readSpaceId(body);
  if (!uuidPattern.test(spaceId) || !await getSpaceMembership(spaceId, context.session.user.id)) {
    return Response.json({ message: "Không gian nhận không hợp lệ." }, { status: 400 });
  }
  await getDatabase().insert(assetSpaces).values({
    assetId: id,
    spaceId,
    addedByUserId: context.session.user.id,
  }).onConflictDoNothing();
  return Response.json({ data: { assetId: id, spaceId } }, { status: 201 });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const authorization = await getAssetWriteAuthorization(id, context.space.id, context.session.user.id);
  if (!authorization?.canWrite) return Response.json({ message: "Bạn không có quyền gỡ tài sản này." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const spaceId = readSpaceId(body);
  if (!uuidPattern.test(spaceId)) return Response.json({ message: "Không gian không hợp lệ." }, { status: 400 });
  if (spaceId === authorization.asset.managingSpaceId) {
    return Response.json({ message: "Không thể gỡ tài sản khỏi không gian quản lý gốc." }, { status: 409 });
  }
  await getDatabase().delete(assetSpaces).where(and(
    eq(assetSpaces.assetId, id),
    eq(assetSpaces.spaceId, spaceId),
  ));
  return Response.json({ data: { assetId: id, spaceId } });
}
