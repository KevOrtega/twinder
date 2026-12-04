const W = 300;
const H = 100;
const PAD = 6;

/** Elo over time, oldest to newest. Plain SVG, no chart library. */
export function EloChart({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / (values.length - 1);
  const y = (v: number) => H - PAD - ((v - min) * (H - 2 * PAD)) / span;
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Evolución de tu elo: de ${values[0]} a ${values.at(-1)}`} className="w-full">
      <polyline points={points} fill="none" stroke="var(--color-brand-pink)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values.at(-1)!)} r="3.5" fill="var(--color-brand-pink)" />
    </svg>
  );
}
