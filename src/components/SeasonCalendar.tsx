import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";
import type { Night, Phase, Tide } from "../lib/grunion";
import { nightHighs } from "../lib/grunion";
import { formatFeet } from "../lib/tides";
import { DAY, type Wall, formatLongDate, formatMonth, formatTime, startOfDay } from "../lib/time";
import { Moon } from "./Moon";

const MONTHS = [2, 3, 4, 5, 6, 7]; // March to August
const CLOSED = [3, 4, 5];
/** How many week rows a month needs, given the tallest month beside it. */
const rowsFor = (year: number, month: number) => {
  const beside = month < 5 ? [2, 3, 4] : [5, 6, 7];
  return Math.max(...beside.map((m) => Math.ceil((new Date(Date.UTC(year, m, 1)).getUTCDay() + new Date(Date.UTC(year, m + 1, 0)).getUTCDate()) / 7)));
};
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const H = 100; // the tide drawing is stretched to fit its week, so units are arbitrary

type Props = { year: number; today: Wall; nights: Night[]; phases: Phase[]; tides: Tide[] };
type Picked = { day: Wall; left: number; top: number; below: boolean };

/**
 * Every run of the season at once. The water behind the dates is the height of each night's high
 * tide, so you can see runs follow the peaks that come with the full and new moons.
 */
export function SeasonCalendar({ year, today, nights, phases, tides }: Props) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const runs = new Map(nights.map((n) => [n.date, n]));
  const moons = new Map(phases.map((p) => [startOfDay(p.time), p]));
  const highs = nightHighs(tides, Date.UTC(year, 2, 0), Date.UTC(year, 8, 1));
  const byDay = new Map(highs.map((h) => [h.night, h]));
  const feet = highs.map((h) => h.feet);
  const low = Math.min(...feet), high = Math.max(...feet);
  const y = (ft: number) => H * (0.88 - 0.68 * ((ft - low) / (high - low || 1)));

  const pick = (day: Wall, cell: HTMLElement) => {
    const a = cell.getBoundingClientRect(), b = box.current!.getBoundingClientRect();
    const half = 130, below = a.top - b.top < 120;
    setPicked({
      day, below, top: (below ? a.bottom : a.top) - b.top,
      left: Math.min(b.width - half, Math.max(half, a.left + a.width / 2 - b.left)),
    });
  };
  const drop = () => setPicked(null);
  // A tap has no "leave", so only a mouse closes the note by moving off
  const leave = (e: PointerEvent) => e.pointerType === "mouse" && drop();
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && drop();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  /** Water across one week, as a smooth line through each night's high tide. */
  const water = (days: Wall[]) => {
    const points = highs.filter((h) => h.night >= days[0] - 2 * DAY && h.night <= days.at(-1)! + 2 * DAY)
      .map((h) => [((h.night - days[0]) / DAY + 0.5) * 10, y(h.feet)]);
    if (points.length < 2) return "";
    const curve = points.slice(1).map(([px, py], i) => {
      const [qx, qy] = points[i], mid = (qx + px) / 2;
      return `C${mid} ${qy.toFixed(1)} ${mid} ${py.toFixed(1)} ${px} ${py.toFixed(1)}`;
    }).join("");
    return `M${points[0][0]} ${points[0][1].toFixed(1)}${curve}L${points.at(-1)![0]} ${H}L${points[0][0]} ${H}Z`;
  };

  const note = picked && { run: runs.get(picked.day), tide: byDay.get(picked.day), moon: moons.get(picked.day) };

  return (
    <div className="season" ref={box}>
      <div className="months">
        {MONTHS.map((month) => {
          const first = Date.UTC(year, month, 1), count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
          const lead = new Date(first).getUTCDay();
          const weeks: Wall[][] = [];
          for (let d = 0; d < count; d++) {
            const w = Math.floor((d + lead) / 7);
            (weeks[w] ??= []).push(first + d * DAY);
          }
          return (
            <div key={month} className="month" style={{ "--weeks": rowsFor(year, month) } as CSSProperties} role="group" aria-label={`${formatMonth(first)} ${year}`}>
              <h3>{formatMonth(first)} {CLOSED.includes(month) && <small>watch only</small>}</h3>
              <div className="week-row heads" aria-hidden="true">{WEEKDAYS.map((w, i) => <span key={i}>{w}</span>)}</div>
              {weeks.map((days, w) => {
                const start = w === 0 ? lead : 0, d = water(days), clip = `runs-${month}-${w}`;
                const runDays = days.map((day, i) => ({ day, i })).filter(({ day }) => runs.has(day));
                return (
                  <div key={w} className="week-row">
                    <svg viewBox={`0 0 ${days.length * 10} ${H}`} preserveAspectRatio="none" aria-hidden="true"
                      style={{ left: `${(start / 7) * 100}%`, width: `${(days.length / 7) * 100}%` }}>
                      <clipPath id={clip}>{runDays.map(({ i }) => <rect key={i} x={i * 10} width="10" height={H} />)}</clipPath>
                      {runDays.map(({ i }) => <rect key={i} x={i * 10} width="10" height={H} className="run-sky" />)}
                      <path d={d} className="season-water" />
                      <path d={d} className="run-water" clipPath={`url(#${clip})`} />
                    </svg>
                    {days.map((day, i) => {
                      const run = runs.get(day), moon = moons.get(day);
                      const props = {
                        className: `day${run ? " run" : ""}${run?.best ? " best" : ""}${day < today ? " past" : ""}${day === today ? " tonight" : ""}${picked?.day === day ? " picked" : ""}`,
                        style: i === 0 ? { gridColumnStart: start + 1 } : undefined,
                        onPointerEnter: (e: PointerEvent<HTMLElement>) => pick(day, e.currentTarget),
                        // The scene can appear under a mouse that is already there
                        onPointerMove: (e: PointerEvent<HTMLElement>) => picked?.day !== day && pick(day, e.currentTarget),
                        onPointerLeave: leave,
                      };
                      const inside = <>{new Date(day).getUTCDate()}{moon && <Moon angle={moon.angle} />}</>;
                      return run ? (
                        <button key={day} type="button" {...props} onFocus={(e) => pick(day, e.currentTarget)} onBlur={drop}
                          onClick={(e) => pick(day, e.currentTarget)}
                          aria-label={`${formatLongDate(day)}: run ${hoursOf(run) ?? "after high tide"}${run.best ? ", better odds" : ""}${moon ? `, ${moon.name}` : ""}`}>
                          {inside}
                        </button>
                      ) : <span key={day} {...props}>{inside}</span>;
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {picked && note && (
        <div className={`note${picked.below ? " below" : ""}`} style={{ left: picked.left, top: picked.top }}>
          <strong>{formatLongDate(picked.day)}</strong>
          {note.run ? <b>{hoursOf(note.run) ?? "After the night's high tide"}</b> : <span>No run expected</span>}
          {note.run?.best && <span>Better odds than most nights</span>}
          {note.tide && <span>High tide {formatTime(note.tide.time)}, {formatFeet(note.tide.feet)}</span>}
          {note.moon && <span>{note.moon.name}</span>}
        </div>
      )}
    </div>
  );
}

const hoursOf = (n: Night) => (n.start && n.end ? `${formatTime(n.start)} to ${formatTime(n.end)}` : null);

export function SeasonKey() {
  return (
    <ul className="season-key">
      <li><i className="k-run" /> Run night</li>
      <li><i className="k-run k-best" /> Better odds</li>
      <li><i className="k-water" /> Night's high tide</li>
      <li><Moon angle={180} /> Full moon</li>
      <li><Moon angle={0} /> New moon</li>
      <li><Moon angle={90} /> Quarter</li>
    </ul>
  );
}
