import { notFound, redirect } from "next/navigation";

import { ExpenseDocuments } from "@/components/expense-documents";
import { ExpenseForm } from "@/components/expense-form";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { listTrashedAssetIds } from "@/lib/asset-trash";
import { listAssetsForSpace } from "@/lib/assets";
import { listCatalogItems } from "@/lib/catalog";
import { getCurrentContext } from "@/lib/current-context";
import { listExpenseDocuments } from "@/lib/expense-documents";
import { getExpenseForSpace } from "@/lib/expenses";
import { listSpaceMembers } from "@/lib/spaces";
import { toDateTimeInputValue } from "@/lib/space-time";

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  if (context.role === "viewer") redirect("/expenses");
  const { id } = await params;
  const [transaction, assets, catalogItems, members] = await Promise.all([getExpenseForSpace(id, context.space.id), listAssetsForSpace(context.space.id), listCatalogItems(), listSpaceMembers(context.space.id)]);
  if (!transaction) notFound();
  const documents = await listExpenseDocuments(id);
  const trashedAssetIds = await listTrashedAssetIds(transaction.items.flatMap((item) => item.linkedAssetId ? [item.linkedAssetId] : []));
  const occurredAt = toDateTimeInputValue(transaction.occurredAt, context.space.timezone);
  return <PageContainer><PageHeader
        back={{ href: "/expenses", label: "Lịch sử dùng tiền" }}
        title="Sửa khoản chi"
        eyebrow={context.space.name}
        description="Lịch sử người tạo và lần chỉnh sửa cuối vẫn được giữ trong hệ thống."
      /><ExpenseForm expenseId={id} members={members.map((member) => ({ userId: member.userId, displayName: member.displayName }))} trashedAssetIds={[...trashedAssetIds]} assets={assets.map((asset) => ({ id: asset.id, name: asset.name }))} catalogItems={catalogItems.map((item) => ({ id: item.id, name: item.name, category: item.category, brand: item.brand, partNumber: item.partNumber, unit: item.unit }))} initialValues={{
    title: transaction.title, occurredAt, merchantName: transaction.merchantName ?? "", merchantAddress: transaction.merchantAddress ?? "", merchantPhone: transaction.merchantPhone ?? "", paymentMethod: transaction.paymentMethod ?? "", orderNumber: transaction.orderNumber ?? "", status: transaction.statusLabel, discountAmount: Number(transaction.discountAmount), feeAmount: Number(transaction.feeAmount), actualPaidAmount: Number(transaction.actualPaidAmount), notes: transaction.notes ?? "", paidByUserId: transaction.paidByUserId, items: transaction.items.map((item) => ({ id: item.id, catalogItemId: item.catalogItemId ?? "", name: item.name, category: item.category ?? "Khác", quantity: Number(item.quantity), unit: item.unit ?? "", unitPrice: Number(item.unitPrice), discountAmount: Number(item.discountAmount), linkedAssetId: item.linkedAssetId ?? "", notes: item.notes ?? "" })),
  }} /><ExpenseDocuments canEdit documents={documents} expenseId={id} /></PageContainer>;
}
