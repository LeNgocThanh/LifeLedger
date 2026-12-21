import assert from "node:assert/strict";
import test from "node:test";

import { describeChange, getSpendingQueryRange, shiftMonth, summarizeSpending } from "../src/lib/spending-summary.ts";

const expense = (id, occurredAt, items, { status = "completed", paidByUserId = "a" } = {}) => ({
  id, title: id, occurredAt: new Date(occurredAt), status, paidByUserId,
  items: items.map(([category, allocatedAmount]) => ({ category, allocatedAmount: String(allocatedAmount) })),
});

test("chuyển tháng qua năm", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
});

test("khoảng truy vấn bao trọn tháng trước và tháng này", () => {
  const range = getSpendingQueryRange("2026-12");
  assert.ok(range.from < new Date("2026-11-01T00:00:00+14:00"));
  assert.ok(range.to > new Date("2026-12-31T23:59:59-12:00"));
});

test("tổng hợp theo tháng, nhóm và người chi theo múi giờ không gian", () => {
  const summary = summarizeSpending([
    expense("cafe", "2026-12-05T03:00:00Z", [["Ăn uống", 40000]]),
    // 30/11 lúc 18 giờ UTC là 1/12 ở Việt Nam.
    expense("cho", "2026-11-30T18:00:00Z", [["Ăn uống", 100000], ["Đồ gia dụng", 50000]], { paidByUserId: "b" }),
    expense("xang", "2026-11-20T03:00:00Z", [["Đi lại", 80000]]),
    expense("huy", "2026-12-06T03:00:00Z", [["Mua sắm", 999000]], { status: "canceled" }),
    expense("cu", "2026-10-06T03:00:00Z", [["Mua sắm", 5000]]),
  ], "2026-12", "Asia/Ho_Chi_Minh");

  assert.equal(summary.total, 190000);
  assert.equal(summary.previousTotal, 80000);
  assert.equal(summary.count, 2);
  assert.deepEqual(summary.categories.map((group) => [group.key, group.amount, group.count]), [["Ăn uống", 140000, 2], ["Đồ gia dụng", 50000, 1]]);
  assert.deepEqual(summary.payers.map((group) => [group.key, group.amount]), [["b", 150000], ["a", 40000]]);
  assert.deepEqual(summary.entries.map((entry) => [entry.id, entry.category]), [["cafe", "Ăn uống"], ["cho", "Ăn uống"], ["cho", "Đồ gia dụng"]]);
});

test("câu so sánh với tháng trước", () => {
  assert.equal(describeChange(88, 100), "Ít hơn tháng trước 12%");
  assert.equal(describeChange(150, 100), "Nhiều hơn tháng trước 50%");
  assert.equal(describeChange(100, 100), "Bằng tháng trước");
  assert.equal(describeChange(100, 0), "Tháng trước chưa có khoản chi");
});

test("phần trăm nhỏ không ghi 0%", async () => {
  const { formatShare } = await import("../src/lib/spending-summary.ts");
  assert.equal(formatShare(180_000, 38_675_000), "<1%");
  assert.equal(formatShare(0, 100), "0%");
  assert.equal(formatShare(85, 100), "85%");
});
