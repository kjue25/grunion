import { describe, expect, it } from "vitest";
import { type Tide, activityAt, moonsBetween, phasesBetween, seasonYear, seriesFor } from "./grunion";
// High tides from NOAA station 9410660, Los Angeles
import highTides2025 from "./la-tides-2025.json";
import highTides2026 from "./la-tides-2026.json";
import { DAY, HOUR, MINUTE, parseWall, startOfDay, toWall } from "./time";

const readSchedule = (year: number, text: string) =>
  text.split(",").map((entry) => {
    const [, month, day, hour, minute] = entry.trim().match(/(\d+)\/(\d+) (\d+):(\d+)/)!.map(Number);
    const date = Date.UTC(year, month - 1, day);
    return { date, start: date + hour * HOUR + minute * MINUTE };
  });

// Start times from https://wildlife.ca.gov/Fishing/Ocean/Grunion
// 24:10 means ten past midnight, listed under the evening before.
// 2025 is from https://web.archive.org/web/20250223214415/https://wildlife.ca.gov/Fishing/Ocean/Grunion
const CDFW_2025 = readSchedule(2025, `
3/14 22:30, 3/15 22:50, 3/16 23:10, 3/17 23:30, 3/29 22:05, 3/30 22:40, 3/31 23:20, 4/1 24:00,
4/12 21:40, 4/13 22:00, 4/14 22:20, 4/15 22:45, 4/27 21:30, 4/28 22:10, 4/29 22:50, 4/30 23:35,
5/12 21:25, 5/13 21:50, 5/14 22:20, 5/15 22:55, 5/26 21:05, 5/27 21:50, 5/28 22:35, 5/29 23:25,
6/11 21:35, 6/12 22:10, 6/13 22:50, 6/14 23:30, 6/25 21:40, 6/26 22:25, 6/27 23:10, 6/28 24:00,
7/10 21:25, 7/11 22:05, 7/12 22:45, 7/13 23:25, 7/24 21:35, 7/25 22:15, 7/26 22:55, 7/27 23:35,
8/9 21:55, 8/10 22:35, 8/11 23:15, 8/12 24:05, 8/23 22:00, 8/24 22:35, 8/25 23:15, 8/26 23:50`);
// Read December 2026.
const CDFW_2026 = readSchedule(2026, `
3/3 21:35, 3/4 22:00, 3/5 22:25, 3/6 22:50, 3/18 22:00, 3/19 22:25, 3/20 22:55, 3/21 23:30,
4/1 21:50, 4/2 22:10, 4/3 22:35, 4/4 22:55, 4/17 21:45, 4/18 22:20, 4/19 23:00, 4/20 23:50,
5/1 21:30, 5/2 21:55, 5/3 22:20, 5/4 22:50, 5/16 21:20, 5/17 22:00, 5/18 22:50, 5/19 23:40,
5/31 21:30, 6/1 22:05, 6/2 22:30, 6/3 23:15, 6/14 21:05, 6/15 21:50, 6/16 22:40, 6/17 23:35,
6/29 21:20, 6/30 21:55, 7/1 22:30, 7/2 23:00, 7/14 21:45, 7/15 22:35, 7/16 23:20, 7/17 24:10,
7/29 21:45, 7/30 22:15, 7/31 22:50, 8/1 23:25, 8/12 21:40, 8/13 22:20, 8/14 23:05, 8/15 23:50,
8/28 22:00, 8/29 22:35, 8/30 23:20`);

const predict = (year: number, highTides: unknown) => {
  const tides = (highTides as [string, number][]).map(([t, feet]): Tide => ({ time: parseWall(t), feet, high: true }));
  const moons = moonsBetween(new Date(`${year}-02-20T12:00Z`), new Date(`${year}-10-15T12:00Z`));
  return { moons, series: seriesFor(moons, tides) };
};
const { moons, series } = predict(2026, highTides2026);
const at = (text: string) => activityAt(parseWall(text), series, moons);

describe.each([
  // The extras are ends of a series cut off by the season, which CDFW leaves out.
  { year: 2025, published: CDFW_2025, count: 48, highTides: highTides2025, extras: ["2025-03-01", "2025-03-02"] },
  { year: 2026, published: CDFW_2026, count: 51, highTides: highTides2026, extras: ["2026-08-31"] },
])("predictions against the $year CDFW schedule", ({ year, published, count, highTides, extras }) => {
  const nights = predict(year, highTides).series.flatMap((s) => s.nights);

  it("finds every published night within 10 minutes", () => {
    expect(published).toHaveLength(count);
    for (const run of published) {
      const ours = nights.find((n) => n.date === run.date);
      expect(ours, new Date(run.date).toISOString()).toBeDefined();
      expect(Math.abs(ours!.start! - run.start)).toBeLessThanOrEqual(10 * MINUTE);
    }
  });

  it("adds only nights at the edge of the season", () => {
    const dates = new Set(published.map((r) => r.date));
    const extra = nights.filter((n) => !dates.has(n.date)).map((n) => new Date(n.date).toISOString().slice(0, 10));
    expect(extra).toEqual(extras);
  });
});

describe("what the fish are doing", () => {
  it("follows one run night, including after midnight", () => {
    expect(at("2026-05-18 20:00").stage).toBe("gathering");
    expect(at("2026-05-18 23:00").stage).toBe("running");
    expect(at("2026-05-19 00:30").stage).toBe("running");
    expect(at("2026-05-19 02:00").stage).toBe("finished");
  });
  it("incubates between series and stops after the last hatch", () => {
    expect(at("2026-05-10 12:00").stage).toBe("incubating");
    expect(at("2026-09-05 12:00").stage).toBe("incubating");
    expect(at("2026-09-20 12:00").stage).toBe("offseason");
  });
  it("starts a series on the moon's date in California, or the next night after a late moon", () => {
    for (const s of series) {
      const wait = s.nights[0].date - startOfDay(s.moon.time);
      expect(wait).toBe(s.moon.time - startOfDay(s.moon.time) >= 21 * HOUR ? DAY : 0);
    }
  });
});

it("reads California time from any time zone", () => {
  expect(toWall(new Date("2026-07-01T06:30:00Z"))).toBe(parseWall("2026-06-30 23:30"));
});

it("plans for next year's season once August is over", () => {
  expect(seasonYear(parseWall("2027-01-01 12:00"))).toBe(2027);
  expect(seasonYear(parseWall("2027-09-01 01:00"))).toBe(2027); // still the night of August 31
  expect(seasonYear(parseWall("2027-09-01 12:00"))).toBe(2028);
});

it("lists the four moon phases in order", () => {
  const names = phasesBetween(new Date("2027-03-01T12:00Z"), new Date("2027-04-01T12:00Z")).map((p) => p.name);
  expect(names).toEqual(["New moon", "First quarter", "Full moon", "Last quarter"]);
});
