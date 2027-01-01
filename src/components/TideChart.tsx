import { type PointerEvent, type ReactNode, useState } from "react";
import { type Moon as MoonEvent, type Series, dailyHighs } from "../lib/grunion";
import type { Tide } from "../lib/grunion";
import { DAY, type Wall, formatMonthDay, formatShortDate, formatTime, nightOf } from "../lib/time";
import { Moon } from "./Moon";

const W = 640, H = 210, LEFT = 38, RIGHT = 12, TOP = 44, BOTTOM = 26;

/**
 * A live version of the "sun, moon, earth, tides and grunion" diagram. Tonight sits in the middle, so
 * children go centered right under it, and still show when there are no tides to draw.
 */
export function TideChart({ now, tides, series, moons, children }: { now: Wall; tides: Tide[]; series: Series[]; moons: MoonEvent[]; children?: ReactNode }) {
  const [hover, setHover] = useState<number | null>(null);
  const today = nightOf(now);
  const from = today - 14 * DAY, to = today + 15 * DAY;
  const points = dailyHighs(tides, from, to);
  if (points.length < 2) return children;

  const max = Math.ceil(Math.max(...points.map((p) => p.feet))), min = Math.floor(Math.min(...points.map((p) => p.feet)));
  const x = (w: Wall) => LEFT + ((w - from) / (to - from)) * (W - LEFT - RIGHT);
  const y = (ft: number) => TOP + ((max - ft) / (max - min)) * (H - TOP - BOTTOM);
  const line = (ps: typeof points) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.night).toFixed(1)} ${y(p.feet).toFixed(1)}`).join("");
  const isRun = (night: Wall) => series.some((s) => s.nights.some((n) => n.date === night));
  const runs = series.map((s) => points.filter((p) => s.nights.some((n) => n.date === p.night))).filter((ps) => ps.length);
  const here = points.find((p) => p.night === today);
  const picked = hover === null ? null : points[hover];

  const seek = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * W;
    setHover(points.reduce((best, p, i) => (Math.abs(x(p.night) - at) < Math.abs(x(points[best].night) - at) ? i : best), 0));
  };

  return (
    <figure className="chart">
      <figcaption>
        Highest tide each day, in feet
        {runs.length > 0 && <span className="key"><i /> Run nights</span>}
      </figcaption>
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} onPointerMove={seek} onPointerLeave={() => setHover(null)} role="img"
          aria-label={`Highest tide each day from ${formatMonthDay(from)} to ${formatMonthDay(to)}. Values are in the table below.`}>
          {[min, (min + max) / 2, max].map((ft) => (
            <g key={ft}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(ft)} y2={y(ft)} className="grid" />
              <text x={LEFT - 8} y={y(ft) + 4} textAnchor="end">{ft}</text>
            </g>
          ))}
          {[from, today, to].map((w, i) => (
            <text key={w} x={x(w)} y={H - 6} textAnchor={(["start", "middle", "end"] as const)[i]} className={i === 1 ? "today" : ""}>
              {i === 1 ? "Tonight" : formatMonthDay(w)}
            </text>
          ))}
          {moons.filter((m) => m.time > from && m.time < to).map((m) => (
            <g key={m.time} transform={`translate(${Math.min(W - 34, Math.max(LEFT + 24, x(m.time)))} 0)`}>
              <svg x="-8" y="1" width="16" height="16"><Moon angle={m.kind === "full" ? 180 : 0} /></svg>
              <text y="31" textAnchor="middle">{m.kind === "full" ? "Full" : "New"}</text>
            </g>
          ))}
          <path d={line(points)} className="tide-line" />
          {runs.map((ps) => <path key={ps[0].night} d={line(ps)} className="run-line" />)}
          {here && <circle cx={x(here.night)} cy={y(here.feet)} r="6" className="here" />}
          {picked && (
            <g className="crosshair">
              <line x1={x(picked.night)} x2={x(picked.night)} y1={TOP - 6} y2={H - BOTTOM} />
              <circle cx={x(picked.night)} cy={y(picked.feet)} r="5" />
            </g>
          )}
        </svg>
        {picked && (
          <div className="tip" style={{ left: `${Math.min(84, Math.max(16, (x(picked.night) / W) * 100))}%` }}>
            <strong>{picked.feet.toFixed(1)} ft</strong> {formatShortDate(picked.time)}, {formatTime(picked.time)}
            {isRun(picked.night) && <em>Run night</em>}
          </div>
        )}
      </div>
      {children}
      <details>
        <summary>Show as a table</summary>
        <div className="scroller">
          <table>
            <thead><tr><th>Highest tide</th><th>Time</th><th>Feet</th><th>Are the grunions running?</th></tr></thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.night}><td>{formatShortDate(p.time)}</td><td>{formatTime(p.time)}</td><td>{p.feet.toFixed(1)}</td><td>{isRun(p.night) ? "Yes" : "No"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
