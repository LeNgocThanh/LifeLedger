import type { BudgetProgress } from "@/lib/budget-policy";
import { cn } from "@/lib/utils";

/** Một mức ngân sách: đã chi trên mức đặt, thanh tiến độ và phần còn lại hoặc đã vượt. */
export function BudgetRow({ item, formatAmount }: { item: BudgetProgress; formatAmount: (value: number) => string }) {
  return (
    <div className="px-3 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className={cn("min-w-0 truncate", item.category === null ? "font-semibold" : "font-medium")}>{item.category ?? "Tổng ngân sách"}</span>
        <span className="text-sm tabular-nums">{formatAmount(item.spent)} <span className="text-muted-foreground">/ {formatAmount(item.amount)}</span></span>
      </div>
      <div aria-hidden="true" className="bg-muted mt-2 h-2 overflow-hidden rounded-[4px]">
        <div
          className={cn("h-full rounded-[4px]", item.level === "over" ? "bg-destructive" : item.level === "near" ? "bg-amber-500" : "bg-primary")}
          style={{ width: `${Math.min(100, item.percent)}%` }}
        />
      </div>
      <p className={cn("mt-1.5 text-xs", item.level === "over" ? "text-destructive font-medium" : item.level === "near" ? "font-medium text-amber-700" : "text-muted-foreground")}>
        {item.percent}% · {item.level === "over" ? `Vượt ${formatAmount(-item.remaining)}` : `${item.level === "near" ? "Sắp hết, còn" : "Còn"} ${formatAmount(item.remaining)}`}
      </p>
    </div>
  );
}
