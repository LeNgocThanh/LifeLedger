import assert from "node:assert/strict";
import test from "node:test";

import { buildReminders, describeReminder, isDueSoon } from "../src/lib/reminder-policy.ts";

const today = "2026-12-21";
const asset = (id, values = {}) => ({ id, name: id, status: "in_use", warrantyExpiresAt: null, ...values });
const event = (assetId, occurredAt, values = {}) => ({ assetId, type: "Sửa chữa", title: `${assetId} ${occurredAt}`, occurredAt, createdAt: new Date(`${occurredAt}T05:00:00Z`), nextMaintenanceDate: null, ...values });

test("nhắc bảo hành trong khoảng, bỏ tài sản đã bán và bảo hành hết quá lâu", () => {
  const reminders = buildReminders([
    asset("tv", { warrantyExpiresAt: "2027-01-10" }),
    asset("cu", { warrantyExpiresAt: "2026-10-01" }),
    asset("vua-het", { warrantyExpiresAt: "2026-12-11" }),
    asset("da-ban", { status: "sold", warrantyExpiresAt: "2026-12-25" }),
    asset("xa", { warrantyExpiresAt: "2029-01-01" }),
  ], [], today);
  assert.deepEqual(reminders.map((item) => [item.assetId, item.daysLeft]), [["vua-het", -10], ["tv", 20]]);
});

test("bảo dưỡng lấy từ lần ghi mới nhất; bảo dưỡng mới không hẹn tiếp thì bỏ hạn cũ", () => {
  const reminders = buildReminders([asset("xe"), asset("may-lanh"), asset("laptop")], [
    event("xe", "2026-06-01", { type: "Bảo trì hoặc bảo dưỡng", nextMaintenanceDate: "2026-12-01" }),
    event("xe", "2026-09-01", { nextMaintenanceDate: "2026-12-28", title: "Thay dầu" }),
    event("may-lanh", "2026-06-01", { nextMaintenanceDate: "2026-12-01" }),
    event("may-lanh", "2026-12-05", { type: "Bảo trì hoặc bảo dưỡng" }),
    event("laptop", "2026-03-01", { nextMaintenanceDate: "2026-12-01" }),
    event("laptop", "2026-11-01", { type: "Nhật ký sử dụng" }),
  ], today);
  assert.deepEqual(reminders.map((item) => [item.assetId, item.kind, item.daysLeft, item.note]), [
    ["laptop", "maintenance", -20, "laptop 2026-03-01"],
    ["xe", "maintenance", 7, "Thay dầu"],
  ]);
});

test("câu mô tả và cửa sổ 30 ngày", () => {
  const base = { assetId: "a", assetName: "a", dueDate: today };
  assert.equal(describeReminder({ ...base, kind: "warranty", daysLeft: 0 }), "Hết bảo hành hôm nay");
  assert.equal(describeReminder({ ...base, kind: "maintenance", daysLeft: 5 }), "Bảo dưỡng sau 5 ngày");
  assert.equal(describeReminder({ ...base, kind: "maintenance", daysLeft: -3 }), "Quá hạn bảo dưỡng 3 ngày");
  assert.equal(describeReminder({ ...base, kind: "warranty", daysLeft: -3 }), "Đã hết bảo hành 3 ngày");
  assert.equal(isDueSoon({ ...base, kind: "warranty", daysLeft: 30 }), true);
  assert.equal(isDueSoon({ ...base, kind: "warranty", daysLeft: 31 }), false);
});
