import { ArrowRight, BellRing, Boxes, CalendarDays, CalendarSync, ChevronRight, FileClock, Package, Plus, Receipt, ShieldCheck, Target, Wallet, Wrench } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AssetStatusBadge } from "@/components/asset-status-badge";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { StatCard } from "@/components/stat-card";
import { LinkButton } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listAssetsForSpace } from "@/lib/assets";
import { buildBudgetProgress, getBudgetWarnings } from "@/lib/budget-policy";
import { getBudgets } from "@/lib/budgets";
import { getCurrentContext } from "@/lib/current-context";
import { listExpensesForSpace } from "@/lib/expenses";
import { listRecurringExpenses } from "@/lib/recurring";
import { listRemindersForSpace } from "@/lib/reminders";
import { describeChange, getMonthKey, summarizeSpending } from "@/lib/spending-summary";

function formatCurrency(value: number, currency = "VND") {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function getDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

function calendarValue(parts: { year: number; month: number; day: number }) {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function SectionHeading({ title, href, action }: { title: string; href: string; action: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <Link
        href={href}
        className="text-primary inline-flex shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
      >
        {action}
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}

export default async function Home() {
  const context = await getCurrentContext();

  if (!context) {
    redirect("/login");
  }

  const personalSpace = context.space;
  const canWrite = context.role !== "viewer";
  const [assets, expenses, reminders, recurring, budgets] = await Promise.all([
    listAssetsForSpace(personalSpace.id),
    listExpensesForSpace(personalSpace.id),
    listRemindersForSpace(personalSpace.id, personalSpace.timezone),
    listRecurringExpenses(personalSpace.id, personalSpace.timezone),
    getBudgets(personalSpace.id),
  ]);
  const dueSoon = reminders.items.filter((reminder) => reminder.isDueSoon);
  const dueRecurring = recurring.filter((item) => item.isDue);
  const totalValue = assets.reduce(
    (total, asset) => total + (asset.purchasePrice ?? 0),
    0,
  );
  const eligibleExpenses = expenses.filter((expense) => !["refunded", "canceled"].includes(expense.status));
  const totalSpent = eligibleExpenses.reduce((total, expense) => total + Number(expense.actualPaidAmount), 0);
  const now = new Date();
  const thisMonth = summarizeSpending(expenses, getMonthKey(now, personalSpace.timezone), personalSpace.timezone);
  const budget = buildBudgetProgress(budgets, thisMonth);
  const budgetWarnings = getBudgetWarnings(budget);
  const currentDate = getDateParts(now, personalSpace.timezone);
  const currentCalendarValue = calendarValue(currentDate);
  const currentDay = new Date(currentCalendarValue).getUTCDay();
  const currentWeekStart = currentCalendarValue - ((currentDay + 6) % 7) * 86_400_000;
  const currentWeekEnd = currentWeekStart + 7 * 86_400_000;
  const currentQuarter = Math.floor((currentDate.month - 1) / 3) + 1;

  function assetPurchaseSpending(predicate: (parts: ReturnType<typeof getDateParts>) => boolean) {
    return eligibleExpenses.reduce((total, expense) => {
      const parts = getDateParts(expense.occurredAt, personalSpace.timezone);
      if (!predicate(parts)) return total;
      return total + expense.items.reduce(
        (itemTotal, item) => itemTotal + (item.linkedAssetId ? Number(item.allocatedAmount) : 0),
        0,
      );
    }, 0);
  }

  const assetSpending = {
    all: assetPurchaseSpending(() => true),
    week: assetPurchaseSpending((parts) => {
      const value = calendarValue(parts);
      return value >= currentWeekStart && value < currentWeekEnd;
    }),
    month: assetPurchaseSpending((parts) => parts.year === currentDate.year && parts.month === currentDate.month),
    quarter: assetPurchaseSpending((parts) => parts.year === currentDate.year && Math.floor((parts.month - 1) / 3) + 1 === currentQuarter),
    year: assetPurchaseSpending((parts) => parts.year === currentDate.year),
  };
  const dateLabel = new Intl.DateTimeFormat("vi-VN", {
    timeZone: personalSpace.timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const maintenanceCount = assets.filter((asset) => asset.status.includes("bảo trì")).length;
  const pricedCount = assets.filter((asset) => asset.purchasePrice !== undefined).length;
  const typeCount = new Set(assets.map((asset) => asset.type)).size;

  const periodCards = [
    { label: "Tuần hiện tại", value: assetSpending.week },
    { label: "Tháng hiện tại", value: assetSpending.month },
    { label: `Quý ${currentQuarter}`, value: assetSpending.quarter },
    { label: `Năm ${currentDate.year}`, value: assetSpending.year },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Tổng quan"
        eyebrow={dateLabel}
        action={canWrite ? (
          <LinkButton href="/assets/new" className="w-full sm:w-auto">
            <Plus />
            Thêm tài sản
          </LinkButton>
        ) : null}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          label="Giá trị tài sản theo giá mua"
          value={formatCurrency(totalValue, personalSpace.defaultCurrency)}
          note={`${pricedCount} tài sản có thông tin giá`}
          icon={Wallet}
          tone="highlight"
        />
        <StatCard label="Tổng tài sản" value={assets.length} note={`Thuộc ${typeCount} nhóm tài sản`} icon={Boxes} />
        <StatCard
          label="Cần chú ý"
          value={maintenanceCount}
          note="Đang bảo trì hoặc sửa chữa"
          icon={Wrench}
          tone={maintenanceCount > 0 ? "warning" : "default"}
        />
      </div>

      {dueSoon.length + dueRecurring.length > 0 ? (
        <section className="space-y-4 pt-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <BellRing aria-hidden="true" className="text-primary size-5" />
            Sắp đến hạn
          </h2>
          <Card className="py-0">
            <CardContent className="p-0">
              <ul className="divide-y">
                {dueRecurring.map((item) => (
                  <li key={item.id}>
                    <Link className="hover:bg-muted/50 focus-visible:bg-muted/50 flex items-center gap-3 p-4 outline-none transition-colors sm:gap-4" href="/expenses/recurring">
                      <span aria-hidden="true" className={item.daysLeft < 0 ? "flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700" : "bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg"}>
                        <CalendarSync className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <strong className="block truncate font-medium">{item.title}</strong>
                        <span className="text-muted-foreground block truncate text-sm">Khoản chi định kỳ · {formatCurrency(item.amount)}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <strong className={item.daysLeft < 0 ? "block text-sm font-medium text-amber-700" : "block text-sm font-medium"}>{item.label}</strong>
                        <span className="text-muted-foreground text-xs tabular-nums">{new Date(`${item.nextDueDate}T00:00:00`).toLocaleDateString("vi-VN")}</span>
                      </div>
                    </Link>
                  </li>
                ))}
                {dueSoon.map((reminder) => {
                  const Icon = reminder.kind === "warranty" ? ShieldCheck : reminder.kind === "document" ? FileClock : Wrench;
                  const isOverdue = reminder.daysLeft < 0;
                  return (
                    <li key={`${reminder.kind}-${reminder.deadlineId ?? reminder.assetId}`}>
                      <Link className="hover:bg-muted/50 focus-visible:bg-muted/50 flex items-center gap-3 p-4 outline-none transition-colors sm:gap-4" href={`/assets/${reminder.assetId}`}>
                        <span aria-hidden="true" className={isOverdue ? "flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700" : "bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg"}>
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <strong className="block truncate font-medium">{reminder.assetName}</strong>
                          <span className="text-muted-foreground hidden truncate text-sm sm:block">{reminder.kind === "document" ? "Giấy tờ" : reminder.note ?? "Bảo hành"}</span>
                          <span className={isOverdue ? "block truncate text-sm font-medium text-amber-700 sm:hidden" : "text-muted-foreground block truncate text-sm sm:hidden"}>
                            {reminder.label} · {new Date(`${reminder.dueDate}T00:00:00`).toLocaleDateString("vi-VN")}
                          </span>
                        </div>
                        <div className="hidden max-w-1/2 shrink-0 text-right sm:block">
                          <strong className={isOverdue ? "block truncate text-sm font-medium text-amber-700" : "block truncate text-sm font-medium"}>{reminder.label}</strong>
                          <span className="text-muted-foreground text-xs tabular-nums">{new Date(`${reminder.dueDate}T00:00:00`).toLocaleDateString("vi-VN")}</span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </section>
      ) : null}

      <section className="space-y-4 pt-4">
        <SectionHeading title="Lịch sử dùng tiền" href="/expenses/summary" action="Báo cáo tháng" />

        {budgetWarnings.length > 0 ? (
          <Link className="block space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 outline-none focus-visible:ring-2 focus-visible:ring-primary" href="/expenses/summary">
            <strong className="flex items-center gap-2 font-semibold"><Target aria-hidden="true" className="size-4" />Ngân sách tháng này</strong>
            {budgetWarnings.map((item) => (
              <span className="block" key={item.category ?? ""}>
                {item.category ?? "Tổng ngân sách"}: {item.level === "over"
                  ? `vượt ${formatCurrency(-item.remaining, personalSpace.defaultCurrency)}`
                  : `sắp hết, còn ${formatCurrency(item.remaining, personalSpace.defaultCurrency)}`} ({item.percent}%)
              </span>
            ))}
          </Link>
        ) : null}

        <div className="grid gap-4 md:grid-cols-3">
          <Link className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary" href="/expenses/summary">
            <StatCard
              label="Chi tháng này"
              value={formatCurrency(thisMonth.total, personalSpace.defaultCurrency)}
              note={`${thisMonth.count} khoản · ${describeChange(thisMonth.total, thisMonth.previousTotal)}`}
              icon={CalendarDays}
            />
          </Link>
          <StatCard
            label="Tổng thực trả từ trước đến nay"
            value={formatCurrency(totalSpent, personalSpace.defaultCurrency)}
            note={`${eligibleExpenses.length} giao dịch, không tính giao dịch đã hoàn tiền hoặc đã hủy`}
            icon={Receipt}
          />
          <StatCard
            label="Tổng chi mua tài sản"
            value={formatCurrency(assetSpending.all, personalSpace.defaultCurrency)}
            note="Chỉ tính dòng chi đã liên kết với tài sản"
            icon={Package}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {periodCards.map((card) => (
            <StatCard
              key={card.label}
              label={card.label}
              value={formatCurrency(card.value, personalSpace.defaultCurrency)}
              note="Chi mua tài sản"
            />
          ))}
        </div>
      </section>

      <section className="space-y-4 pt-4">
        <SectionHeading title="Tài sản cập nhật gần đây" href="/assets" action="Xem tất cả" />

        <Card className="py-0">
          <CardContent className="p-0">
            <ul className="divide-y">
              {assets.slice(0, 5).map((asset) => (
                <li key={asset.id}>
                  <Link
                    href={`/assets/${asset.id}`}
                    className="hover:bg-muted/50 focus-visible:bg-muted/50 flex items-center gap-3 p-4 outline-none transition-colors sm:gap-4"
                  >
                    <div
                      aria-hidden="true"
                      className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg font-semibold uppercase"
                    >
                      {asset.type.slice(0, 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate font-medium">{asset.name}</strong>
                      <span className="text-muted-foreground block truncate text-sm">
                        {asset.type}
                        {asset.location ? ` · ${asset.location}` : ""}
                      </span>
                    </div>
                    <AssetStatusBadge className="hidden sm:inline-flex" status={asset.status} />
                    <div className="text-right">
                      <strong className="block text-sm font-medium tabular-nums">
                        {asset.purchasePrice !== undefined
                          ? formatCurrency(asset.purchasePrice, personalSpace.defaultCurrency)
                          : "Chưa có giá"}
                      </strong>
                      <span className="text-muted-foreground text-xs">
                        {new Date(asset.updatedAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                    <ChevronRight aria-hidden="true" className="text-muted-foreground hidden size-5 sm:block" />
                  </Link>
                </li>
              ))}
            </ul>

            {assets.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <span className="bg-muted text-muted-foreground grid size-12 place-items-center rounded-full">
                  <Package aria-hidden="true" className="size-6" />
                </span>
                <p className="text-muted-foreground text-sm">Chưa có tài sản nào trong không gian này.</p>
                {canWrite ? (
                  <LinkButton href="/assets/new">
                    <Plus />
                    Thêm tài sản đầu tiên
                  </LinkButton>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </PageContainer>
  );
}
