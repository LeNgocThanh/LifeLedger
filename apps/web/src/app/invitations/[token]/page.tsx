import { redirect } from "next/navigation";

import { InvitationAccept } from "@/components/invitation-accept";
import { getCurrentContext } from "@/lib/current-context";

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const context = await getCurrentContext();
  const { token } = await params;
  if (!context) redirect(`/login?next=${encodeURIComponent(`/invitations/${token}`)}`);
  return <main className="px-4 py-16"><InvitationAccept token={token} /></main>;
}
