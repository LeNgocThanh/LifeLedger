import "server-only";

import { cookies, headers } from "next/headers";
import { and, eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { spaceMembers, spaces } from "@/db/schema";
import { auth } from "@/lib/auth";
import { ensurePersonalSpace } from "@/lib/personal-space";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getCurrentContext() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session) {
    return null;
  }

  const personalSpace = await ensurePersonalSpace(session.user);
  const selectedSpaceId = requestHeaders.get("x-qlts-space-id") ?? (await cookies()).get("qlts-active-space-id")?.value;
  const [selectedMembership] = selectedSpaceId && uuidPattern.test(selectedSpaceId)
    ? await getDatabase()
        .select({ space: spaces, role: spaceMembers.role })
        .from(spaceMembers)
        .innerJoin(spaces, eq(spaces.id, spaceMembers.spaceId))
        .where(and(
          eq(spaceMembers.spaceId, selectedSpaceId),
          eq(spaceMembers.userId, session.user.id),
        ))
        .limit(1)
    : [];
  const space = selectedMembership?.space ?? personalSpace;
  const membership = selectedMembership ?? await getDatabase().query.spaceMembers.findFirst({
    where: and(
      eq(spaceMembers.spaceId, space.id),
      eq(spaceMembers.userId, session.user.id),
    ),
  });

  return { session, space, role: membership?.role ?? "viewer" };
}
