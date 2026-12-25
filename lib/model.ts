// The Cushion model: a decision tree trained on MEPS whose leaves hold the weighted distribution of yearly
// out-of-pocket health spending (scripts/train.py). Pure functions, used by the API routes and the tests.
import model from "@/model/cushion-tree.json";

export type Coverage = "private" | "medicare" | "public" | "uninsured";
export type Profile = {
  age: number; female: boolean; region: 1 | 2 | 3 | 4; income: 1 | 2 | 3 | 4 | 5; coverage: Coverage;
  health: 1 | 2 | 3 | 4 | 5; mental: 1 | 2 | 3 | 4 | 5; conditions: string[];
};
type Node = { leaf: true; q: number[]; p90ci: [number, number]; n: number; pzero: number; mean: number; share: number } | { leaf: false; f: string; t: number; l: number; r: number };
export type Model = { nLeaves: number; depth: number; minLeafShare: number; trainedOn: number[]; levels: number[]; features: string[]; conditions: Record<string, string>; nodes: Node[]; importance: Record<string, number>; population: { q: number[]; pzero: number; p50: number; p90: number; mean: number } };
export const MODEL = model as unknown as Model;
export const CONDITION_CODES = Object.keys(MODEL.conditions);

export function features(p: Profile): Record<string, number> {
  const f: Record<string, number> = {
    age: Math.max(0, Math.min(85, p.age)), female: p.female ? 1 : 0, region: p.region, income: p.income,
    cov_private: p.coverage === "private" ? 1 : 0, cov_medicare: p.coverage === "medicare" ? 1 : 0,
    cov_public: p.coverage === "public" ? 1 : 0, cov_uninsured: p.coverage === "uninsured" ? 1 : 0,
    health: p.health, mental: p.mental, n_cond: 0,
  };
  for (const c of CONDITION_CODES) { const has = p.conditions.includes(c) ? 1 : 0; f[`c_${c}`] = has; f.n_cond += has; }
  return f;
}

export type Split = { f: string; le: boolean; t: number };
export function route(p: Profile, m: Model = MODEL): { leafIndex: number; path: Split[] } {
  const f = features(p);
  let i = 0;
  const path: Split[] = [];
  for (;;) {
    const n = m.nodes[i];
    if (n.leaf) return { leafIndex: i, path };
    const le = f[n.f] <= n.t;
    path.push({ f: n.f, le, t: n.t });
    i = le ? n.l : n.r;
  }
}

const HEALTH = ["", "excellent", "very good", "good", "fair", "poor"];
const REGION = ["", "Northeast", "Midwest", "South", "West"];

/** Merge the splits on each feature into one readable rule. */
export function describe(path: Split[], m: Model = MODEL): string[] {
  const lo: Record<string, number> = {}, hi: Record<string, number> = {};
  const order: string[] = [];
  for (const s of path) {
    if (!order.includes(s.f)) order.push(s.f);
    if (s.le) hi[s.f] = Math.min(hi[s.f] ?? Infinity, s.t); else lo[s.f] = Math.max(lo[s.f] ?? -Infinity, s.t);
  }
  const range = (f: string, min: number, max: number) => {
    const a = lo[f] !== undefined ? Math.floor(lo[f]) + 1 : min;
    const b = hi[f] !== undefined ? Math.floor(hi[f]) : max;
    return [a, b] as const;
  };
  return order.map((f) => {
    if (f.startsWith("c_")) return `${hi[f] !== undefined ? "no" : "has"} ${m.conditions[f.slice(2)]}`;
    if (f === "age") { const [a, b] = range(f, 0, 85); return a === 0 ? `age ${b} or younger` : b === 85 ? `age ${a} or older` : `age ${a}–${b}`; }
    if (f === "n_cond") { const [a, b] = range(f, 0, 9); return a === b ? `${a} of the listed conditions` : a === 0 ? `at most ${b} of the listed conditions` : b === 9 ? `${a} or more of the listed conditions` : `${a}–${b} of the listed conditions`; }
    if (f === "female") return hi[f] !== undefined ? "male" : "female";
    if (f.startsWith("cov_")) { const name = { cov_private: "private coverage", cov_medicare: "Medicare", cov_public: "Medicaid or other public coverage", cov_uninsured: "uninsured all year" }[f]; return hi[f] !== undefined ? `not ${name}` : name!; }
    if (f === "income") { const [a, b] = range(f, 1, 5); const LB = [0, 0, 100, 125, 200, 400], UB = [0, 100, 125, 200, 400, Infinity]; return a === 1 ? `income below ${UB[b]}% of the poverty line` : b === 5 ? `income ${LB[a]}% of the poverty line or more` : `income ${LB[a]}–${UB[b]}% of the poverty line`; }
    if (f === "health" || f === "mental") { const [a, b] = range(f, 1, 5); const what = f === "health" ? "self-rated health" : "self-rated mental health"; return a === b ? `${what} ${HEALTH[a]}` : `${what} ${HEALTH[a]} to ${HEALTH[b]}`; }
    if (f === "region") { const [a, b] = range(f, 1, 4); return `lives in the ${Array.from({ length: b - a + 1 }, (_, k) => REGION[a + k]).join(" or ")}`; }
    return f;
  });
}

/** Cumulative probability F(x) from the leaf's quantiles (linear between stored levels). */
export function cdf(q: number[], levels: number[], x: number): number {
  if (x < q[0]) return q[0] <= 0 ? levels[0] : (x / q[0]) * levels[0];
  for (let i = 1; i < q.length; i++) {
    if (x < q[i]) { const span = q[i] - q[i - 1]; return span <= 0 ? levels[i] : levels[i - 1] + ((x - q[i - 1]) / span) * (levels[i] - levels[i - 1]); }
  }
  // exponential tail beyond the last stored level, fitted to the last two levels
  const n = q.length - 1, s1 = 1 - levels[n - 1], s2 = 1 - levels[n];
  const scale = (q[n] - q[n - 1]) / Math.log(s1 / s2);
  return 1 - s2 * Math.exp(-(x - q[n]) / Math.max(1, scale));
}

/** Inverse of cdf: the amount at cumulative probability u. */
export function quantile(q: number[], levels: number[], u: number): number {
  if (u <= levels[0]) return q[0] * (u / levels[0]);
  for (let i = 1; i < q.length; i++) if (u <= levels[i]) return q[i - 1] + ((u - levels[i - 1]) / (levels[i] - levels[i - 1])) * (q[i] - q[i - 1]);
  const n = q.length - 1, s1 = 1 - levels[n - 1], s2 = 1 - levels[n];
  const scale = (q[n] - q[n - 1]) / Math.log(s1 / s2);
  return q[n] + Math.max(1, scale) * Math.log(s2 / Math.max(1e-9, 1 - u));
}

export function estimate(p: Profile, opts: { savings?: number; oopMax?: number } = {}, m: Model = MODEL) {
  const { leafIndex, path } = route(p, m);
  const leaf = m.nodes[leafIndex] as Extract<Node, { leaf: true }>;
  const L = m.levels;
  const cushion = (lv: number) => Math.round(quantile(leaf.q, L, lv));
  const curve = [0, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000].map((x) => ({ x, exceed: +(1 - cdf(leaf.q, L, x)).toFixed(4), everyone: +(1 - cdf(m.population.q, L, x)).toFixed(4) }));
  const res = {
    leaf: leafIndex, n: leaf.n, share: leaf.share, rules: describe(path, m),
    pzero: leaf.pzero, mean: Math.round(leaf.mean),
    cushions: { p50: cushion(0.5), p75: cushion(0.75), p90: cushion(0.9), p95: cushion(0.95) }, p90ci: leaf.p90ci,
    curve, population: { p50: m.population.p50, p90: m.population.p90, mean: Math.round(m.population.mean), pzero: m.population.pzero },
    savings: opts.savings !== undefined && opts.savings >= 0 ? { amount: opts.savings, pExceed: +(1 - cdf(leaf.q, L, opts.savings)).toFixed(4) } : null,
    oopMax: opts.oopMax && opts.oopMax > 0 ? { amount: opts.oopMax, pAbove: +(1 - cdf(leaf.q, L, opts.oopMax)).toFixed(4) } : null,
  };
  return res;
}

export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) + 0.5) / 4294967296; }; }

/** Household total by Monte Carlo, assuming members' spending is independent (it isn't fully; see limitations). */
export function household(members: Profile[], opts: { savings?: number; draws?: number; seed?: number } = {}, m: Model = MODEL) {
  const draws = Math.min(50000, opts.draws ?? 20000);
  const R = rng(opts.seed ?? 12345);
  const leaves = members.map((p) => m.nodes[route(p, m).leafIndex] as Extract<Node, { leaf: true }>);
  const sums = new Float64Array(draws);
  for (let d = 0; d < draws; d++) { let s = 0; for (const lf of leaves) s += quantile(lf.q, m.levels, R()); sums[d] = s; }
  sums.sort();
  const at = (u: number) => Math.round(sums[Math.min(draws - 1, Math.floor(u * draws))]);
  const mean = sums.reduce((a, b) => a + b, 0) / draws;
  let pExceed: number | null = null;
  if (opts.savings !== undefined && opts.savings >= 0) { let c = 0; for (const s of sums) if (s > opts.savings) c++; pExceed = c / draws; }
  return { members: members.length, draws, mean: Math.round(mean), cushions: { p50: at(0.5), p75: at(0.75), p90: at(0.9), p95: at(0.95) }, pExceed,
    perMember: members.map((p) => estimate(p, {}, m).cushions) };
}

export function parseProfile(x: unknown): Profile {
  const o = (x ?? {}) as Record<string, unknown>;
  const int = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const cov = ["private", "medicare", "public", "uninsured"].includes(String(o.coverage)) ? (o.coverage as Coverage) : "private";
  const conds = Array.isArray(o.conditions) ? o.conditions.filter((c): c is string => typeof c === "string" && CONDITION_CODES.includes(c)) : [];
  return {
    age: int(o.age, 0, 85, 40), female: Boolean(o.female), region: int(o.region, 1, 4, 3) as Profile["region"],
    income: int(o.income, 1, 5, 4) as Profile["income"], coverage: cov, health: int(o.health, 1, 5, 2) as Profile["health"],
    mental: int(o.mental, 1, 5, 2) as Profile["mental"], conditions: conds,
  };
}

/** How far a savings amount is from a target cushion, and the same gap spread over some months (plain arithmetic, no returns assumed). */
export function savingsGap(savings: number, target: number, months = 12) {
  const gap = Math.max(0, Math.round(target - savings));
  const m = Math.max(1, Math.round(months));
  return { gap, monthly: Math.ceil(gap / m), covered: gap === 0 };
}

/**
 * The amount to save toward. Starts from the cushion that covered 9 in 10 people like you. If the plan's
 * out-of-pocket maximum is lower, covered in-network care in one plan year can't cost more than that, so the
 * maximum becomes the target (care outside the plan can still go past it; the page says so).
 */
export function savingsTarget(p90: number, oopMax?: number | null): { amount: number; basis: "p90" | "oopMax" } {
  if (oopMax && oopMax > 0 && oopMax < p90) return { amount: Math.round(oopMax), basis: "oopMax" };
  return { amount: Math.round(p90), basis: "p90" };
}

const HEALTH_WORD = ["", "excellent", "very good", "good", "fair", "poor"];

/**
 * One-answer comparisons: the 9-in-10 cushion for the group a person would land in if one answer were different
 * (a listed condition left off, health one step better or worse, ten years older or younger). Coverage is left out on purpose:
 * the uninsured look cheap in the survey only because they used little care, which is no reason to drop coverage.
 * Only answers that move the person to another group are returned, largest change first. These are other groups in the
 * survey, not a forecast of what changing something would do.
 */
export function whatMoves(p: Profile, m: Model = MODEL, limit = 5) {
  const base = estimate(p, {}, m);
  const out: { change: string; p90: number; diff: number; n: number }[] = [];
  const tryVariant = (change: string, v: Profile) => {
    const r = route(v, m);
    if (r.leafIndex === base.leaf) return;
    const e = estimate(v, {}, m);
    out.push({ change, p90: e.cushions.p90, diff: e.cushions.p90 - base.cushions.p90, n: e.n });
  };
  for (const c of p.conditions) tryVariant(`without ${m.conditions[c] ?? c}`, { ...p, conditions: p.conditions.filter((x) => x !== c) });
  if (p.health > 1) tryVariant(`overall health ${HEALTH_WORD[p.health - 1]} instead of ${HEALTH_WORD[p.health]}`, { ...p, health: (p.health - 1) as Profile["health"] });
  if (p.health < 5) tryVariant(`overall health ${HEALTH_WORD[p.health + 1]} instead of ${HEALTH_WORD[p.health]}`, { ...p, health: (p.health + 1) as Profile["health"] });
  if (p.age >= 10) tryVariant(`ten years younger (${p.age - 10})`, { ...p, age: p.age - 10 });
  if (p.age <= 75) tryVariant(`ten years older (${p.age + 10})`, { ...p, age: p.age + 10 });
  out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  return { p90: base.cushions.p90, rows: out.slice(0, limit) };
}

/**
 * The stated level that actually covered a target share of people in the out-of-time test year (2023, model trained on
 * 2021-2022), by linear interpolation of the test-year calibration curve. Stated 90% covered 88.6%, so covering 9 in 10
 * took about the 91.3th percentile. Applying it to the deployed model assumes next year drifts about as much as 2023 did.
 */
export function driftAdjustedLevel(calibration: { level: number; observed: number }[], target = 0.9): number {
  const c = [...calibration].sort((a, b) => a.level - b.level);
  for (let i = 1; i < c.length; i++) {
    if (c[i].observed >= target && c[i - 1].observed < target) {
      const f = (target - c[i - 1].observed) / (c[i].observed - c[i - 1].observed);
      return c[i - 1].level + f * (c[i].level - c[i - 1].level);
    }
  }
  return target;
}

/** The 9-in-10 cushion set at the drift-adjusted level, for one profile. */
export function driftAdjustedP90(p: Profile, level: number, m: Model = MODEL): number {
  const { leafIndex } = route(p, m);
  const leaf = m.nodes[leafIndex] as Extract<Node, { leaf: true }>;
  return Math.round(quantile(leaf.q, m.levels, level));
}
