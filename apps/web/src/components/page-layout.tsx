import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Khung nội dung chung cho mọi trang đã đăng nhập. */
export function PageContainer({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">{children}</main>;
}

/** Tiêu đề trang chung. `back` chỉ dùng cho trang con; trang chính đã có trong thanh điều hướng. */
export function PageHeader({
  title,
  eyebrow,
  description,
  back,
  action,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  back?: { href: string; label: string };
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        {back ? (
          <Link className="text-primary mb-3 inline-flex max-w-full items-center gap-1 text-sm font-medium underline-offset-4 hover:underline" href={back.href}>
            <ChevronLeft aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{back.label}</span>
          </Link>
        ) : null}
        {eyebrow ? <p className="text-muted-foreground text-sm">{eyebrow}</p> : null}
        <h1 className="text-3xl font-semibold tracking-tight break-words">{title}</h1>
        {description ? <p className="text-muted-foreground max-w-prose text-sm">{description}</p> : null}
      </div>
      {action}
    </header>
  );
}
