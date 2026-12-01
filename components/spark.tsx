export function Spark({ points, target }: { points: { period: string; value: number }[]; target?: number }) {
  if (points.length < 2) return <span className="text-[11px] text-muted">추세는 두 달부터</span>;
  const values = points.map((point) => point.value);
  const max = Math.max(target ?? 0, ...values, 1);
  const min = Math.min(0, ...values);
  const w = 120;
  const h = 36;
  const coords = points.map((point, index) => {
    const x = (index / (points.length - 1)) * w;
    const y = h - ((point.value - min) / (max - min || 1)) * (h - 4) - 2;
    return `${x},${y}`;
  });
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="text-accent">
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={coords.join(" ")} />
    </svg>
  );
}

export function Ring({ pct, size = 44 }: { pct: number; size?: number }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden>
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--accent)" strokeWidth="4" strokeDasharray={`${(c * pct) / 100} ${c}`} strokeLinecap="round" transform="rotate(-90 22 22)" />
    </svg>
  );
}

export function StatusChip({ status }: { status: "on_track" | "at_risk" | "off_track" }) {
  const label = status === "on_track" ? "순항" : status === "at_risk" ? "주의" : "이탈";
  const tone = status === "on_track" ? "tone-green" : status === "at_risk" ? "tone-amber" : "bg-[var(--danger-soft)] text-[var(--danger)]";
  return <span className={`pill ${tone}`}>{label}</span>;
}
