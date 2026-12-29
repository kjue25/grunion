import { type MouseEvent, useRef } from "react";

/** The V that points to the next question. Gone on the last one. */
export function NextArrow({ scenes, active }: { scenes: { id: string; question: string }[]; active: number }) {
  // Clicks that land mid-scroll count from where the scroll is headed, so quick ones add up.
  const heading = useRef({ to: 0, at: -Infinity });
  const next = scenes[active + 1];
  if (!next) return null;

  const go = (e: MouseEvent) => {
    e.preventDefault();
    const midScroll = e.timeStamp - heading.current.at < 1000;
    const to = Math.min((midScroll ? heading.current.to : active) + 1, scenes.length - 1);
    heading.current = { to, at: e.timeStamp };
    document.getElementById(scenes[to].id)?.scrollIntoView();
  };

  return (
    <a className="next" href={`#${next.id}`} onClick={go} aria-label={`Next: ${next.question || "Another hypothesis"}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
    </a>
  );
}
