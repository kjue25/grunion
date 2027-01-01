import { useEffect, useMemo, useState } from "react";
import { type Tide, activityAt, moonAt, moonsBetween, phasesBetween, seasonYear, seriesFor } from "./grunion";
import type { Place } from "./places";
import { DAY, MINUTE, nightOf, parseWall, startOfDay, toWall } from "./time";
import { getTides } from "./tides";

/** `?now=2027-04-07T21:30` previews the site at another California time. */
const preview = new URLSearchParams(window.location.search).get("now");
const offset = (() => {
  if (!preview) return 0;
  const shift = parseWall(preview) - toWall(new Date());
  return Number.isFinite(shift) ? shift : 0;
})();
const currentDate = () => new Date(Date.now() + offset);

export function useGrunion(place: Place) {
  const [date, setDate] = useState(currentDate);
  const [tides, setTides] = useState<Tide[]>([]);
  const [tideState, setTideState] = useState<"loading" | "ready" | "saved" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setDate(currentDate()), MINUTE / 2);
    return () => clearInterval(timer);
  }, []);

  const now = toWall(date);
  const today = startOfDay(now);

  // The moon needs no network, so run nights are known even if NOAA is down.
  const { moons, phases, year, range } = useMemo(() => {
    const at = currentDate().getTime();
    const year = seasonYear(toWall(new Date(at)));
    const opens = Date.UTC(year, 2, 1), closes = Date.UTC(year, 8, 1);
    const moons = moonsBetween(new Date(Math.min(at - 24 * DAY, opens - 9 * DAY)), new Date(Math.max(at + 290 * DAY, closes + 16 * DAY)));
    const phases = phasesBetween(new Date(opens - DAY), new Date(closes + DAY));
    const upcoming = seriesFor(moons, []).filter((s) => s.nights.at(-1)!.date >= today - DAY);
    const end = Math.max(today + 18 * DAY, upcoming[Math.min(2, upcoming.length - 1)].nights.at(-1)!.date + 2 * DAY);
    return { moons, phases, year, range: { from: Math.min(today - 16 * DAY, opens - 2 * DAY), to: Math.max(end, closes + 2 * DAY) } };
  }, [today]);

  useEffect(() => {
    const abort = new AbortController();
    setTides([]);
    setTideState("loading");
    getTides(place.station, range.from, range.to, abort.signal)
      .then(({ tides, source }) => {
        if (abort.signal.aborted) return;
        setTides(tides);
        setTideState(source === "saved" ? "saved" : "ready");
      })
      .catch((error) => {
        if (abort.signal.aborted) return;
        console.error("Could not load tides", error);
        setTideState("failed");
      });
    return () => abort.abort();
  }, [place.station, range, attempt]);

  const series = useMemo(() => seriesFor(moons, tides), [moons, tides]);
  const activity = activityAt(now, series, moons);
  const nights = series.flatMap((s) => s.nights);
  const tonight = nights.find((n) => n.date === nightOf(now));
  // A night stops being "next" once its two hours are up.
  const isAhead = (n: (typeof nights)[number]) => n.date >= nightOf(now) && !(n.end && now >= n.end);

  return {
    now, moons, phases, year, tides, tideState, series, activity, tonight,
    next: nights.find(isAhead)!,
    upcoming: series.filter((s) => s.nights.some(isAhead)).slice(0, 3),
    moon: moonAt(date),
    retry: () => setAttempt((n) => n + 1),
  };
}

export type Grunion = ReturnType<typeof useGrunion>;
