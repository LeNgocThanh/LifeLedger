import type { ReceiptScan, ReceiptScanStatus } from "@qlts/domain";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { apiFetch, apiFetchFull } from "./api";

const MAX_EDGE = 1600;

export type ReceiptImage = { uri: string; width: number; height: number };

/** Chụp hoặc chọn ảnh, rồi thu nhỏ về cạnh dài 1600 px dạng JPEG: đủ rõ để đọc, gửi nhanh. Trả về null nếu người dùng hủy. */
export async function pickReceiptImage(source: "camera" | "library"): Promise<ReceiptImage | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Ứng dụng chưa được phép dùng máy ảnh. Hãy cho phép trong Cài đặt của điện thoại.");
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, allowsEditing: false };
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const longEdge = Math.max(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (longEdge > MAX_EDGE) context.resize(asset.width >= asset.height ? { width: MAX_EDGE, height: null } : { width: null, height: MAX_EDGE });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

function imagePart(uri: string) {
  return uploadPart(uri, "hoa-don.jpg", "image/jpeg");
}

/**
 * Phần tệp cho FormData. `fetch` mặc định của Expo không nhận dạng cũ `{ uri, name, type }` của React Native
 * ("Unsupported FormDataPart implementation"): nó cần một đối tượng có `bytes()`. Giữ `name` và `type` riêng
 * để tên tệp gốc không bị thay bằng tên tệp tạm.
 */
export function uploadPart(uri: string, name: string, type: string) {
  const file = new File(uri);
  return { name, type, bytes: () => file.bytes() } as unknown as Blob;
}

export async function loadReceiptScanStatus() {
  return apiFetch<ReceiptScanStatus>("/api/v1/ai/receipt-scan");
}

export async function scanReceiptImage(uri: string) {
  const form = new FormData();
  form.append("image", imagePart(uri));
  const result = await apiFetchFull<ReceiptScan>("/api/v1/ai/receipt-scan", { method: "POST", body: form });
  return { scan: result.data, connectionName: String(result.connectionName ?? ""), remainingToday: typeof result.remainingToday === "number" ? result.remainingToday : null };
}

/** Đính kèm ảnh vào khoản chi đã lưu. Trả về thông báo lỗi, hoặc chuỗi rỗng nếu thành công. */
export async function attachExpenseImage(expenseId: string, uri: string, documentType = "Hóa đơn") {
  const form = new FormData();
  form.append("documentType", documentType);
  form.append("file", imagePart(uri));
  try {
    await apiFetch(`/api/v1/expenses/${expenseId}/documents`, { method: "POST", body: form });
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : "Không tải được ảnh hóa đơn.";
  }
}

export type ExpenseDocument = { id: string; documentType: string; fileName: string; mimeType: string; bytes: number; createdAt: string; url: string | null };
