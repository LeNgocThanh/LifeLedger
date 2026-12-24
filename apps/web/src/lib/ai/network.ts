import "server-only";

import { lookup } from "node:dns/promises";

import { classifyAddress, normalizeBaseUrl } from "./network-policy";
import type { AiNetworkScope } from "./providers";

export class AiUrlError extends Error {}

/**
 * Kiểm tra địa chỉ do Administrator nhập trước mỗi lần máy chủ gọi tới.
 * Cho phép mạng nội bộ (Ollama trong nhà) nhưng chặn địa chỉ quản trị của máy chủ đám mây.
 */
export async function inspectBaseUrl(value: string): Promise<{ baseUrl: string; scope: AiNetworkScope }> {
  const baseUrl = normalizeBaseUrl(value);
  if (!baseUrl) throw new AiUrlError("Địa chỉ phải bắt đầu bằng http:// hoặc https:// và không chứa tên đăng nhập.");
  const hostname = new URL(baseUrl).hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  try {
    addresses = (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);
  } catch {
    throw new AiUrlError(`Không tìm thấy máy “${hostname}”. Kiểm tra lại tên hoặc địa chỉ IP.`);
  }
  const classes = addresses.map(classifyAddress);
  if (classes.includes("BLOCKED")) throw new AiUrlError("Địa chỉ này bị chặn vì an toàn của máy chủ.");
  return { baseUrl, scope: classes.includes("INTERNAL") || hostname === "localhost" ? "INTERNAL" : "PUBLIC" };
}
