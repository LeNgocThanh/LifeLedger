import "server-only";

import { and, eq, inArray, isNull, or } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assetEvents, assets, assetSpaces, spaceMembers } from "@/db/schema";
import {
  findInvalidExpenseReference,
  type ExpenseReferenceItem,
} from "@/lib/authorization-policy";

export async function validateExpenseReferences(input: {
  spaceId: string;
  actorUserId: string;
  paidByUserId: string;
  items: ExpenseReferenceItem[];
  /** Tài sản khoản chi đã liên kết từ trước: vẫn hợp lệ khi đang ở trong thùng rác. */
  retainedAssetIds?: string[];
}) {
  const assetIds = [...new Set(input.items.flatMap((item) => item.linkedAssetId ? [item.linkedAssetId] : []))];
  const eventIds = [...new Set(input.items.flatMap((item) => item.linkedAssetEventId ? [item.linkedAssetEventId] : []))];
  const database = getDatabase();
  const isAvailable = input.retainedAssetIds?.length
    ? or(isNull(assets.deletedAt), inArray(assets.id, input.retainedAssetIds))
    : isNull(assets.deletedAt);
  const [members, availableAssets, availableEvents] = await Promise.all([
    database
      .select({ userId: spaceMembers.userId })
      .from(spaceMembers)
      .where(and(eq(spaceMembers.spaceId, input.spaceId), eq(spaceMembers.userId, input.paidByUserId))),
    assetIds.length === 0
      ? Promise.resolve([])
      : database
          .select({ id: assets.id })
          .from(assets)
          .innerJoin(assetSpaces, eq(assetSpaces.assetId, assets.id))
          .innerJoin(spaceMembers, and(
            eq(spaceMembers.spaceId, assets.managingSpaceId),
            eq(spaceMembers.userId, input.actorUserId),
          ))
          .where(and(
            eq(assetSpaces.spaceId, input.spaceId),
            inArray(assets.id, assetIds),
            inArray(spaceMembers.role, ["owner", "manager"]),
            isAvailable,
          )),
    eventIds.length === 0
      ? Promise.resolve([])
      : database
          .select({ id: assetEvents.id, assetId: assetEvents.assetId })
          .from(assetEvents)
          .innerJoin(assets, eq(assets.id, assetEvents.assetId))
          .innerJoin(assetSpaces, eq(assetSpaces.assetId, assets.id))
          .innerJoin(spaceMembers, and(
            eq(spaceMembers.spaceId, assets.managingSpaceId),
            eq(spaceMembers.userId, input.actorUserId),
          ))
          .where(and(
            eq(assetSpaces.spaceId, input.spaceId),
            inArray(assetEvents.id, eventIds),
            inArray(spaceMembers.role, ["owner", "manager"]),
            isAvailable,
          )),
  ]);

  return findInvalidExpenseReference(input.paidByUserId, input.items, {
    memberUserIds: new Set(members.map((member) => member.userId)),
    assetIds: new Set(availableAssets.map((asset) => asset.id)),
    eventAssetIds: new Map(availableEvents.map((event) => [event.id, event.assetId])),
  });
}

export async function getAssetWriteAuthorization(assetId: string, visibleSpaceId: string, userId: string) {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(assetId) || !uuidPattern.test(visibleSpaceId) || !uuidPattern.test(userId)) return null;
  const [row] = await getDatabase()
    .select({ asset: assets, managingRole: spaceMembers.role })
    .from(assets)
    .innerJoin(assetSpaces, and(
      eq(assetSpaces.assetId, assets.id),
      eq(assetSpaces.spaceId, visibleSpaceId),
    ))
    .leftJoin(spaceMembers, and(
      eq(spaceMembers.spaceId, assets.managingSpaceId),
      eq(spaceMembers.userId, userId),
    ))
    .where(and(eq(assets.id, assetId), isNull(assets.deletedAt)))
    .limit(1);

  return row ? {
    asset: row.asset,
    managingRole: row.managingRole,
    canWrite: row.managingRole === "owner" || row.managingRole === "manager",
  } : null;
}
