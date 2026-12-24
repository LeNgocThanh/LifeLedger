import { redirect } from "next/navigation";

import { BudgetForm } from "@/components/budget-form";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { canWriteToSpace } from "@/lib/authorization-policy";
import { getBudgets } from "@/lib/budgets";
import { getCurrentContext } from "@/lib/current-context";
import { getSpendingReport } from "@/lib/spending";
import { getMonthKey, shiftMonth } from "@/lib/spending-summary";

export default async function BudgetPage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  if (!canWriteToSpace(context.role)) redirect("/expenses/summary");
  const previousMonth = shiftMonth(getMonthKey(new Date(), context.space.timezone), -1);
  const [budgets, previous] = await Promise.all([
    getBudgets(context.space.id),
    getSpendingReport(context.space.id, previousMonth, context.space.timezone),
  ]);

  return (
    <PageContainer>
      <PageHeader
        back={{ href: "/expenses/summary", label: "Chi tiêu theo tháng" }}
        title="Ngân sách tháng"
        eyebrow={context.space.name}
        description="Đặt một lần, áp dụng cho mọi tháng. Để trống là không theo dõi."
      />
      <BudgetForm budgets={budgets} previousSpending={Object.fromEntries(previous.categories.map((group) => [group.key, group.amount]))} previousTotal={previous.total} />
    </PageContainer>
  );
}
