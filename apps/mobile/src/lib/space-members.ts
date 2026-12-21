import { getActiveSpaceId } from "./active-space";
import { apiFetch } from "./api";
import type { SpaceMember, SpaceSummary } from "./types";
import { findActiveSpace } from "./use-active-space";

/** Thành viên của không gian đang mở. Không gian cá nhân chỉ có một người nên không cần hỏi máy chủ. */
export async function loadActiveSpaceMembers(): Promise<SpaceMember[]> {
  const [spaces, savedId] = await Promise.all([apiFetch<SpaceSummary[]>("/api/v1/spaces"), getActiveSpaceId()]);
  const space = findActiveSpace(spaces, savedId);
  if (!space || space.type === "personal") return [];
  return apiFetch<SpaceMember[]>(`/api/v1/spaces/${space.id}/members`);
}
