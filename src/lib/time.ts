/**
 * The grunion pages are in California beach time, wherever the visitor is. The local
 * tides page uses the visitor's own time. A `Wall` is a clock reading at the beach stored
 * as if it were UTC milliseconds, which is also the shape of NOAA's local-time tide strings.
 */
export type Wall = number;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const CALIFORNIA = "America/Los_Angeles";

const partsIn = (timeZone: string) => new Intl.DateTimeFormat("en-US", {
  timeZone,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

const californiaParts = partsIn(CALIFORNIA);

export function toWall(date: Date, zone = CALIFORNIA): Wall {
  const clock = zone === CALIFORNIA ? californiaParts : partsIn(zone);
  const p: Record<string, number> = {};
  for (const { type, value } of clock.formatToParts(date)) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** Reads "2027-03-08 21:49" or "2027-03-08T21:49" as a clock time. */
export function parseWall(text: string): Wall {
  const [y, mo, d, h = 0, mi = 0] = text.split(/[-T: ]/).map(Number);
  return Date.UTC(y, mo - 1, d, h, mi);
}

export const startOfDay = (w: Wall): Wall => Math.floor(w / DAY) * DAY;

/** The evening a moment belongs to: 1 a.m. still counts as last night. */
export const nightOf = (w: Wall): Wall => startOfDay(w - 5 * HOUR);

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (w: Wall) => f.format(w);
};

export const formatLongDate = formatter({ weekday: "long", month: "long", day: "numeric" });
export const formatShortDate = formatter({ weekday: "short", month: "short", day: "numeric" });
export const formatMonthDay = formatter({ month: "short", day: "numeric" });
export const formatMonthYear = formatter({ month: "long", year: "numeric" });

const clock = formatter({ hour: "numeric", minute: "2-digit" });
/** Rounded to 5 minutes: the fish are not more punctual than that. */
export const formatTime = (w: Wall) =>
  clock(Math.round(w / (5 * MINUTE)) * 5 * MINUTE).replace(/\s?([AP])M/, (_, x) => ` ${x.toLowerCase()}m`);
