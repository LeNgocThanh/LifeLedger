import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Thẻ số liệu. `highlight` dành cho con số chính của trang. */
export function StatCard({
  label,
  value,
  note,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  note: string;
  icon?: LucideIcon;
  tone?: "default" | "highlight" | "warning";
}) {
  const isHighlight = tone === "highlight";

  return (
    <Card className={cn("h-full py-5", isHighlight && "bg-brand-dark text-white")}>
      <CardContent className="gap-2 px-5">
        <div className="flex min-h-8 items-center justify-between gap-3">
          <p className={cn("text-sm", isHighlight ? "text-white/75" : "text-muted-foreground")}>{label}</p>
          {Icon ? (
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-lg",
                isHighlight && "bg-white/10",
                tone === "default" && "bg-primary/10 text-primary",
                tone === "warning" && "bg-amber-100 text-amber-700",
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
            </span>
          ) : null}
        </div>
        <strong className={cn("font-semibold tracking-tight tabular-nums", isHighlight ? "text-3xl" : "text-2xl")}>
          {value}
        </strong>
        <span className={cn("text-xs", isHighlight ? "text-white/75" : "text-muted-foreground")}>{note}</span>
      </CardContent>
    </Card>
  );
}
