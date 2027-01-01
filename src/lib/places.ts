/** NOAA tide prediction stations, north to south. */
export type Place = { id: string; name: string; station: string; lat: number; lng: number };

export const PLACES: Place[] = [
  { id: "santa-barbara", name: "Santa Barbara", station: "9411340", lat: 34.4046, lng: -119.6925 },
  { id: "ventura", name: "Ventura", station: "9411189", lat: 34.2667, lng: -119.283 },
  { id: "santa-monica", name: "Santa Monica", station: "9410840", lat: 34.0083, lng: -118.5 },
  { id: "los-angeles", name: "San Pedro & Long Beach", station: "9410660", lat: 33.72, lng: -118.272 },
  { id: "newport", name: "Newport Beach", station: "9410583", lat: 33.6, lng: -117.9 },
  { id: "la-jolla", name: "La Jolla", station: "9410230", lat: 32.8669, lng: -117.2571 },
  { id: "imperial-beach", name: "Imperial Beach", station: "9410120", lat: 32.5783, lng: -117.135 },
];

export const DEFAULT_PLACE = PLACES[3];

/** The beach this visitor picked last time. */
export function savedPlace() {
  try { return PLACES.find((p) => p.id === localStorage.getItem("place")) ?? DEFAULT_PLACE; }
  catch { return DEFAULT_PLACE; }
}

export function nearestPlace(lat: number, lng: number): { place: Place; miles: number } {
  const milesTo = (p: Place) =>
    Math.hypot((p.lat - lat) * 69, (p.lng - lng) * 69 * Math.cos((lat * Math.PI) / 180));
  const place = PLACES.reduce((a, b) => (milesTo(b) < milesTo(a) ? b : a));
  return { place, miles: milesTo(place) };
}

/** Rough coastline for the map, Point Conception to the border. */
export const COAST: [lat: number, lng: number][] = [
  [34.58, -120.65], [34.45, -120.47], [34.47, -120.23], [34.46, -120.0], [34.41, -119.84],
  [34.4, -119.69], [34.42, -119.6], [34.35, -119.43], [34.27, -119.28], [34.15, -119.21],
  [34.09, -119.08], [34.04, -118.9], [34.0, -118.81], [34.03, -118.68], [34.01, -118.5],
  [33.91, -118.43], [33.84, -118.4], [33.77, -118.42], [33.71, -118.29], [33.75, -118.18],
  [33.66, -118.0], [33.6, -117.9], [33.46, -117.71], [33.38, -117.58], [33.2, -117.39],
  [33.02, -117.28], [32.87, -117.255], [32.84, -117.28], [32.76, -117.25], [32.67, -117.24],
  [32.68, -117.17], [32.58, -117.135], [32.45, -117.12],
];
