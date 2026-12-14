import { createSpaceSchema } from "@qlts/validation";
import { getDatabase } from "@/db/client";
import { spaceMembers, spaces } from "@/db/schema";
import { getCurrentContext } from "@/lib/current-context";
import { listSpacesForUser } from "@/lib/spaces";

export async function GET() {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  return Response.json({ data: await listSpacesForUser(context.session.user.id) });
}

export async function POST(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const parsedInput = createSpaceSchema.safeParse(body);
  if (!parsedInput.success) return Response.json({ message: "Thông tin không gian chưa hợp lệ.", issues: parsedInput.error.flatten() }, { status: 400 });
  const createdSpace = await getDatabase().transaction(async (database) => {
    const [space] = await database.insert(spaces).values({
      name: parsedInput.data.name,
      type: "family",
      defaultCurrency: parsedInput.data.defaultCurrency.toUpperCase(),
      timezone: parsedInput.data.timezone,
    }).returning();
    await database.insert(spaceMembers).values({
      spaceId: space.id,
      userId: context.session.user.id,
      role: "owner",
    });
    return space;
  });
  return Response.json({ data: { id: createdSpace.id } }, { status: 201 });
}
