/** Quy tắc nhắc hạn bảo hành, bảo dưỡng và giấy tờ. Không đọc cơ sở dữ liệu để kiểm thử được. */

export type ReminderKind = "warranty" | "maintenance" | "document";

export type Reminder = {
  assetId: string;
  assetName: string;
  kind: ReminderKind;
  /** Ngày đến hạn, dạng YYYY-MM-DD. */
  dueDate: string;
  /** Số ngày còn lại tính từ hôm nay theo múi giờ không gian; âm là đã quá hạn. */
  daysLeft: number;
  /** Nội dung lần ghi lịch sử đặt lịch bảo dưỡng; tên giấy tờ với hạn giấy tờ; không có với bảo hành. */
  note?: string;
  /** Chỉ có với hạn giấy tờ, vì một tài sản có thể có nhiều giấy tờ. */
  deadlineId?: string;
};

export type ReminderAsset = {
  id: string;
  name: string;
  status: string;
  warrantyExpiresAt: string | null;
};

export type ReminderEvent = {
  assetId: string;
  type: string;
  title: string;
  occurredAt: string;
  createdAt: Date;
  nextMaintenanceDate: string | null;
};

export type ReminderDeadline = {
  id: string;
  assetId: string;
  name: string;
  dueDate: string;
};

/** Tài sản đã bán, cho, mất, thanh lý hoặc ngừng dùng thì không nhắc nữa. */
export const INACTIVE_ASSET_STATUSES = ["inactive", "sold", "transferred", "lost", "disposed"];

/** Hiện trong mục "Sắp đến hạn" khi còn từ ngần này ngày trở xuống. */
export const UPCOMING_WINDOW_DAYS = 30;
/** Bảo hành đã hết quá ngần này ngày thì thôi hiện. Bảo dưỡng quá hạn thì hiện đến khi ghi lần bảo dưỡng mới; giấy tờ quá hạn thì hiện đến khi gia hạn hoặc xóa. */
export const EXPIRED_WARRANTY_DAYS = 30;
/** API trả thêm các hạn xa để điện thoại hẹn giờ thông báo trước. */
export const SCHEDULE_WINDOW_DAYS = 400;

const MAINTENANCE_EVENT_TYPE = "Bảo trì hoặc bảo dưỡng";

export function daysBetween(fromDate: string, toDate: string) {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000);
}

/**
 * Hạn bảo dưỡng của một tài sản lấy từ lần ghi lịch sử mới nhất có đặt lịch bảo dưỡng hoặc là lần bảo dưỡng.
 * Ghi một lần bảo dưỡng mới mà không đặt lịch tiếp thì hạn cũ được coi là đã xử lý.
 */
function findMaintenanceDue(events: ReminderEvent[]) {
  const relevant = events
    .filter((event) => event.nextMaintenanceDate || event.type === MAINTENANCE_EVENT_TYPE)
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt) || right.createdAt.getTime() - left.createdAt.getTime());
  const latest = relevant[0];
  return latest?.nextMaintenanceDate ? { dueDate: latest.nextMaintenanceDate, note: latest.title } : null;
}

/** Mọi hạn trong khoảng cần biết, sắp xếp hạn gần nhất (hoặc quá lâu nhất) trước. */
export function buildReminders(assets: ReminderAsset[], events: ReminderEvent[], deadlines: ReminderDeadline[], today: string, horizonDays = SCHEDULE_WINDOW_DAYS): Reminder[] {
  const reminders: Reminder[] = [];
  for (const asset of assets) {
    if (INACTIVE_ASSET_STATUSES.includes(asset.status)) continue;
    if (asset.warrantyExpiresAt) {
      const daysLeft = daysBetween(today, asset.warrantyExpiresAt);
      if (daysLeft >= -EXPIRED_WARRANTY_DAYS && daysLeft <= horizonDays) {
        reminders.push({ assetId: asset.id, assetName: asset.name, kind: "warranty", dueDate: asset.warrantyExpiresAt, daysLeft });
      }
    }
    const maintenance = findMaintenanceDue(events.filter((event) => event.assetId === asset.id));
    if (maintenance) {
      const daysLeft = daysBetween(today, maintenance.dueDate);
      if (daysLeft <= horizonDays) {
        reminders.push({ assetId: asset.id, assetName: asset.name, kind: "maintenance", dueDate: maintenance.dueDate, daysLeft, note: maintenance.note });
      }
    }
    for (const deadline of deadlines) {
      if (deadline.assetId !== asset.id) continue;
      const daysLeft = daysBetween(today, deadline.dueDate);
      if (daysLeft <= horizonDays) {
        reminders.push({ assetId: asset.id, assetName: asset.name, kind: "document", dueDate: deadline.dueDate, daysLeft, note: deadline.name, deadlineId: deadline.id });
      }
    }
  }
  return reminders.sort((left, right) => left.daysLeft - right.daysLeft || left.assetName.localeCompare(right.assetName, "vi"));
}

/** Những hạn cần hiện ngay: đã quá hạn hoặc còn trong 30 ngày. */
export function isDueSoon(reminder: Reminder) {
  return reminder.daysLeft <= UPCOMING_WINDOW_DAYS;
}

export function describeReminder(reminder: Reminder) {
  if (reminder.kind === "document") {
    const name = reminder.note ?? "Giấy tờ";
    if (reminder.daysLeft === 0) return `${name} hết hạn hôm nay`;
    return reminder.daysLeft > 0 ? `${name} hết hạn sau ${reminder.daysLeft} ngày` : `${name} đã hết hạn ${-reminder.daysLeft} ngày`;
  }
  const what = reminder.kind === "warranty" ? "Hết bảo hành" : "Bảo dưỡng";
  if (reminder.daysLeft === 0) return `${what} hôm nay`;
  if (reminder.daysLeft > 0) return `${what} sau ${reminder.daysLeft} ngày`;
  return reminder.kind === "warranty" ? `Đã hết bảo hành ${-reminder.daysLeft} ngày` : `Quá hạn bảo dưỡng ${-reminder.daysLeft} ngày`;
}
