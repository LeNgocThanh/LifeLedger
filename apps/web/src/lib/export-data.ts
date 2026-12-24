import "server-only";

import { EXPORT_TABLES, type ExportTableKey } from "@qlts/domain";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assetDeadlines, assetEventItems, assetEvents, assets, assetSpaces } from "@/db/schema";
import { statusLabelByDatabase } from "@/lib/assets";
import { listExpensesForSpace } from "@/lib/expenses";
import type { ExportColumn, ExportTable } from "@/lib/export-file";
import { toDateInputValue } from "@/lib/space-time";
import { listSpaceMembers } from "@/lib/spaces";
import { EXCLUDED_SPENDING_STATUSES } from "@/lib/spending-summary";

type ExportScope = { spaceId: string; timeZone: string; period: string };

const text = (header: string, width?: number): ExportColumn => ({ header, type: "text", width });
const number = (header: string, width = 12): ExportColumn => ({ header, type: "number", width });
const money = (header: string, width = 16): ExportColumn => ({ header, type: "money", width });
const date = (header: string, width = 14): ExportColumn => ({ header, type: "date", width });
const toNumber = (value: string | null) => value === null ? null : Number(value);
const round = (value: number) => Math.round(value * 100) / 100;

/** `period` là `all`, YYYY hoặc YYYY-MM nên chỉ cần so phần đầu của ngày YYYY-MM-DD. */
const isInPeriod = (day: string, period: string) => period === "all" || day.startsWith(period);

function listSpaceAssets(spaceId: string) {
  return getDatabase().select({ asset: assets }).from(assets)
    .innerJoin(assetSpaces, eq(assetSpaces.assetId, assets.id))
    .where(and(eq(assetSpaces.spaceId, spaceId), isNull(assets.deletedAt)))
    .orderBy(asc(assets.name), asc(assets.id))
    .then((rows) => rows.map((row) => row.asset));
}

/** Mỗi mặt hàng một dòng, để cộng theo nhóm chi ra đúng số trong báo cáo tháng. */
async function buildExpenses({ spaceId, timeZone, period }: ExportScope) {
  const [expenses, members, spaceAssets] = await Promise.all([listExpensesForSpace(spaceId), listSpaceMembers(spaceId), listSpaceAssets(spaceId)]);
  const memberNames = new Map(members.map((member) => [member.userId, member.displayName]));
  const assetNames = new Map(spaceAssets.map((asset) => [asset.id, asset.name]));
  return {
    columns: [
      date("Ngày"), text("Khoản chi", 30), text("Mặt hàng", 30), text("Nhóm chi", 20), number("Số lượng"), text("Đơn vị", 10), money("Đơn giá"), money("Thành tiền"),
      money("Thực trả"), money("Tính vào chi tiêu", 18), text("Tiền tệ", 9), text("Trạng thái", 18), text("Người chi", 20), text("Nơi mua", 24),
      text("Thanh toán", 14), text("Mã đơn", 16), text("Tài sản liên quan", 24), text("Ghi chú", 36),
    ],
    rows: expenses.flatMap((expense) => {
      const day = toDateInputValue(expense.occurredAt, timeZone);
      if (!isInPeriod(day, period)) return [];
      const isExcluded = EXCLUDED_SPENDING_STATUSES.includes(expense.status);
      return expense.items.map((item) => [
        day, expense.title, item.name, item.category || "Khác", Number(item.quantity), item.unit, Number(item.unitPrice), Number(item.lineTotal),
        Number(item.allocatedAmount), isExcluded ? 0 : Number(item.allocatedAmount), expense.currency, expense.statusLabel, memberNames.get(expense.paidByUserId) ?? "Thành viên đã rời", expense.merchantName,
        expense.paymentMethod, expense.orderNumber, item.linkedAssetId ? assetNames.get(item.linkedAssetId) ?? null : null, [item.notes, expense.notes].filter(Boolean).join(" · ") || null,
      ]);
    }),
  };
}

async function buildAssets({ spaceId }: ExportScope) {
  return {
    columns: [
      text("Tên tài sản", 30), text("Loại", 16), text("Trạng thái", 16), text("Hãng", 16), text("Mẫu", 18), text("Số serial", 22), text("Vị trí", 20), date("Ngày mua"), money("Giá mua"),
      text("Tiền tệ", 9), date("Hết bảo hành"), text("Nơi mua", 24), text("Địa chỉ mua", 30), text("Điện thoại người bán", 20), text("Thanh toán", 14), text("Mã đơn", 16), text("Mô tả", 36),
    ],
    rows: (await listSpaceAssets(spaceId)).map((asset) => [
      asset.name, asset.type, statusLabelByDatabase[asset.status], asset.brand, asset.model, asset.serialNumber, asset.location, asset.purchaseDate, toNumber(asset.purchasePrice),
      asset.currency, asset.warrantyExpiresAt, asset.purchasePlace, asset.purchaseAddress, asset.sellerPhone, asset.paymentMethod, asset.orderNumber, asset.description,
    ]),
  };
}

async function buildEvents({ spaceId, period }: ExportScope) {
  const spaceAssets = await listSpaceAssets(spaceId);
  const names = new Map(spaceAssets.map((asset) => [asset.id, asset.name]));
  const events = spaceAssets.length === 0 ? [] : (await getDatabase().select().from(assetEvents)
    .where(inArray(assetEvents.assetId, [...names.keys()]))
    .orderBy(desc(assetEvents.occurredAt), desc(assetEvents.createdAt))).filter((event) => isInPeriod(event.occurredAt, period));
  const items = events.length === 0 ? [] : await getDatabase().select().from(assetEventItems).where(inArray(assetEventItems.eventId, events.map((event) => event.id)));
  const itemsByEvent = Map.groupBy(items, (item) => item.eventId);
  return {
    columns: [
      date("Ngày"), text("Tài sản", 28), text("Loại", 28), text("Nội dung", 30), text("Đơn vị thực hiện", 24), text("Địa điểm", 28), number("Chỉ số"), text("Đơn vị đo", 10),
      text("Linh kiện, vật tư", 40), money("Tiền linh kiện"), money("Tiền công"), money("Chi phí khác"), money("Tổng chi phí"), text("Tiền tệ", 9), date("Bảo trì tiếp theo", 17), text("Ghi chú", 36),
    ],
    rows: events.map((event) => {
      const eventItems = itemsByEvent.get(event.id) ?? [];
      const itemCost = round(eventItems.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice ?? 0), 0));
      return [
        event.occurredAt, names.get(event.assetId) ?? null, event.type, event.title, event.serviceProvider, event.serviceLocation, toNumber(event.usageValue), event.usageUnit,
        eventItems.map((item) => `${item.name}${item.partNumber ? ` (${item.partNumber})` : ""} x ${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""}`).join("; ") || null,
        itemCost, Number(event.laborCost ?? 0), Number(event.otherCost ?? 0), round(itemCost + Number(event.laborCost ?? 0) + Number(event.otherCost ?? 0)), event.currency, event.nextMaintenanceDate, event.description,
      ];
    }),
  };
}

async function buildDeadlines({ spaceId }: ExportScope) {
  const rows = await getDatabase()
    .select({ dueDate: assetDeadlines.dueDate, name: assetDeadlines.name, assetName: assets.name })
    .from(assetDeadlines)
    .innerJoin(assets, eq(assets.id, assetDeadlines.assetId))
    .innerJoin(assetSpaces, eq(assetSpaces.assetId, assets.id))
    .where(and(eq(assetSpaces.spaceId, spaceId), isNull(assets.deletedAt)))
    .orderBy(asc(assetDeadlines.dueDate), asc(assetDeadlines.name));
  return {
    columns: [date("Ngày hết hạn"), text("Giấy tờ", 26), text("Tài sản", 30)],
    rows: rows.map((row) => [row.dueDate, row.name, row.assetName]),
  };
}

const builders: Record<ExportTableKey, (scope: ExportScope) => Promise<Omit<ExportTable, "name">>> = {
  expenses: buildExpenses,
  assets: buildAssets,
  events: buildEvents,
  deadlines: buildDeadlines,
};

/** Dữ liệu ngoài thùng rác của một không gian. `period` chỉ áp dụng cho khoản chi và lịch sử tài sản. */
export async function getExportTables(keys: readonly ExportTableKey[], scope: ExportScope): Promise<ExportTable[]> {
  return Promise.all(keys.map(async (key) => ({
    name: EXPORT_TABLES.find((table) => table.key === key)?.label ?? key,
    ...await builders[key](scope),
  })));
}
