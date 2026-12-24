"use client";
import { savingsGap } from "@/lib/model";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { ExceedChart } from "@/components/ExceedChart";

type Coverage = "private" | "medicare" | "public" | "uninsured";
type Profile = { age: number; female: boolean; region: number; income: number; coverage: Coverage; health: number; mental: number; conditions: string[] };
type Est = {
  p90ci: [number, number]; n: number; share: number; rules: string[]; pzero: number; mean: number; cushions: { p50: number; p75: number; p90: number; p95: number };
  curve: { x: number; exceed: number; everyone: number }[]; population: { p50: number; p90: number; mean: number; pzero: number };
  savings: { amount: number; pExceed: number } | null; oopMax: { amount: number; pAbove: number } | null;
};
type House = { members: number; mean: number; cushions: { p50: number; p75: number; p90: number; p95: number }; pExceed: number | null; perMember: { p90: number }[] };

const CONDITIONS: [string, string][] = [["HIBPDX", "High blood pressure"], ["CHOLDX", "High cholesterol"], ["DIABDX_M18", "Diabetes"], ["ARTHDX", "Arthritis"], ["ASTHDX", "Asthma"], ["CHDDX", "Coronary heart disease"], ["CANCERDX", "Cancer (ever)"], ["STRKDX", "Stroke (ever)"], ["EMPHDX", "Emphysema"]];
const HEALTH = ["Excellent", "Very good", "Good", "Fair", "Poor"];
const DEFAULT: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const pct = (p: number) => `${Math.round(p * 100)}%`;

export default function Estimator() {
  const [p, setP] = useState<Profile>(DEFAULT);
  const [savings, setSavings] = useState("1000");
  const [oopMax, setOopMax] = useState("");
  const [est, setEst] = useState<Est | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [members, setMembers] = useState<(Profile & { label: string })[]>([]);
  const [house, setHouse] = useState<House | null>(null);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));

  const run = async (prof = p) => {
    setErr(null);
    try {
      const r = await apiFetch("/api/estimate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profile: prof, savings, oopMax }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setEst(j);
    } catch (e) { setErr((e as Error).message || "Couldn't reach the model."); }
  };
  useEffect(() => { void run(DEFAULT); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const runHouse = async (list = members) => {
    if (!list.length) { setHouse(null); return; }
    const r = await apiFetch("/api/household", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ members: list, savings }) });
    const j = await r.json();
    if (r.ok) setHouse(j); else setErr(j.error);
  };
  const addMember = () => {
    const label = `${p.age}-year-old, ${{ public: "Medicaid/public", private: "private plan", medicare: "Medicare", uninsured: "uninsured" }[p.coverage]}${p.conditions.length ? `, ${p.conditions.length} condition${p.conditions.length > 1 ? "s" : ""}` : ""}`;
    const list = [...members, { ...p, label }].slice(0, 8);
    setMembers(list); void runHouse(list);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-4xl font-bold">Estimate your health-cost cushion</h1>
      <p className="mt-2 max-w-3xl text-muted">Answer a few questions. The model finds people in a national survey who answered the same way and shows what they actually paid out of pocket for care in a year. Nothing you enter is stored.</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
        <form className="card space-y-4 p-5" onSubmit={(e) => {
          e.preventDefault();
          void run().then(() => {
            // on a phone the result sits below the long form: bring it into view
            if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("result")?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }} aria-label="Your profile">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold">Age<input className="field" type="number" min={0} max={85} value={p.age} onChange={(e) => set("age", Number(e.target.value))} /></label>
            <label className="text-sm font-semibold">Sex<select className="field" value={p.female ? "f" : "m"} onChange={(e) => set("female", e.target.value === "f")}><option value="f">Female</option><option value="m">Male</option></select></label>
          </div>
          <label className="block text-sm font-semibold">Health coverage
            <select className="field" value={p.coverage} onChange={(e) => set("coverage", e.target.value as Coverage)}>
              <option value="private">Private (employer or marketplace)</option><option value="medicare">Medicare (with or without supplement)</option>
              <option value="public">Medicaid or other public coverage</option><option value="uninsured">Uninsured all year</option>
            </select>
          </label>
          <label className="block text-sm font-semibold">Household income
            <select className="field" value={p.income} onChange={(e) => set("income", Number(e.target.value))}>
              <option value={1}>Below the poverty line</option><option value={2}>100–125% of the poverty line</option><option value={3}>125–200% of the poverty line</option>
              <option value={4}>200–400% of the poverty line</option><option value={5}>400% of the poverty line or more</option>
            </select>
            <span className="mt-1 block text-xs font-normal text-muted">Roughly: for one person the 2026 HHS poverty guideline is $15,960 a year (48 states and DC), so 400% is about $63,840. It rises with household size.</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold">Overall health<select className="field" value={p.health} onChange={(e) => set("health", Number(e.target.value))}>{HEALTH.map((h, i) => <option key={h} value={i + 1}>{h}</option>)}</select></label>
            <label className="text-sm font-semibold">Mental health<select className="field" value={p.mental} onChange={(e) => set("mental", Number(e.target.value))}>{HEALTH.map((h, i) => <option key={h} value={i + 1}>{h}</option>)}</select></label>
          </div>
          <label className="block text-sm font-semibold">Region
            <select className="field" value={p.region} onChange={(e) => set("region", Number(e.target.value))}><option value={1}>Northeast</option><option value={2}>Midwest</option><option value={3}>South</option><option value={4}>West</option></select>
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">Ever told by a doctor you have</legend>
            <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1">
              {CONDITIONS.map(([c, name]) => (
                <label key={c} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#1f5c99]" checked={p.conditions.includes(c)} onChange={(e) => set("conditions", e.target.checked ? [...p.conditions, c] : p.conditions.filter((x) => x !== c))} />{name}</label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
            <label className="text-sm font-semibold">Savings set aside ($)<input className="field" inputMode="numeric" value={savings} onChange={(e) => setSavings(e.target.value.replace(/[^0-9]/g, ""))} /></label>
            <label className="text-sm font-semibold">Plan out-of-pocket max ($, optional)<input className="field" inputMode="numeric" value={oopMax} onChange={(e) => setOopMax(e.target.value.replace(/[^0-9]/g, ""))} /></label>
          </div>
          <button type="submit" className="btn btn-primary w-full py-2.5">Estimate</button>
          {err && <p className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad" role="alert">{err}</p>}
        </form>

        <section id="result" aria-live="polite" className="scroll-mt-20 space-y-5">
          {est && (
            <>
              <div className="card p-5">
                <p className="text-sm font-semibold uppercase tracking-wide text-brand">For people like you</p>
                <p className="mt-1 text-2xl font-semibold">A cushion of <span className="text-brand">{usd(est.cushions.p90)}</span> would have covered the yearly out-of-pocket health costs of 9 in 10 people like you.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  {[["Half spent less than", est.cushions.p50], ["3 in 4 spent less than", est.cushions.p75], ["9 in 10 spent less than", est.cushions.p90], ["19 in 20 spent less than", est.cushions.p95]].map(([l, v]) => (
                    <div key={l as string} className={`rounded-xl p-3 ${l === "9 in 10 spent less than" ? "bg-gold-soft" : "bg-paper"}`}><p className="text-xs text-muted">{l}</p><p className="text-xl font-bold tabular">{usd(v as number)}</p></div>
                  ))}
                </div>
                <p className="mt-3 text-sm text-muted tabular">How sure: with {est.n.toLocaleString()} people in this group, the 9-in-10 amount could plausibly be anywhere from {usd(est.p90ci[0])} to {usd(est.p90ci[1])} (95% bootstrap interval).</p>
                <p className="mt-1 text-sm text-muted tabular">Average {usd(est.mean)} · {pct(est.pzero)} spent nothing. Everyone in the survey: 9 in 10 under {usd(est.population.p90)}, average {usd(est.population.mean)}.</p>
                {est.savings && (
                  <p className={`mt-3 rounded-lg px-3 py-2 text-[15px] ${est.savings.pExceed > 0.2 ? "bg-warn-soft text-warn" : "bg-good-soft text-good"}`}>
                    With {usd(est.savings.amount)} set aside, about <strong>{pct(est.savings.pExceed)}</strong> of people like you would have needed more than that in a year.
                    {(() => {
                      const g = savingsGap(est.savings.amount, est.cushions.p90);
                      return g.covered
                        ? <> That already covers 9 in 10 people like you.</>
                        : <> Reaching the 9-in-10 cushion takes <strong>{usd(g.gap)}</strong> more: about {usd(g.monthly)} a month for a year.</>;
                    })()}
                  </p>
                )}
                {est.oopMax && (
                  <p className="mt-2 text-sm text-muted">Your plan&apos;s out-of-pocket maximum of {usd(est.oopMax.amount)} limits what you pay for covered, in-network care. {pct(est.oopMax.pAbove)} of people like you spent more than that amount in the survey, which can happen with out-of-network or uncovered care, or more than one plan year; for covered in-network care, the maximum is your worst case. Premiums are extra.</p>
                )}
              </div>
              <div className="card p-4 sm:p-5">
                <h2 className="text-lg font-semibold">Chance of spending more than each amount</h2>
                <ExceedChart curve={est.curve} marks={[{ x: est.cushions.p90, label: `9 in 10: ${usd(est.cushions.p90)}`, color: "#f2a600" }, ...(est.savings ? [{ x: est.savings.amount, label: `Your savings`, color: "#15803d" }] : [])]} />
                <table className="mt-3 w-full text-left text-sm tabular">
                  <caption className="sr-only">Chance of spending more than each amount</caption>
                  <thead><tr className="border-b border-line text-muted"><th className="py-1 font-semibold">More than</th>{[250, 1000, 2000, 5000, 10000].map((x) => <th key={x} className="font-semibold">{usd(x)}</th>)}</tr></thead>
                  <tbody>
                    <tr className="border-b border-line/60"><td className="py-1">People like you</td>{[250, 1000, 2000, 5000, 10000].map((x) => <td key={x}>{pct(est.curve.find((c) => c.x === x)!.exceed)}</td>)}</tr>
                    <tr><td className="py-1">Everyone</td>{[250, 1000, 2000, 5000, 10000].map((x) => <td key={x}>{pct(est.curve.find((c) => c.x === x)!.everyone)}</td>)}</tr>
                  </tbody>
                </table>
              </div>
              <div className="card p-5">
                <h2 className="text-lg font-semibold">Who &ldquo;people like you&rdquo; are</h2>
                <p className="mt-1 text-sm text-muted">The model placed you in a group of {est.n.toLocaleString()} survey respondents (about {(est.share * 100).toFixed(1)}% of the US population) defined by:</p>
                <ul className="mt-2 flex flex-wrap gap-2">{est.rules.map((r) => <li key={r} className="rounded-full bg-brand-soft px-3 py-1 text-sm text-brand-dark">{r}</li>)}</ul>
                <p className="mt-3 text-sm text-muted">Answers that are not in this list didn&apos;t change your group. Costs are what respondents paid themselves in 2022–2023 (deductibles, copays, uncovered care, prescriptions), not premiums.</p>
              </div>
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">Household</h2>
                  <div className="flex gap-2">
                    <button className="btn btn-ghost" onClick={addMember} disabled={members.length >= 8}>Add this person to the household</button>
                    {members.length > 0 && <button className="btn btn-ghost" onClick={() => { setMembers([]); setHouse(null); }}>Clear</button>}
                  </div>
                </div>
                {members.length === 0 ? <p className="mt-2 text-sm text-muted">Add each person, changing the answers in between, to see a combined cushion from 20,000 simulated years.</p> : (
                  <>
                    <ul className="mt-2 text-sm">{members.map((m, i) => <li key={i} className="flex justify-between border-b border-line/60 py-1"><span>{i + 1}. {m.label}</span><span className="tabular text-muted">9 in 10 under {house ? usd(house.perMember[i]?.p90 ?? 0) : "…"}</span></li>)}</ul>
                    {house && <p className="mt-3 text-[15px]">Together: a cushion of <strong>{usd(house.cushions.p90)}</strong> covers 9 in 10 simulated years (half under {usd(house.cushions.p50)}).{house.pExceed !== null && <> With {usd(Number(savings) || 0)} set aside, about <strong>{pct(house.pExceed)}</strong> of years would need more.</>}</p>}
                    <p className="mt-2 text-xs text-muted">Simulation treats each person&apos;s costs as independent. Families often share risks (an accident, a new baby), so the real chance of a costly year can be higher.</p>
                  </>
                )}
              </div>
              <div className="card p-5 text-sm">
                <h2 className="text-lg font-semibold">Before you rely on this, check</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                  <li>Your plan&apos;s deductible and out-of-pocket maximum, and whether your doctors are in network.</li>
                  <li>Care you already know is coming (a surgery, a pregnancy, a new prescription). The model only knows your answers, not your plans.</li>
                  <li>Premiums, which are separate from these costs.</li>
                  <li>That this is a survey of past spending in 2022–2023 dollars. Prices rise; in the test year, 9-in-10 cushions covered 88.6% of people instead of 90%.</li>
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
