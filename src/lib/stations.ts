import type { Place } from "./places";

type Row = [id: string, name: string, lat: number, lng: number];

const RAD = Math.PI / 180;
export function milesBetween(aLat: number, aLng: number, bLat: number, bLng: number) {
  const h = Math.sin(((bLat - aLat) * RAD) / 2) ** 2
    + Math.cos(aLat * RAD) * Math.cos(bLat * RAD) * Math.sin(((bLng - aLng) * RAD) / 2) ** 2;
  return 2 * 3959 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The closest of NOAA's tide stations. The list is only downloaded once someone shares a location. */
export async function nearestStation(lat: number, lng: number): Promise<{ place: Place; miles: number }> {
  const rows = (await import("./stations.json")).default as Row[];
  let best = rows[0], miles = Infinity;
  for (const row of rows) {
    const away = milesBetween(lat, lng, row[2], row[3]);
    if (away < miles) { best = row; miles = away; }
  }
  const [station, name, sLat, sLng] = best;
  return { place: { id: station, name, station, lat: sLat, lng: sLng }, miles };
}
