import { EXPORT_TABLES, listExportPeriods } from "@qlts/domain";
import { Download } from "lucide-react";
import { redirect } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentContext } from "@/lib/current-context";
import { getMonthKey } from "@/lib/spending-summary";

const selectClassName = "border-input bg-background h-10 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export default async function ExportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  const { period } = await searchParams;
  const requested = Array.isArray(period) ? period[0] : period;
  const periods = listExportPeriods(getMonthKey(new Date(), context.space.timezone), requested);
  const selected = periods.find((item) => item.value === requested)?.value ?? "all";
  const periodField = (
    <label className="grid gap-1.5 text-sm font-medium">
      Thời gian
      <select className={selectClassName} defaultValue={selected} name="period">
        {periods.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>
  );

  return (
    <PageContainer>
      <PageHeader
        back={{ href: "/expenses", label: "Lịch sử dùng tiền" }}
        title="Xuất dữ liệu"
        eyebrow={context.space.name}
        description="Tải dữ liệu của không gian này về máy. Không gồm mục trong thùng rác và tệp ảnh, giấy tờ đính kèm."
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <form action="/api/v1/export" className="grid gap-4" method="get">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Excel</h2>
              <p className="text-muted-foreground text-sm">Một file có đủ: {EXPORT_TABLES.map((table) => table.label.toLowerCase()).join(", ")}. Mỗi phần một trang.</p>
            </div>
            <input name="format" type="hidden" value="xlsx" />
            {periodField}
            <Button className="justify-self-start" type="submit"><Download />Tải Excel</Button>
          </form>
        </Card>
        <Card className="p-4">
          <form action="/api/v1/export" className="grid gap-4" method="get">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">CSV</h2>
              <p className="text-muted-foreground text-sm">Một bảng mỗi lần, dùng để nhập vào phần mềm khác. Muốn mở xem ngay thì chọn Excel.</p>
            </div>
            <input name="format" type="hidden" value="csv" />
            <label className="grid gap-1.5 text-sm font-medium">
              Bảng
              <select className={selectClassName} name="table">
                {EXPORT_TABLES.map((table) => <option key={table.key} value={table.key}>{table.label}</option>)}
              </select>
            </label>
            {periodField}
            <Button className="justify-self-start" type="submit" variant="outline"><Download />Tải CSV</Button>
          </form>
        </Card>
      </div>
      <p className="text-muted-foreground text-sm">Thời gian áp dụng cho khoản chi và lịch sử tài sản. Tài sản và hạn giấy tờ luôn xuất đầy đủ.</p>
    </PageContainer>
  );
}
