import "server-only";

import { and, desc, eq, gt, inArray, isNotNull, isNull, lte } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assetDocuments, assets } from "@/db/schema";
import { getCloudinary } from "@/lib/cloudinary";
import { getPurgeDate } from "@/lib/trash-policy";

/** Thùng rác thuộc về không gian quản lý gốc, không thuộc các không gian chỉ hiển thị tài sản. */
export async function listTrashedAssets(managingSpaceId: string) {
  return getDatabase()
    .select({
      id: assets.id,
      name: assets.name,
      type: assets.type,
      location: assets.location,
      deletedAt: assets.deletedAt,
      purgeAfter: assets.purgeAfter,
    })
    .from(assets)
    .where(and(
      eq(assets.managingSpaceId, managingSpaceId),
      isNotNull(assets.deletedAt),
      gt(assets.purgeAfter, new Date()),
    ))
    .orderBy(desc(assets.deletedAt));
}

export async function listTrashedAssetIds(assetIds: string[]) {
  if (assetIds.length === 0) return new Set<string>();
  const rows = await getDatabase()
    .select({ id: assets.id })
    .from(assets)
    .where(and(inArray(assets.id, assetIds), isNotNull(assets.deletedAt)));
  return new Set(rows.map((row) => row.id));
}

export async function moveAssetToTrash(assetId: string) {
  const deletedAt = new Date();
  const purgeAfter = getPurgeDate(deletedAt);
  const [row] = await getDatabase()
    .update(assets)
    .set({ deletedAt, purgeAfter, updatedAt: deletedAt })
    .where(and(eq(assets.id, assetId), isNull(assets.deletedAt)))
    .returning({ id: assets.id });
  return row ? purgeAfter : null;
}

export async function restoreAsset(assetId: string, managingSpaceId: string) {
  const now = new Date();
  const [row] = await getDatabase()
    .update(assets)
    .set({ deletedAt: null, purgeAfter: null, updatedAt: now })
    .where(and(
      eq(assets.id, assetId),
      eq(assets.managingSpaceId, managingSpaceId),
      isNotNull(assets.deletedAt),
      gt(assets.purgeAfter, now),
    ))
    .returning({ id: assets.id });
  return Boolean(row);
}

/**
 * Xóa tệp trước rồi mới xóa bản ghi: nếu Cloudinary lỗi, tài sản vẫn còn trong thùng rác để thử lại
 * thay vì để lại tệp không ai quản lý. Khóa dòng để không bị khôi phục giữa chừng.
 */
export async function deleteTrashedAsset(
  assetId: string,
  managingSpaceId: string,
  options: { onlyExpired?: boolean } = {},
) {
  return getDatabase().transaction(async (database) => {
    const [asset] = await database
      .select({ id: assets.id })
      .from(assets)
      .where(and(
        eq(assets.id, assetId),
        eq(assets.managingSpaceId, managingSpaceId),
        isNotNull(assets.deletedAt),
        options.onlyExpired ? lte(assets.purgeAfter, new Date()) : undefined,
      ))
      .for("update");
    if (!asset) return false;

    const documents = await database
      .select({ publicId: assetDocuments.cloudinaryPublicId, resourceType: assetDocuments.cloudinaryResourceType })
      .from(assetDocuments)
      .where(eq(assetDocuments.assetId, assetId));

    for (const document of documents) {
      const result = await getCloudinary().uploader.destroy(document.publicId, {
        resource_type: document.resourceType,
        type: "authenticated",
      });
      if (result.result !== "ok" && result.result !== "not found") {
        throw new Error(`Cloudinary không xóa được tệp: ${result.result}`);
      }
    }

    await database.delete(assets).where(eq(assets.id, assetId));
    return true;
  });
}

/** Dọn tài sản quá hạn. Lỗi được ghi lại và sẽ thử lại ở lần truy cập sau. */
export async function purgeExpiredAssets(managingSpaceId: string) {
  try {
    const expiredAssets = await getDatabase()
      .select({ id: assets.id })
      .from(assets)
      .where(and(eq(assets.managingSpaceId, managingSpaceId), lte(assets.purgeAfter, new Date())));

    for (const asset of expiredAssets) {
      await deleteTrashedAsset(asset.id, managingSpaceId, { onlyExpired: true });
    }
  } catch (error) {
    console.error("Không thể dọn tài sản quá hạn trong thùng rác.", error);
  }
}
