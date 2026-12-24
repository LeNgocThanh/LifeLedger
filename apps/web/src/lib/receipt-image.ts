/** Thu nhỏ ảnh hóa đơn trên trình duyệt trước khi gửi: đọc nhanh hơn, tốn ít dữ liệu và đủ rõ cho AI. */

const MAX_EDGE = 1600;
const MAX_UPLOAD = 3.5 * 1024 * 1024;

export async function prepareReceiptImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap | null = null;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { bitmap = null; }
  if (!bitmap) {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= MAX_UPLOAD) return file;
    throw new Error("Trình duyệt không mở được ảnh này. Hãy chọn ảnh JPEG hoặc PNG.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Trình duyệt không xử lý được ảnh này.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("Trình duyệt không xử lý được ảnh này.");
  return blob;
}

/** Tải ảnh lên khoản chi vừa lưu. Trả về thông báo lỗi, hoặc chuỗi rỗng nếu thành công. */
export async function attachExpenseImage(expenseId: string, image: Blob, documentType = "Hóa đơn") {
  const form = new FormData();
  form.append("file", image, "hoa-don.jpg");
  form.append("documentType", documentType);
  try {
    const response = await fetch(`/api/v1/expenses/${expenseId}/documents`, { method: "POST", body: form });
    if (response.ok) return "";
    const result = await response.json().catch(() => ({}));
    return result.message ?? "Không tải được ảnh hóa đơn.";
  } catch {
    return "Không tải được ảnh hóa đơn.";
  }
}
