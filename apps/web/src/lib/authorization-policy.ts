export type SpaceRole = "owner" | "manager" | "viewer";

export type ExpenseReferenceItem = {
  linkedAssetId?: string;
  linkedAssetEventId?: string;
};

export type ExpenseReferenceSnapshot = {
  memberUserIds: Set<string>;
  assetIds: Set<string>;
  eventAssetIds: Map<string, string>;
};

export function canWriteToSpace(role: SpaceRole) {
  return role === "owner" || role === "manager";
}

export function findInvalidExpenseReference(
  paidByUserId: string,
  items: ExpenseReferenceItem[],
  snapshot: ExpenseReferenceSnapshot,
) {
  if (!snapshot.memberUserIds.has(paidByUserId)) {
    return "paid_by_not_member" as const;
  }

  for (const item of items) {
    if (item.linkedAssetId && !snapshot.assetIds.has(item.linkedAssetId)) {
      return "asset_not_in_space" as const;
    }

    if (item.linkedAssetEventId) {
      const eventAssetId = snapshot.eventAssetIds.get(item.linkedAssetEventId);

      if (!eventAssetId) {
        return "event_not_in_space" as const;
      }

      if (item.linkedAssetId && eventAssetId !== item.linkedAssetId) {
        return "event_asset_mismatch" as const;
      }
    }
  }

  return null;
}
