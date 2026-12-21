export function formatCurrency(value: number | string, currency = "VND") {
  const amount = Number(value).toLocaleString("vi-VN");
  return currency === "VND" ? `${amount} ₫` : `${amount} ${currency}`;
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("vi-VN");
}

/** Bỏ phần thập phân thừa của số đọc từ cơ sở dữ liệu, ví dụ "98000000.00" thành "98000000". */
export function toNumberInput(value: string | number | null | undefined) {
  return value === null || value === undefined || value === "" ? "" : String(Number(value));
}
