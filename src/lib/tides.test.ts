import { afterEach, expect, it, vi } from "vitest";
import { moonsBetween, seriesFor } from "./grunion";
import { PLACES } from "./places";
import { getTides, savedTides } from "./tides";
import { parseWall } from "./time";

const from = parseWall("2027-02-20"), to = parseWall("2027-04-11");
const get = () => getTides("9410660", from, to, new AbortController().signal);

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });

it("uses NOAA when it answers", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ predictions: [{ t: "2027-03-08 21:25", v: "4.89", type: "H" }] }));
  expect(await get()).toEqual({ source: "noaa", tides: [{ time: parseWall("2027-03-08 21:25"), feet: 4.89, high: true }] });
});

it("uses the saved copy when NOAA sends an error page", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", async () => new Response("<html>504 Gateway Time-out</html>", { status: 504 }));
  const { source, tides } = await get();
  expect(source).toBe("saved");
  expect(tides).toContainEqual({ time: parseWall("2027-03-08 21:25"), feet: 4.89, high: true });
});

it("stops waiting when NOAA hangs", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.useFakeTimers();
  vi.stubGlobal("fetch", (_: string, { signal }: RequestInit) =>
    new Promise((_, reject) => signal!.addEventListener("abort", () => reject(new Error("aborted")))));
  const result = get();
  await vi.advanceTimersByTimeAsync(6_000);
  expect((await result).source).toBe("saved");
});

it("has a saved time for every 2027 run night at every beach", async () => {
  const moons = moonsBetween(new Date("2027-02-20T12:00Z"), new Date("2027-09-05T12:00Z"));
  for (const place of PLACES) {
    const tides = await savedTides(place.station, parseWall("2026-12-15"), parseWall("2028-04-20"));
    const nights = seriesFor(moons, tides).flatMap((s) => s.nights);
    expect(nights).toHaveLength(49);
    for (const night of nights) expect(night.start, `${place.name} ${new Date(night.date).toISOString()}`).toBeDefined();
  }
});

it("won't pass off saved tides for dates it doesn't have", async () => {
  await expect(savedTides("9410660", parseWall("2030-03-01"), parseWall("2030-04-01"))).rejects.toThrow("don't cover");
});
