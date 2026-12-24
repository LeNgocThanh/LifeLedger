import "server-only";

import { isAdministrator } from "@/lib/administrator";
import { getCurrentContext } from "@/lib/current-context";

import { AiInputError } from "./connections";
import { AiTaskError } from "./tasks";

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Chỉ Administrator (email trong ADMIN_EMAILS, đã xác thực) mới cấu hình được AI. */
export async function requireAdministrator() {
  const context = await getCurrentContext();
  if (!context) return { response: Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 }) } as const;
  if (!isAdministrator(context.session.user)) return { response: Response.json({ message: "Bạn không có quyền quản trị." }, { status: 403 }) } as const;
  return { context } as const;
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try { return await request.json(); } catch { throw new AiInputError("Dữ liệu gửi lên không hợp lệ."); }
}

export function aiErrorResponse(error: unknown) {
  if (error instanceof AiInputError) return Response.json({ message: error.message, fields: error.fields }, { status: 400 });
  if (error instanceof AiTaskError) return Response.json({ message: error.message }, { status: error.status });
  throw error;
}
