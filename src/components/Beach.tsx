import { useEffect, useRef } from "react";

export type BeachMood = {
  /** 0 is low tide, 1 is high tide. */
  tide: number;
  /** Grunion up on the sand. */
  ashore: boolean;
  /** Eggs showing under the sand. */
  eggs: boolean;
};

const INK = "#0c2f54", PAPER = "#f4f1e6", SEA = "#135c8d", SAND = "#d9a868", GRAIN = "#b88549", EGG = "#ff8f66";

type Fish = { x: number; y: number; vx: number; vy: number; size: number; beat: number };

function drawFish(c: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, wag: number) {
  const L = size / 2, w = wag * size * 0.07, h = size * 0.105;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  if (Math.cos(angle) < 0) c.scale(1, -1);
  c.fillStyle = PAPER;
  c.beginPath();
  c.moveTo(L, 0);
  c.bezierCurveTo(L * 0.5, -h * 1.3, -L * 0.2, -h * 1.1, -L * 0.7, w - h * 0.25);
  c.lineTo(-L * 1.08, w * 2 - h * 1.25);
  c.lineTo(-L * 0.9, w * 1.6);
  c.lineTo(-L * 1.08, w * 2 + h * 1.25);
  c.lineTo(-L * 0.7, w + h * 0.25);
  c.bezierCurveTo(-L * 0.2, h * 1.2, L * 0.5, h * 1.3, L, 0);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = Math.max(1, size * 0.028);
  c.beginPath();
  c.moveTo(L * 0.48, -h * 0.1);
  c.quadraticCurveTo(-L * 0.1, 0, -L * 0.66, w);
  c.moveTo(L * 0.52, -h * 0.65);
  c.quadraticCurveTo(L * 0.42, 0, L * 0.52, h * 0.65);
  c.stroke();
  c.fillStyle = INK;
  c.beginPath();
  c.arc(L * 0.7, -h * 0.15, Math.max(1, size * 0.026), 0, 7);
  c.fill();
  c.restore();
}

/** The fixed shoreline: sea, sand and a school that flees the pointer. */
export function Beach({ mood }: { mood: BeachMood }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(mood);
  const redraw = useRef(() => {});

  useEffect(() => {
    target.current = mood;
    redraw.current();
  }, [mood]);

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = { x: -999, y: -999 };
    let W = 0, H = 0, frame = 0, last = performance.now(), school: Fish[] = [];
    let grains: { x: number; depth: number }[] = [];
    let tide = target.current.tide, ashore = +target.current.ashore, eggs = +target.current.eggs;

    const surface = () => H * (0.9 - 0.13 * tide);
    const wave = (x: number, t: number) => Math.sin(x / 70 + t * 0.9) * 4 + Math.sin(x / 31 - t * 1.3) * 2;
    const sand = (x: number) => {
      const p = Math.max(0, (x / W - 0.36) / 0.64);
      return H * (1.02 - 0.28 * Math.pow(p, 1.25));
    };
    const shoreAt = (y: number) => {
      let x = W;
      while (x > 0 && sand(x) < y) x -= 6;
      return x;
    };

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      el.width = W * dpr; el.height = H * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(46, Math.max(14, W / 28)));
      school = Array.from({ length: count }, () => ({
        x: Math.random() * W * 0.7, y: H * (0.86 + Math.random() * 0.12),
        vx: 0.5 + Math.random() * 0.5, vy: 0, size: 26 + Math.random() * 20, beat: Math.random() * 7,
      }));
      grains = Array.from({ length: Math.round(W / 4) }, () => ({ x: Math.random() * W, depth: 6 + Math.random() * H * 0.25 }));
      draw(performance.now());
    }

    function swim(step: number) {
      const top = surface() + 20, shore = shoreAt(surface());
      for (const f of school) {
        let ax = 0, ay = 0, n = 0, mx = 0, my = 0, hx = 0, hy = 0;
        for (const o of school) {
          if (o === f) continue;
          const dx = o.x - f.x, dy = o.y - f.y, d = Math.hypot(dx, dy);
          if (d > 130) continue;
          n++; mx += dx; my += dy; hx += o.vx; hy += o.vy;
          if (d < 24) { ax -= dx * 0.004; ay -= dy * 0.006; }
        }
        if (n) { ax += (mx / n) * 0.0001 + (hx / n - f.vx) * 0.02; ay += (my / n) * 0.0001 + (hy / n - f.vy) * 0.02; }
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy) || 1;
        if (d < 120) { ax += (dx / d) * 0.35; ay += (dy / d) * 0.2; }
        if (f.x < 40) ax += 0.04;
        if (f.x > shore - 150) ax -= 0.07;
        const floor = Math.max(top + 4, Math.min(H - 12, sand(f.x) - 14));
        if (f.y < top) ay += 0.05;
        if (f.y > floor) ay -= 0.05;
        f.vx += (ax + Math.sign(f.vx || 1) * 0.004) * step;
        f.vy = (f.vy + ay * step) * 0.97;
        const v = Math.hypot(f.vx, f.vy), max = d < 160 ? 4 : 1.1;
        if (v > max) { f.vx *= 1 - 0.08 * step; f.vy *= 1 - 0.08 * step; }
        f.x += f.vx * step;
        f.y = Math.min(floor + 6, Math.max(top - 6, f.y + f.vy * step));
        f.beat += (0.12 + v * 0.1) * step;
      }
    }

    function draw(ms: number) {
      const t = still.matches ? 0 : ms / 1000, y0 = surface();
      c.clearRect(0, 0, W, H);
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y0 + wave(x, t));
      c.lineTo(W, H);
      c.fillStyle = SEA;
      c.fill();
      c.strokeStyle = PAPER;
      c.lineWidth = 3;
      c.beginPath();
      for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y0 + wave(x, t));
      c.stroke();
      // Block-print ripples
      c.lineWidth = 1.5;
      c.globalAlpha = 0.35;
      for (let row = 0; row < 3; row++) {
        for (let x = (row * 53) % 90; x < W; x += 118) {
          const y = y0 + 20 + row * 24 + wave(x + row * 40, t);
          c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 5, x + 28, y); c.stroke();
        }
      }
      c.globalAlpha = 1;
      for (const f of school) {
        const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(f.vy, Math.abs(f.vx))));
        drawFish(c, f.x, f.y, f.vx < 0 ? Math.PI - tilt : tilt, f.size, Math.sin(f.beat));
      }

      c.beginPath();
      c.moveTo(W, H);
      for (let x = W; x > W * 0.34; x -= 8) c.lineTo(x, sand(x));
      c.lineTo(W * 0.34, H);
      c.fillStyle = SAND;
      c.fill();
      c.fillStyle = GRAIN;
      for (const g of grains) {
        const y = sand(g.x) + g.depth;
        if (y < H) c.fillRect(g.x, y, 2, 2);
      }
      if (eggs > 0.01) {
        c.globalAlpha = eggs;
        for (const at of [0.7, 0.82, 0.93]) {
          for (let i = 0; i < 26; i++) {
            const a = i * 2.4, r = Math.sqrt(i) * 3.4;
            c.fillStyle = i % 3 ? EGG : PAPER;
            c.beginPath();
            c.arc(W * at + Math.cos(a) * r, sand(W * at) + H * 0.055 + Math.sin(a) * r * 0.8, 2.8, 0, 7);
            c.fill();
          }
        }
        c.globalAlpha = 1;
      }
      if (ashore > 0.01) {
        const edge = shoreAt(y0);
        for (let i = 0; i < 9; i++) {
          const x = edge + (W - edge) * ((i + 0.6) / 9.5) - (1 - ashore) * 160;
          const slope = Math.atan2(sand(x + 5) - sand(x - 5), 10);
          c.globalAlpha = ashore;
          // Every third fish is a female, tail-down in the sand.
          if (i % 3 === 1) drawFish(c, x, sand(x) - 12, -1.35 + Math.sin(t * 5 + i) * 0.08, 44, Math.sin(t * 9 + i));
          else drawFish(c, x, sand(x) - 5, slope + Math.sin(t * 3 + i) * 0.1, 40, Math.sin(t * 11 + i * 2));
        }
        c.globalAlpha = 1;
      }
    }

    function tick(ms: number) {
      const elapsed = Math.min(120, Math.max(0, (ms - last) / 16.7));
      const step = Math.min(3, elapsed);
      last = ms;
      const goal = target.current, ease = 1 - Math.pow(0.972, elapsed);
      tide += (goal.tide - tide) * ease;
      ashore += (+goal.ashore - ashore) * ease;
      eggs += (+goal.eggs - eggs) * ease;
      swim(step);
      draw(ms);
      frame = requestAnimationFrame(tick);
    }

    function start() {
      cancelAnimationFrame(frame);
      redraw.current = () => {};
      if (!still.matches) { frame = requestAnimationFrame(tick); return; }
      redraw.current = () => {
        ({ tide } = target.current);
        ashore = +target.current.ashore; eggs = +target.current.eggs;
        for (let i = 0; i < 200; i++) swim(1);
        draw(0);
      };
      redraw.current();
    }

    const move = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const leave = () => { mouse.x = mouse.y = -999; };
    resize();
    start();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", leave);
    still.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      still.removeEventListener("change", start);
    };
  }, []);

  return <canvas ref={canvas} className="beach" aria-hidden="true" />;
}
