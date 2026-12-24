import { createConnection, listConnections, toConnectionView } from "@/lib/ai/connections";
import { aiErrorResponse, readJsonBody, requireAdministrator } from "@/lib/ai/http";

export async function GET() {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  return Response.json({ data: (await listConnections()).map(toConnectionView) });
}

export async function POST(request: Request) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  try {
    const row = await createConnection(await readJsonBody(request), guard.context.session.user.id);
    return Response.json({ data: toConnectionView(row) }, { status: 201 });
  } catch (error) { return aiErrorResponse(error); }
}
