import { deleteConnection, toConnectionView, updateConnection } from "@/lib/ai/connections";
import { aiErrorResponse, readJsonBody, requireAdministrator, uuidPattern } from "@/lib/ai/http";

const notFound = () => Response.json({ message: "Không tìm thấy kết nối." }, { status: 404 });

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  const { id } = await params;
  if (!uuidPattern.test(id)) return notFound();
  try {
    const row = await updateConnection(id, await readJsonBody(request));
    return row ? Response.json({ data: toConnectionView(row) }) : notFound();
  } catch (error) { return aiErrorResponse(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  const { id } = await params;
  if (!uuidPattern.test(id) || !await deleteConnection(id)) return notFound();
  return Response.json({ data: { id } });
}
