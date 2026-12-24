export type AssetSummary = {
  id: string;
  name: string;
  type: string;
  status: string;
  location?: string;
  purchasePrice?: number;
  updatedAt: string;
};

export type AssetEventItem = {
  id: string;
  catalogItemId: string | null;
  name: string;
  partNumber: string | null;
  quantity: string;
  unit: string | null;
  unitPrice: string | null;
  warrantyUntil: string | null;
  notes: string | null;
};

export type AssetEvent = {
  id: string;
  type: string;
  occurredAt: string;
  title: string;
  description: string | null;
  serviceProvider: string | null;
  serviceLocation: string | null;
  usageValue: string | null;
  usageUnit: string | null;
  laborCost: string | null;
  otherCost: string | null;
  currency: string;
  nextMaintenanceDate: string | null;
  items: AssetEventItem[];
};

export type AssetDeadline = { id: string; name: string; dueDate: string };

export type AssetDetail = {
  id: string;
  canManage: boolean;
  name: string;
  type: string;
  status: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;
  warrantyExpiresAt: string | null;
  purchasePrice: string | null;
  currency: string;
  purchasePlace: string | null;
  purchaseAddress: string | null;
  sellerPhone: string | null;
  paymentMethod: string | null;
  orderNumber: string | null;
  location: string | null;
  description: string | null;
  documents: Array<{
    id: string;
    documentType: string;
    fileName: string;
    bytes: number;
  }>;
  deadlines: AssetDeadline[];
  events: AssetEvent[];
};

export type CatalogItem = {
  id: string;
  name: string;
  category: string | null;
  brand: string | null;
  partNumber: string | null;
  unit: string | null;
};

export type ExpenseItem = {
  id: string;
  catalogItemId: string | null;
  linkedAssetId: string | null;
  name: string;
  category: string | null;
  quantity: string;
  unit: string | null;
  unitPrice: string;
  discountAmount: string;
  lineTotal: string;
  allocatedAmount: string;
  notes: string | null;
};

export type ExpenseTransaction = {
  id: string;
  title: string;
  paidByUserId: string;
  occurredAt: string;
  merchantName: string | null;
  merchantAddress: string | null;
  merchantPhone: string | null;
  paymentMethod: string | null;
  orderNumber: string | null;
  statusLabel: string;
  currency: string;
  discountAmount: string;
  feeAmount: string;
  expectedTotal: string;
  actualPaidAmount: string;
  notes: string | null;
  items: ExpenseItem[];
};

/** Một hạn bảo hành, bảo dưỡng hoặc giấy tờ, từ `GET /api/v1/reminders`. */
export type Reminder = {
  assetId: string;
  assetName: string;
  kind: "warranty" | "maintenance" | "document";
  dueDate: string;
  daysLeft: number;
  note?: string;
  deadlineId?: string;
  label: string;
  isDueSoon: boolean;
};

/** Một khoản chi định kỳ, từ `GET /api/v1/recurring-expenses`. */
export type RecurringExpense = {
  id: string;
  title: string;
  category: string;
  amount: number;
  merchantName: string | null;
  paymentMethod: string | null;
  paidByUserId: string;
  intervalMonths: number;
  nextDueDate: string;
  endDate: string | null;
  daysLeft: number;
  isFinished: boolean;
  isDue: boolean;
  label: string;
};

export type SpendingGroup = { key: string; amount: number; count: number };

export type Budgets = { total: number | null; categories: Array<{ category: string; amount: number }> };

/** `category` là `null` với ngân sách chung; `remaining` âm là đã vượt. */
export type BudgetProgress = {
  category: string | null;
  amount: number;
  spent: number;
  remaining: number;
  percent: number;
  level: "ok" | "near" | "over";
};

/** Báo cáo chi tiêu một tháng, từ `GET /api/v1/reports/spending`. */
export type SpendingReport = {
  month: string;
  previousMonth: string;
  nextMonth: string;
  currentMonth: string;
  monthLabel: string;
  changeLabel: string;
  currency: string;
  total: number;
  previousTotal: number;
  count: number;
  categories: SpendingGroup[];
  /** Không có khi máy chủ chưa cập nhật. */
  budget?: { total: BudgetProgress | null; categories: BudgetProgress[] };
  payers: Array<SpendingGroup & { name: string }>;
  entries: Array<{ id: string; title: string; occurredAt: string; category: string; amount: number }>;
};

export type SpaceMember = {
  userId: string;
  displayName: string;
};

export type SpaceSummary = {
  id: string;
  name: string;
  type: "personal" | "family";
  role: "owner" | "manager" | "viewer";
};
