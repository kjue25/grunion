import { useState } from "react";
import { COAST, PLACES, type Place, nearestPlace } from "../lib/places";

const x = (lng: number) => (lng + 120.75) * 83.4;
const y = (lat: number) => (34.75 - lat) * 100;
const coast = COAST.map(([lat, lng]) => `${x(lng).toFixed(1)} ${y(lat).toFixed(1)}`).join("L");

export function PlacePicker({ place, onPick }: { place: Place; onPick: (p: Place) => void }) {
  const [message, setMessage] = useState("");

  const locate = () => {
    if (!navigator.geolocation) return setMessage("This browser can't share a location. Pick a spot from the list.");
    setMessage("Finding you…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const { place, miles } = nearestPlace(coords.latitude, coords.longitude);
        onPick(place);
        setMessage(miles > 100
          ? `You're about ${Math.round(miles)} miles from the nearest grunion beach on our list, ${place.name}.`
          : `Closest to you: ${place.name}.`);
      },
      () => setMessage("We couldn't get your location. Pick a spot from the list."),
      { timeout: 10_000 },
    );
  };

  return (
    <div className="where">
      <svg className="map" viewBox="0 0 330 232" aria-hidden="true">
        <path d={`M${coast}L330 230L330 0L0 0Z`} className="land" />
        <path d={`M${coast}`} className="coast" />
        {PLACES.map((p) => (
          <g key={p.id} transform={`translate(${x(p.lng)} ${y(p.lat)})`} onClick={() => onPick(p)} className={p === place ? "pin on" : "pin"}>
            <circle r="13" fill="transparent" />
            <circle r={p === place ? 7 : 4} className="dot" />
          </g>
        ))}
      </svg>
      <fieldset>
        <legend className="sr-only">Nearest beach area</legend>
        {PLACES.map((p) => (
          <label key={p.id}>
            <input type="radio" name="place" checked={p === place} onChange={() => onPick(p)} />
            {p.name}
          </label>
        ))}
      </fieldset>
      <button type="button" onClick={locate}>Use my location</button>
      <p role="status">{message}</p>
    </div>
  );
}
