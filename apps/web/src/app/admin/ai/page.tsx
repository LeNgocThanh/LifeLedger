import { notFound, redirect } from "next/navigation";

import { AiAdminTabs } from "@/components/ai-admin-shared";
import { AiConnectionsAdmin } from "@/components/ai-connections-admin";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { isAdministrator } from "@/lib/administrator";
import { listConnections, toConnectionView } from "@/lib/ai/connections";
import { hasEncryptionKey } from "@/lib/ai/crypto";
import { getCurrentContext } from "@/lib/current-context";

export default async function AiConnectionsPage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  if (!isAdministrator(context.session.user)) notFound();
  const connections = (await listConnections()).map(toConnectionView);
  return (
    <PageContainer>
      <PageHeader
        title="Kết nối AI"
        eyebrow="Quản trị hệ thống"
        description="Khai báo các AI website được phép dùng. Mỗi tác vụ AI (như đọc hóa đơn) chọn một kết nối chính và một kết nối dự phòng ở đây."
      />
      <AiAdminTabs />
      <AiConnectionsAdmin hasEncryptionKey={hasEncryptionKey()} initialConnections={connections} />
    </PageContainer>
  );
}
