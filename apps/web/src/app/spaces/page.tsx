import { redirect } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-layout";
import { SpaceManagement } from "@/components/space-management";
import { getCurrentContext } from "@/lib/current-context";
import { listSpaceMembers, listSpacesForUser } from "@/lib/spaces";

export default async function SpacesPage() {
  const context = await getCurrentContext();
  if (!context) redirect("/login");
  const [spaces, members] = await Promise.all([
    listSpacesForUser(context.session.user.id),
    listSpaceMembers(context.space.id),
  ]);
  return <PageContainer><PageHeader title="Không gian" eyebrow={context.space.name} description="Quản lý gia đình và quyền truy cập." /><SpaceManagement currentRole={context.role} currentSpaceId={context.space.id} currentSpaceType={context.space.type} initialMembers={members.map((member) => ({ userId: member.userId, displayName: member.displayName, email: member.email, role: member.role }))} initialSpaces={spaces} /></PageContainer>;
}
