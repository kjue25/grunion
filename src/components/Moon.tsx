/** The lit part of the moon at a phase angle: 0 new, 90 first quarter, 180 full. */
export function Moon({ angle, className }: { angle: number; className?: string }) {
  const waxing = angle < 180;
  const bulge = Math.cos((angle * Math.PI) / 180);
  const outer = waxing ? 1 : 0;
  const inner = bulge > 0 === waxing ? 0 : 1;
  return (
    <svg className={className} viewBox="-52 -52 104 104" aria-hidden="true">
      <circle r="50" className="moon-dark" />
      <path className="moon-lit" d={`M0-50A50 50 0 0 ${outer} 0 50A${Math.abs(bulge) * 50} 50 0 0 ${inner} 0-50Z`} />
    </svg>
  );
}
