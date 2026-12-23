/** Reliability plot: stated level vs share of test-year people at or below the predicted amount. */
export function Calibration({ pts }: { pts: { level: number; observed: number }[] }) {
  const W = 420, H = 320, L = 50, R = 16, T = 14, B = 44, lo = 0.5;
  const s = (v: number) => (v - lo) / (1 - lo);
  const x = (v: number) => L + s(v) * (W - L - R), y = (v: number) => T + (1 - s(v)) * (H - T - B);
  const P = pts.filter((p) => p.level >= lo);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Calibration on the 2023 test year: stated level against observed share">
      {[0.5, 0.6, 0.7, 0.8, 0.9, 1].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#eef2f6" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#4b5a6a">{Math.round(v * 100)}%</text>
          <text x={x(v)} y={H - B + 16} textAnchor="middle" fontSize="11" fill="#4b5a6a">{Math.round(v * 100)}%</text>
        </g>
      ))}
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill="#4b5a6a">Stated level (cushion for this share of people)</text>
      <text x={12} y={T + 2} fontSize="12" fill="#4b5a6a" transform={`rotate(-90 12 ${T + 2})`} textAnchor="end">Observed in 2023</text>
      <line x1={x(lo)} y1={y(lo)} x2={x(1)} y2={y(1)} stroke="#9aa7b4" strokeDasharray="4 4" />
      <text x={x(0.93)} y={y(0.97) - 4} fontSize="11" fill="#4b5a6a" textAnchor="end">perfect</text>
      <path d={P.map((p, i) => `${i ? "L" : "M"}${x(p.level)},${y(p.observed)}`).join(" ")} fill="none" stroke="#1f5c99" strokeWidth={2} />
      {P.map((p) => <circle key={p.level} cx={x(p.level)} cy={y(p.observed)} r={4} fill="#1f5c99" stroke="#fff" strokeWidth={1.5}><title>{`${p.level * 100}% stated, ${(p.observed * 100).toFixed(1)}% observed`}</title></circle>)}
    </svg>
  );
}
