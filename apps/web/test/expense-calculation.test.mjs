import assert from "node:assert/strict";
import test from "node:test";

import { calculateExpense } from "../src/lib/expense-calculation.ts";
import { buildLinkedAssetPurchaseUpdate } from "../src/lib/linked-asset-purchase.ts";

test("tính tổng dự kiến từ nhiều dòng, giảm giá và phụ phí", () => {
  const result = calculateExpense([
    { quantity: 2, unitPrice: 100_000, discountAmount: 10_000 },
    { quantity: 1, unitPrice: 50_000, discountAmount: 0 },
  ], 5_000, 2_000, 237_000);

  assert.equal(result.subtotal, 250_000);
  assert.equal(result.itemDiscountAmount, 10_000);
  assert.equal(result.expectedTotal, 237_000);
  assert.deepEqual(result.lineTotals, [190_000, 50_000]);
});

test("phân bổ thực trả không làm mất sai số làm tròn", () => {
  const result = calculateExpense([
    { quantity: 1, unitPrice: 1, discountAmount: 0 },
    { quantity: 1, unitPrice: 1, discountAmount: 0 },
    { quantity: 1, unitPrice: 1, discountAmount: 0 },
  ], 0, 0, 10_000);

  assert.equal(result.allocations.reduce((total, value) => total + value, 0), 10_000);
});

test("chia đều thực trả khi mọi dòng đều có giá trị bằng không", () => {
  const result = calculateExpense([
    { quantity: 1, unitPrice: 0, discountAmount: 0 },
    { quantity: 1, unitPrice: 0, discountAmount: 0 },
  ], 0, 0, 1_001);

  assert.deepEqual(result.allocations, [500.5, 500.5]);
});

test("đồng bộ đúng snapshot mua hàng sang tài sản liên kết", () => {
  const result = buildLinkedAssetPurchaseUpdate({
    occurredAt: "2026-12-14T08:30:00.000Z",
    currency: "VND",
    merchantName: "Cửa hàng A",
    merchantAddress: "Hà Nội",
    merchantPhone: "0900000000",
    paymentMethod: "Chuyển khoản",
    orderNumber: "DH-001",
  }, 1_250_000);

  assert.deepEqual(result, {
    purchaseDate: "2026-12-14",
    purchasePrice: "1250000",
    currency: "VND",
    purchasePlace: "Cửa hàng A",
    purchaseAddress: "Hà Nội",
    sellerPhone: "0900000000",
    paymentMethod: "Chuyển khoản",
    orderNumber: "DH-001",
  });
});
