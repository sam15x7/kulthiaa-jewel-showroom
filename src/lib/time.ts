/**
 * Date helpers for the viewing scheduler. The showroom runs on IST (UTC+05:30, no DST),
 * so every booking is stored as an IST calendar date plus an IST wall-clock time.
 * All maths is done on UTC dates so it is identical on the server and in any browser time zone.
 */

export const IST_OFFSET_MINUTES = 330;

export interface ClientZone {
  id: string;
  label: string;
}

/** Time zones where the showroom's NRI clients are most often based. */
export const CLIENT_ZONES: ClientZone[] = [
  { id: "Asia/Kolkata", label: "India" },
  { id: "Europe/London", label: "London" },
  { id: "Asia/Dubai", label: "Dubai" },
  { id: "Asia/Singapore", label: "Singapore" },
  { id: "Australia/Sydney", label: "Sydney" },
  { id: "America/New_York", label: "New York" },
  { id: "America/Chicago", label: "Chicago" },
  { id: "America/Los_Angeles", label: "San Francisco" },
  { id: "America/Toronto", label: "Toronto" },
];

export function istTodayISO(now: number = Date.now()): string {
  return new Date(now + IST_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday, for a calendar date. */
export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** The absolute moment that an IST date and wall-clock time refer to. */
export function istToInstant(dateISO: string, time: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET_MINUTES * 60_000);
}

export function formatTime12(time: string): string {
  const [hh, mm] = time.split(":").map(Number);
  const suffix = hh >= 12 ? "pm" : "am";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return mm === 0 ? `${h12} ${suffix}` : `${h12}:${String(mm).padStart(2, "0")} ${suffix}`;
}

const dayFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const dayShortFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function atNoonUTC(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

/** "Tuesday 24 December" */
export function formatDayLong(iso: string): string {
  return dayFmt.format(atNoonUTC(iso)).replace(",", "");
}

/** "Tue 24 Dec" */
export function formatDayShort(iso: string): string {
  return dayShortFmt.format(atNoonUTC(iso)).replace(",", "");
}

export function monthLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(atNoonUTC(iso));
}

export interface LocalEquivalent {
  time: string;
  /** -1 = previous calendar day there, 0 = same day, 1 = next day. */
  dayShift: number;
  dayLabel: string;
}

/** What an IST booking looks like on a client's clock in `zoneId`. */
export function localEquivalent(dateISO: string, istTime: string, zoneId: string): LocalEquivalent {
  const instant = istToInstant(dateISO, istTime);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zoneId,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const localDate = `${get("year")}-${get("month")}-${get("day")}`;
  const shift = Math.round((atNoonUTC(localDate).getTime() - atNoonUTC(dateISO).getTime()) / 86_400_000);
  const hour = Number(get("hour"));
  const minute = get("minute");
  const period = get("dayPeriod").toLowerCase();
  const time = minute === "00" ? `${hour} ${period}` : `${hour}:${minute} ${period}`;
  return { time, dayShift: shift, dayLabel: shift === 0 ? "" : shift > 0 ? "next day" : "previous day" };
}

export function zoneLabel(zoneId: string | undefined): string {
  return CLIENT_ZONES.find((z) => z.id === zoneId)?.label ?? zoneId ?? "";
}

export function toDisplayDateTime(dateISO: string, time: string): string {
  return `${formatDayShort(dateISO)}, ${formatTime12(time)}`;
}

/** IST calendar date and wall-clock time of an absolute timestamp (ISO string). */
export function istDateTime(isoTimestamp: string): { date: string; time: string } {
  const shifted = new Date(Date.parse(isoTimestamp) + IST_OFFSET_MINUTES * 60_000).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

/** Whole calendar days from one IST date to another (negative when `toISO` is earlier). */
export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((atNoonUTC(toISO).getTime() - atNoonUTC(fromISO).getTime()) / 86_400_000);
}

/** "today", "tomorrow", "in 6 days", "yesterday", "3 days ago". */
export function relativeDay(dateISO: string, todayISO: string): string {
  const d = daysBetween(todayISO, dateISO);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d === -1) return "yesterday";
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}
