import { useEffect, useState } from "react";
import { DayChart } from "./components/DayChart";
import type { Tide } from "./lib/grunion";
import { PLACES, type Place, nearestPlace, savedPlace } from "./lib/places";
import { nearestStation } from "./lib/stations";
import { formatFeet, getTides, heightAt, savedTides } from "./lib/tides";
import { CALIFORNIA, DAY, MINUTE, formatShortDate, formatTime, startOfDay, toWall } from "./lib/time";

/** Where the tides are for. A visitor's own spot runs on their own clock; our beaches run on California's. */
type Spot = { place: Place; zone: string };
type Loaded = { tides: Tide[]; state: "loading" | "ready" | "saved" | "failed"; from?: string };

const DAYS = 7;
const SUBSTITUTE_MILES = 30; // how far away a saved beach can be and still stand in for a station

export function LocalTides() {
  const [spot, setSpot] = useState<Spot>(() => ({ place: savedPlace(), zone: CALIFORNIA }));
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(() => new Date());
  const [loaded, setLoaded] = useState<Loaded>({ tides: [], state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const { place, zone } = spot;

  /** On arrival a refusal needs no words, since the other choices are right there. After a click it does. */
  const locate = (asked: boolean) => {
    if (!navigator.geolocation) return setMessage(asked ? "This browser can't share a location. Pick a beach instead." : "");
    setMessage("Finding you… Allow your location if your browser asks.");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { place, miles } = await nearestStation(coords.latitude, coords.longitude);
          setSpot({ place, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
          setMessage(miles < 1 ? "That's the closest tide station, less than a mile from you."
            : `That's the closest tide station, about ${Math.round(miles)} ${Math.round(miles) === 1 ? "mile" : "miles"} from you.`);
        } catch {
          setMessage("We couldn't load the list of tide stations. Try again, or pick a beach.");
        }
      },
      () => setMessage(asked ? "We couldn't get your location. Check that your browser allows it, or pick a beach." : ""),
      { timeout: 10_000, maximumAge: 5 * MINUTE },
    );
  };
  useEffect(() => locate(false), []);

  useEffect(() => {
    const timer = setInterval(() => setDate(new Date()), MINUTE / 2);
    return () => clearInterval(timer);
  }, []);

  const now = toWall(date, zone);
  const today = startOfDay(now);

  useEffect(() => {
    const abort = new AbortController();
    // A day extra on each side, so the curve has somewhere to come from and go to
    const from = today - DAY, to = today + DAYS * DAY;
    setLoaded({ tides: [], state: "loading" });
    getTides(place.station, from, to, abort.signal)
      .then(({ tides, source }): Loaded => ({ tides, state: source === "saved" ? "saved" : "ready" }))
      .catch(async (error): Promise<Loaded> => {
        const near = nearestPlace(place.lat, place.lng);
        if (abort.signal.aborted || near.miles > SUBSTITUTE_MILES) throw error;
        return { tides: await savedTides(near.place.station, from, to), state: "saved", from: near.place.name };
      })
      .then((next) => { if (!abort.signal.aborted) setLoaded(next); })
      .catch((error) => {
        if (abort.signal.aborted) return;
        console.error("Could not load tides", error);
        setLoaded({ tides: [], state: "failed" });
      });
    return () => abort.abort();
  }, [place, today, attempt]);

  const { tides, state } = loaded;
  const next = tides.find((t) => t.time > now);
  const height = heightAt(tides, now);
  const days = Array.from({ length: DAYS }, (_, i) => today + i * DAY)
    .map((day) => ({ day, turns: tides.filter((t) => t.time >= day && t.time < day + DAY) }));
  const known = PLACES.find((p) => p.station === place.station);

  return (
    <>
      <header><h1><a href="../">Grunion Run Club</a></h1></header>
      <main className="local">
        <h2>Your local tides</h2>
        <p className="lede"><b>{place.name}</b></p>
        <div className="elsewhere">
          <button type="button" onClick={() => locate(true)}>Use my location</button>
          <label>
            or pick a beach{" "}
            <select value={known?.id ?? ""} onChange={(e) => {
              const picked = PLACES.find((p) => p.id === e.target.value);
              if (picked) { setSpot({ place: picked, zone: CALIFORNIA }); setMessage(""); }
            }}>
              {!known && <option value="">Near you</option>}
              {PLACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        </div>
        <p className="aside" role="status">{message}</p>

        {next && height !== null && (
          <p className="lede">The tide is {next.high ? "coming in" : "going out"}, at about {formatFeet(height)}. {next.high ? "High" : "Low"} tide is at <b>{formatTime(next.time)}</b>.</p>
        )}
        {state === "loading" && <p>Checking the tide…</p>}
        {(state === "saved" || state === "failed") && (
          <p className="trouble">
            {state === "saved"
              ? `NOAA's tide tables didn't load so tides are calculated from the last saved copy of times${loaded.from ? ` for ${loaded.from}, the closest beach we have saved` : ""}.`
              : "NOAA's tide tables didn't load, and we don't have a saved copy for this spot."} <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </p>
        )}

        {tides.length > 0 && <>
          <DayChart now={now} tides={tides} />
          <h3>The next seven days</h3>
          <ol className="week">
            {days.map(({ day, turns }) => (
              <li key={day}>
                <b>{day === today ? "Today" : formatShortDate(day)}</b>
                <ul>
                  {turns.map((t) => (
                    <li key={t.time} className={t.time < now ? "past" : ""}>
                      <em className={t.high ? "high" : ""}>{t.high ? "High" : "Low"}</em> {formatTime(t.time)} <span>{formatFeet(t.feet)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </>}

        <footer>
          <p>High and low tide times are taken from <a href={`https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=${place.station}`}>NOAA's Tides &amp; Currents</a> data. Heights in between are estimated and shouldn't be used for navigation.</p>
          <p>Your location stays in your browser. We only use it to find the closest station.</p>
          <p><a href="../">Are the grunion running tonight?</a></p>
        </footer>
      </main>
    </>
  );
}
