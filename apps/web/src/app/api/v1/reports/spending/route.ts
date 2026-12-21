import { getCurrentContext } from "@/lib/current-context";
import { getSpendingReport } from "@/lib/spending";
import { describeChange, formatMonthLabel, getMonthKey, isMonthKey } from "@/lib/spending-summary";

/** `GET /api/v1/reports/spending?month=YYYY-MM`; không có `month` thì lấy tháng hiện tại theo múi giờ không gian. */
export async function GET(request: Request) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });

  const requested = new URL(request.url).searchParams.get("month");
  if (requested && !isMonthKey(requested)) {
    return Response.json({ message: "Tháng không hợp lệ. Hãy dùng dạng YYYY-MM." }, { status: 400 });
  }
  const currentMonth = getMonthKey(new Date(), context.space.timezone);
  const month = requested ?? currentMonth;
  const report = await getSpendingReport(context.space.id, month, context.space.timezone);
  return Response.json({ data: {
    ...report,
    currency: context.space.defaultCurrency,
    currentMonth,
    monthLabel: formatMonthLabel(month),
    changeLabel: describeChange(report.total, report.previousTotal),
  } });
}
