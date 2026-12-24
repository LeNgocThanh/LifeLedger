export const ASSET_STATUSES = [
  "Đang sử dụng",
  "Đang lưu kho",
  "Đang cho mượn",
  "Đang bảo trì hoặc sửa chữa",
  "Ngừng sử dụng",
  "Đã bán",
  "Đã cho hoặc chuyển nhượng",
  "Đã mất",
  "Đã thanh lý",
] as const;

export const ASSET_TYPES = [
  "Xe cộ",
  "Máy móc",
  "Đồ điện tử",
  "Nội thất",
  "Đồ gia dụng",
  "Khác",
] as const;

export const ASSET_EVENT_TYPES = [
  "Nhật ký sử dụng",
  "Bảo trì hoặc bảo dưỡng",
  "Sửa chữa",
  "Thay thế linh kiện, vật tư",
  "Nâng cấp",
  "Kiểm định hoặc đăng kiểm",
  "Sự cố hoặc hư hỏng",
  "Ghi chú khác",
] as const;

/** Gợi ý tên giấy tờ có hạn; người dùng vẫn nhập tên khác được. */
export const DEADLINE_NAMES = ["Đăng kiểm", "Bảo hiểm bắt buộc", "Bảo hiểm vật chất", "Phí đường bộ", "Hợp đồng", "Giấy phép"] as const;

/** Các mức gia hạn chọn nhanh, tính theo tháng. */
export const DEADLINE_TERMS = [
  { label: "+6 tháng", months: 6 },
  { label: "+1 năm", months: 12 },
  { label: "+2 năm", months: 24 },
] as const;

/** Cộng tháng vào ngày YYYY-MM-DD; ngày không có trong tháng đích thì lấy ngày cuối tháng. `anchorDay` là ngày mong muốn trong tháng, mặc định là ngày của `date`. */
export function addMonthsToDate(date: string, months: number, anchorDay?: number): string {
  const [year, month, ownDay] = date.split("-").map(Number);
  const day = anchorDay ?? ownDay;
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** Gia hạn tính tiếp từ hạn cũ khi còn hạn, từ hôm nay khi đã quá hạn hoặc chưa có hạn. */
export function extendDeadline(currentDueDate: string | null, today: string, months: number): string {
  return addMonthsToDate(currentDueDate && currentDueDate > today ? currentDueDate : today, months);
}

/** Chu kỳ của khoản chi định kỳ, tính theo tháng. */
export const RECURRING_INTERVALS = [
  { label: "Hằng tháng", months: 1 },
  { label: "Mỗi 2 tháng", months: 2 },
  { label: "Mỗi 3 tháng", months: 3 },
  { label: "Mỗi 6 tháng", months: 6 },
  { label: "Hằng năm", months: 12 },
] as const;

export const EXPENSE_STATUSES = [
  "Hoàn tất",
  "Hoàn tiền một phần",
  "Đã hoàn tiền",
  "Đã hủy",
] as const;

/** Nhóm chi hằng ngày đứng trước để ghi chi nhanh; các nhóm tài sản giữ nguyên tên vì dữ liệu cũ đang dùng. */
export const EXPENSE_CATEGORIES = [
  "Ăn uống",
  "Đi lại",
  "Hóa đơn điện nước",
  "Mua sắm",
  "Sức khỏe",
  "Giáo dục",
  "Hiếu hỉ",
  "Mua tài sản",
  "Bảo trì và sửa chữa",
  "Linh kiện và vật tư",
  "Đồ gia dụng",
  "Dịch vụ",
  "Khác",
] as const;

export type AssetStatus = (typeof ASSET_STATUSES)[number];
export type AssetType = (typeof ASSET_TYPES)[number];
export type AssetEventType = (typeof ASSET_EVENT_TYPES)[number];
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export type AssetSummary = {
  id: string;
  name: string;
  type: string;
  status: AssetStatus;
  location?: string;
  purchasePrice?: number;
  updatedAt: string;
};

export type ApiStatus = {
  service: "qlts-api";
  status: "ok" | "degraded";
  database: "connected" | "unavailable";
  timestamp: string;
};

export const QUICK_PAYMENT_METHODS = ["Tiền mặt", "Chuyển khoản", "Thẻ"] as const;

/** Đọc số tiền người dùng gõ: bỏ dấu chấm, phẩy, khoảng trắng; hiểu "35k" là 35.000 và "1tr2" là 1.200.000. */
export function parseMoneyInput(text: string): number {
  const value = text.trim().toLowerCase().replace(/[\s.,đ]/g, "");
  const million = /^(\d+)tr(\d*)$/.exec(value);
  if (million) {
    const fraction = million[2] ? Number(`0.${million[2]}`) : 0;
    return Math.round((Number(million[1]) + fraction) * 1_000_000);
  }
  const thousand = /^(\d+)k$/.exec(value);
  if (thousand) return Number(thousand[1]) * 1_000;
  return /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

/** Nhóm chữ số theo hàng nghìn khi đang gõ, ví dụ "35000" thành "35.000". Giữ nguyên nếu người dùng gõ "k" hoặc "tr". */
export function formatMoneyInput(text: string): string {
  if (/[a-z]/i.test(text)) return text;
  const digits = text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export type QuickExpenseDraft = {
  title: string;
  amount: number;
  category: string;
  occurredAt: string;
  merchantName?: string;
  paymentMethod?: string;
  paidByUserId?: string;
  merchantAddress?: string;
  orderNumber?: string;
  notes?: string;
};

/** Khoản chi nhanh là một khoản chi bình thường có đúng một mục, nên báo cáo và form chi tiết dùng lại được. */
export function buildQuickExpenseInput(draft: QuickExpenseDraft) {
  const title = draft.title.trim();
  return {
    title,
    occurredAt: draft.occurredAt,
    paidByUserId: draft.paidByUserId ?? "",
    merchantName: draft.merchantName?.trim() ?? "",
    merchantAddress: draft.merchantAddress?.trim() ?? "",
    orderNumber: draft.orderNumber?.trim() ?? "",
    paymentMethod: draft.paymentMethod ?? "",
    status: "Hoàn tất" as const,
    currency: "VND",
    discountAmount: 0,
    feeAmount: 0,
    actualPaidAmount: draft.amount,
    notes: draft.notes?.trim() ?? "",
    items: [{
      catalogItemId: "",
      linkedAssetId: "",
      name: title,
      category: draft.category,
      quantity: 1,
      unit: "",
      unitPrice: draft.amount,
      discountAmount: 0,
      notes: "",
    }],
  };
}

export type ExpenseSuggestion = {
  title: string;
  category: string;
  amount: number;
  merchantName: string;
  paymentMethod: string;
};

type SuggestionSource = {
  title: string;
  merchantName: string | null;
  paymentMethod: string | null;
  actualPaidAmount: string | number;
  items: Array<{ category: string | null }>;
};

/**
 * Gợi ý các khoản hay ghi, từ danh sách khoản chi mới nhất trước.
 * Khoản ghi nhiều lần đứng trước; cùng số lần thì khoản gần đây hơn đứng trước. Số tiền, nơi mua lấy từ lần gần nhất.
 */
export function buildExpenseSuggestions(expenses: SuggestionSource[], limit = 6): ExpenseSuggestion[] {
  const groups = new Map<string, { suggestion: ExpenseSuggestion; count: number; order: number }>();
  expenses.forEach((expense, order) => {
    const key = expense.title.trim().toLocaleLowerCase("vi");
    if (!key) return;
    const group = groups.get(key);
    if (group) {
      group.count += 1;
      return;
    }
    groups.set(key, {
      count: 1,
      order,
      suggestion: {
        title: expense.title.trim(),
        category: expense.items[0]?.category ?? "Khác",
        amount: Number(expense.actualPaidAmount),
        merchantName: expense.merchantName ?? "",
        paymentMethod: expense.paymentMethod ?? "",
      },
    });
  });
  return [...groups.values()]
    .sort((left, right) => right.count - left.count || left.order - right.order)
    .slice(0, limit)
    .map((group) => group.suggestion);
}

/** Bảng có thể xuất ra tệp. File Excel gồm tất cả, mỗi bảng một trang; CSV mỗi lần một bảng. */
export const EXPORT_TABLES = [
  { key: "expenses", label: "Khoản chi" },
  { key: "assets", label: "Tài sản" },
  { key: "events", label: "Lịch sử tài sản" },
  { key: "deadlines", label: "Hạn giấy tờ" },
] as const;

export type ExportTableKey = (typeof EXPORT_TABLES)[number]["key"];

/** `all`, một năm (YYYY) hoặc một tháng (YYYY-MM). */
export function isExportPeriod(value: string) {
  return value === "all" || /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value);
}

/** Các khoảng thời gian hay dùng, tính từ tháng hiện tại; `extra` là tháng đang xem ở báo cáo. */
export function listExportPeriods(currentMonth: string, extra?: string) {
  const [year, month] = currentMonth.split("-").map(Number);
  const previousMonth = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const periods = [
    { value: currentMonth, label: "Tháng này" },
    { value: previousMonth, label: "Tháng trước" },
    { value: String(year), label: `Năm ${year}` },
    { value: String(year - 1), label: `Năm ${year - 1}` },
    { value: "all", label: "Tất cả" },
  ];
  if (extra && isExportPeriod(extra) && !periods.some((period) => period.value === extra)) {
    const [extraYear, extraMonth] = extra.split("-");
    periods.unshift({ value: extra, label: extraMonth ? `Tháng ${Number(extraMonth)}/${extraYear}` : `Năm ${extraYear}` });
  }
  return periods;
}

/** Kết quả AI đọc hóa đơn, đã được máy chủ kiểm tra và làm sạch. */
export type ReceiptScanItem = { name: string; quantity: number; unitPrice: number; lineTotal: number; category: string };
export type ReceiptScan = {
  readable: boolean;
  title: string;
  merchantName: string;
  merchantAddress: string;
  /** YYYY-MM-DD hoặc chuỗi rỗng */
  date: string;
  /** HH:MM hoặc chuỗi rỗng */
  time: string;
  total: number;
  discountAmount: number;
  paymentMethod: string;
  category: string;
  orderNumber: string;
  items: ReceiptScanItem[];
  note: string;
};

export type ReceiptScanStatus = { enabled: boolean; dailyLimit: number; remainingToday: number };

/**
 * Chuyển các dòng hàng trên hóa đơn thành mục của form chi tiết.
 * Chênh lệch giữa tổng dòng hàng và số thực trả (giảm giá, phí, làm tròn) được ghi vào giảm giá chung hoặc phụ phí
 * để tổng dự kiến khớp số thực trả.
 */
export function buildReceiptDetailedDraft(scan: ReceiptScan) {
  const items = scan.items.length
    ? scan.items.map((item) => ({ name: item.name, category: item.category, quantity: item.quantity, unitPrice: item.unitPrice, discountAmount: 0 }))
    : [{ name: scan.title || "Khoản chi", category: scan.category, quantity: 1, unitPrice: scan.total, discountAmount: 0 }];
  const itemsTotal = items.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPrice), 0);
  const difference = itemsTotal - scan.total;
  return {
    items,
    discountAmount: difference > 0 ? difference : 0,
    feeAmount: difference < 0 ? -difference : 0,
    actualPaidAmount: scan.total,
  };
}

/** Ghép ngày và giờ trên hóa đơn thành giá trị cho ô datetime-local. Thiếu giờ thì lấy 12:00 để không lệch ngày. */
export function receiptOccurredAt(scan: Pick<ReceiptScan, "date" | "time">) {
  return scan.date ? `${scan.date}T${scan.time || "12:00"}` : "";
}
