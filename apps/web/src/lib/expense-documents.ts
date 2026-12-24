import "server-only";

import type { UploadApiResponse } from "cloudinary";
import { and, asc, eq, inArray } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { expenseDocuments } from "@/db/schema";
import { getCloudinary } from "@/lib/cloudinary";

export const MAX_EXPENSE_DOCUMENTS = 10;

export type ExpenseDocumentView = { id: string; documentType: string; fileName: string; mimeType: string; bytes: number; createdAt: string; url: string | null };

/** Đường dẫn xem tệp có hạn 10 phút: tệp trên Cloudinary để chế độ "authenticated", không xem được nếu không ký. */
function signedUrl(document: typeof expenseDocuments.$inferSelect) {
  try {
    return getCloudinary().utils.private_download_url(document.cloudinaryPublicId, document.cloudinaryFormat, {
      resource_type: document.cloudinaryResourceType as "image" | "video" | "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 600,
    });
  } catch {
    return null;
  }
}

export async function listExpenseDocuments(transactionId: string): Promise<ExpenseDocumentView[]> {
  const rows = await getDatabase().select().from(expenseDocuments).where(eq(expenseDocuments.transactionId, transactionId)).orderBy(asc(expenseDocuments.createdAt));
  return rows.map((row) => ({
    id: row.id, documentType: row.documentType, fileName: row.fileName, mimeType: row.mimeType,
    bytes: Number(row.bytes), createdAt: row.createdAt.toISOString(), url: signedUrl(row),
  }));
}

export async function countExpenseDocuments(transactionId: string) {
  return (await getDatabase().select({ id: expenseDocuments.id }).from(expenseDocuments).where(eq(expenseDocuments.transactionId, transactionId))).length;
}

export async function uploadExpenseDocument(input: { spaceId: string; transactionId: string; userId: string; documentType: string; fileName: string; mimeType: string; buffer: Buffer }) {
  const cloudinary = getCloudinary();
  const uploaded = await new Promise<UploadApiResponse>((resolve, reject) => {
    cloudinary.uploader.upload_stream({
      folder: `qlts/${input.spaceId}/expenses/${input.transactionId}`,
      resource_type: "auto",
      type: "authenticated",
      unique_filename: true,
      use_filename: false,
    }, (error, result) => {
      if (error || !result) { reject(error ?? new Error("Cloudinary không trả về kết quả.")); return; }
      resolve(result);
    }).end(input.buffer);
  });
  try {
    const [row] = await getDatabase().insert(expenseDocuments).values({
      transactionId: input.transactionId,
      uploadedByUserId: input.userId,
      documentType: input.documentType,
      fileName: input.fileName.slice(0, 255),
      mimeType: input.mimeType,
      bytes: input.buffer.length.toString(),
      cloudinaryPublicId: uploaded.public_id,
      cloudinaryResourceType: uploaded.resource_type,
      cloudinaryFormat: uploaded.format || input.mimeType.split("/")[1] || "bin",
      cloudinaryVersion: uploaded.version.toString(),
    }).returning({ id: expenseDocuments.id });
    return row;
  } catch (error) {
    await cloudinary.uploader.destroy(uploaded.public_id, { resource_type: uploaded.resource_type, type: "authenticated" }).catch(() => undefined);
    throw error;
  }
}

async function destroyFiles(rows: Array<{ cloudinaryPublicId: string; cloudinaryResourceType: string }>) {
  for (const row of rows) {
    const result = await getCloudinary().uploader.destroy(row.cloudinaryPublicId, { resource_type: row.cloudinaryResourceType, type: "authenticated" });
    if (result.result !== "ok" && result.result !== "not found") throw new Error(`Cloudinary không xóa được tệp: ${result.result}`);
  }
}

export async function deleteExpenseDocument(transactionId: string, documentId: string) {
  const [row] = await getDatabase().select().from(expenseDocuments).where(and(eq(expenseDocuments.id, documentId), eq(expenseDocuments.transactionId, transactionId))).limit(1);
  if (!row) return false;
  await destroyFiles([row]);
  await getDatabase().delete(expenseDocuments).where(eq(expenseDocuments.id, row.id));
  return true;
}

/**
 * Xóa tệp của các khoản chi sắp bị xóa vĩnh viễn. Trả về các khoản đã dọn xong;
 * khoản nào Cloudinary lỗi thì giữ lại để lần sau thử tiếp, tránh để lại tệp không ai quản lý.
 */
export async function destroyExpenseFiles(transactionIds: string[]) {
  if (!transactionIds.length) return [];
  const rows = await getDatabase().select().from(expenseDocuments).where(inArray(expenseDocuments.transactionId, transactionIds));
  const cleaned: string[] = [];
  for (const transactionId of transactionIds) {
    try {
      await destroyFiles(rows.filter((row) => row.transactionId === transactionId));
      cleaned.push(transactionId);
    } catch (error) {
      console.error("Không xóa được ảnh hóa đơn trên Cloudinary.", error);
    }
  }
  return cleaned;
}
