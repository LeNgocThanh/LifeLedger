import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { assetDeadlines, assetEvents, assets, assetSpaces } from "@/db/schema";
import { buildReminders, describeReminder, isDueSoon } from "@/lib/reminder-policy";
import { toDateInputValue } from "@/lib/space-time";

/** Hạn bảo hành, bảo dưỡng và giấy tờ của các tài sản trong không gian, kèm câu mô tả để hiển thị. */
export async function listRemindersForSpace(spaceId: string, timeZone: string, now = new Date()) {
  const spaceAssets = await getDatabase()
    .select({ id: assets.id, name: assets.name, status: assets.status, warrantyExpiresAt: assets.warrantyExpiresAt })
    .from(assets)
    .innerJoin(assetSpaces, eq(assetSpaces.assetId, assets.id))
    .where(and(eq(assetSpaces.spaceId, spaceId), isNull(assets.deletedAt)));
  const assetIds = spaceAssets.map((asset) => asset.id);
  const [events, deadlines] = assetIds.length === 0 ? [[], []] : await Promise.all([
    getDatabase()
      .select({
        assetId: assetEvents.assetId,
        type: assetEvents.type,
        title: assetEvents.title,
        occurredAt: assetEvents.occurredAt,
        createdAt: assetEvents.createdAt,
        nextMaintenanceDate: assetEvents.nextMaintenanceDate,
      })
      .from(assetEvents)
      .where(inArray(assetEvents.assetId, assetIds)),
    getDatabase()
      .select({ id: assetDeadlines.id, assetId: assetDeadlines.assetId, name: assetDeadlines.name, dueDate: assetDeadlines.dueDate })
      .from(assetDeadlines)
      .where(inArray(assetDeadlines.assetId, assetIds)),
  ]);

  const today = toDateInputValue(now, timeZone);
  return {
    today,
    items: buildReminders(spaceAssets, events, deadlines, today).map((reminder) => ({
      ...reminder,
      label: describeReminder(reminder),
      isDueSoon: isDueSoon(reminder),
    })),
  };
}

export type SpaceReminder = Awaited<ReturnType<typeof listRemindersForSpace>>["items"][number];
