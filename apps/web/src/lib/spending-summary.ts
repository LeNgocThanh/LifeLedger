/** Tổng hợp chi tiêu theo tháng. Không đọc cơ sở dữ liệu để kiểm thử được. */

export type SpendingExpense = {
  id: string;
  title: string;
  occurredAt: Date;
  status: string;
  paidByUserId: string;
  items: Array<{ category: string | null; allocatedAmount: string }>;
};

export type SpendingEntry = { id: string; title: string; occurredAt: string; category: string; amount: number };
export type SpendingGroup = { key: string; amount: number; count: number };

export type SpendingSummary = {
  month: string;
  previousMonth: string;
  nextMonth: string;
  total: number;
  previousTotal: number;
  count: number;
  categories: SpendingGroup[];
  payers: SpendingGroup[];
  entries: SpendingEntry[];
};

/** Giao dịch đã hoàn tiền toàn bộ hoặc đã hủy không tính là đã chi. */
export const EXCLUDED_SPENDING_STATUSES = ["refunded", "canceled"];

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthKey(value: string | undefined | null): value is string {
  return Boolean(value && MONTH_PATTERN.test(value));
}

/** Tháng (YYYY-MM) của một thời điểm theo múi giờ của không gian. */
export function getMonthKey(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" }).format(date).slice(0, 7);
}

export function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Khoảng thời gian đủ rộng để chứa tháng trước và tháng này ở mọi múi giờ; lọc chính xác làm sau bằng `getMonthKey`. */
export function getSpendingQueryRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const day = 86_400_000;
  return {
    from: new Date(Date.UTC(year, monthNumber - 2, 1) - day),
    to: new Date(Date.UTC(year, monthNumber, 1) + day),
  };
}

export function formatMonthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return `Tháng ${monthNumber}/${year}`;
}

function sortGroups(groups: Map<string, SpendingGroup>) {
  return [...groups.values()].filter((group) => group.amount > 0).sort((left, right) => right.amount - left.amount || left.key.localeCompare(right.key, "vi"));
}

function addToGroup(groups: Map<string, SpendingGroup>, key: string, amount: number, countIt: boolean) {
  const group = groups.get(key) ?? { key, amount: 0, count: 0 };
  group.amount += amount;
  if (countIt) group.count += 1;
  groups.set(key, group);
}

/** Số tiền tính theo phần đã phân bổ cho từng mục, nên một hóa đơn nhiều nhóm được chia đúng phần cho mỗi nhóm. */
export function summarizeSpending(expenses: SpendingExpense[], month: string, timeZone: string): SpendingSummary {
  const previousMonth = shiftMonth(month, -1);
  const categories = new Map<string, SpendingGroup>();
  const payers = new Map<string, SpendingGroup>();
  const entries: SpendingEntry[] = [];
  let total = 0;
  let previousTotal = 0;
  let count = 0;

  for (const expense of expenses) {
    if (EXCLUDED_SPENDING_STATUSES.includes(expense.status)) continue;
    const expenseMonth = getMonthKey(expense.occurredAt, timeZone);
    const amount = expense.items.reduce((sum, item) => sum + Number(item.allocatedAmount), 0);
    if (expenseMonth === previousMonth) previousTotal += amount;
    if (expenseMonth !== month) continue;

    total += amount;
    count += 1;
    addToGroup(payers, expense.paidByUserId, amount, true);
    const amountByCategory = new Map<string, number>();
    for (const item of expense.items) {
      const category = item.category || "Khác";
      amountByCategory.set(category, (amountByCategory.get(category) ?? 0) + Number(item.allocatedAmount));
    }
    for (const [category, categoryAmount] of amountByCategory) {
      addToGroup(categories, category, categoryAmount, true);
      entries.push({ id: expense.id, title: expense.title, occurredAt: expense.occurredAt.toISOString(), category, amount: categoryAmount });
    }
  }

  const round = (value: number) => Math.round(value * 100) / 100;
  const roundGroups = (groups: SpendingGroup[]) => groups.map((group) => ({ ...group, amount: round(group.amount) }));
  return {
    month,
    previousMonth,
    nextMonth: shiftMonth(month, 1),
    total: round(total),
    previousTotal: round(previousTotal),
    count,
    categories: roundGroups(sortGroups(categories)),
    payers: roundGroups(sortGroups(payers)),
    entries: entries.sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)).map((entry) => ({ ...entry, amount: round(entry.amount) })),
  };
}

/** Phần trăm trong tổng chi; phần nhỏ khác 0 ghi "<1%" thay vì "0%". */
export function formatShare(amount: number, total: number) {
  if (total <= 0 || amount <= 0) return "0%";
  const percent = Math.round((amount / total) * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
}

/** Câu so sánh với tháng trước, ví dụ "Ít hơn tháng trước 12%". */
export function describeChange(total: number, previousTotal: number) {
  if (previousTotal <= 0) return total > 0 ? "Tháng trước chưa có khoản chi" : "Chưa có khoản chi";
  const percent = Math.round(((total - previousTotal) / previousTotal) * 100);
  if (percent === 0) return "Bằng tháng trước";
  return percent > 0 ? `Nhiều hơn tháng trước ${percent}%` : `Ít hơn tháng trước ${Math.abs(percent)}%`;
}
