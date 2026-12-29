export const DAYS_IN_MONTH = 28;
export const CALENDAR_DAYS = Array.from(
  { length: DAYS_IN_MONTH },
  (_, index) => index + 1,
);

export const MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const DEFAULT_UNIVERSE_YEAR = 2026;
export const DEFAULT_UNIVERSE_MONTH_INDEX = 0;
export const DEFAULT_UNIVERSE_DAY = 1;

const CALENDAR_STORAGE_PREFIX = "universe-dashboard:calendar:";

export function formatUniverseDate(year, monthIndex, day) {
  const safeYear = String(Number(year) || DEFAULT_UNIVERSE_YEAR).padStart(
    4,
    "0",
  );
  const safeMonth = String(
    Math.min(Math.max(Number(monthIndex) || 0, 0), 11) + 1,
  ).padStart(2, "0");
  const safeDay = String(
    Math.min(Math.max(Number(day) || 1, 1), DAYS_IN_MONTH),
  ).padStart(2, "0");
  return `${safeYear}-${safeMonth}-${safeDay}`;
}

export function parseUniverseDate(dateString) {
  if (typeof dateString !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);

  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > DAYS_IN_MONTH) {
    return null;
  }

  return { year, monthIndex, day };
}

export function formatUniverseDateDisplay(dateString) {
  const parsed = parseUniverseDate(dateString);
  if (!parsed) return dateString || "";
  return `${parsed.day} ${SHORT_MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

export function toUniverseDayNumber(dateString) {
  const parsed = parseUniverseDate(dateString);
  if (!parsed) return null;
  return parsed.year * 12 * DAYS_IN_MONTH + parsed.monthIndex * DAYS_IN_MONTH + (parsed.day - 1);
}

export function calculateUniverseReignDays(wonDate, endDate) {
  const startDay = toUniverseDayNumber(wonDate);
  const finishDay = toUniverseDayNumber(endDate);
  if (startDay === null || finishDay === null) return null;
  return Math.max(0, finishDay - startDay);
}

export function compareUniverseDates(dateA, dateB) {
  const dayA = toUniverseDayNumber(dateA);
  const dayB = toUniverseDayNumber(dateB);
  if (dayA === null && dayB === null) return 0;
  if (dayA === null) return -1;
  if (dayB === null) return 1;
  return dayA - dayB;
}

export function getSavedCalendarPosition(userId) {
  const fallback = {
    year: DEFAULT_UNIVERSE_YEAR,
    monthIndex: DEFAULT_UNIVERSE_MONTH_INDEX,
    day: DEFAULT_UNIVERSE_DAY,
  };

  if (!userId || typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(
      `${CALENDAR_STORAGE_PREFIX}${userId}`,
    );
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);

    const year = Number(parsed?.year);
    const monthIndex = Number(parsed?.monthIndex);
    const day = Number(parsed?.day);

    return {
      year: Number.isInteger(year) && year >= 1900 && year <= 9999 ? year : fallback.year,
      monthIndex:
        Number.isInteger(monthIndex) && monthIndex >= 0 && monthIndex <= 11
          ? monthIndex
          : fallback.monthIndex,
      day:
        Number.isInteger(day) && day >= 1 && day <= DAYS_IN_MONTH
          ? day
          : fallback.day,
    };
  } catch {
    return fallback;
  }
}

export function saveCalendarPosition(userId, { year, monthIndex, day }) {
  if (!userId || typeof window === "undefined") return;

  try {
    const previous = getSavedCalendarPosition(userId);
    const next = {
      year: Number.isInteger(year) ? year : previous.year,
      monthIndex: Number.isInteger(monthIndex)
        ? monthIndex
        : previous.monthIndex,
      day:
        Number.isInteger(day) && day >= 1 && day <= DAYS_IN_MONTH
          ? day
          : previous.day,
    };
    window.localStorage.setItem(
      `${CALENDAR_STORAGE_PREFIX}${userId}`,
      JSON.stringify(next),
    );
  } catch {
    // Ignore storage quota or private-mode write errors.
  }
}
