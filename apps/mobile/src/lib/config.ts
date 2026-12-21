import Constants from "expo-constants";

/**
 * Khi phát triển, điện thoại đã tải được app từ máy chạy Metro nên địa chỉ đó chắc chắn tới được.
 * Dùng lại địa chỉ này cho API để không phải sửa cấu hình mỗi khi máy tính đổi IP.
 */
function getDevelopmentApiUrl() {
  const host = __DEV__ ? Constants.expoConfig?.hostUri?.split(":")[0] : undefined;
  return host ? `http://${host}:3000` : undefined;
}

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || getDevelopmentApiUrl() || "http://localhost:3000").replace(/\/$/, "");

export const CONNECTION_TIMEOUT = 15_000;

export const connectionErrorMessage = `Không kết nối được máy chủ ${API_URL}. Hãy kiểm tra máy chủ đang chạy và điện thoại dùng cùng mạng.`;
