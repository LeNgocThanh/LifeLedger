import { authClient } from "./auth-client";
import { getActiveSpaceId } from "./active-space";
import { API_URL } from "./config";

/** `spaceId` đọc dữ liệu của một không gian khác với không gian đang mở. */
export async function apiFetch<T>(path: string, options: RequestInit = {}, spaceId?: string): Promise<T> {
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
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message ?? "Không thể tải dữ liệu.");
  }

  return result.data as T;
}
