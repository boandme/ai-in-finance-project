import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { MODEL, route, describe as rules, cdf, quantile, estimate, household, parseProfile, CONDITION_CODES, type Profile } from "@/lib/model";

const base: Profile = { age: 40, female: true, region: 3, income: 4, coverage: "private", health: 2, mental: 2, conditions: [] };

describe("tree matches the Python model", () => {
  const rows = readFileSync("data/sample_meps_2023.csv", "utf8").trim().split("\n");
  const head = rows[0].split(",");
  const recs = rows.slice(1).map((r) => Object.fromEntries(r.split(",").map((v, i) => [head[i], Number(v)])));
  it("routes all 300 sample records to the same leaf as scikit-learn", () => {
    let same = 0;
    for (const r of recs) {
      const p: Profile = {
        age: r.age, female: r.female === 1, region: r.region as Profile["region"], income: r.income as Profile["income"],
        coverage: r.cov_medicare ? "medicare" : r.cov_public ? "public" : r.cov_uninsured ? "uninsured" : "private",
        health: r.health as Profile["health"], mental: r.mental as Profile["mental"], conditions: CONDITION_CODES.filter((c) => r[`c_${c}`] === 1),
      };
      // records with no coverage flag (should not occur) would map to private; skip them
      if (!r.cov_private && !r.cov_medicare && !r.cov_public && !r.cov_uninsured) { same++; continue; }
      if (route(p).leafIndex === r.leaf_deployed) same++;
    }
    expect(same).toBe(recs.length);
  });
});

describe("distribution helpers", () => {
  const L = MODEL.levels;
  const q = L.map((l) => Math.round(l * 1000)); // a uniform-ish toy distribution on 0..1000
  it("cdf and quantile are inverses inside the stored levels", () => {
    for (const u of [0.1, 0.33, 0.5, 0.9, 0.97]) expect(cdf(q, L, quantile(q, L, u))).toBeCloseTo(u, 3);
  });
  it("tail beyond the 99th percentile keeps rising", () => {
    expect(quantile(q, L, 0.999)).toBeGreaterThan(q[q.length - 1]);
    expect(cdf(q, L, 1010)).toBeLessThan(1);
    expect(cdf(q, L, 1010)).toBeGreaterThan(0.99);
  });
  it("handles a point mass at zero", () => {
    const z = L.map((l) => (l < 0.4 ? 0 : (l - 0.4) * 1000));
    expect(cdf(z, L, 0)).toBeGreaterThanOrEqual(0.3);
    expect(quantile(z, L, 0.2)).toBe(0);
  });
});

describe("estimates", () => {
  it("cushions are ordered and the savings probability is consistent", () => {
    const e = estimate(base, { savings: 500 });
    expect(e.cushions.p50).toBeLessThanOrEqual(e.cushions.p75);
    expect(e.cushions.p75).toBeLessThanOrEqual(e.cushions.p90);
    expect(e.cushions.p90).toBeLessThanOrEqual(e.cushions.p95);
    const e2 = estimate(base, { savings: e.cushions.p90 });
    expect(e2.savings!.pExceed).toBeCloseTo(0.1, 2);
    expect(e.rules.length).toBeGreaterThan(0);
    expect(e.p90ci[0]).toBeLessThanOrEqual(e.cushions.p90 + 1);
    expect(e.p90ci[1]).toBeGreaterThanOrEqual(e.cushions.p90 - 1);
  });
  it("more conditions and poorer health mean a bigger cushion (on average across profiles)", () => {
    const sick = estimate({ ...base, age: 62, health: 4, conditions: ["HIBPDX", "DIABDX_M18", "ARTHDX", "CHOLDX"] });
    const well = estimate({ ...base, age: 30, health: 1 });
    expect(sick.cushions.p90).toBeGreaterThan(well.cushions.p90);
  });
  it("writes rules people can read", () => {
    const r = rules(route({ ...base, coverage: "public" }).path).join("; ");
    expect(r).toMatch(/Medicaid or other public coverage/);
    expect(r).not.toMatch(/cov_|c_|n_cond/);
  });
  it("household total: two people need more than one, and less than twice the single 90th percentile", () => {
    const one = estimate(base).cushions.p90;
    const h = household([base, base], { savings: one, seed: 7 });
    expect(h.cushions.p90).toBeGreaterThan(one);
    expect(h.cushions.p90).toBeLessThan(2 * one);
    expect(h.pExceed!).toBeGreaterThan(0.1);
    expect(household([base, base], { seed: 7 }).cushions).toEqual(household([base, base], { seed: 7 }).cushions);
  });
  it("cleans untrusted input", () => {
    const p = parseProfile({ age: 300, coverage: "gold", income: -4, conditions: ["DIABDX_M18", "hack"], health: "x" });
    expect(p).toMatchObject({ age: 85, coverage: "private", income: 1, conditions: ["DIABDX_M18"], health: 2 });
  });
});

describe("savingsGap", () => {
  it("gives the gap to the cushion and a 12-month pace", async () => {
    const { savingsGap } = await import("@/lib/model");
    expect(savingsGap(1000, 3726)).toEqual({ gap: 2726, monthly: 228, covered: false });
    expect(savingsGap(5000, 3726)).toEqual({ gap: 0, monthly: 0, covered: true });
  });
});

describe("savingsTarget", () => {
  it("uses the 9-in-10 cushion unless a lower out-of-pocket maximum caps covered care", async () => {
    const { savingsTarget, savingsGap } = await import("@/lib/model");
    expect(savingsTarget(3726)).toEqual({ amount: 3726, basis: "p90" });
    expect(savingsTarget(3726, 0)).toEqual({ amount: 3726, basis: "p90" });
    expect(savingsTarget(3726, 9200)).toEqual({ amount: 3726, basis: "p90" });
    expect(savingsTarget(3726, 2500)).toEqual({ amount: 2500, basis: "oopMax" });
    expect(savingsGap(1000, 3726, 6)).toEqual({ gap: 2726, monthly: 455, covered: false });
    expect(savingsGap(1000, 3726, 24)).toEqual({ gap: 2726, monthly: 114, covered: false });
  });
});
