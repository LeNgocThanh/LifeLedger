import { notFound, redirect } from "next/navigation";

import { AiAdminTabs } from "@/components/ai-admin-shared";
import { AiTasksAdmin } from "@/components/ai-tasks-admin";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { isAdministrator } from "@/lib/administrator";
import { listConnections, toConnectionView } from "@/lib/ai/connections";
import { getTask, listRecentUsage, summarizeUsage } from "@/lib/ai/tasks";
import { getCurrentContext } from "@/lib/current-context";

export default async function AiTasksPage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  if (!isAdministrator(context.session.user)) notFound();
  const [task, connections, usage, summary] = await Promise.all([
    getTask("receipt_scan"),
    listConnections(),
    listRecentUsage("receipt_scan"),
    summarizeUsage("receipt_scan"),
  ]);
  return (
    <PageContainer>
      <PageHeader
        title="Tác vụ AI"
        eyebrow="Quản trị hệ thống"
        description="Chọn kết nối, giới hạn số lượt và theo dõi nhật ký dùng của từng tính năng AI."
      />
      <AiAdminTabs />
      <AiTasksAdmin connections={connections.map(toConnectionView)} initialTask={task} summary={summary} usage={usage} />
    </PageContainer>
  );
}
