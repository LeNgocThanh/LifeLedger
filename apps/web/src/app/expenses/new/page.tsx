import { redirect } from "next/navigation";

import { buildExpenseSuggestions } from "@qlts/domain";
import { NewExpenseEntry } from "@/components/new-expense-entry";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { getTaskStatusForUser } from "@/lib/ai/tasks";
import { listAssetsForSpace } from "@/lib/assets";
import { listCatalogItems } from "@/lib/catalog";
import { getCurrentContext } from "@/lib/current-context";
import { listExpensesForSpace } from "@/lib/expenses";
import { listSpaceMembers } from "@/lib/spaces";
import { toDateInputValue, toDateTimeInputValue } from "@/lib/space-time";

export default async function NewExpensePage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  if (context.role === "viewer") redirect("/expenses");
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86_400_000);
  const [assets, catalogItems, recentExpenses, members, receiptStatus] = await Promise.all([
    listAssetsForSpace(context.space.id),
    listCatalogItems(),
    listExpensesForSpace(context.space.id, { limit: 100 }),
    listSpaceMembers(context.space.id),
    getTaskStatusForUser("receipt_scan", context.session.user.id, context.space.timezone).catch(() => null),
  ]);
  return <PageContainer><PageHeader
        back={{ href: "/expenses", label: "Lịch sử dùng tiền" }}
        title="Ghi khoản chi"
        eyebrow={context.space.name}
        description="Nhập số tiền, nội dung và nhóm chi là đủ, hoặc chụp hóa đơn để tự điền. Cần nhiều mặt hàng hoặc liên kết tài sản thì mở phần chi tiết."
      /><NewExpenseEntry receiptStatus={receiptStatus} today={toDateInputValue(now, context.space.timezone)} yesterday={toDateInputValue(yesterday, context.space.timezone)} currentUserId={context.session.user.id} members={members.map((member) => ({ userId: member.userId, displayName: member.displayName }))} suggestions={buildExpenseSuggestions(recentExpenses)} defaultOccurredAt={toDateTimeInputValue(now, context.space.timezone)} assets={assets.map((asset) => ({ id: asset.id, name: asset.name }))} catalogItems={catalogItems.map((item) => ({ id: item.id, name: item.name, category: item.category, brand: item.brand, partNumber: item.partNumber, unit: item.unit }))} /></PageContainer>;
}
