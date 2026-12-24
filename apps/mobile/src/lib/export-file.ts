import { fetch } from "expo/fetch";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { Platform } from "react-native";

import { getActiveSpaceId } from "./active-space";
import { authClient } from "./auth-client";
import { API_URL } from "./config";

/** Tải file xuất rồi mở bảng chia sẻ của máy để lưu hoặc gửi. */
export async function downloadExport(params: { format: "xlsx" | "csv"; period: string; table?: string }) {
  const query = Object.entries(params).filter(([, value]) => value).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&");
  const [cookie, spaceId] = await Promise.all([authClient.getCookie(), getActiveSpaceId()]);
  const response = await fetch(`${API_URL}/api/v1/export?${query}`, {
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(spaceId ? { "X-QLTS-Space-Id": spaceId } : {}) },
    credentials: "omit",
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.message ?? "Không thể xuất dữ liệu.");
  }

  const name = /filename="([\w.-]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? `gia-san.${params.format}`;
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(await response.arrayBuffer()));
  try {
    // iOS tự nhận loại tệp theo đuôi; Android cần khai báo.
    await shareAsync(file.uri, Platform.OS === "android" ? { mimeType: response.headers.get("Content-Type")?.split(";")[0], dialogTitle: name } : {});
  } finally {
    // Android trả về trước khi app nhận đọc xong tệp nên để hệ thống tự dọn cache.
    if (Platform.OS === "ios") await file.delete();
  }
}
