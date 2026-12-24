import { z } from "zod";

/**
 * Phần thuần của tác vụ đọc hóa đơn: lời dặn cho AI, khuôn JSON và bước kiểm tra kết quả.
 * Dùng chung cho mọi nhà cung cấp, không phụ thuộc gói nội bộ để chạy được trong test.
 */

export const RECEIPT_PAYMENT_METHODS = ["Tiền mặt", "Chuyển khoản", "Thẻ", "Không rõ"] as const;
const MAX_ITEMS = 40;

export function buildReceiptSchema(categories: readonly string[]) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["readable", "title", "merchantName", "merchantAddress", "date", "time", "total", "discountAmount", "paymentMethod", "category", "orderNumber", "items", "note"],
    properties: {
      readable: { type: "boolean", description: "false nếu ảnh không phải hóa đơn, biên lai hay ảnh chuyển khoản, hoặc quá mờ để đọc số tiền." },
      title: { type: "string", description: "Nội dung ngắn gọn bằng tiếng Việt, tối đa 60 ký tự, ví dụ: Ăn trưa Phở 24, Đổ xăng, Tiền điện tháng 11." },
      merchantName: { type: "string", description: "Tên cửa hàng hoặc người nhận tiền. Chuỗi rỗng nếu không có." },
      merchantAddress: { type: "string", description: "Địa chỉ cửa hàng nếu in trên hóa đơn, chuỗi rỗng nếu không có." },
      date: { type: "string", description: "Ngày giao dịch dạng YYYY-MM-DD. Hóa đơn Việt Nam ghi ngày trước tháng (dd/mm/yyyy). Chuỗi rỗng nếu không thấy." },
      time: { type: "string", description: "Giờ giao dịch dạng HH:MM (24 giờ). Chuỗi rỗng nếu không thấy." },
      total: { type: "number", description: "Số tiền thực trả cuối cùng, đơn vị đồng, số nguyên. Dấu chấm trên hóa đơn Việt Nam là phân cách hàng nghìn. 0 nếu không đọc được." },
      discountAmount: { type: "number", description: "Tổng giảm giá trên toàn hóa đơn nếu có, 0 nếu không có." },
      paymentMethod: { type: "string", enum: [...RECEIPT_PAYMENT_METHODS] },
      category: { type: "string", enum: [...categories], description: "Nhóm chi phù hợp nhất cho cả hóa đơn." },
      orderNumber: { type: "string", description: "Số hóa đơn, mã đơn hoặc mã giao dịch. Chuỗi rỗng nếu không có." },
      items: {
        type: "array",
        description: `Các dòng hàng in trên hóa đơn, tối đa ${MAX_ITEMS} dòng. Mảng rỗng nếu là ảnh chuyển khoản hoặc không có dòng hàng.`,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "quantity", "unitPrice", "lineTotal", "category"],
          properties: {
            name: { type: "string" },
            quantity: { type: "number" },
            unitPrice: { type: "number", description: "Đơn giá, đơn vị đồng." },
            lineTotal: { type: "number", description: "Thành tiền của dòng, đơn vị đồng." },
            category: { type: "string", enum: [...categories] },
          },
        },
      },
      note: { type: "string", description: "Ghi chú ngắn cho người dùng nếu có chỗ không chắc chắn, ví dụ: Không đọc rõ ngày. Chuỗi rỗng nếu đọc rõ hết." },
    },
  } as const;
}

export function buildReceiptInstructions(options: { categories: readonly string[]; today: string; extraInstructions?: string | null }) {
  return [
    "Bạn đọc ảnh hóa đơn, biên lai hoặc ảnh chụp màn hình chuyển khoản ngân hàng của người dùng Việt Nam để điền sẵn một khoản chi.",
    "Chỉ ghi những gì nhìn thấy trên ảnh. Không đoán số tiền. Trường nào không thấy thì để chuỗi rỗng hoặc 0.",
    "Số tiền là đồng Việt Nam: 35.000 nghĩa là ba mươi lăm nghìn đồng, trả về 35000.",
    `Hôm nay là ${options.today}. Nếu hóa đơn chỉ có ngày và tháng thì lấy năm gần nhất không vượt quá hôm nay.`,
    `Nhóm chi chỉ được chọn trong danh sách: ${options.categories.join(", ")}.`,
    "Ảnh chuyển khoản: merchantName là tên người hoặc đơn vị nhận, title lấy từ nội dung chuyển khoản, paymentMethod là Chuyển khoản.",
    "Chỉ trả về đúng một đối tượng JSON theo khuôn đã cho, không thêm chữ nào khác.",
    options.extraInstructions?.trim() ? `Ghi chú thêm của quản trị viên: ${options.extraInstructions.trim()}` : "",
  ].filter(Boolean).join("\n");
}

const money = z.coerce.number().catch(0).transform((value) => Number.isFinite(value) && value > 0 ? Math.round(value) : 0);
const text = (max: number) => z.coerce.string().catch("").transform((value) => value.trim().slice(0, max));

export type ReceiptScanItem = { name: string; quantity: number; unitPrice: number; lineTotal: number; category: string };
export type ReceiptScanResult = {
  readable: boolean; title: string; merchantName: string; merchantAddress: string; date: string; time: string;
  total: number; discountAmount: number; paymentMethod: string; category: string; orderNumber: string;
  items: ReceiptScanItem[]; note: string;
};

/** Lấy đối tượng JSON từ câu trả lời, kể cả khi AI bọc trong ```json ... ``` hoặc thêm chữ. */
export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  try { return JSON.parse(trimmed); } catch { /* thử cắt phần trong ngoặc nhọn */ }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI không trả về JSON.");
  return JSON.parse(trimmed.slice(start, end + 1));
}

function isRealDate(value: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= today && value >= "2000-01-01";
}

/** Kiểm tra và làm sạch kết quả của AI. Không bao giờ tin số liệu chưa qua bước này. */
export function normalizeReceiptResult(raw: unknown, options: { categories: readonly string[]; today: string }): ReceiptScanResult {
  const categories = new Set(options.categories);
  const fallbackCategory = categories.has("Khác") ? "Khác" : options.categories[0];
  const category = z.coerce.string().catch("").transform((value) => categories.has(value) ? value : fallbackCategory);
  const parsed = z.object({
    readable: z.boolean().catch(false),
    title: text(200), merchantName: text(200), merchantAddress: text(500), date: text(10), time: text(5),
    total: money, discountAmount: money,
    paymentMethod: z.coerce.string().catch("").transform((value) => (RECEIPT_PAYMENT_METHODS as readonly string[]).includes(value) && value !== "Không rõ" ? value : ""),
    category, orderNumber: text(120), note: text(300),
    items: z.array(z.unknown()).catch([]),
  }).parse(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {});

  const items = parsed.items.slice(0, MAX_ITEMS).flatMap((value): ReceiptScanItem[] => {
    const item = z.object({ name: text(200), quantity: z.coerce.number().catch(1), unitPrice: money, lineTotal: money, category }).safeParse(value);
    if (!item.success || !item.data.name) return [];
    const quantity = Number.isFinite(item.data.quantity) && item.data.quantity > 0 ? Math.round(item.data.quantity * 1000) / 1000 : 1;
    const unitPrice = item.data.unitPrice || (item.data.lineTotal ? Math.round(item.data.lineTotal / quantity) : 0);
    return [{ ...item.data, quantity, unitPrice, lineTotal: item.data.lineTotal || Math.round(unitPrice * quantity) }];
  });

  const itemsTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = parsed.total || Math.max(0, itemsTotal - parsed.discountAmount);
  const date = isRealDate(parsed.date, options.today) ? parsed.date : "";
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(parsed.time) ? parsed.time : "";
  const title = parsed.title || parsed.merchantName || items[0]?.name || "";

  return {
    ...parsed,
    readable: parsed.readable && total > 0,
    title: title.slice(0, 200),
    date, time, total, items,
    note: [parsed.note, parsed.date && !date ? "Ngày trên hóa đơn không hợp lệ, hãy chọn lại." : ""].filter(Boolean).join(" "),
  };
}
