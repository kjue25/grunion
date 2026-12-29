import type { Night } from "../lib/grunion";
import { DAY, type Wall, formatMonthYear } from "../lib/time";

/** The month of the next run, as kept by the fish. */
export function FishCalendar({ month, nights }: { month: Wall; nights: Night[] }) {
  const d = new Date(month);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: (Wall | null)[] = [
    ...Array<null>(new Date(first).getUTCDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => first + i * DAY),
  ];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return (
    <table className="calendar">
      <caption>{formatMonthYear(first)}</caption>
      <thead><tr>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => <th key={w}>{w}</th>)}</tr></thead>
      <tbody>
        {weeks.map((week, i) => (
          <tr key={i}>
            {week.map((day, j) => {
              const run = day !== null && nights.some((n) => n.date === day);
              return <td key={j} className={run ? "run" : ""}>{day && new Date(day).getUTCDate()}{run && <span>run!</span>}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
