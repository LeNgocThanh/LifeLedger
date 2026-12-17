import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env");
const { Pool } = require("pg");

loadEnvConfig(process.cwd());

const args = process.argv.slice(2).filter((item) => item !== "--");
const isConfirmed = args.includes("--confirm");
const email = args.find((item) => !item.startsWith("--"))?.trim().toLowerCase();

if (!email) {
  console.error("Cách dùng: pnpm admin:verify <email> [--confirm]");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Thiếu DATABASE_URL.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  const { rows: [user] } = await pool.query(
    "SELECT id, email, display_name, email_verified, created_at FROM users WHERE lower(email) = $1",
    [email],
  );

  if (!user) {
    console.error(`Chưa có tài khoản nào dùng email ${email}. Hãy đăng ký trên web trước.`);
    process.exitCode = 1;
  } else {
    console.log(`Email:         ${user.email}`);
    console.log(`Tên hiển thị:  ${user.display_name}`);
    console.log(`Ngày đăng ký:  ${user.created_at.toLocaleString("vi-VN")}`);

    const administratorEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((item) => item.trim().toLowerCase());
    if (!administratorEmails.includes(email)) {
      console.log("Lưu ý: email này chưa có trong ADMIN_EMAILS nên chưa có quyền quản trị.");
    }

    if (user.email_verified) {
      console.log("Tài khoản đã được xác nhận từ trước.");
    } else if (!isConfirmed) {
      console.log("\nTài khoản chưa được xác nhận. Nếu đúng là tài khoản của bạn, chạy lại lệnh kèm --confirm.");
    } else {
      await pool.query("UPDATE users SET email_verified = true, updated_at = now() WHERE id = $1", [user.id]);
      console.log("\nĐã xác nhận tài khoản.");
    }
  }
} finally {
  await pool.end();
}
