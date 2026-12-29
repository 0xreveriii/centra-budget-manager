export const DATE_RANGE_OPTIONS = ["Day", "Week", "Month", "Quarter", "Year"] as const;
export type DateRangeOption = (typeof DATE_RANGE_OPTIONS)[number];

export function getDateRangeBounds(range: DateRangeOption, offset: number, reference = new Date()) {
  const now = new Date(reference);
  if (range === "Day" || range === "Week") {
    now.setDate(now.getDate() + offset * (range === "Day" ? 1 : 7));
  } else {
    const months = range === "Month" ? 1 : range === "Quarter" ? 3 : 12;
    now.setMonth(now.getMonth() + offset * months, 1);
  }
  let start = new Date(now);
  let end = new Date(now);

  if (range === "Day") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  if (range === "Week") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  if (range === "Month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }

  if (range === "Quarter") {
    const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
    start = new Date(now.getFullYear(), quarterStartMonth, 1);
    end = new Date(now.getFullYear(), quarterStartMonth + 3, 0, 23, 59, 59, 999);
    return { start, end };
  }

  start = new Date(now.getFullYear(), 0, 1);
  end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  return { start, end };
}
