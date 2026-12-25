"use client";
import { useState } from "react";

type Pt = { x: number; exceed: number; everyone: number };
const TICKS = [0, 100, 500, 1000, 2000, 5000, 10000, 20000];
const money = (x: number) => (x >= 1000 ? `$${x / 1000}k` : `$${x}`);

/** Chance of spending more than $x in a year: people like you vs everyone (log-like x scale). */
export function ExceedChart({ curve, marks }: { curve: Pt[]; marks: { x: number; label: string; color: string }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 320, L = 52, R = 20, T = 18, B = 44;
  const sx = (v: number) => Math.log10(1 + v / 50);
  const x = (v: number) => L + (sx(v) / sx(20000)) * (W - L - R);
  const y = (p: number) => T + (1 - p) * (H - T - B);
  const line = (k: "exceed" | "everyone") => curve.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const last = curve[curve.length - 1];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Chart, scrolls sideways on small screens">
    <figure className="relative min-w-[540px]">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Chance of yearly out-of-pocket health spending above each amount, for people like you and for everyone">
        {[0, 0.25, 0.5, 0.75, 1].map((p) => <g key={p}><line x1={L} x2={W - R} y1={y(p)} y2={y(p)} stroke="#e3e9e5" /><text x={L - 8} y={y(p) + 4} textAnchor="end" fontSize="12" fill="#46534c">{p * 100}%</text></g>)}
        {TICKS.map((t) => <text key={t} x={x(t)} y={H - B + 18} textAnchor="middle" fontSize="12" fill="#46534c">{money(t)}</text>)}
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="#46534c">Out-of-pocket health spending in a year</text>
        {marks.map((m) => (
          <g key={m.label}>
            <line x1={x(m.x)} x2={x(m.x)} y1={T} y2={H - B} stroke={m.color} strokeWidth={2} strokeDasharray="5 4" />
            <text x={x(m.x) + 5} y={T + 12} fontSize="12" fill="#18241f">{m.label}</text>
          </g>
        ))}
        <path d={line("everyone")} fill="none" stroke="#7d8a83" strokeWidth={2} strokeDasharray="2 3" />
        <path d={line("exceed")} fill="none" stroke="#1d5b45" strokeWidth={2.5} />
        {curve.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.exceed)} r={hover === i ? 6 : 3.5} fill="#1d5b45" stroke="#fff" strokeWidth={1.5} />)}
        <text x={x(last.x) - 4} y={y(last.everyone) - 18} textAnchor="end" fontSize="12" fill="#46534c">Everyone</text>
        <text x={x(curve[3].x) + 8} y={y(curve[3].exceed) - 8} fontSize="12" fontWeight={600} fill="#1d5b45">People like you</text>
        {curve.map((p, i) => {
          const x0 = i ? (x(curve[i - 1].x) + x(p.x)) / 2 : L, x1 = i < curve.length - 1 ? (x(p.x) + x(curve[i + 1].x)) / 2 : W - R;
          return <rect key={i} x={x0} y={T} width={x1 - x0} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />;
        })}
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(curve[hover].x) / W) * 100}%`, top: `${(y(curve[hover].exceed) / H) * 100}%` }}>
          More than {money(curve[hover].x)}: {(curve[hover].exceed * 100).toFixed(0)}% of people like you · {(curve[hover].everyone * 100).toFixed(0)}% of everyone
        </div>
      )}
    </figure>
    </div>
  );
}
