export const TRASH_RETENTION_DAYS = 7;

const dayInMilliseconds = 24 * 60 * 60 * 1000;

export function getPurgeDate(deletedAt: Date) {
  return new Date(deletedAt.getTime() + TRASH_RETENTION_DAYS * dayInMilliseconds);
}

/** Số ngày còn lại, làm tròn lên để mục sắp hết hạn trong hôm nay vẫn hiện là 1 ngày. */
export function getRemainingTrashDays(purgeAfter: Date, now: Date) {
  return Math.max(0, Math.ceil((purgeAfter.getTime() - now.getTime()) / dayInMilliseconds));
}
