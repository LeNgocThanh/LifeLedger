import { testConnection, toConnectionView } from "@/lib/ai/connections";
import { requireAdministrator, uuidPattern } from "@/lib/ai/http";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const row = uuidPattern.test(id) ? await testConnection(id) : null;
  return row ? Response.json({ data: toConnectionView(row) }) : Response.json({ message: "Không tìm thấy kết nối." }, { status: 404 });
}
