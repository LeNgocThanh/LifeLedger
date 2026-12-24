/** Giá trị cho input datetime-local (YYYY-MM-DDTHH:mm) theo múi giờ của không gian. */
export function toDateTimeInputValue(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date).replace(" ", "T");
}

/** Ngày theo lịch (YYYY-MM-DD) tại múi giờ của không gian. */
export function toDateInputValue(date: Date, timeZone: string) {
  return toDateTimeInputValue(date, timeZone).slice(0, 10);
}

/** Thời điểm 0 giờ của ngày `day` (YYYY-MM-DD) tại múi giờ của không gian. */
export function startOfDayInZone(day: string, timeZone: string) {
  const guess = new Date(`${day}T00:00:00Z`);
  const shownAsLocal = Date.parse(`${toDateTimeInputValue(guess, timeZone)}:00Z`);
  return new Date(guess.getTime() - (shownAsLocal - guess.getTime()));
}
