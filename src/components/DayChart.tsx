import { type PointerEvent, useState } from "react";
import type { Tide } from "../lib/grunion";
import { formatFeet, heightAt } from "../lib/tides";
import { HOUR, MINUTE, type Wall, formatShortDate, formatTime, startOfDay } from "../lib/time";

const W = 640, H = 260, LEFT = 38, RIGHT = 12, TOP = 30, BOTTOM = 28, SPAN = 24 * HOUR;

/** The water going up and down over one day. */
export function DayChart({ now, tides }: { now: Wall; tides: Tide[] }) {
  const [hover, setHover] = useState<Wall | null>(null);
  const from = startOfDay(now);
  const points: { time: Wall; feet: number }[] = [];
  for (let time = from; time <= from + SPAN; time += 10 * MINUTE) {
    const feet = heightAt(tides, time);
    if (feet !== null) points.push({ time, feet });
  }
  if (points.length < 2) return null;

  const max = Math.ceil(Math.max(...points.map((p) => p.feet)) + 0.2), min = Math.floor(Math.min(...points.map((p) => p.feet)) - 0.2);
  const x = (w: Wall) => LEFT + ((w - from) / SPAN) * (W - LEFT - RIGHT);
  const y = (ft: number) => TOP + ((max - ft) / (max - min)) * (H - TOP - BOTTOM);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.time).toFixed(1)} ${y(p.feet).toFixed(1)}`).join("");
  const turns = tides.filter((t) => t.time >= from && t.time < from + SPAN);
  const here = heightAt(tides, now);
  const picked = hover === null ? null : { time: hover, feet: heightAt(tides, hover) };

  const seek = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = (((e.clientX - box.left) / box.width) * W - LEFT) / (W - LEFT - RIGHT);
    setHover(from + Math.min(1, Math.max(0, at)) * SPAN);
  };

  return (
    <figure className="chart">
      <figcaption>Today, {formatShortDate(from)}, in feet</figcaption>
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} onPointerMove={seek} onPointerDown={seek} onPointerLeave={() => setHover(null)} role="img"
          aria-label={`Tide height through the day. ${turns.map((t) => `${t.high ? "High" : "Low"} ${formatTime(t.time)}, ${formatFeet(t.feet)}`).join(". ")}.`}>
          {[min, (min + max) / 2, max].map((ft) => (
            <g key={ft}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(ft)} y2={y(ft)} className="grid" />
              <text x={LEFT - 8} y={y(ft) + 4} textAnchor="end">{ft}</text>
            </g>
          ))}
          {["12 am", "6 am", "12 pm", "6 pm", "12 am"].map((label, i) => (
            <text key={i} x={x(from + i * 6 * HOUR)} y={H - 6} textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"}>{label}</text>
          ))}
          <path d={`${line}L${x(points.at(-1)!.time)} ${H - BOTTOM}L${x(points[0].time)} ${H - BOTTOM}Z`} className="water" />
          <path d={line} className="tide-line" />
          {turns.map((t) => <circle key={t.time} cx={x(t.time)} cy={y(t.feet)} r="4" className="turn" />)}
          {here !== null && (
            <g>
              <line x1={x(now)} x2={x(now)} y1={TOP - 8} y2={H - BOTTOM} className="now-line" />
              <text x={Math.min(W - 30, Math.max(LEFT + 16, x(now)))} y={TOP - 14} textAnchor="middle" className="today">Now</text>
              <circle cx={x(now)} cy={y(here)} r="6" className="here" />
            </g>
          )}
          {picked && picked.feet !== null && (
            <g className="crosshair">
              <line x1={x(picked.time)} x2={x(picked.time)} y1={TOP - 6} y2={H - BOTTOM} />
              <circle cx={x(picked.time)} cy={y(picked.feet)} r="5" />
            </g>
          )}
        </svg>
        {picked && picked.feet !== null && (
          <div className="tip" style={{ left: `${Math.min(84, Math.max(16, (x(picked.time) / W) * 100))}%` }}>
            <strong>{formatFeet(picked.feet)}</strong> around {formatTime(picked.time)}
          </div>
        )}
      </div>
    </figure>
  );
}
