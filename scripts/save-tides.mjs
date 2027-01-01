// Saves NOAA's tide predictions to src/lib/saved-tides/, the site's backup for when NOAA is down.
// Run `npm run save-tides` once a year. It covers last December through the April after next
// New Year, because the site looks ahead to the next season's first runs.
import { readFile, writeFile } from "node:fs/promises";

const year = Number(process.argv[2] ?? new Date().getFullYear());
const places = await readFile(new URL("../src/lib/places.ts", import.meta.url), "utf8");
const stations = [...places.matchAll(/station: "(\d+)"/g)].map((m) => m[1]);

// Download everything before writing anything, so a failure can't leave half a set.
const files = [];
for (const station of stations) {
  const query = new URLSearchParams({
    product: "predictions", interval: "hilo", datum: "MLLW", units: "english", time_zone: "lst_ldt",
    format: "json", station, begin_date: `${year - 1}1201`, end_date: `${year + 1}0430`,
  });
  const response = await fetch(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${query}`);
  if (!response.ok) throw new Error(`NOAA answered ${response.status} for station ${station}`);
  const { predictions, error } = await response.json();
  if (!predictions || predictions.length < 1500) throw new Error(`Station ${station}: ${error?.message ?? "too few tides"}`);
  files.push([station, predictions]);
}
for (const [station, predictions] of files) {
  const rows = predictions.map((p) => JSON.stringify([p.t, Number(p.v), p.type[0]]));
  await writeFile(new URL(`../src/lib/saved-tides/${station}.json`, import.meta.url), `[\n${rows.join(",\n")}\n]\n`);
  console.log(station, rows.length, predictions[0].t, "to", predictions.at(-1).t);
}
