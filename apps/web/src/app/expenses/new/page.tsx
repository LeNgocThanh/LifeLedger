import { redirect } from "next/navigation";

import { ExpenseForm } from "@/components/expense-form";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { listAssetsForSpace } from "@/lib/assets";
import { listCatalogItems } from "@/lib/catalog";
import { getCurrentContext } from "@/lib/current-context";
import { toDateTimeInputValue } from "@/lib/space-time";

export default async function NewExpensePage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  if (context.role === "viewer") redirect("/expenses");
  const [assets, catalogItems] = await Promise.all([listAssetsForSpace(context.space.id), listCatalogItems()]);
  return <PageContainer><PageHeader
        back={{ href: "/expenses", label: "Lịch sử dùng tiền" }}
        title="Ghi khoản chi"
        eyebrow={context.space.name}
        description="Thêm một hoặc nhiều mặt hàng, dịch vụ trong cùng lần thanh toán."
      /><ExpenseForm defaultOccurredAt={toDateTimeInputValue(new Date(), context.space.timezone)} assets={assets.map((asset) => ({ id: asset.id, name: asset.name }))} catalogItems={catalogItems.map((item) => ({ id: item.id, name: item.name, category: item.category, brand: item.brand, partNumber: item.partNumber, unit: item.unit }))} /></PageContainer>;
}
