import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { apiFetch } from "./api";
import type { Reminder, SpaceSummary } from "./types";

const CHANNEL_ID = "reminders";
/** Nhắc trước 30 ngày, 7 ngày và đúng ngày đến hạn, lúc 8 giờ sáng. */
const NOTICE_OFFSETS = [30, 7, 0];
const NOTICE_HOUR = 8;
/** iOS chỉ giữ 64 thông báo hẹn giờ; để dư chỗ cho hệ thống. */
const MAX_SCHEDULED = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

function noticeText(reminder: Reminder, offset: number) {
  const [year, month, day] = reminder.dueDate.split("-");
  const date = `${day}/${month}/${year}`;
  if (reminder.kind === "warranty") {
    return offset === 0 ? `Hết hạn bảo hành hôm nay (${date}).` : `Hết hạn bảo hành sau ${offset} ngày, vào ${date}.`;
  }
  if (reminder.kind === "document") {
    const name = reminder.note ?? "Giấy tờ";
    return offset === 0 ? `${name} hết hạn hôm nay (${date}).` : `${name} hết hạn sau ${offset} ngày, vào ${date}.`;
  }
  const what = reminder.note ? `: ${reminder.note}` : "";
  return offset === 0 ? `Đến lịch bảo dưỡng hôm nay${what}.` : `Đến lịch bảo dưỡng sau ${offset} ngày, vào ${date}${what}.`;
}

/** Hạn của mọi không gian người dùng thuộc về; một tài sản dùng chung nhiều không gian chỉ tính một lần. */
async function loadAllReminders() {
  const spaces = await apiFetch<SpaceSummary[]>("/api/v1/spaces");
  const results = await Promise.all(spaces.map((space) => apiFetch<{ items: Reminder[] }>("/api/v1/reminders", {}, space.id).catch(() => ({ items: [] }))));
  const unique = new Map<string, Reminder>();
  for (const reminder of results.flatMap((result) => result.items)) unique.set(`${reminder.kind}:${reminder.deadlineId ?? reminder.assetId}`, reminder);
  return [...unique.values()];
}

/**
 * Hẹn lại toàn bộ thông báo nhắc hạn trên máy. Gọi khi mở app; không cần máy chủ gửi thông báo.
 * Người dùng từ chối quyền thông báo thì bỏ qua, mục "Sắp đến hạn" trong app vẫn hiện.
 */
export async function syncReminderNotifications() {
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: "Nhắc hạn bảo hành, bảo dưỡng và giấy tờ", importance: Notifications.AndroidImportance.DEFAULT });
  }

  const reminders = await loadAllReminders();
  const now = Date.now();
  const notices = reminders.flatMap((reminder) => NOTICE_OFFSETS.map((offset) => {
    const [year, month, day] = reminder.dueDate.split("-").map(Number);
    const date = new Date(year, month - 1, day - offset, NOTICE_HOUR);
    return { reminder, offset, date };
  })).filter((notice) => notice.date.getTime() > now)
    .sort((left, right) => left.date.getTime() - right.date.getTime())
    .slice(0, MAX_SCHEDULED);

  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const notice of notices) {
    await Notifications.scheduleNotificationAsync({
      content: { title: notice.reminder.assetName, body: noticeText(notice.reminder, notice.offset), data: { assetId: notice.reminder.assetId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: notice.date, channelId: CHANNEL_ID },
    });
  }
}

/** Mở trang tài sản khi người dùng bấm vào thông báo. */
export function getNotificationAssetId(response: Notifications.NotificationResponse | null | undefined) {
  const assetId = response?.notification.request.content.data?.assetId;
  return typeof assetId === "string" ? assetId : null;
}
