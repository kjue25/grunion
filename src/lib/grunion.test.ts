import { describe, expect, it } from "vitest";
import { type Tide, activityAt, moonsBetween, seriesFor } from "./grunion";
import highTides from "./la-tides-2026.json"; // NOAA station 9410660, Los Angeles
import { DAY, HOUR, MINUTE, parseWall, toWall } from "./time";

// Start times from https://wildlife.ca.gov/Fishing/Ocean/Grunion (read December 2026).
// 24:10 means ten past midnight, listed under the evening before.
const CDFW_2026 = `
3/3 21:35, 3/4 22:00, 3/5 22:25, 3/6 22:50, 3/18 22:00, 3/19 22:25, 3/20 22:55, 3/21 23:30,
4/1 21:50, 4/2 22:10, 4/3 22:35, 4/4 22:55, 4/17 21:45, 4/18 22:20, 4/19 23:00, 4/20 23:50,
5/1 21:30, 5/2 21:55, 5/3 22:20, 5/4 22:50, 5/16 21:20, 5/17 22:00, 5/18 22:50, 5/19 23:40,
5/31 21:30, 6/1 22:05, 6/2 22:30, 6/3 23:15, 6/14 21:05, 6/15 21:50, 6/16 22:40, 6/17 23:35,
6/29 21:20, 6/30 21:55, 7/1 22:30, 7/2 23:00, 7/14 21:45, 7/15 22:35, 7/16 23:20, 7/17 24:10,
7/29 21:45, 7/30 22:15, 7/31 22:50, 8/1 23:25, 8/12 21:40, 8/13 22:20, 8/14 23:05, 8/15 23:50,
8/28 22:00, 8/29 22:35, 8/30 23:20`
  .split(",")
  .map((entry) => {
    const [, month, day, hour, minute] = entry.trim().match(/(\d+)\/(\d+) (\d+):(\d+)/)!.map(Number);
    const date = Date.UTC(2026, month - 1, day);
    return { date, start: date + hour * HOUR + minute * MINUTE };
  });

const tides = (highTides as [string, number][]).map(([t, feet]): Tide => ({ time: parseWall(t), feet, high: true }));
const moons = moonsBetween(new Date("2026-02-20T12:00Z"), new Date("2026-10-15T12:00Z"));
const series = seriesFor(moons, tides);
const nights = series.flatMap((s) => s.nights);
const at = (text: string) => activityAt(parseWall(text), series, moons);

describe("predictions against the 2026 CDFW schedule", () => {
  it("finds every published night within 10 minutes", () => {
    expect(CDFW_2026).toHaveLength(51);
    for (const run of CDFW_2026) {
      const ours = nights.find((n) => n.date === run.date);
      expect(ours, new Date(run.date).toISOString()).toBeDefined();
      expect(Math.abs(ours!.start! - run.start)).toBeLessThanOrEqual(10 * MINUTE);
    }
  });

  it("adds only August 27, the night of a 9:18 p.m. full moon, which CDFW leaves off", () => {
    const published = new Set(CDFW_2026.map((r) => r.date));
    const extra = nights.filter((n) => !published.has(n.date)).map((n) => new Date(n.date).toISOString().slice(0, 10));
    expect(extra).toEqual(["2026-08-27"]);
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
  it("starts a series on the moon's date in California", () => {
    for (const s of series) expect(s.moon.time - s.nights[0].date).toBeLessThan(DAY);
  });
});

it("reads California time from any time zone", () => {
  expect(toWall(new Date("2026-07-01T06:30:00Z"))).toBe(parseWall("2026-06-30 23:30"));
});
