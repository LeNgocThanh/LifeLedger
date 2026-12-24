import { CalendarSync, ChartNoAxesColumn, Download, Plus, Receipt, X } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-layout";
import { StatCard } from "@/components/stat-card";
import { MoveToTrashButton } from "@/components/trash-actions";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { listTrashedAssetIds } from "@/lib/asset-trash";
import { getCurrentContext } from "@/lib/current-context";
import { listExpensesForSpace } from "@/lib/expenses";

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatCurrency(value: string, currency: string) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value));
}

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  const params = await searchParams;
  // Địa chỉ cũ của thùng rác, giữ lại cho liên kết đã lưu.
  if (firstValue(params.trash) === "true") redirect("/trash");
  const query = firstValue(params.q)?.trim() ?? "";
  const transactions = await listExpensesForSpace(context.space.id, { query: query || undefined });
  const trashedAssetIds = await listTrashedAssetIds(
    transactions.flatMap((transaction) => transaction.items.flatMap((item) => item.linkedAssetId ? [item.linkedAssetId] : [])),
  );
  const total = transactions.filter((transaction) => !["refunded", "canceled"].includes(transaction.status)).reduce((sum, transaction) => sum + Number(transaction.actualPaidAmount), 0);

  return (
    <PageContainer>
      <PageHeader
        title="Lịch sử dùng tiền"
        eyebrow={context.space.name}
        description="Theo dõi mình đã chi gì, khi nào và ở đâu theo dòng thời gian."
        action={(
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <LinkButton href="/expenses/recurring" variant="outline" className="flex-1 sm:flex-none">
              <CalendarSync />
              Định kỳ
            </LinkButton>
            <LinkButton href="/expenses/summary" variant="outline" className="flex-1 sm:flex-none">
              <ChartNoAxesColumn />
              Báo cáo tháng
            </LinkButton>
            {context.role !== "viewer" ? (
              <LinkButton href="/expenses/new" className="flex-1 sm:flex-none">
                <Plus />
                Ghi khoản chi
              </LinkButton>
            ) : null}
          </div>
        )}
      />

      <StatCard
        label="Tổng thực trả trong kết quả"
        value={formatCurrency(String(total), context.space.defaultCurrency)}
        note="Không tính giao dịch đã hoàn tiền hoặc đã hủy"
        icon={Receipt}
        tone="highlight"
      />

      <Card className="p-4">
        <form className="flex flex-col gap-4 sm:flex-row sm:items-end" method="get">
          <div className="min-w-0 flex-1 space-y-2">
            <Label htmlFor="q">Tìm kiếm</Label>
            <Input defaultValue={query} id="q" name="q" placeholder="Nội dung, nơi mua, mặt hàng hoặc ghi chú" />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" variant="outline">
              Áp dụng
            </Button>
            {query ? (
              <LinkButton href="/expenses" variant="ghost">
                <X />
                Xóa lọc
              </LinkButton>
            ) : null}
          </div>
        </form>
      </Card>

      <div className="flex items-center justify-between text-sm"><strong>{transactions.length} khoản chi</strong><span className="flex gap-4"><Link className="text-button inline-flex items-center gap-1" href="/export"><Download aria-hidden="true" className="size-4" />Xuất Excel, CSV</Link><Link className="text-button" href="/trash">Mở thùng rác</Link></span></div>

      <section className="space-y-3">
        {transactions.map((transaction) => (
          <article className="rounded-xl border bg-card p-4 shadow-xs" key={transaction.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div><time className="text-muted-foreground text-xs">{transaction.occurredAt.toLocaleString("vi-VN", { timeZone: context.space.timezone })}</time><h2 className="text-base font-semibold">{transaction.title}</h2><p className="text-muted-foreground text-sm">{transaction.merchantName || "Không ghi nơi mua"} · {transaction.statusLabel}</p></div>
              <div className="sm:text-right"><strong className="block text-base font-semibold tabular-nums">{formatCurrency(transaction.actualPaidAmount, transaction.currency)}</strong>{Number(transaction.expectedTotal) !== Number(transaction.actualPaidAmount) ? <small className="field-warning">Dự kiến {formatCurrency(transaction.expectedTotal, transaction.currency)}</small> : null}</div>
            </div>
            <details className="mt-3 border-t pt-3"><summary className="cursor-pointer text-sm font-medium">{transaction.items.length} mặt hàng hoặc dịch vụ</summary><ul className="mt-2 space-y-2">{transaction.items.map((item) => <li className="flex flex-wrap items-center justify-between gap-3 text-sm" key={item.id}><span>{item.name} · {Number(item.quantity)} {item.unit}</span><span className="flex items-center gap-3"><span className="text-right"><strong className="block">{formatCurrency(item.lineTotal, transaction.currency)}</strong>{Number(item.allocatedAmount) !== Number(item.lineTotal) ? <small className="text-muted-foreground">Phân bổ thực trả: {formatCurrency(item.allocatedAmount, transaction.currency)}</small> : null}</span>{item.linkedAssetId && trashedAssetIds.has(item.linkedAssetId) ? <small className="text-muted-foreground">Tài sản trong thùng rác</small> : item.linkedAssetId ? <Link className="text-button" href={`/assets/${item.linkedAssetId}`}>Xem tài sản</Link> : context.role !== "viewer" ? <Link className="text-button" href={`/assets/new?expenseItemId=${item.id}`}>Tạo tài sản</Link> : null}</span></li>)}</ul>{transaction.notes ? <p className="text-muted-foreground mt-3 text-sm">{transaction.notes}</p> : null}</details>
            {context.role !== "viewer" ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link className="text-button" href={`/expenses/${transaction.id}/edit`}>Sửa</Link>
                <MoveToTrashButton confirmation="Chuyển khoản chi này vào thùng rác trong 7 ngày?" url={`/api/v1/expenses/${transaction.id}`} />
              </div>
            ) : null}
          </article>
        ))}
        {transactions.length === 0 ? <div className="dashboard-empty rounded-xl border border-dashed bg-card p-10 text-center"><p>{query ? "Không tìm thấy khoản chi phù hợp." : "Chưa có khoản chi nào."}</p>{context.role !== "viewer" ? <Link href="/expenses/new">Ghi khoản chi đầu tiên</Link> : null}</div> : null}
      </section>
    </PageContainer>
  );
}
