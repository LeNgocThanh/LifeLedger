import assert from "node:assert/strict";
import test from "node:test";

import { isAdministratorAccount } from "../src/lib/administrator-policy.ts";

const configuredEmails = "chu@example.com, Admin@Example.com";

test("đăng ký trước bằng email quản trị không có quyền khi chưa được xác nhận", () => {
  assert.equal(isAdministratorAccount({ email: "admin@example.com", emailVerified: false }, configuredEmails), false);
});

test("tài khoản đã xác nhận và có trong ADMIN_EMAILS là quản trị", () => {
  assert.equal(isAdministratorAccount({ email: "admin@example.com", emailVerified: true }, configuredEmails), true);
});

test("tài khoản đã xác nhận nhưng ngoài ADMIN_EMAILS không có quyền", () => {
  assert.equal(isAdministratorAccount({ email: "khac@example.com", emailVerified: true }, configuredEmails), false);
  assert.equal(isAdministratorAccount({ email: "", emailVerified: true }, ""), false);
  assert.equal(isAdministratorAccount({ email: "khac@example.com", emailVerified: true }, undefined), false);
});
