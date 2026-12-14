import assert from "node:assert/strict";
import test from "node:test";

import { toDateInputValue, toDateTimeInputValue } from "../src/lib/space-time.ts";

test("khoản chi trước 7 giờ sáng giờ Việt Nam giữ đúng ngày", () => {
  const occurredAt = new Date("2026-12-14T06:30:00+07:00");

  assert.equal(toDateInputValue(occurredAt, "Asia/Bangkok"), "2026-12-14");
  assert.equal(toDateTimeInputValue(occurredAt, "Asia/Bangkok"), "2026-12-14T06:30");
});

test("nửa đêm được ghi là 00:00 của ngày mới", () => {
  assert.equal(toDateTimeInputValue(new Date("2026-12-31T17:00:00Z"), "Asia/Bangkok"), "2027-01-01T00:00");
});
