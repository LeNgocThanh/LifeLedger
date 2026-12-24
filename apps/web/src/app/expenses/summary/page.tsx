import { ChevronLeft, ChevronRight, Receipt, Target } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BudgetRow } from "@/components/budget-progress";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { StatCard } from "@/components/stat-card";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { getSpendingReport } from "@/lib/spending";
import { describeChange, formatMonthLabel, formatShare, getMonthKey, isMonthKey } from "@/lib/spending-summary";
import { cn } from "@/lib/utils";

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function BarRow({ label, amount, count, max, total, currency, href, isSelected }: {
  label: string; amount: number; count: number; max: number; total: number; currency: string; href?: string; isSelected?: boolean;
}) {
  const percent = formatShare(amount, total);
  const content = (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{label}</span>
        <span className="shrink-0 tabular-nums">{formatCurrency(amount, currency)}</span>
      </div>
      <div aria-hidden="true" className="bg-muted mt-2 h-2 overflow-hidden rounded-[4px]">
        <div className="bg-primary h-full rounded-[4px]" style={{ width: `${max > 0 ? Math.max(2, (amount / max) * 100) : 0}%` }} />
      </div>
      <p className="text-muted-foreground mt-1.5 text-xs">{percent} · {count} khoản</p>
    </>
  );
  const className = cn("block rounded-lg px-3 py-3 outline-none transition-colors", href && "hover:bg-muted/60 focus-visible:bg-muted/60", isSelected && "bg-accent ring-primary/40 ring-1");
  return href
    ? <Link aria-current={isSelected ? "true" : undefined} className={className} href={href} scroll={false} title={`${label}: ${percent} tổng chi`}>{content}</Link>
    : <div className={className}>{content}</div>;
}

function formatCurrency(value: number, currency: string) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

export default async function SpendingSummaryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  const params = await searchParams;
  const currentMonth = getMonthKey(new Date(), context.space.timezone);
  const requestedMonth = firstValue(params.month);
  const month = isMonthKey(requestedMonth) ? requestedMonth : currentMonth;
  const report = await getSpendingReport(context.space.id, month, context.space.timezone);
  const currency = context.space.defaultCurrency;
  const selectedCategory = report.categories.find((group) => group.key === firstValue(params.category))?.key;
  const maxCategory = report.categories[0]?.amount ?? 0;
  const maxPayer = report.payers[0]?.amount ?? 0;
  const dateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: context.space.timezone, day: "2-digit", month: "2-digit" });
  const canManage = canWriteToSpace(context.role);
  const budgetItems = [...(report.budget.total ? [report.budget.total] : []), ...report.budget.categories];
  const monthNavigation = (
    <nav aria-label="Chọn tháng" className="flex items-center gap-1">
      <Link aria-label="Tháng trước" className="secondary-button px-3" href={`/expenses/summary?month=${report.previousMonth}`}><ChevronLeft className="size-4" /></Link>
      <span className="min-w-28 text-center text-sm font-semibold">{formatMonthLabel(month)}</span>
      {report.nextMonth <= currentMonth
        ? <Link aria-label="Tháng sau" className="secondary-button px-3" href={`/expenses/summary?month=${report.nextMonth}`}><ChevronRight className="size-4" /></Link>
        : <span aria-hidden="true" className="secondary-button px-3 opacity-40"><ChevronRight className="size-4" /></span>}
    </nav>
  );

  return (
    <PageContainer>
      <PageHeader
        action={monthNavigation}
        back={{ href: "/expenses", label: "Lịch sử dùng tiền" }}
        description="Chi bao nhiêu, vào việc gì và ai chi, so với tháng trước."
        eyebrow={context.space.name}
        title="Chi tiêu theo tháng"
      />

      <StatCard
        icon={Receipt}
        label={`Tổng chi ${formatMonthLabel(month).toLowerCase()}`}
        note={`${report.count} khoản · ${describeChange(report.total, report.previousTotal)} (${formatCurrency(report.previousTotal, currency)})`}
        tone="highlight"
        value={formatCurrency(report.total, currency)}
      />

      {budgetItems.length > 0 ? (
        <Card className="gap-0 p-3">
          <div className="flex items-center justify-between gap-3 px-3 pt-2 pb-1">
            <h2 className="text-lg font-semibold tracking-tight">Ngân sách</h2>
            {canManage ? <LinkButton href="/expenses/budget" size="sm" variant="outline">Sửa ngân sách</LinkButton> : null}
          </div>
          {month !== currentMonth ? <p className="text-muted-foreground px-3 pb-1 text-sm">So với mức ngân sách đang đặt hiện nay.</p> : null}
          <div className="grid lg:grid-cols-2 lg:gap-x-4">
            {budgetItems.map((item) => <BudgetRow formatAmount={(value) => formatCurrency(value, currency)} item={item} key={item.category ?? ""} />)}
          </div>
        </Card>
      ) : canManage ? (
        <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-muted-foreground text-sm">Đặt mức chi mỗi tháng để biết khi nào sắp vượt.</p>
          <LinkButton href="/expenses/budget" variant="outline"><Target />Đặt ngân sách</LinkButton>
        </Card>
      ) : null}

      <p className="text-right text-sm"><Link className="text-button" href={`/export?period=${month}`}>Xuất Excel, CSV</Link></p>

      {report.count === 0 ? (
        <Card className="text-muted-foreground p-6 text-center">Chưa có khoản chi nào trong {formatMonthLabel(month).toLowerCase()}.</Card>
      ) : (
        <div className={cn("grid items-start gap-4", report.payers.length > 1 && "lg:grid-cols-[3fr_2fr]")}>
          <Card className="gap-0 p-3">
            <h2 className="px-3 pt-2 pb-1 text-lg font-semibold tracking-tight">Theo nhóm chi</h2>
            <p className="text-muted-foreground px-3 pb-2 text-sm">Bấm một nhóm để xem các khoản trong nhóm.</p>
            {report.categories.map((group) => (
              <div key={group.key}>
                <BarRow
                  amount={group.amount}
                  count={group.count}
                  currency={currency}
                  href={group.key === selectedCategory ? `/expenses/summary?month=${month}` : `/expenses/summary?month=${month}&category=${encodeURIComponent(group.key)}`}
                  isSelected={group.key === selectedCategory}
                  label={group.key}
                  max={maxCategory}
                  total={report.total}
                />
                {group.key === selectedCategory ? (
                  <ul className="mx-3 mb-2 divide-y border-l-2 border-primary/30 pl-3">
                    {report.entries.filter((entry) => entry.category === group.key).map((entry, index) => (
                      <li key={`${entry.id}-${index}`}>
                        <Link className="hover:text-primary flex items-baseline justify-between gap-3 py-2 text-sm" href={`/expenses/${entry.id}/edit`}>
                          <span className="min-w-0 truncate"><span className="text-muted-foreground tabular-nums">{dateFormatter.format(new Date(entry.occurredAt))}</span> · {entry.title}</span>
                          <span className="shrink-0 tabular-nums">{formatCurrency(entry.amount, currency)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </Card>

          {report.payers.length > 1 ? (
            <Card className="gap-0 p-3">
              <h2 className="px-3 pt-2 pb-2 text-lg font-semibold tracking-tight">Theo người chi</h2>
              {report.payers.map((payer) => (
                <BarRow amount={payer.amount} count={payer.count} currency={currency} key={payer.key} label={payer.name} max={maxPayer} total={report.total} />
              ))}
            </Card>
          ) : null}
        </div>
      )}
    </PageContainer>
  );
}
