import type { CustomDateRange, DateRangeKey, TimeBucket, TimeWindow } from "./types.ts";

export const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "3m", label: "Last 3 Months" },
  { key: "1y", label: "Last 1 Year" },
  { key: "custom", label: "Custom" },
];

export function getRangeLabel(range: DateRangeKey, customRange?: CustomDateRange): string {
  if (range === "custom" && customRange?.start && customRange?.end) {
    return `${formatDate(parseDateInput(customRange.start))} - ${formatDate(parseDateInput(customRange.end))}`;
  }
  return DATE_RANGE_OPTIONS.find((option) => option.key === range)?.label ?? range;
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function addDays(timestamp: number, days: number): number {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

function formatLabel(timestamp: number, options: Intl.DateTimeFormatOptions): string {
  return new Date(timestamp).toLocaleDateString("en-US", options);
}

function buildDayBuckets(tomorrow: number, count: number, stepDays: number): TimeBucket[] {
  return Array.from({ length: count }, (_, index) => {
    const start = addDays(tomorrow, (index - count) * stepDays);
    return {
      start,
      end: addDays(start, stepDays),
      label: formatLabel(start, { month: "short", day: "numeric" }),
    };
  });
}

function parseDateInput(value: string): number {
  return new Date(`${value}T00:00:00`).getTime();
}

function buildCustomBuckets(customRange: CustomDateRange): TimeBucket[] {
  if (!customRange.start || !customRange.end) return [];

  const start = parseDateInput(customRange.start);
  const endDate = parseDateInput(customRange.end);
  const end = addDays(endDate, 1);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) return [];

  const duration = end - start;
  const count = Math.min(12, Math.max(1, Math.ceil(duration / (24 * 60 * 60 * 1000))));
  const step = duration / count;

  return Array.from({ length: count }, (_, index) => {
    const bucketStart = start + index * step;
    const bucketEnd = index === count - 1 ? end : start + (index + 1) * step;
    return {
      start: bucketStart,
      end: bucketEnd,
      label: formatLabel(bucketStart, { month: "short", day: "numeric" }),
    };
  });
}

export function buildBuckets(
  range: DateRangeKey,
  now: number,
  customRange?: CustomDateRange
): TimeBucket[] {
  const tomorrow = addDays(startOfDay(now), 1);
  if (range === "custom" && customRange) {
    const customBuckets = buildCustomBuckets(customRange);
    if (customBuckets.length > 0) return customBuckets;
    return buildDayBuckets(tomorrow, 30, 1);
  }
  if (range === "7d") return buildDayBuckets(tomorrow, 7, 1);
  if (range === "30d") return buildDayBuckets(tomorrow, 30, 1);
  if (range === "3m") return buildDayBuckets(tomorrow, 13, 7);

  const today = new Date(now);
  return Array.from({ length: 12 }, (_, index) => {
    const start = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1).getTime();
    const end = new Date(today.getFullYear(), today.getMonth() - 10 + index, 1).getTime();
    return { start, end, label: formatLabel(start, { month: "short", year: "2-digit" }) };
  });
}

export function windowFromBuckets(buckets: TimeBucket[]): TimeWindow {
  return { start: buckets[0].start, end: buckets[buckets.length - 1].end };
}

export function previousWindow(window: TimeWindow): TimeWindow {
  return { start: window.start - (window.end - window.start), end: window.start };
}

export function inWindow(timestamp: number, window: TimeWindow): boolean {
  return timestamp >= window.start && timestamp < window.end;
}

export function findBucketIndex(timestamp: number, buckets: TimeBucket[]): number {
  return buckets.findIndex((bucket) => timestamp >= bucket.start && timestamp < bucket.end);
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatRelativeTime(timestamp: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - timestamp) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return formatDate(timestamp);
}
