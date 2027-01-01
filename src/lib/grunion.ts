import { Illumination, Body, MoonPhase, SearchMoonPhase } from "astronomy-engine";
import { DAY, HOUR, type Wall, nightOf, startOfDay, toWall } from "./time";

/**
 * How runs are predicted, following the California Department of Fish and Wildlife:
 * four nights in a row starting on the night of each full or new moon, March to
 * August, in the two hours after the night's high tide.
 * grunion.test.ts checks this against CDFW's published 2025 and 2026 schedules.
 */
const NIGHTS_PER_SERIES = 4;
const RUN_LENGTH = 2 * HOUR;
/**
 * When the moon turns later than this, CDFW starts the run the next night. They don't
 * publish a cutoff: an 8:02 p.m. moon (May 2025) kept its night, a 9:18 p.m. one (August 2026) didn't.
 */
const LATE_MOON = 21 * HOUR;
const FIRST_MONTH = 2; // March
const LAST_MONTH = 7; // August

export type Tide = { time: Wall; feet: number; high: boolean };
export type Moon = { time: Wall; kind: "full" | "new" };
export type Night = {
  /** Midnight at the start of the evening's date. */
  date: Wall;
  /** CDFW says the second and third nights are usually best. */
  best: boolean;
  /** Missing until the tide table has loaded. */
  start?: Wall;
  end?: Wall;
};
export type Series = { moon: Moon; nights: Night[] };

export function moonsBetween(from: Date, to: Date): Moon[] {
  const moons: Moon[] = [];
  for (const [angle, kind] of [[0, "new"], [180, "full"]] as const) {
    let cursor = from;
    while (cursor < to) {
      const hit = SearchMoonPhase(angle, cursor, 40)?.date;
      if (!hit || hit > to) break;
      moons.push({ time: toWall(hit), kind });
      cursor = new Date(hit.getTime() + DAY);
    }
  }
  return moons.sort((a, b) => a.time - b.time);
}

export type Phase = { time: Wall; angle: number; name: string };

/** New, first quarter, full and last quarter moons, for showing on a calendar. */
export function phasesBetween(from: Date, to: Date): Phase[] {
  const phases: Phase[] = [];
  for (const angle of [0, 90, 180, 270]) {
    let cursor = from;
    while (cursor < to) {
      const hit = SearchMoonPhase(angle, cursor, 40)?.date;
      if (!hit || hit > to) break;
      phases.push({ time: toWall(hit), angle, name: PHASES[angle / 45] });
      cursor = new Date(hit.getTime() + DAY);
    }
  }
  return phases.sort((a, b) => a.time - b.time);
}

/** The season to plan for: this year's, or next year's once August is over. */
export function seasonYear(now: Wall) {
  const night = new Date(nightOf(now));
  return night.getUTCFullYear() + (night.getUTCMonth() > LAST_MONTH ? 1 : 0);
}

const inSeason = (night: Wall) => {
  const month = new Date(night).getUTCMonth();
  return month >= FIRST_MONTH && month <= LAST_MONTH;
};

export function seriesFor(moons: Moon[], tides: Tide[]): Series[] {
  return moons
    .map((moon) => {
      const moonDay = startOfDay(moon.time);
      const first = moon.time - moonDay >= LATE_MOON ? moonDay + DAY : moonDay;
      const nights = Array.from({ length: NIGHTS_PER_SERIES }, (_, i): Night => {
        const date = first + i * DAY;
        const start = tides.find((t) => t.high && t.time >= date + 19 * HOUR && t.time < date + 28 * HOUR)?.time;
        return { date, best: i === 1 || i === 2, start, end: start && start + RUN_LENGTH };
      }).filter((n) => inSeason(n.date));
      return { moon, nights };
    })
    .filter((s) => s.nights.length > 0);
}

export type Activity =
  | { stage: "gathering" | "running" | "finished"; night: Night }
  | { stage: "incubating"; laid: Wall; hatch: Moon }
  | { stage: "offseason" };

export function activityAt(now: Wall, series: Series[], moons: Moon[]): Activity {
  const tonight = nightOf(now);
  const night = series.flatMap((s) => s.nights).find((n) => n.date === tonight);
  if (night) {
    if (night.start && night.end && now >= night.end) return { stage: "finished", night };
    if (night.start && now >= night.start) return { stage: "running", night };
    return { stage: "gathering", night };
  }
  const last = series.filter((s) => s.nights.at(-1)!.date < tonight).at(-1);
  if (last) {
    const laid = last.nights.at(-1)!.date;
    const hatch = moons.find((m) => m.time > last.moon.time + DAY);
    if (hatch && startOfDay(hatch.time) >= tonight) return { stage: "incubating", laid, hatch };
  }
  return { stage: "offseason" };
}

/** The highest tide of each day, counted noon to noon so a night stays in one piece. */
export function dailyHighs(tides: Tide[], from: Wall, to: Wall) {
  const out: { night: Wall; time: Wall; feet: number }[] = [];
  for (let night = startOfDay(from); night <= to; night += DAY) {
    const highs = tides.filter((t) => t.high && t.time >= night + 12 * HOUR && t.time < night + 36 * HOUR);
    if (!highs.length) continue;
    const top = highs.reduce((a, b) => (b.feet > a.feet ? b : a));
    out.push({ night, time: top.time, feet: top.feet });
  }
  return out;
}

/** The high tide of each night, the one a run would follow. Some nights near a quarter moon have none. */
export function nightHighs(tides: Tide[], from: Wall, to: Wall) {
  const out: { night: Wall; time: Wall; feet: number }[] = [];
  for (let night = startOfDay(from); night <= to; night += DAY) {
    const highs = tides.filter((t) => t.high && t.time >= night + 17 * HOUR && t.time < night + 29 * HOUR);
    if (!highs.length) continue;
    const top = highs.reduce((a, b) => (b.feet > a.feet ? b : a));
    out.push({ night, time: top.time, feet: top.feet });
  }
  return out;
}

const PHASES = [
  "New moon", "Waxing crescent", "First quarter", "Waxing gibbous",
  "Full moon", "Waning gibbous", "Last quarter", "Waning crescent",
];

export function moonAt(date: Date) {
  const angle = MoonPhase(date);
  return {
    angle,
    lit: Illumination(Body.Moon, date).phase_fraction,
    name: PHASES[Math.round(angle / 45) % 8],
  };
}
