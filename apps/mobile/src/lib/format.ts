export function formatCurrency(value: number | string, currency = "VND") {
  const amount = Number(value).toLocaleString("vi-VN");
  return currency === "VND" ? `${amount} ₫` : `${amount} ${currency}`;
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("vi-VN");
}

/** Ngày và tháng, ví dụ "05/12". */
export function formatDayMonth(value: string) {
  const date = new Date(value);
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Bỏ phần thập phân thừa của số đọc từ cơ sở dữ liệu, ví dụ "98000000.00" thành "98000000". */
export function toNumberInput(value: string | number | null | undefined) {
  return value === null || value === undefined || value === "" ? "" : String(Number(value));
}
