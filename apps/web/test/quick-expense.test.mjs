import assert from "node:assert/strict";
import test from "node:test";

import { buildExpenseSuggestions, buildQuickExpenseInput, formatMoneyInput, parseMoneyInput } from "../../../packages/domain/src/index.ts";
import { createExpenseSchema } from "../../../packages/validation/src/index.ts";

test("đọc số tiền gõ theo nhiều cách", () => {
  assert.equal(parseMoneyInput("35.000"), 35_000);
  assert.equal(parseMoneyInput("35k"), 35_000);
  assert.equal(parseMoneyInput("1tr2"), 1_200_000);
  assert.equal(parseMoneyInput("2tr"), 2_000_000);
  assert.equal(parseMoneyInput(" 120 000 đ"), 120_000);
  assert.ok(Number.isNaN(parseMoneyInput("abc")));
  assert.ok(Number.isNaN(parseMoneyInput("")));
});

test("nhóm chữ số khi gõ", () => {
  assert.equal(formatMoneyInput("35000"), "35.000");
  assert.equal(formatMoneyInput("1.2345"), "12.345");
  assert.equal(formatMoneyInput("007"), "7");
  assert.equal(formatMoneyInput("35k"), "35k");
});

test("khoản chi nhanh hợp lệ với quy tắc khoản chi", () => {
  const input = buildQuickExpenseInput({ title: " Cà phê ", amount: 35_000, category: "Ăn uống", occurredAt: "2026-12-21T02:00:00.000Z" });
  const parsed = createExpenseSchema.parse(input);
  assert.equal(parsed.title, "Cà phê");
  assert.equal(parsed.actualPaidAmount, 35_000);
  assert.deepEqual(parsed.items.map((item) => [item.name, item.category, item.quantity, item.unitPrice]), [["Cà phê", "Ăn uống", 1, 35_000]]);
});

test("gợi ý ưu tiên khoản hay ghi, lấy số tiền lần gần nhất", () => {
  const expense = (title, amount, category = "Ăn uống") => ({ title, merchantName: null, paymentMethod: null, actualPaidAmount: String(amount), items: [{ category }] });
  const suggestions = buildExpenseSuggestions([
    expense("Đổ xăng", 80_000, "Đi lại"),
    expense("Cà phê", 40_000),
    expense("cà phê ", 35_000),
    expense("Tiền điện", 900_000, "Hóa đơn điện nước"),
  ]);
  assert.deepEqual(suggestions.map((item) => [item.title, item.amount]), [["Cà phê", 40_000], ["Đổ xăng", 80_000], ["Tiền điện", 900_000]]);
  assert.equal(suggestions[1].category, "Đi lại");
});
