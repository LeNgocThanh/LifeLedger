import { authClient } from "./auth-client";
import { getActiveSpaceId } from "./active-space";
import { API_URL } from "./config";

/** Như apiFetch nhưng trả về toàn bộ phản hồi, khi cần cả các trường ngoài `data`. */
export async function apiFetchFull<T>(path: string, options: RequestInit = {}, spaceId?: string): Promise<{ data: T } & Record<string, unknown>> {
  return request(path, options, spaceId);
}

/** `spaceId` đọc dữ liệu của một không gian khác với không gian đang mở. */
export async function apiFetch<T>(path: string, options: RequestInit = {}, spaceId?: string): Promise<T> {
  return (await request<T>(path, options, spaceId)).data;
}

async function request<T>(path: string, options: RequestInit, spaceId?: string): Promise<{ data: T } & Record<string, unknown>> {
  const cookie = await authClient.getCookie();
  const activeSpaceId = spaceId ?? await getActiveSpaceId();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...options.headers,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(activeSpaceId ? { "X-QLTS-Space-Id": activeSpaceId } : {}),
    },
    credentials: "omit",
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(result.message ?? "Không thể tải dữ liệu.", response.status);
  }

  return result;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
