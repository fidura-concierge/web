/** Fallback until the catalog (which carries the real zone) has loaded. */
export const DEFAULT_TIMEZONE = "America/Los_Angeles";

const cache = new Map<string, Intl.DateTimeFormat>();

function fmt(timeZone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = timeZone + JSON.stringify(options);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, ...options });
    cache.set(key, f);
  }
  return f;
}

/** "2026-11-23" (a calendar date, no time zone) → "Mon, Nov 23, 2026" */
export function formatDayShort(isoDate: string): string {
  return fmt("UTC", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${isoDate}T12:00:00Z`),
  );
}

/** Instant → "Monday, November 23, 2026" in the service time zone. */
export function formatDateLong(instant: string, timeZone: string): string {
  return fmt(timeZone, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(instant));
}

/** Instant → "9:00 AM" in the service time zone. */
export function formatTime(instant: string, timeZone: string): string {
  return fmt(timeZone, { hour: "numeric", minute: "2-digit" }).format(new Date(instant));
}

/** Arrival window → "9:00 AM – 12:00 PM". */
export function formatWindow(start: string, end: string, timeZone: string): string {
  return `${formatTime(start, timeZone)} – ${formatTime(end, timeZone)}`;
}

/** 180 → "About 3 hours", 150 → "About 2.5 hours". */
export function formatDuration(minutes: number): string {
  const hours = minutes / 60;
  return `About ${Number.isInteger(hours) ? hours : hours.toFixed(1)} ${hours === 1 ? "hour" : "hours"}`;
}
