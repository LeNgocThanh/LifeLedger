const LINKED_ASSET_CONSTRAINT = "expense_items_linked_asset_unique";

export const linkedAssetConflictMessage =
  "Tài sản đã chọn đang liên kết với một mặt hàng khác (có thể thuộc khoản chi trong thùng rác).";

/** Nhận diện lỗi PostgreSQL khi một tài sản bị liên kết với nhiều hơn một mặt hàng. */
export function isLinkedAssetConflict(error: unknown) {
  // Drizzle bọc lỗi gốc của driver trong `cause`.
  for (let current = error; current instanceof Error; current = current.cause) {
    if (
      "code" in current && current.code === "23505" &&
      "constraint" in current && current.constraint === LINKED_ASSET_CONSTRAINT
    ) return true;
  }

  return false;
}
