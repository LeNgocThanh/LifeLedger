/** Phân loại địa chỉ IP: nội bộ, công khai, hay bị chặn (địa chỉ máy chủ đám mây, link-local...). */

export type AddressClass = "INTERNAL" | "PUBLIC" | "BLOCKED";

function ipv4Parts(address: string) {
  const parts = address.split(".").map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) ? parts : null;
}

export function classifyAddress(rawAddress: string): AddressClass {
  let address = rawAddress.toLowerCase().replace(/^\[|\]$/g, "");
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) address = mapped[1];

  const v4 = ipv4Parts(address);
  if (v4) {
    const [a, b, c, d] = v4;
    if (a === 0 || a >= 224) return "BLOCKED";
    if (a === 169 && b === 254) return "BLOCKED"; // link-local, gồm 169.254.169.254 của máy chủ đám mây
    if (a === 100 && b === 100 && c === 100 && d === 200) return "BLOCKED"; // metadata Alibaba Cloud
    if (a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return "INTERNAL";
    if (a === 100 && b >= 64 && b <= 127) return "INTERNAL"; // CGNAT, Tailscale
    return "PUBLIC";
  }

  if (address === "::1") return "INTERNAL";
  if (address === "::" || address.startsWith("fe8") || address.startsWith("fe9") || address.startsWith("fea") || address.startsWith("feb") || address.startsWith("ff")) return "BLOCKED";
  if (address.startsWith("fc") || address.startsWith("fd")) {
    return address.startsWith("fd00:ec2:") ? "BLOCKED" : "INTERNAL"; // fd00:ec2::254 là metadata AWS
  }
  return "PUBLIC";
}

/** Chuẩn hóa URL gốc do Administrator nhập. Trả về null nếu không hợp lệ. */
export function normalizeBaseUrl(value: string) {
  let url: URL;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  url.hash = "";
  url.search = "";
  return url.toString().replace(/\/+$/, "");
}
