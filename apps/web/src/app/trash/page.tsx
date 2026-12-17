import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { ReactNode } from "react";

import { PageContainer, PageHeader } from "@/components/page-layout";
import { TrashItemActions } from "@/components/trash-actions";
import { listTrashedAssets, purgeExpiredAssets } from "@/lib/asset-trash";
import { getCurrentContext } from "@/lib/current-context";
import { listExpensesForSpace } from "@/lib/expenses";
import { getRemainingTrashDays, TRASH_RETENTION_DAYS } from "@/lib/trash-policy";

function formatCurrency(value: string, currency: string) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value));
}

function TrashSection({ title, count, emptyMessage, children }: { title: string; count: number; emptyMessage: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{title} <span className="text-muted-foreground font-normal">({count})</span></h2>
      {count > 0 ? children : (
        <p className="text-muted-foreground rounded-xl border border-dashed bg-card p-8 text-center text-sm">{emptyMessage}</p>
      )}
    </section>
  );
}

function TrashItem({ title, detail, amount, remainingDays, actions }: { title: string; detail: string; amount?: string; remainingDays: number; actions: ReactNode }) {
  return (
    <article className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h3 className="font-semibold break-words">{title}</h3>
        <p className="text-muted-foreground text-sm">{detail}</p>
        {amount ? <p className="text-sm font-medium tabular-nums">{amount}</p> : null}
        <p className="field-warning mt-1 text-sm">Còn {remainingDays} ngày trước khi bị xóa vĩnh viễn</p>
      </div>
      {actions}
    </article>
  );
}

export default async function TrashPage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  const spaceId = context.space.id;
  after(() => purgeExpiredAssets(spaceId));

  const [assets, expenses] = await Promise.all([
    listTrashedAssets(spaceId),
    listExpensesForSpace(spaceId, { trash: true }),
  ]);
  const isOwner = context.role === "owner";
  const now = new Date();
  const formatDate = (date: Date) => date.toLocaleDateString("vi-VN", { timeZone: context.space.timezone });

  return (
    <PageContainer>
      <PageHeader
        title="Thùng rác"
        eyebrow={context.space.name}
        description={`Mục đã xóa được giữ ${TRASH_RETENTION_DAYS} ngày.${isOwner ? "" : " Chỉ chủ không gian được khôi phục hoặc xóa vĩnh viễn."}`}
      />

      <TrashSection title="Tài sản" count={assets.length} emptyMessage="Không có tài sản nào trong thùng rác.">
        {assets.map((asset) => asset.deletedAt && asset.purgeAfter ? (
          <TrashItem
            key={asset.id}
            title={asset.name}
            detail={[asset.type, asset.location, `Xóa ngày ${formatDate(asset.deletedAt)}`].filter(Boolean).join(" · ")}
            remainingDays={getRemainingTrashDays(asset.purgeAfter, now)}
            actions={isOwner ? (
              <TrashItemActions
                url={`/api/v1/assets/${asset.id}`}
                permanentConfirmation={`Xóa vĩnh viễn "${asset.name}" cùng toàn bộ lịch sử, ảnh và giấy tờ? Thao tác không thể hoàn tác.`}
              />
            ) : null}
          />
        ) : null)}
      </TrashSection>

      <TrashSection title="Khoản chi" count={expenses.length} emptyMessage="Không có khoản chi nào trong thùng rác.">
        {expenses.map((expense) => expense.deletedAt && expense.purgeAfter ? (
          <TrashItem
            key={expense.id}
            title={expense.title}
            detail={[expense.merchantName, `${expense.items.length} mặt hàng hoặc dịch vụ`, `Xóa ngày ${formatDate(expense.deletedAt)}`].filter(Boolean).join(" · ")}
            amount={formatCurrency(expense.actualPaidAmount, expense.currency)}
            remainingDays={getRemainingTrashDays(expense.purgeAfter, now)}
            actions={isOwner ? (
              <TrashItemActions
                url={`/api/v1/expenses/${expense.id}`}
                permanentConfirmation={`Xóa vĩnh viễn khoản chi "${expense.title}"? Thao tác không thể hoàn tác.`}
              />
            ) : null}
          />
        ) : null)}
      </TrashSection>

      <p className="text-muted-foreground text-sm">Xóa tài sản không xóa khoản chi mua tài sản đó, và ngược lại. <Link className="text-button" href="/expenses">Về lịch sử dùng tiền</Link></p>
    </PageContainer>
  );
}
