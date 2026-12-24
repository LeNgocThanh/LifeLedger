import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { apiFetch } from "./api";
import { formatCurrency } from "./format";
import type { RecurringExpense, Reminder, SpaceSummary } from "./types";

const CHANNEL_ID = "reminders";
/** Nhắc trước 30 ngày, 7 ngày và đúng ngày đến hạn, lúc 8 giờ sáng. */
const NOTICE_OFFSETS = [30, 7, 0];
/** Khoản định kỳ lặp lại thường xuyên nên chỉ nhắc trước 1 ngày và đúng ngày. */
const RECURRING_NOTICE_OFFSETS = [1, 0];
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

type Notice = { title: string; body: string; date: Date; data: { assetId: string } | { recurring: true } };

/** 8 giờ sáng của ngày cách hạn `offset` ngày. */
function getNoticeDate(dueDate: string, offset: number) {
  const [year, month, day] = dueDate.split("-").map(Number);
  return new Date(year, month - 1, day - offset, NOTICE_HOUR);
}

/** Hạn của mọi không gian người dùng thuộc về; một tài sản dùng chung nhiều không gian chỉ tính một lần. */
async function loadAssetNotices(spaces: SpaceSummary[]): Promise<Notice[]> {
  const results = await Promise.all(spaces.map((space) => apiFetch<{ items: Reminder[] }>("/api/v1/reminders", {}, space.id).catch(() => ({ items: [] }))));
  const unique = new Map<string, Reminder>();
  for (const reminder of results.flatMap((result) => result.items)) unique.set(`${reminder.kind}:${reminder.deadlineId ?? reminder.assetId}`, reminder);
  return [...unique.values()].flatMap((reminder) => NOTICE_OFFSETS.map((offset) => ({
    title: reminder.assetName, body: noticeText(reminder, offset), date: getNoticeDate(reminder.dueDate, offset), data: { assetId: reminder.assetId },
  })));
}

/** Kỳ sắp tới của các khoản định kỳ; bỏ không gian người dùng chỉ được xem vì không ghi chi được. */
async function loadRecurringNotices(spaces: SpaceSummary[]): Promise<Notice[]> {
  const results = await Promise.all(spaces.filter((space) => space.role !== "viewer").map(async (space) => {
    const items = await apiFetch<RecurringExpense[]>("/api/v1/recurring-expenses", {}, space.id).catch(() => []);
    return items.filter((item) => !item.isFinished).flatMap((item) => RECURRING_NOTICE_OFFSETS.map((offset): Notice => ({
      title: space.type === "personal" ? item.title : `${item.title} · ${space.name}`,
      body: `${offset === 0 ? "Đến kỳ hôm nay" : "Đến kỳ ngày mai"}: ${formatCurrency(item.amount)}.`,
      date: getNoticeDate(item.nextDueDate, offset),
      data: { recurring: true },
    })));
  }));
  return results.flat();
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
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: "Nhắc hạn và khoản chi định kỳ", importance: Notifications.AndroidImportance.DEFAULT });
  }

  const spaces = await apiFetch<SpaceSummary[]>("/api/v1/spaces");
  const now = Date.now();
  const notices = (await Promise.all([loadAssetNotices(spaces), loadRecurringNotices(spaces)])).flat().filter((notice) => notice.date.getTime() > now)
    .sort((left, right) => left.date.getTime() - right.date.getTime())
    .slice(0, MAX_SCHEDULED);

  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const notice of notices) {
    await Notifications.scheduleNotificationAsync({
      content: { title: notice.title, body: notice.body, data: notice.data },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: notice.date, channelId: CHANNEL_ID },
    });
  }
}

/** Trang cần mở khi người dùng bấm vào thông báo. */
export function getNotificationPath(response: Notifications.NotificationResponse | null | undefined) {
  const data = response?.notification.request.content.data;
  if (data?.recurring === true) return "/expenses/recurring" as const;
  return typeof data?.assetId === "string" ? `/assets/${data.assetId}` as const : null;
}
