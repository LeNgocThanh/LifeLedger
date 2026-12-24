/** Ngày hôm nay trên điện thoại, dạng YYYY-MM-DD. */
export function getToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Số ngày từ hôm nay đến ngày hết hạn; âm là đã quá hạn. */
export function getDaysLeft(date: string) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${getToday()}T00:00:00Z`)) / 86_400_000);
}

export function describeDaysLeft(daysLeft: number) {
  if (daysLeft === 0) return "hết hạn hôm nay";
  return daysLeft > 0 ? `còn ${daysLeft} ngày` : `đã hết hạn ${-daysLeft} ngày`;
}
