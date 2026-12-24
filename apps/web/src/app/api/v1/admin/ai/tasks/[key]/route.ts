import { aiErrorResponse, readJsonBody, requireAdministrator } from "@/lib/ai/http";
import { isAiTaskKey } from "@/lib/ai/providers";
import { getTask, updateTask } from "@/lib/ai/tasks";

const notFound = () => Response.json({ message: "Không có tác vụ AI này." }, { status: 404 });

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  const { key } = await params;
  return isAiTaskKey(key) ? Response.json({ data: await getTask(key) }) : notFound();
}

export async function PUT(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  const { key } = await params;
  if (!isAiTaskKey(key)) return notFound();
  try {
    return Response.json({ data: await updateTask(key, await readJsonBody(request), guard.context.session.user.id) });
  } catch (error) { return aiErrorResponse(error); }
}
