import assert from "node:assert/strict";
import test from "node:test";

import { addMonthsToDate } from "../../../packages/domain/src/index.ts";
import { recurringExpenseSchema } from "../../../packages/validation/src/index.ts";
import { describeRecurring, getMonthlyRecurringTotal } from "../src/lib/recurring-policy.ts";

const today = "2026-12-24";

test("kỳ ngày 31 trở lại ngày 31 sau tháng ngắn", () => {
  const dates = ["2027-01-31"];
  for (let index = 0; index < 3; index += 1) dates.push(addMonthsToDate(dates.at(-1), 1, 31));
  assert.deepEqual(dates, ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  assert.equal(addMonthsToDate("2026-12-05", 12, 5), "2027-12-05");
});

test("nhắc trong 7 ngày, quá kỳ vẫn nhắc, trả góp xong thì thôi", () => {
  const describe = (nextDueDate, endDate = null) => describeRecurring({ nextDueDate, endDate }, today);
  assert.deepEqual([describe("2026-12-31").isDue, describe("2027-01-01").isDue], [true, false]);
  assert.equal(describe("2026-12-24").label, "Đến kỳ hôm nay");
  assert.equal(describe("2026-12-20").label, "Quá kỳ 4 ngày");
  assert.equal(describe("2026-12-26", "2026-12-26").isFinished, false);
  assert.deepEqual([describe("2026-12-26", "2026-12-25").isDue, describe("2026-12-26", "2026-12-25").label], [false, "Đã kết thúc"]);
});

test("quy đổi mỗi tháng bỏ khoản đã kết thúc", () => {
  assert.equal(getMonthlyRecurringTotal([
    { amount: 300_000, intervalMonths: 1, isFinished: false },
    { amount: 1_200_000, intervalMonths: 12, isFinished: false },
    { amount: 5_000_000, intervalMonths: 1, isFinished: true },
  ]), 400_000);
});

test("kiểm tra dữ liệu nhập", () => {
  const base = { title: "Internet", amount: 250_000, category: "Hóa đơn điện nước", intervalMonths: 1, nextDueDate: "2027-01-05" };
  assert.equal(recurringExpenseSchema.safeParse(base).success, true);
  assert.equal(recurringExpenseSchema.safeParse({ ...base, endDate: "" }).success, true);
  for (const invalid of [{ amount: 0 }, { intervalMonths: 5 }, { endDate: "2027-01-04" }, { nextDueDate: "2027-02-30" }]) {
    assert.equal(recurringExpenseSchema.safeParse({ ...base, ...invalid }).success, false, JSON.stringify(invalid));
  }
});
