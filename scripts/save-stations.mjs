// Saves NOAA's list of tide stations to src/lib/stations.json, for finding the one nearest a visitor.
// Stations rarely change. Run `npm run save-stations` if one is missing.
import { writeFile } from "node:fs/promises";

const response = await fetch("https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions");
if (!response.ok) throw new Error(`NOAA answered ${response.status}`);
const { stations } = await response.json();
if (!(stations?.length > 3000)) throw new Error("NOAA sent too few stations");

// Some names shout: "LOS ANGELES (Outer Harbor)"
const calm = (name) => (/[A-Z]{4,}/.test(name) ? name.replace(/[A-Z]{3,}/g, (w) => (w === "USCG" ? w : w[0] + w.slice(1).toLowerCase())) : name);
const rows = stations.map((s) => JSON.stringify([s.id, calm(s.name.trim()) + (s.state ? `, ${s.state}` : ""), s.lat, s.lng]));
await writeFile(new URL("../src/lib/stations.json", import.meta.url), `[\n${rows.join(",\n")}\n]\n`);
console.log(rows.length, "stations");
