import { notFound, redirect } from "next/navigation";

import { AssetForm } from "@/components/asset-form";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { getAssetWriteAuthorization } from "@/lib/authorization";
import { getAssetForSpace, getAssetPurchaseSource, statusLabelByDatabase } from "@/lib/assets";
import { getCurrentContext } from "@/lib/current-context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function EditAssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const context = await getCurrentContext();

  if (!context) {
    redirect("/login");
  }

  const { id } = await params;

  if (!uuidPattern.test(id)) {
    notFound();
  }

  const asset = await getAssetForSpace(id, context.space.id);

  if (!asset) {
    notFound();
  }

  const authorization = await getAssetWriteAuthorization(id, context.space.id, context.session.user.id);
  if (!authorization?.canWrite) redirect(`/assets/${id}`);

  const purchaseSource = await getAssetPurchaseSource(asset.id);
  const visibleSource = purchaseSource?.transaction.spaceId === context.space.id ? purchaseSource : null;

  return (
    <PageContainer>
      <PageHeader
        back={{ href: `/assets/${asset.id}`, label: asset.name }}
        title={asset.name}
        eyebrow="Chỉnh sửa tài sản"
        description="Những trường để trống sẽ được xóa khỏi hồ sơ tài sản."
      />
      <AssetForm
        assetId={asset.id}
        isPurchaseLocked={Boolean(purchaseSource)}
        sourceExpenseHref={visibleSource ? visibleSource.transaction.deletedAt ? "/trash" : `/expenses/${visibleSource.transaction.id}/edit` : undefined}
        initialValues={{
          name: asset.name,
          type: asset.type,
          status: statusLabelByDatabase[asset.status],
          brand: asset.brand ?? "",
          model: asset.model ?? "",
          serialNumber: asset.serialNumber ?? "",
          purchaseDate: asset.purchaseDate ?? "",
          warrantyExpiresAt: asset.warrantyExpiresAt ?? "",
          purchasePrice: asset.purchasePrice ? Number(asset.purchasePrice) : undefined,
          purchasePlace: asset.purchasePlace ?? "",
          purchaseAddress: asset.purchaseAddress ?? "",
          sellerPhone: asset.sellerPhone ?? "",
          paymentMethod: asset.paymentMethod ?? "",
          orderNumber: asset.orderNumber ?? "",
          location: asset.location ?? "",
          description: asset.description ?? "",
        }}
      />
    </PageContainer>
  );
}
