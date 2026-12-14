import "server-only";

import { and, eq } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { spaceMembers, spaces, users } from "@/db/schema";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function listSpacesForUser(userId: string) {
  return getDatabase()
    .select({
      id: spaces.id,
      name: spaces.name,
      type: spaces.type,
      defaultCurrency: spaces.defaultCurrency,
      timezone: spaces.timezone,
      role: spaceMembers.role,
    })
    .from(spaceMembers)
    .innerJoin(spaces, eq(spaces.id, spaceMembers.spaceId))
    .where(eq(spaceMembers.userId, userId))
    .orderBy(spaces.createdAt);
}

export async function listSpaceMembers(spaceId: string) {
  return getDatabase()
    .select({
      userId: users.id,
      displayName: users.displayName,
      email: users.email,
      role: spaceMembers.role,
      joinedAt: spaceMembers.joinedAt,
    })
    .from(spaceMembers)
    .innerJoin(users, eq(users.id, spaceMembers.userId))
    .where(eq(spaceMembers.spaceId, spaceId))
    .orderBy(spaceMembers.joinedAt);
}

export async function getSpaceMembership(spaceId: string, userId: string) {
  if (!uuidPattern.test(spaceId) || !uuidPattern.test(userId)) return undefined;
  return getDatabase().query.spaceMembers.findFirst({
    where: and(eq(spaceMembers.spaceId, spaceId), eq(spaceMembers.userId, userId)),
  });
}
