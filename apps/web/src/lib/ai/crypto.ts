import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** Mã hóa khóa API bằng AES-256-GCM. Khóa gốc lấy từ AI_ENCRYPTION_KEY trong .env máy chủ. */

function getKey() {
  const secret = process.env.AI_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error("Thiếu AI_ENCRYPTION_KEY (tối thiểu 32 ký tự) trong cấu hình máy chủ.");
  }
  return createHash("sha256").update(secret).digest();
}

export function hasEncryptionKey() {
  const secret = process.env.AI_ENCRYPTION_KEY;
  return Boolean(secret && secret.length >= 32);
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(":");
}

/** Trả về null khi không giải mã được (đổi AI_ENCRYPTION_KEY hoặc dữ liệu hỏng). */
export function decryptSecret(stored: string) {
  try {
    const [version, iv, tag, data] = stored.split(":");
    if (version !== "v1" || !iv || !tag || !data) return null;
    const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
