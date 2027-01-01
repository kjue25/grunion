import type { Tide } from "./grunion";
import { DAY, type Wall, parseWall } from "./time";

const PATIENCE = 6_000; // ms to wait for NOAA before using the saved copy

const day = (w: Wall) => new Date(w).toISOString().slice(0, 10).replaceAll("-", "");

type SavedTides = [time: string, feet: number, type: string][];
// One file per station, downloaded only if it's needed. Made by scripts/save-tides.mjs.
const saved = import.meta.glob<SavedTides>("./saved-tides/*.json", { import: "default" });

/** NOAA's predictions, or the saved copy of them when NOAA is down. */
export async function getTides(station: string, from: Wall, to: Wall, signal: AbortSignal): Promise<{ tides: Tide[]; source: "noaa" | "saved" }> {
  const attempt = new AbortController();
  const stop = () => attempt.abort();
  signal.addEventListener("abort", stop);
  const timer = setTimeout(stop, PATIENCE);
  try {
    return { tides: await fetchTides(station, from, to, attempt.signal), source: "noaa" };
  } catch (error) {
    if (signal.aborted) throw error;
    console.warn("NOAA didn't answer, using the saved tides", error);
    return { tides: await savedTides(station, from, to), source: "saved" };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}

export async function savedTides(station: string, from: Wall, to: Wall): Promise<Tide[]> {
  const load = saved[`./saved-tides/${station}.json`];
  if (!load) throw new Error(`No saved tides for station ${station}`);
  const all = (await load()).map(([t, feet, type]): Tide => ({ time: parseWall(t), feet, high: type === "H" }));
  if (all[0].time > from + DAY || all.at(-1)!.time < to) throw new Error("The saved tides don't cover these dates");
  return all.filter((t) => t.time >= from && t.time < to + DAY);
}

/** High and low tide predictions from NOAA. Free, no key, and works from the browser. */
async function fetchTides(station: string, from: Wall, to: Wall, signal: AbortSignal): Promise<Tide[]> {
  const cacheKey = `tides:${station}:${day(from)}:${day(to)}`;
  try {
    const hit = sessionStorage.getItem(cacheKey);
    if (hit) return JSON.parse(hit);
  } catch { /* storage can be blocked; just fetch */ }

  const query = new URLSearchParams({
    product: "predictions", interval: "hilo", datum: "MLLW", units: "english",
    time_zone: "lst_ldt", format: "json", station, begin_date: day(from), end_date: day(to),
  });
  const response = await fetch(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${query}`, { signal });
  const body = await response.json();
  if (!Array.isArray(body.predictions)) throw new Error(body.error?.message ?? "NOAA sent no predictions");

  const tides = body.predictions.map((p: { t: string; v: string; type: string }): Tide => ({
    time: parseWall(p.t), feet: Number(p.v), high: p.type.startsWith("H"),
  }));
  try { sessionStorage.setItem(cacheKey, JSON.stringify(tides)); } catch { /* fine */ }
  return tides;
}

/** The height between a high and a low, which tides follow roughly as a cosine. */
export function heightAt(tides: Tide[], time: Wall): number | null {
  const i = tides.findIndex((t) => t.time > time);
  if (i < 1) return null;
  const before = tides[i - 1], after = tides[i];
  const along = (time - before.time) / (after.time - before.time);
  return before.feet + ((after.feet - before.feet) * (1 - Math.cos(Math.PI * along))) / 2;
}

/** "4.9 ft", and never "-0.0 ft". */
export const formatFeet = (feet: number) => `${(Math.round(feet * 10) / 10 || 0).toFixed(1)} ft`;
