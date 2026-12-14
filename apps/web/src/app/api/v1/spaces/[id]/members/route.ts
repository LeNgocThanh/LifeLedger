import { getCurrentContext } from "@/lib/current-context";
import { getSpaceMembership, listSpaceMembers } from "@/lib/spaces";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  if (!await getSpaceMembership(id, context.session.user.id)) {
    return Response.json({ message: "Bạn không thuộc không gian này." }, { status: 403 });
  }
  return Response.json({ data: await listSpaceMembers(id) });
}
