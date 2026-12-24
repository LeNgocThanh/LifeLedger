import { inspectConnection } from "@/lib/ai/connections";
import { aiErrorResponse, readJsonBody, requireAdministrator } from "@/lib/ai/http";

/** Kiểm tra địa chỉ và tải danh sách model khi Administrator đang điền form, trước khi lưu. */
export async function POST(request: Request) {
  const guard = await requireAdministrator();
  if ("response" in guard) return guard.response;
  try {
    return Response.json({ data: await inspectConnection(await readJsonBody(request)) });
  } catch (error) { return aiErrorResponse(error); }
}
