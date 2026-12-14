import assert from "node:assert/strict";
import test from "node:test";

import { isLinkedAssetConflict } from "../src/lib/linked-asset-conflict.ts";

const databaseError = (constraint) => Object.assign(new Error("duplicate key"), { code: "23505", constraint });

test("nhận diện xung đột liên kết tài sản, kể cả khi Drizzle bọc lỗi", () => {
  const error = databaseError("expense_items_linked_asset_unique");

  assert.equal(isLinkedAssetConflict(error), true);
  assert.equal(isLinkedAssetConflict(new Error("Failed query", { cause: error })), true);
});

test("không che các lỗi cơ sở dữ liệu khác", () => {
  assert.equal(isLinkedAssetConflict(databaseError("users_email_unique")), false);
  assert.equal(isLinkedAssetConflict(new Error("timeout")), false);
});
