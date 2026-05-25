export const BUSINESS_TIMEZONE = "Asia/Tokyo";
export const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SLASH_DATE_PATTERN = /^\d{4}\/\d{2}\/\d{2}/;
const DATETIME_WITHOUT_TIMEZONE_PATTERN =
  /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

function parseDateOnlyParts(value: string): {
  year: number;
  month: number;
  day: number;
} | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [, rawYear, rawMonth, rawDay] = match;
  const year = Number(rawYear);
  const month = Number(rawMonth);
  const day = Number(rawDay);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return null;
  }

  return { year, month, day };
}

export function isDateOnlyValue(value: string): boolean {
  const parts = parseDateOnlyParts(value);
  if (!parts) return false;

  const candidate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return (
    candidate.getUTCFullYear() === parts.year &&
    candidate.getUTCMonth() === parts.month - 1 &&
    candidate.getUTCDate() === parts.day
  );
}

export function formatDateOnlyInTimezone(
  baseDate: Date = new Date(),
  timeZone: string = BUSINESS_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(baseDate);
  const year = parts.find(part => part.type === "year")?.value;
  const month = parts.find(part => part.type === "month")?.value;
  const day = parts.find(part => part.type === "day")?.value;

  if (!year || !month || !day) {
    return baseDate.toISOString().slice(0, 10);
  }

  return `${year}-${month}-${day}`;
}

export function normalizeDateOnlyValue(
  value: string | null | undefined,
  options?: { timeZone?: string }
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;
  if (DATE_ONLY_PATTERN.test(trimmed)) {
    return isDateOnlyValue(trimmed) ? trimmed : null;
  }
  if (SLASH_DATE_PATTERN.test(trimmed)) {
    return null;
  }
  if (
    DATETIME_WITHOUT_TIMEZONE_PATTERN.test(trimmed) &&
    !/[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed)
  ) {
    return trimmed.slice(0, 10);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return formatDateOnlyInTimezone(parsed, options?.timeZone);
}

export function compareDateOnlyStrings(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

export function isDateOnlyBefore(left: string, right: string): boolean {
  return compareDateOnlyStrings(left, right) < 0;
}
