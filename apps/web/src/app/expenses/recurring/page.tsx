import { CalendarSync } from "lucide-react";
import { redirect } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-layout";
import { RecurringExpenses } from "@/components/recurring-expenses";
import { StatCard } from "@/components/stat-card";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { listRecurringExpenses } from "@/lib/recurring";
import { getMonthlyRecurringTotal } from "@/lib/recurring-policy";
import { toDateInputValue } from "@/lib/space-time";
import { listSpaceMembers } from "@/lib/spaces";

export default async function RecurringExpensesPage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  const [items, members] = await Promise.all([
    listRecurringExpenses(context.space.id, context.space.timezone),
    listSpaceMembers(context.space.id),
  ]);

  return (
    <PageContainer>
      <PageHeader
        back={{ href: "/expenses", label: "Lịch sử dùng tiền" }}
        title="Khoản chi định kỳ"
        eyebrow={context.space.name}
        description="Tiền điện, internet, học phí, trả góp... Đến kỳ, bấm Ghi chi để xác nhận số tiền thực trả."
      />
      <StatCard
        label="Quy đổi mỗi tháng"
        value={`${getMonthlyRecurringTotal(items).toLocaleString("vi-VN")} ₫`}
        note="Khoản theo quý hoặc năm được chia đều cho từng tháng"
        icon={CalendarSync}
        tone="highlight"
      />
      <RecurringExpenses
        canManage={canWriteToSpace(context.role)}
        currentUserId={context.session.user.id}
        items={items}
        members={members.map((member) => ({ userId: member.userId, displayName: member.displayName }))}
        today={toDateInputValue(new Date(), context.space.timezone)}
      />
    </PageContainer>
  );
}
