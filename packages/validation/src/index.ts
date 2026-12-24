import { ASSET_EVENT_TYPES, ASSET_STATUSES, ASSET_TYPES, EXPENSE_STATUSES, RECURRING_INTERVALS } from "@qlts/domain";
import { z } from "zod";

const optionalTrimmedText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => value || undefined);

export const createAssetSchema = z.object({
  expenseItemId: z.uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Tên tài sản là bắt buộc.").max(200),
  type: z.enum(ASSET_TYPES).default("Khác"),
  status: z.enum(ASSET_STATUSES).default("Đang sử dụng"),
  brand: optionalTrimmedText(160),
  model: optionalTrimmedText(160),
  serialNumber: optionalTrimmedText(200),
  purchaseDate: z.iso.date().optional().or(z.literal("")),
  warrantyExpiresAt: z.iso.date().optional().or(z.literal("")),
  purchasePrice: z.number().nonnegative().optional(),
  currency: z.string().trim().length(3).default("VND"),
  purchasePlace: optionalTrimmedText(200),
  purchaseAddress: optionalTrimmedText(500),
  sellerPhone: optionalTrimmedText(30),
  paymentMethod: optionalTrimmedText(100),
  orderNumber: optionalTrimmedText(120),
  location: optionalTrimmedText(200),
  description: optionalTrimmedText(2_000),
});

export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export const updateAssetSchema = createAssetSchema;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;

export const uploadAssetDocumentSchema = z.object({
  documentType: z.string().trim().min(1).max(100),
});

export const assetDeadlineSchema = z.object({
  name: z.string().trim().min(1, "Tên giấy tờ là bắt buộc.").max(100, "Tên giấy tờ dài tối đa 100 ký tự."),
  dueDate: z.iso.date("Ngày hết hạn chưa hợp lệ."),
});

export type AssetDeadlineInput = z.infer<typeof assetDeadlineSchema>;

const eventItemSchema = z.object({
  catalogItemId: z.uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Tên linh kiện hoặc vật tư là bắt buộc.").max(200),
  partNumber: optionalTrimmedText(120),
  quantity: z.number().positive().max(999_999),
  unit: optionalTrimmedText(30),
  unitPrice: z.number().nonnegative().optional(),
  warrantyUntil: z.iso.date().optional().or(z.literal("")),
  notes: optionalTrimmedText(500),
});

export const createAssetEventSchema = z.object({
  type: z.enum(ASSET_EVENT_TYPES),
  occurredAt: z.iso.date(),
  title: z.string().trim().min(1, "Nội dung sự kiện là bắt buộc.").max(200),
  description: optionalTrimmedText(2_000),
  serviceProvider: optionalTrimmedText(200),
  serviceLocation: optionalTrimmedText(500),
  usageValue: z.number().nonnegative().optional(),
  usageUnit: optionalTrimmedText(30),
  laborCost: z.number().nonnegative().optional(),
  otherCost: z.number().nonnegative().optional(),
  currency: z.string().trim().length(3).default("VND"),
  nextMaintenanceDate: z.iso.date().optional().or(z.literal("")),
  items: z.array(eventItemSchema).max(100).default([]),
});

export type CreateAssetEventInput = z.infer<typeof createAssetEventSchema>;
export const updateAssetEventSchema = createAssetEventSchema;

export const catalogItemSchema = z.object({
  name: z.string().trim().min(1, "Tên linh kiện hoặc vật tư là bắt buộc.").max(200),
  category: optionalTrimmedText(120),
  brand: optionalTrimmedText(160),
  partNumber: optionalTrimmedText(120),
  unit: optionalTrimmedText(30),
  description: optionalTrimmedText(1_000),
  isActive: z.boolean().default(true),
});

const expenseItemSchema = z.object({
  id: z.uuid().optional(),
  catalogItemId: z.uuid().optional().or(z.literal("")),
  linkedAssetId: z.uuid().optional().or(z.literal("")),
  linkedAssetEventId: z.uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Tên mặt hàng hoặc dịch vụ là bắt buộc.").max(200),
  category: optionalTrimmedText(120),
  quantity: z.number().positive().max(999_999),
  unit: optionalTrimmedText(30),
  unitPrice: z.number().nonnegative(),
  discountAmount: z.number().nonnegative().default(0),
  notes: optionalTrimmedText(500),
});

export const createExpenseSchema = z.object({
  title: z.string().trim().min(1, "Nội dung khoản chi là bắt buộc.").max(200),
  occurredAt: z.iso.datetime({ offset: true }),
  paidByUserId: z.uuid().optional().or(z.literal("")),
  merchantName: optionalTrimmedText(200),
  merchantAddress: optionalTrimmedText(500),
  merchantPhone: optionalTrimmedText(30),
  paymentMethod: optionalTrimmedText(100),
  orderNumber: optionalTrimmedText(120),
  status: z.enum(EXPENSE_STATUSES).default("Hoàn tất"),
  currency: z.string().trim().length(3).default("VND"),
  discountAmount: z.number().nonnegative().default(0),
  feeAmount: z.number().nonnegative().default(0),
  actualPaidAmount: z.number().nonnegative(),
  notes: optionalTrimmedText(2_000),
  items: z.array(expenseItemSchema).min(1, "Cần ít nhất một mặt hàng hoặc dịch vụ.").max(100),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export const updateExpenseSchema = createExpenseSchema;

export const createSpaceSchema = z.object({
  name: z.string().trim().min(1, "Tên không gian là bắt buộc.").max(160),
  defaultCurrency: z.string().trim().length(3).default("VND"),
  timezone: z.string().trim().min(1).max(100).default("Asia/Bangkok"),
});

export const createSpaceInvitationSchema = z.object({
  email: z.email().trim().toLowerCase(),
  role: z.enum(["manager", "viewer"]).default("viewer"),
});

export const updateSpaceMemberSchema = z.object({
  role: z.enum(["owner", "manager", "viewer"]),
});

const positiveAmountSchema = z.number().positive("Số tiền phải lớn hơn 0.").max(999_999_999_999, "Số tiền quá lớn.");

export const recurringExpenseSchema = z.object({
  title: z.string().trim().min(1, "Nội dung khoản chi là bắt buộc.").max(200),
  amount: positiveAmountSchema,
  category: z.string().trim().min(1, "Hãy chọn nhóm chi.").max(120),
  merchantName: optionalTrimmedText(200),
  paymentMethod: optionalTrimmedText(100),
  paidByUserId: z.uuid().optional().or(z.literal("")),
  intervalMonths: z.number().refine((value) => RECURRING_INTERVALS.some((interval) => interval.months === value), "Chu kỳ chưa hợp lệ."),
  nextDueDate: z.iso.date("Ngày đến kỳ chưa hợp lệ."),
  endDate: z.iso.date("Ngày kết thúc chưa hợp lệ.").optional().or(z.literal("")),
}).refine((value) => !value.endDate || value.endDate >= value.nextDueDate, { message: "Ngày kết thúc phải từ kỳ tới trở đi.", path: ["endDate"] });

export type RecurringExpenseInput = z.infer<typeof recurringExpenseSchema>;

/** `dueDate` là kỳ người dùng đang nhìn thấy, để bấm hai lần không ghi thành hai kỳ. */
export const skipRecurringExpenseSchema = z.object({ dueDate: z.iso.date() });
export const recordRecurringExpenseSchema = skipRecurringExpenseSchema.extend({
  amount: positiveAmountSchema,
  occurredAt: z.iso.datetime({ offset: true }),
});

/** Toàn bộ ngân sách tháng của không gian; `total` là `null` khi không đặt mức chung. */
export const budgetSchema = z.object({
  total: positiveAmountSchema.nullable(),
  categories: z.array(z.object({
    category: z.string().trim().min(1, "Tên nhóm chi là bắt buộc.").max(120),
    amount: positiveAmountSchema,
  })).max(100).refine((items) => new Set(items.map((item) => item.category)).size === items.length, "Mỗi nhóm chi chỉ đặt một mức ngân sách."),
});

export type BudgetInput = z.infer<typeof budgetSchema>;
