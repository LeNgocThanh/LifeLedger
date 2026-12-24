import assert from "node:assert/strict";
import test from "node:test";

import { budgetSchema } from "../../../packages/validation/src/index.ts";
import { buildBudgetProgress, getBudgetWarnings } from "../src/lib/budget-policy.ts";

const spending = { total: 4_000_000, categories: [{ key: "Ăn uống", amount: 1_990_000 }, { key: "Đi lại", amount: 510_000 }, { key: "Khác", amount: 1_500_000 }] };

test("so mức đặt với số đã chi, dùng nhiều nhất đứng trước, nhóm chưa chi vẫn hiện", () => {
  const report = buildBudgetProgress({ total: 10_000_000, categories: [
    { category: "Sức khỏe", amount: 300_000 }, { category: "Ăn uống", amount: 2_000_000 }, { category: "Đi lại", amount: 500_000 },
  ] }, spending);
  assert.deepEqual(report.categories.map((item) => [item.category, item.percent, item.remaining, item.level]), [
    ["Đi lại", 102, -10_000, "over"], ["Ăn uống", 99, 10_000, "near"], ["Sức khỏe", 0, 300_000, "ok"],
  ]);
  assert.deepEqual([report.total.percent, report.total.level], [40, "ok"]);
  assert.deepEqual(getBudgetWarnings(report).map((item) => item.category), ["Đi lại", "Ăn uống"]);
});

test("đúng bằng mức đặt là sắp hết, chưa phải vượt; không đặt thì không báo", () => {
  assert.equal(buildBudgetProgress({ total: 4_000_000, categories: [] }, spending).total.level, "near");
  assert.equal(buildBudgetProgress({ total: 5_000_000, categories: [] }, spending).total.level, "near");
  assert.equal(buildBudgetProgress({ total: 5_010_000, categories: [] }, spending).total.level, "ok");
  assert.deepEqual(getBudgetWarnings(buildBudgetProgress({ total: null, categories: [] }, spending)), []);
});

test("kiểm tra dữ liệu nhập", () => {
  const valid = { total: null, categories: [{ category: "Ăn uống", amount: 1 }] };
  assert.equal(budgetSchema.safeParse(valid).success, true);
  for (const invalid of [{ total: 0 }, { total: undefined }, { categories: [{ category: " ", amount: 1 }] }, { categories: [...valid.categories, { category: " Ăn uống ", amount: 2 }] }]) {
    assert.equal(budgetSchema.safeParse({ ...valid, ...invalid }).success, false, JSON.stringify(invalid));
  }
});
