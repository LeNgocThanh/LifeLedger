import { notFound, redirect } from "next/navigation";

import { CatalogAdmin } from "@/components/catalog-admin";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { isAdministrator } from "@/lib/administrator";
import { listCatalogItems } from "@/lib/catalog";
import { getCurrentContext } from "@/lib/current-context";

export default async function CatalogAdminPage() {
  const context = await getCurrentContext();

  if (!context) {
    redirect("/login");
  }

  if (!isAdministrator(context.session.user)) {
    notFound();
  }

  return (
    <PageContainer>
      <PageHeader
        title="Danh mục linh kiện và vật tư"
        eyebrow="Quản trị hệ thống"
        description="Thiết lập danh mục chuẩn dùng chung cho toàn bộ người dùng."
      />
      <CatalogAdmin initialItems={await listCatalogItems(true)} />
    </PageContainer>
  );
}
