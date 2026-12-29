import type { Tide } from "./grunion";
import { type Wall, parseWall } from "./time";

const day = (w: Wall) => new Date(w).toISOString().slice(0, 10).replaceAll("-", "");

/** High and low tide predictions from NOAA. Free, no key, and works from the browser. */
export async function fetchTides(station: string, from: Wall, to: Wall, signal?: AbortSignal): Promise<Tide[]> {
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
