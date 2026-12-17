import assert from "node:assert/strict";
import test from "node:test";

import { getPurgeDate, getRemainingTrashDays } from "../src/lib/trash-policy.ts";

const deletedAt = new Date("2026-12-17T03:00:00Z");

test("mục trong thùng rác được giữ đúng 7 ngày", () => {
  assert.equal(getPurgeDate(deletedAt).toISOString(), "2026-12-24T03:00:00.000Z");
});

test("số ngày còn lại làm tròn lên và không âm", () => {
  const purgeAfter = getPurgeDate(deletedAt);
  assert.equal(getRemainingTrashDays(purgeAfter, deletedAt), 7);
  assert.equal(getRemainingTrashDays(purgeAfter, new Date("2026-12-24T01:00:00Z")), 1);
  assert.equal(getRemainingTrashDays(purgeAfter, new Date("2026-12-25T00:00:00Z")), 0);
});
