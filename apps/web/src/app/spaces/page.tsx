import { redirect } from "next/navigation";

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
  return <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10"><header><p className="text-muted-foreground text-sm">Quản lý gia đình và quyền truy cập</p><h1 className="text-3xl font-semibold tracking-tight">Không gian</h1></header><SpaceManagement currentRole={context.role} currentSpaceId={context.space.id} currentSpaceType={context.space.type} initialMembers={members.map((member) => ({ userId: member.userId, displayName: member.displayName, email: member.email, role: member.role }))} initialSpaces={spaces} /></main>;
}
