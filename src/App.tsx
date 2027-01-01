import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Beach, type BeachMood } from "./components/Beach";
import { Moon } from "./components/Moon";
import { NextArrow } from "./components/NextArrow";
import { Placeholder } from "./components/Placeholder";
import { PlacePicker } from "./components/PlacePicker";
import { SeasonCalendar, SeasonKey } from "./components/SeasonCalendar";
import { TideChart } from "./components/TideChart";
import type { Night } from "./lib/grunion";
import { type Place, savedPlace } from "./lib/places";
import { DAY, formatLongDate, formatMonthDay, formatShortDate, formatTime, nightOf } from "./lib/time";
import { type Grunion, useGrunion } from "./lib/useGrunion";

const CDFW = "https://wildlife.ca.gov/Fishing/Ocean/Grunion";

const hours = (n: Night) => (n.start && n.end ? `${formatTime(n.start)} to ${formatTime(n.end)}` : null);

function countdown(from: number, to: number) {
  const days = Math.round((to - from) / DAY);
  if (days <= 0) return "tonight";
  if (days === 1) return "tomorrow";
  return days < 21 ? `in ${days} days` : `in about ${Math.round(days / 7)} weeks`;
}

/** What the "right now" scene says, for each point in the cycle. */
function rightNow({ activity, next, now }: Grunion) {
  switch (activity.stage) {
    case "gathering": return { title: "Waiting for the tide", text: "They should be just offshore, waiting for the tide to peak and turn.", art: "Cartoon: grunion waiting in the waves" };
    case "running": return { title: "On the beach", text: "If the prediction holds, they're in the sand as you read this.", art: "Cartoon: grunion on the beach" };
    case "finished": return { title: "Back in the water", text: "Tonight's run should be over. The eggs are under the sand.", art: "Cartoon: freshly laid eggs" };
    case "incubating": {
      const day = Math.max(1, Math.round((nightOf(now) - activity.laid) / DAY));
      return {
        title: "Eggs in the sand",
        text: `It's been ${day} ${day === 1 ? "day" : "days"} since the last run. The eggs should hatch when the high tides return around ${formatMonthDay(activity.hatch.time)}.`,
        art: "Cartoon: eggs incubating",
      };
    }
    default: return { title: "Off for the season", text: `No eggs, no beach. They're swimming close to shore until about ${formatMonthDay(next.date)}.`, art: "Cartoon: grunion on their winter break" };
  }
}

/**
 * A "split" scene (the default) has words that scroll on the left and a picture that holds still on
 * the right. A "full" scene is one piece across the whole screen, with its question on top.
 */
type Scene = { id: string; question: string; show: ReactNode; mood: BeachMood; bigMoon?: boolean }
  & ({ layout?: "split"; text: ReactNode } | { layout: "full"; text?: undefined });

export function App() {
  const [place, setPlace] = useState<Place>(savedPlace);
  const [active, setActive] = useState(0);
  const main = useRef<HTMLElement>(null);
  const g = useGrunion(place);
  const { tonight, next, activity } = g;
  const over = activity.stage === "finished";
  const status = rightNow(g);

  const pick = (p: Place) => {
    setPlace(p);
    try { localStorage.setItem("place", p.id); } catch { /* fine, it just won't be remembered */ }
  };

  // The scene on the right belongs to whichever question crosses the middle of the screen.
  useEffect(() => {
    const sections = [...main.current!.querySelectorAll("section")];
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(sections.indexOf(e.target as HTMLElement))),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sections.forEach((s) => watcher.observe(s));
    return () => watcher.disconnect();
  }, []);

  const tideTrouble = (g.tideState === "saved" || g.tideState === "failed") && (
    <p className="trouble">
      {g.tideState === "saved"
        ? "NOAA's tide tables didn't load so tides are calculated from the last saved copy of times."
        : "NOAA's tide tables didn't load, so there are dates but no times."} <button type="button" onClick={g.retry}>Try again</button>
    </p>
  );
  const closed = [3, 4, 5].includes(new Date(next.date).getUTCMonth());

  const scenes: Scene[] = [
    {
      id: "tonight",
      question: "Are the grunion running tonight?",
      text: <>
        <p>From March through August, this small fish takes over beaches along the Pacific coast to get freaky and multiply by the thousands.</p>
        <p>Keep scrolling to find a viewing near you.</p>
      </>,
      show: <>
        <p className="answer">{tonight ? "Yes" : "No"}</p>
        {tonight ? (
          <p className="lede">{over ? "But you just missed it. It was due " : "Look for them "}<b>{hours(tonight) ?? "after the night's high tide"}</b></p>
        ) : (
          <p className="lede">Next run: <b>{formatLongDate(next.date)}</b>, {countdown(nightOf(g.now), next.date)}{hours(next) && <><br />{hours(next)}</>}</p>
        )}
        <p className="aside">Near {place.name}. <a href="#where">Somewhere else?</a></p>
      </>,
      mood: { tide: activity.stage === "running" ? 0.3 : tonight ? 1 : 0.45, ashore: activity.stage === "running", eggs: false },
    },
    {
      id: "where",
      question: "Where are you?",
      text: <>
        <p>Runs follow the high tide, and high tide reaches each beach at a slightly different time. Pick the spot closest to you.</p>
        <p>Grunion mostly live between Point Conception and Baja California. Nobody can promise which beach they'll choose, but lifeguards often know where they turned up last.</p>
      </>,
      show: <PlacePicker place={place} onPick={pick} />,
      mood: { tide: 0.25, ashore: false, eggs: false },
    },
    {
      id: "next",
      question: "When is the next grunion run?",
      text: <>
        <p>Each run lasts about four nights. Show up at high tide and stay for two hours. The second hour is usually better, and so are the second and third nights.</p>
        {closed
          ? <p><b>Look, don't touch.</b> April through June is closed season, so the fish are off limits. Keep your flashlight low and enjoy the show.</p>
          : <p><b>Thinking of catching some?</b> Outside the April to June closure, it's bare hands only, 30 fish at most, and anyone 16 or older needs a fishing license. <a href={CDFW}>Check the current rules</a> first.</p>}
      </>,
      show: <>
        <ol className="nights">
          {g.upcoming[0].nights.map((n) => (
            <li key={n.date} className={n.date < next.date ? "past" : ""}>
              <b>{formatShortDate(n.date)}</b>
              <span>{hours(n) ?? (g.tideState === "loading" ? "Checking the tide…" : "After high tide")}</span>
              {n.best && <em>Better odds</em>}
            </li>
          ))}
        </ol>
        <p className="aside">After that: {g.upcoming.slice(1).map((s) => `${formatMonthDay(s.nights[0].date)} to ${formatMonthDay(s.nights.at(-1)!.date)}`).join(", then ") || "see you next season"}.</p>
        <p className="aside">Run nights follow the method used by the <a href={CDFW}>California Department of Fish and Wildlife</a>. Tide times come from <a href="https://tidesandcurrents.noaa.gov/">NOAA Tides &amp; Currents</a>.</p>
        {tideTrouble}
      </>,
      mood: { tide: 0.8, ashore: false, eggs: false },
    },
    {
      id: "season",
      layout: "full",
      question: `When are all the ${g.year} grunion runs?`,
      show: <>
        <div className="season-intro">
          <p>Runs come in the nights after each full and new moon, as the highest tides start to drop. Hover over or tap a date for its time near {place.name}. <a href="#where" className="whole">Somewhere else?</a></p>
          <blockquote>“I don't know if the fish check the online calendar but it says they're running”<cite>r/longbeach</cite></blockquote>
          <SeasonKey />
        </div>
        <SeasonCalendar year={g.year} today={nightOf(g.now)} nights={g.series.flatMap((s) => s.nights)} phases={g.phases} tides={g.tides} />
      </>,
      mood: { tide: 0.8, ashore: false, eggs: false },
    },
    {
      id: "now",
      question: "What are the grunion up to right now?",
      text: <>
        <p>This is our best guess, going by the moon and the tides. Nobody has asked the fish.</p>
        <p>In season, their lives run on a two-week loop. Eggs go into the sand on the highest tides of the month, sit there while the tides are low, and hatch about ten days later when the high water comes back to shake them loose.</p>
        <p>Tonight's moon: {g.moon.name.toLowerCase()}, {Math.round(g.moon.lit * 100)}% lit.</p>
      </>,
      show: <>
        <div className="status">
          <Placeholder title={status.art} ratio="4 / 3" />
          <div><h3>{status.title}</h3><p>{status.text}</p></div>
        </div>
        <TideChart now={g.now} tides={g.tides} series={g.series} moons={g.moons} />
      </>,
      mood: { tide: 0, ashore: false, eggs: activity.stage === "incubating" || over },
      bigMoon: true,
    },
    {
      id: "how",
      question: "How do they work?",
      text: <>
        <p>A female rides a wave up the beach, arches her body and drills into the wet sand with her tail until only her head sticks out. Then she lays 1,600 to 3,600 eggs.</p>
        <p>Up to eight males curl around her to fertilize them. The whole thing takes about 30 seconds, and then everyone tries to catch a wave home.</p>
        <p>She may be back in two weeks. A female can spawn up to six times in a season.</p>
      </>,
      show: <Placeholder title="Drawing: grunion mating" note="Female tail-down in the sand, males curled around her" ratio="16 / 10" />,
      mood: { tide: 0.3, ashore: true, eggs: false },
    },
    {
      id: "why",
      question: "How do these fish know when to start a grunion run?",
      text: <>
        <p>Scientists don't know how grunion time their runs with the tides so precisely.</p>
        <p><b>One hypothesis:</b> they can feel the tiny changes in water pressure as the tide rises.</p>
        <footer><p><a href="#tonight">Back to the top</a></p></footer>
      </>,
      show: <>
        <Placeholder title="Photo: a school of grunion underwater" ratio="16 / 9" />
        <p className="lede small">They're also sensitive to too much light, too much noise, bad weather and temperature.</p>
      </>,
      mood: { tide: 0.6, ashore: false, eggs: false },
    },
  ];

  const { tide, ashore, eggs } = scenes[active].mood;
  const mood = useMemo(() => ({ tide, ashore, eggs }), [tide, ashore, eggs]);

  return (
    <>
      <Moon angle={g.moon.angle} className={scenes[active].bigMoon ? "sky-moon big" : "sky-moon"} />
      <Beach mood={mood} />
      <header><h1><a href="#tonight">Grunion</a></h1></header>
      <main ref={main}>
        {scenes.map((s, i) => (
          <section key={s.id} id={s.id} aria-label={s.question} className={`${s.layout ?? "split"}${i === active ? " active" : ""}`}>
            {s.layout !== "full" && (
              <div className="words">
                <h2>{s.question}</h2>
                {s.text}
              </div>
            )}
            <div className="stage" onFocusCapture={() => i !== active && document.getElementById(s.id)?.scrollIntoView()}>
              {s.layout === "full" && <h2>{s.question}</h2>}
              {s.show}
            </div>
          </section>
        ))}
      </main>
      <NextArrow scenes={scenes} active={active} />
      <a className="tides-link" href="tides/">See your local tide charts</a>
    </>
  );
}
