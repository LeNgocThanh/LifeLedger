import assert from "node:assert/strict";
import test from "node:test";

import { buildReceiptDetailedDraft, EXPENSE_CATEGORIES, receiptOccurredAt } from "../../../packages/domain/src/index.ts";
import { buildReceiptInstructions, buildReceiptSchema, extractJsonObject, normalizeReceiptResult } from "../src/lib/ai/receipt-policy.ts";
import { classifyAddress, normalizeBaseUrl } from "../src/lib/ai/network-policy.ts";
import { detectImageType } from "../src/lib/image-type.ts";

const options = { categories: EXPENSE_CATEGORIES, today: "2026-12-21" };

test("làm sạch kết quả AI: số tiền, ngày, nhóm chi và dòng hàng", () => {
  const result = normalizeReceiptResult({
    readable: true, title: "  Ăn trưa  ", merchantName: "Phở 24", merchantAddress: "", date: "2026-12-20", time: "12:35",
    total: 125000.4, discountAmount: -5, paymentMethod: "Thẻ", category: "Không có nhóm này", orderNumber: "HD01",
    items: [
      { name: "Phở bò", quantity: 2, unitPrice: 55000, lineTotal: 110000, category: "Ăn uống" },
      { name: "Trà đá", quantity: 0, unitPrice: 0, lineTotal: 15000, category: "Ăn uống" },
      { name: "", quantity: 1, unitPrice: 1, lineTotal: 1, category: "Ăn uống" },
    ],
    note: "",
  }, options);
  assert.equal(result.readable, true);
  assert.equal(result.title, "Ăn trưa");
  assert.equal(result.total, 125000);
  assert.equal(result.discountAmount, 0);
  assert.equal(result.category, "Khác");
  assert.equal(result.paymentMethod, "Thẻ");
  assert.equal(result.items.length, 2);
  assert.deepEqual(result.items[1], { name: "Trà đá", quantity: 1, unitPrice: 15000, lineTotal: 15000, category: "Ăn uống" });
});

test("ngày tương lai hoặc sai bị bỏ, kèm ghi chú; thiếu tổng thì lấy tổng dòng hàng", () => {
  const future = normalizeReceiptResult({ readable: true, date: "2027-01-05", time: "25:00", total: 0, discountAmount: 0, paymentMethod: "Không rõ", items: [{ name: "Gạo", quantity: 1, unitPrice: 0, lineTotal: 90000, category: "Ăn uống" }] }, options);
  assert.equal(future.date, "");
  assert.equal(future.time, "");
  assert.equal(future.total, 90000);
  assert.equal(future.paymentMethod, "");
  assert.match(future.note, /Ngày trên hóa đơn không hợp lệ/);
  assert.equal(normalizeReceiptResult({ readable: true, date: "2026-02-30", total: 1 }, options).date, "");
});

test("ảnh không đọc được, dữ liệu rác hoặc readable dạng chữ đều không bị coi là đọc được", () => {
  assert.equal(normalizeReceiptResult({ readable: true, total: 0, items: [] }, options).readable, false);
  assert.equal(normalizeReceiptResult({ readable: "false", total: 50000 }, options).readable, false);
  assert.equal(normalizeReceiptResult(null, options).readable, false);
  assert.equal(normalizeReceiptResult("chuỗi", options).readable, false);
});

test("lấy JSON kể cả khi AI bọc trong khối mã", () => {
  assert.deepEqual(extractJsonObject('Đây là kết quả:\n```json\n{"total": 5}\n```'), { total: 5 });
  assert.throws(() => extractJsonObject("không có json"));
});

test("khuôn JSON và lời dặn liệt kê đúng nhóm chi của app", () => {
  const schema = buildReceiptSchema(EXPENSE_CATEGORIES);
  assert.deepEqual(schema.properties.category.enum, [...EXPENSE_CATEGORIES]);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort());
  const prompt = buildReceiptInstructions({ categories: EXPENSE_CATEGORIES, today: "2026-12-21", extraInstructions: "EVN là Hóa đơn điện nước" });
  assert.match(prompt, /2026-12-21/);
  assert.match(prompt, /EVN là Hóa đơn điện nước/);
});

test("tách dòng hóa đơn: chênh lệch thành giảm giá chung hoặc phụ phí", () => {
  const base = { readable: true, title: "Đi chợ", merchantName: "", merchantAddress: "", date: "", time: "", discountAmount: 0, paymentMethod: "", category: "Ăn uống", orderNumber: "", note: "" };
  const discounted = buildReceiptDetailedDraft({ ...base, total: 100000, items: [{ name: "A", quantity: 2, unitPrice: 30000, lineTotal: 60000, category: "Ăn uống" }, { name: "B", quantity: 1, unitPrice: 50000, lineTotal: 50000, category: "Ăn uống" }] });
  assert.equal(discounted.discountAmount, 10000);
  assert.equal(discounted.feeAmount, 0);
  assert.equal(discounted.actualPaidAmount, 100000);
  const withFee = buildReceiptDetailedDraft({ ...base, total: 115000, items: [{ name: "A", quantity: 1, unitPrice: 100000, lineTotal: 100000, category: "Ăn uống" }] });
  assert.equal(withFee.feeAmount, 15000);
  const noItems = buildReceiptDetailedDraft({ ...base, total: 40000, items: [] });
  assert.deepEqual(noItems.items, [{ name: "Đi chợ", category: "Ăn uống", quantity: 1, unitPrice: 40000, discountAmount: 0 }]);
  assert.equal(receiptOccurredAt({ date: "2026-12-20", time: "" }), "2026-12-20T12:00");
  assert.equal(receiptOccurredAt({ date: "", time: "09:00" }), "");
});

test("phân loại địa chỉ: nội bộ được dùng, địa chỉ quản trị đám mây bị chặn", () => {
  assert.equal(classifyAddress("192.168.1.10"), "INTERNAL");
  assert.equal(classifyAddress("10.0.0.5"), "INTERNAL");
  assert.equal(classifyAddress("127.0.0.1"), "INTERNAL");
  assert.equal(classifyAddress("100.101.5.6"), "INTERNAL");
  assert.equal(classifyAddress("::1"), "INTERNAL");
  assert.equal(classifyAddress("8.8.8.8"), "PUBLIC");
  assert.equal(classifyAddress("169.254.169.254"), "BLOCKED");
  assert.equal(classifyAddress("::ffff:169.254.169.254"), "BLOCKED");
  assert.equal(classifyAddress("100.100.100.200"), "BLOCKED");
  assert.equal(classifyAddress("0.0.0.0"), "BLOCKED");
  assert.equal(classifyAddress("fe80::1"), "BLOCKED");
  assert.equal(classifyAddress("fd00:ec2::254"), "BLOCKED");
  assert.equal(normalizeBaseUrl("http://192.168.1.10:11434/"), "http://192.168.1.10:11434");
  assert.equal(normalizeBaseUrl("https://openrouter.ai/api/v1?x=1#a"), "https://openrouter.ai/api/v1");
  assert.equal(normalizeBaseUrl("ftp://example.com"), null);
  assert.equal(normalizeBaseUrl("https://user:pass@example.com"), null);
});

test("nhận dạng ảnh theo nội dung, không theo tên tệp", () => {
  assert.equal(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectImageType(new TextEncoder().encode("RIFF1234WEBPVP8 ")), "image/webp");
  assert.equal(detectImageType(new TextEncoder().encode("%PDF-1.7")), null);
});
