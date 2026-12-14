import assert from "node:assert/strict";
import test from "node:test";

import {
  canWriteToSpace,
  findInvalidExpenseReference,
} from "../src/lib/authorization-policy.ts";

test("chỉ owner và manager có quyền ghi", () => {
  assert.equal(canWriteToSpace("owner"), true);
  assert.equal(canWriteToSpace("manager"), true);
  assert.equal(canWriteToSpace("viewer"), false);
});

test("từ chối người thanh toán không thuộc không gian", () => {
  const result = findInvalidExpenseReference("user-outside", [], {
    memberUserIds: new Set(["user-inside"]),
    assetIds: new Set(),
    eventAssetIds: new Map(),
  });

  assert.equal(result, "paid_by_not_member");
});

test("từ chối tài sản và sự kiện ngoài không gian", () => {
  const snapshot = {
    memberUserIds: new Set(["user-inside"]),
    assetIds: new Set(["asset-inside"]),
    eventAssetIds: new Map([["event-inside", "asset-inside"]]),
  };

  assert.equal(
    findInvalidExpenseReference("user-inside", [{ linkedAssetId: "asset-outside" }], snapshot),
    "asset_not_in_space",
  );
  assert.equal(
    findInvalidExpenseReference("user-inside", [{ linkedAssetEventId: "event-outside" }], snapshot),
    "event_not_in_space",
  );
});

test("từ chối sự kiện không thuộc tài sản đã liên kết", () => {
  const result = findInvalidExpenseReference("user-inside", [{
    linkedAssetId: "asset-one",
    linkedAssetEventId: "event-two",
  }], {
    memberUserIds: new Set(["user-inside"]),
    assetIds: new Set(["asset-one", "asset-two"]),
    eventAssetIds: new Map([["event-two", "asset-two"]]),
  });

  assert.equal(result, "event_asset_mismatch");
});

test("chấp nhận các tham chiếu cùng không gian và đúng quan hệ", () => {
  const result = findInvalidExpenseReference("user-inside", [{
    linkedAssetId: "asset-inside",
    linkedAssetEventId: "event-inside",
  }], {
    memberUserIds: new Set(["user-inside"]),
    assetIds: new Set(["asset-inside"]),
    eventAssetIds: new Map([["event-inside", "asset-inside"]]),
  });

  assert.equal(result, null);
});
