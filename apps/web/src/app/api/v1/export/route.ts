import { EXPORT_TABLES, isExportPeriod } from "@qlts/domain";

import { getCurrentContext } from "@/lib/current-context";
import { getExportTables } from "@/lib/export-data";
import { toCsv, toXlsx } from "@/lib/export-file";
import { toDateInputValue } from "@/lib/space-time";

const FILE_NAMES = { expenses: "khoan-chi", assets: "tai-san", events: "lich-su-tai-san", deadlines: "han-giay-to" };

/**
 * `GET /api/v1/export?format=xlsx&period=all|YYYY|YYYY-MM` trả một file Excel có mọi bảng.
 * `GET /api/v1/export?format=csv&table=expenses|assets|events|deadlines&period=...` trả một bảng.
 * Ai xem được không gian thì xuất được, vì đây là dữ liệu họ đã đọc được trong app.
 */
export async function GET(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });

  const searchParams = new URL(request.url).searchParams;
  const format = searchParams.get("format") ?? "xlsx";
  const period = searchParams.get("period") ?? "all";
  if (format !== "xlsx" && format !== "csv") return Response.json({ message: "Chỉ xuất được Excel (xlsx) hoặc CSV." }, { status: 400 });
  if (!isExportPeriod(period)) return Response.json({ message: "Khoảng thời gian không hợp lệ." }, { status: 400 });
  const table = EXPORT_TABLES.find((item) => item.key === searchParams.get("table"));
  if (format === "csv" && !table) return Response.json({ message: "Hãy chọn bảng cần xuất CSV." }, { status: 400 });

  const scope = { spaceId: context.space.id, timeZone: context.space.timezone, period };
  const tables = await getExportTables(format === "csv" && table ? [table.key] : EXPORT_TABLES.map((item) => item.key), scope);
  const hasPeriod = format === "xlsx" || table?.key === "expenses" || table?.key === "events";
  const suffix = period !== "all" && hasPeriod ? period : `den-${toDateInputValue(new Date(), context.space.timezone)}`;
  const fileName = `${format === "csv" && table ? FILE_NAMES[table.key] : "gia-san"}-${suffix}.${format}`;

  return new Response(format === "csv" ? toCsv(tables[0]) : toXlsx(tables), {
    headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
