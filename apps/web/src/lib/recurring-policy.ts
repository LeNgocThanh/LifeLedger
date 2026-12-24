/** Quy tắc của khoản chi định kỳ. Không đọc cơ sở dữ liệu để kiểm thử được. */

/** Khoản còn từ ngần này ngày trở xuống được coi là sắp đến kỳ. */
export const RECURRING_DUE_WINDOW_DAYS = 7;

type Schedule = { nextDueDate: string; endDate: string | null };

/** Trả góp đã qua kỳ cuối thì không nhắc và không ghi thêm được. */
export function isRecurringFinished({ nextDueDate, endDate }: Schedule) {
  return endDate !== null && nextDueDate > endDate;
}

export function describeRecurring(schedule: Schedule, today: string) {
  const daysLeft = Math.round((Date.parse(`${schedule.nextDueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const isFinished = isRecurringFinished(schedule);
  return {
    daysLeft,
    isFinished,
    isDue: !isFinished && daysLeft <= RECURRING_DUE_WINDOW_DAYS,
    label: isFinished ? "Đã kết thúc"
      : daysLeft === 0 ? "Đến kỳ hôm nay"
      : daysLeft > 0 ? `Đến kỳ sau ${daysLeft} ngày`
      : `Quá kỳ ${-daysLeft} ngày`,
  };
}

/** Mức chi quy đổi mỗi tháng của các khoản chưa kết thúc, ví dụ bảo hiểm năm được chia 12. */
export function getMonthlyRecurringTotal(items: Array<{ amount: number; intervalMonths: number; isFinished: boolean }>) {
  return Math.round(items.reduce((total, item) => item.isFinished ? total : total + item.amount / item.intervalMonths, 0));
}
