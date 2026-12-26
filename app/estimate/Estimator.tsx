"use client";
import { savingsGap, savingsTarget } from "@/lib/model";
import { dollars } from "@/lib/format";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { answersToQuery, queryToAnswers } from "@/lib/link";
import { ExceedChart } from "@/components/ExceedChart";

type Coverage = "private" | "medicare" | "public" | "uninsured";
type Profile = { age: number; female: boolean; region: number; income: number; coverage: Coverage; health: number; mental: number; conditions: string[] };
type Est = {
  p90ci: [number, number]; n: number; share: number; rules: string[]; pzero: number; mean: number; cushions: { p50: number; p75: number; p90: number; p95: number };
  curve: { x: number; exceed: number; everyone: number }[]; population: { p50: number; p90: number; mean: number; pzero: number };
  savings: { amount: number; pExceed: number } | null; oopMax: { amount: number; pAbove: number } | null;
  moves?: { change: string; p90: number; diff: number; n: number }[];
  drift?: { level: number; p90: number; covered: number | null };
};
type House = { members: number; mean: number; cushions: { p50: number; p75: number; p90: number; p95: number }; pExceed: number | null; perMember: { p90: number }[] };

const CONDITIONS: [string, string][] = [["HIBPDX", "High blood pressure"], ["CHOLDX", "High cholesterol"], ["DIABDX_M18", "Diabetes"], ["ARTHDX", "Arthritis"], ["ASTHDX", "Asthma"], ["CHDDX", "Coronary heart disease"], ["CANCERDX", "Cancer (ever)"], ["STRKDX", "Stroke (ever)"], ["EMPHDX", "Emphysema"]];
const HEALTH = ["Excellent", "Very good", "Good", "Fair", "Poor"];
const DEFAULT: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const pct = (p: number) => `${Math.round(p * 100)}%`;
const COV_LABEL: Record<Coverage, string> = { private: "Private plan", medicare: "Medicare", public: "Medicaid or other public", uninsured: "Uninsured all year" };
const INCOME_LABEL = ["", "Below the poverty line", "100 to 125% of the poverty line", "125 to 200% of the poverty line", "200 to 400% of the poverty line", "400% of the poverty line or more"];
const REGION_LABEL = ["", "Northeast", "Midwest", "South", "West"];

export default function Estimator() {
  const [p, setP] = useState<Profile>(DEFAULT);
  const [savings, setSavings] = useState("1000");
  const [oopMax, setOopMax] = useState("");
  const [familyMax, setFamilyMax] = useState("");
  const [est, setEst] = useState<Est | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [members, setMembers] = useState<(Profile & { label: string })[]>([]);
  const [house, setHouse] = useState<House | null>(null);
  const [months, setMonths] = useState(12);
  const [shown, setShown] = useState<null | "mine">(null); // null until the person runs their own answers
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  // The age box keeps its own text, so clearing it to retype doesn't show "0" (and then "045") or estimate for a newborn.
  const [ageText, setAgeText] = useState(String(p.age));
  useEffect(() => { setAgeText((t) => (t.trim() !== "" && Number(t) === p.age ? t : String(p.age))); }, [p.age]);
  const ageMissing = ageText.trim() === "";

  const [linkNote, setLinkNote] = useState("");
  const [shownFor, setShownFor] = useState<{ p: Profile; sv: string; mx: string } | null>(null); // the answers behind the result on screen
  const run = async (prof = p, sv = savings, mx = oopMax) => {
    setErr(null);
    try {
      const r = await apiFetch("/api/estimate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profile: prof, savings: sv, oopMax: mx }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setEst(j); setShownFor({ p: prof, sv, mx }); setLinkNote("");
    } catch (e) { setErr((e as Error).message || "Couldn't reach the model."); }
  };
  useEffect(() => {
    // a link made with "Copy a link to these answers" opens with those answers
    const a = queryToAnswers(window.location.search);
    if (a) {
      setP(a.profile as Profile); setSavings(a.savings); setOopMax(a.oopMax); setShown("mine");
      void run(a.profile as Profile, a.savings, a.oopMax);
    } else void run(DEFAULT);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const copyLink = async () => {
    const f = shownFor ?? { p, sv: savings, mx: oopMax };
    const url = `${window.location.origin}${window.location.pathname}?${answersToQuery(f.p as Parameters<typeof answersToQuery>[0], f.sv, f.mx)}`;
    try { await navigator.clipboard.writeText(url); setLinkNote("Link copied. It holds these answers, so share it only with people you'd show them to."); }
    catch { setLinkNote(url); }
  };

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


  const target = est ? savingsTarget(est.cushions.p90, est.oopMax?.amount) : null;
  const have = est?.savings?.amount ?? 0;
  const gap = target ? savingsGap(have, target.amount, months) : null;
  const condNames = CONDITIONS.filter(([c]) => p.conditions.includes(c)).map(([, n]) => n);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="no-print text-3xl font-bold sm:text-4xl">Estimate your health-cost cushion</h1>
      <p className="no-print mt-2 max-w-3xl text-muted">Answer for one person. The model finds people in a national survey who answered the same way and shows what they paid out of pocket for care in a year. Add more people under Household. Nothing you enter is stored.</p>
      {est && target && (
        <p className="no-print mt-4 border-y border-rule py-3 lg:hidden">
          {shown === null ? <>The form starts filled in for an example: a 52-year-old woman in the South on a private plan, with high blood pressure and high cholesterol and $1,000 saved. Her target: <strong className="fig">{usd(target.amount)}</strong>. </> : <>Your current result: save toward <strong className="fig">{usd(target.amount)}</strong>. </>}
          <a href="#result" className="font-semibold text-ledger underline hover:decoration-2">Jump to the result</a>
        </p>
      )}
      <div className="mt-6 grid gap-8 lg:grid-cols-[360px_1fr]">
        <form className="sheet space-y-4 self-start p-4 sm:p-6" onSubmit={(e) => {
          e.preventDefault();
          setShown("mine");
          void run().then(() => {
            // on a phone the result sits below the long form: bring it into view
            if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("result")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
          });
        }} aria-label="Your answers">
          <h2 className="text-lg font-bold">Your answers</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="font-semibold">Age<input className="field" type="number" min={0} max={85} value={ageText} aria-describedby={ageMissing || p.age > 85 || p.age < 0 ? "age-note" : undefined} onChange={(e) => { const t = e.target.value; setAgeText(t); if (t.trim() !== "" && Number.isFinite(Number(t))) set("age", Number(t)); }} />
              {ageMissing && <span id="age-note" className="mt-1 block text-[14px] font-normal text-muted">Enter an age.</span>}
              {!ageMissing && p.age > 85 && <span id="age-note" className="mt-1 block text-[14px] font-normal text-muted">Counted as 85: the survey records every age above 85 as 85.</span>}
              {!ageMissing && p.age < 0 && <span id="age-note" className="mt-1 block text-[14px] font-normal text-muted">Counted as 0.</span>}</label>
            <label className="font-semibold">Sex<select className="field" value={p.female ? "f" : "m"} onChange={(e) => set("female", e.target.value === "f")}><option value="f">Female</option><option value="m">Male</option></select></label>
          </div>
          <label className="block font-semibold">Health coverage
            <select className="field" value={p.coverage} onChange={(e) => set("coverage", e.target.value as Coverage)}>
              <option value="private">Private (employer or marketplace)</option><option value="medicare">Medicare (with or without supplement)</option>
              <option value="public">Medicaid or other public coverage</option><option value="uninsured">Uninsured all year</option>
            </select>
          </label>
          <label className="block font-semibold">Household income
            <select className="field" value={p.income} onChange={(e) => set("income", Number(e.target.value))}>
              {INCOME_LABEL.slice(1).map((l, i) => <option key={l} value={i + 1}>{l}</option>)}
            </select>
            <span className="mt-1 block text-[14px] font-normal text-muted">For one person the 2026 HHS poverty guideline is $15,960 a year (48 states and DC), so 400% is about $63,840. It rises with household size.</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="font-semibold">Overall health<select className="field" value={p.health} onChange={(e) => set("health", Number(e.target.value))}>{HEALTH.map((h, i) => <option key={h} value={i + 1}>{h}</option>)}</select></label>
            <label className="font-semibold">Mental health<select className="field" value={p.mental} onChange={(e) => set("mental", Number(e.target.value))}>{HEALTH.map((h, i) => <option key={h} value={i + 1}>{h}</option>)}</select></label>
          </div>
          <label className="block font-semibold">Region
            <select className="field" value={p.region} onChange={(e) => set("region", Number(e.target.value))}>{REGION_LABEL.slice(1).map((r, i) => <option key={r} value={i + 1}>{r}</option>)}</select>
          </label>
          <fieldset>
            <legend className="font-semibold">Ever told by a doctor you have</legend>
            <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1">
              {CONDITIONS.map(([c, name]) => (
                <label key={c} className="flex min-h-10 items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[#1d5b45]" checked={p.conditions.includes(c)} onChange={(e) => set("conditions", e.target.checked ? [...p.conditions, c] : p.conditions.filter((x) => x !== c))} />{name}</label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3 border-t border-rule pt-4">
            <label className="font-semibold">Saved now ($)<input className="field fig" inputMode="numeric" value={savings} onChange={(e) => setSavings(dollars(e.target.value))} /></label>
            <label className="font-semibold">Plan yearly max ($)<input className="field fig" inputMode="numeric" placeholder="optional" aria-describedby="oop-hint" value={oopMax} onChange={(e) => setOopMax(dollars(e.target.value))} /></label>
            <p id="oop-hint" className="col-span-2 text-[14px] text-muted">The plan yearly max is your plan&apos;s out-of-pocket maximum. Leave it empty if you don&apos;t know it.</p>
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={ageMissing}>Show my estimate</button>
          {err && <p className="bg-short-soft px-3 py-2 text-short" role="alert">{err}</p>}
        </form>

        <section id="result" aria-live="polite" aria-label="Your estimate" className="min-w-0 scroll-mt-4 space-y-10">
          {est && target && gap && (
            <>
              <div className="print-only">
                <p className="text-2xl font-bold">Cushion estimate <span className="text-base font-normal">printed {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span></p>
                <p>For: {p.age}-year-old {p.female ? "woman" : "man"}, {REGION_LABEL[p.region]}, {COV_LABEL[p.coverage]}, {INCOME_LABEL[p.income]}, health {HEALTH[p.health - 1].toLowerCase()}, mental health {HEALTH[p.mental - 1].toLowerCase()}{condNames.length ? `, ${condNames.join(", ").toLowerCase()}` : ", none of the listed conditions"}. Saved: {usd(have)}.{est.oopMax ? ` Plan out-of-pocket maximum: ${usd(est.oopMax.amount)}.` : ""}</p>
                <p className="mt-1">Source: Medical Expenditure Panel Survey 2022 and 2023, out-of-pocket costs for care and prescriptions, not premiums. Educational estimate, not advice.</p>
              </div>

              <div>
                <p className="text-2xl font-bold leading-snug sm:text-[1.7rem]">
                  {target.basis === "p90"
                    ? <>Save toward <span className="fig bg-mark px-1">{usd(target.amount)}</span>. That covered a year of out-of-pocket health costs for 9 in 10 people like you.</>
                    : <>Save toward <span className="fig bg-mark px-1">{usd(target.amount)}</span>, your plan&apos;s out-of-pocket maximum. It is lower than the {usd(est.cushions.p90)} that covered 9 in 10 people like you, and it caps covered, in-network care for the plan year.</>}
                </p>
                <div className="sheet mt-6 p-4 sm:p-6">
                  <h2 className="text-lg font-bold">Your savings target</h2>
                  <div className="opener mt-3">
                    <div className="lrow"><span>Target</span><span className="lead" /><span className="fig font-semibold">{usd(target.amount)}</span></div>
                    <div className="lrow"><span>Saved now</span><span className="lead" /><span className="fig">{usd(have)}</span></div>
                    <div className="lrow font-semibold"><span>Still to save</span><span className="lead" /><span className={`fig ${gap.covered ? "text-okay" : "text-short"}`}>{usd(gap.gap)}</span></div>
                  </div>
                  {gap.covered ? (
                    <p className="mt-4 bg-okay-soft px-3 py-2 text-okay">Your savings already reach the target. {est.savings && <>About {pct(est.savings.pExceed)} of people like you spent more than {usd(have)} in a year.</>}</p>
                  ) : (
                    <>
                      <fieldset className="no-print mt-4">
                        <legend className="font-semibold">Spread the gap over</legend>
                        <div className="mt-2 flex max-w-sm">
                          {[6, 12, 24].map((m) => (
                            <label key={m} className="choice -ml-px flex-1 justify-center first:ml-0"><input type="radio" name="months" className="sr-only" checked={months === m} onChange={() => setMonths(m)} />{m} months</label>
                          ))}
                        </div>
                      </fieldset>
                      <p className="mt-4 text-lg">About <strong className="fig">{usd(gap.monthly)}</strong> a month for {months} months closes the gap. {est.savings && <>Today, about <strong>{pct(est.savings.pExceed)}</strong> of people like you would have needed more than the {usd(have)} you have.</>}</p>
                    </>
                  )}
                  <p className="mt-3 text-[15px] text-muted">Plain arithmetic: no interest or investment returns assumed.</p>
                  <div className="no-print mt-4 flex flex-wrap gap-3">
                    <button type="button" className="btn btn-plain" onClick={() => window.print()}>Print this estimate</button>
                    <button type="button" className="btn btn-plain" onClick={copyLink}>Copy a link to these answers</button>
                  </div>
                  {linkNote && <p role="status" className="no-print mt-2 break-all text-[15px] text-muted">{linkNote}</p>}
                </div>
              </div>

              <div>
                <h2 className="text-xl font-bold">What people like you paid in a year</h2>
                <div className="opener mt-3">
                  {([["Half paid less than", est.cushions.p50], ["3 in 4 paid less than", est.cushions.p75], ["9 in 10 paid less than", est.cushions.p90], ["19 in 20 paid less than", est.cushions.p95]] as const).map(([l, v]) => (
                    <div key={l} className={`lrow ${l.startsWith("9 in 10") ? "marked font-semibold" : ""}`}><span>{l}</span><span className="lead" /><span className="fig">{usd(v)}</span></div>
                  ))}
                  <div className="lrow text-muted"><span>Average</span><span className="lead" /><span className="fig">{usd(est.mean)}</span></div>
                  <div className="lrow text-muted"><span>Paid nothing</span><span className="lead" /><span className="fig">{pct(est.pzero)}</span></div>
                </div>
                <p className="mt-3 text-[15px] text-muted">How sure: with {est.n.toLocaleString()} people in this group, the 9-in-10 amount could plausibly be anywhere from <span className="fig">{usd(est.p90ci[0])}</span> to <span className="fig">{usd(est.p90ci[1])}</span> (95% bootstrap interval). Everyone in the survey: 9 in 10 under {usd(est.population.p90)}, average {usd(est.population.mean)}.</p>
                {est.drift && est.drift.p90 > est.cushions.p90 && <p className="mt-2 text-[15px] text-muted">Prices and use drift: in the test year, 9-in-10 cushions built on earlier years covered {est.drift.covered !== null ? `${(est.drift.covered * 100).toFixed(1)}%` : "fewer than 90%"} of people. Set at {(est.drift.level * 100).toFixed(1)}% instead of 90%, the level that did cover 9 in 10 then, this cushion would be <span className="fig">{usd(est.drift.p90)}</span>.</p>}
                {est.oopMax && (
                  <p className="mt-2 text-[15px] text-muted">Your plan&apos;s out-of-pocket maximum of {usd(est.oopMax.amount)} limits what you pay for covered, in-network care. {pct(est.oopMax.pAbove)} of people like you spent more than that amount in the survey, which can happen with out-of-network or uncovered care, or more than one plan year. Premiums are extra.</p>
                )}
              </div>

              <div>
                <h2 className="text-xl font-bold">Chance of spending more than each amount</h2>
                <div className="opener mt-3">
                  <div className="no-print"><ExceedChart curve={est.curve} marks={[{ x: est.cushions.p90, label: `9 in 10: ${usd(est.cushions.p90)}`, color: "#b8860b" }, ...(est.savings ? [{ x: est.savings.amount, label: `Saved: ${usd(est.savings.amount)}`, color: "#a3261b" }] : [])]} /></div>
                  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Chance table">
                    <table className="mt-3 w-full text-left text-[14px] sm:text-[15px]">
                      <caption className="sr-only">Chance of spending more than each amount</caption>
                      <thead><tr className="border-b-2 border-ink"><th className="py-2 font-semibold">More than</th>{[250, 1000, 2000, 5000, 10000].map((x) => <th key={x} className="fig py-2 pl-2 text-right font-semibold">{x >= 1000 ? `$${x / 1000}k` : usd(x)}</th>)}</tr></thead>
                      <tbody>
                        <tr className="border-b border-rule"><td className="py-2 font-semibold text-ledger">People like you</td>{[250, 1000, 2000, 5000, 10000].map((x) => <td key={x} className="fig text-right">{pct(est.curve.find((c) => c.x === x)!.exceed)}</td>)}</tr>
                        <tr className="border-b border-rule"><td className="py-2">Everyone</td>{[250, 1000, 2000, 5000, 10000].map((x) => <td key={x} className="fig text-right">{pct(est.curve.find((c) => c.x === x)!.everyone)}</td>)}</tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="no-print">
                <h2 className="text-xl font-bold">Who &ldquo;people like you&rdquo; are</h2>
                <div className="opener mt-3">
                  <p>The model placed you in a group of <span className="fig">{est.n.toLocaleString()}</span> survey respondents, about {(est.share * 100).toFixed(1)}% of the US population. These answers decided the group:</p>
                  <ul className="mt-2 list-disc pl-6">{est.rules.map((r) => <li key={r}>{r}</li>)}</ul>
                  <p className="mt-3 text-[15px] text-muted">Answers that are not in this list didn&apos;t change your group. Costs are what respondents paid themselves in 2022 and 2023 (deductibles, copays, uncovered care, prescriptions), not premiums.</p>
                </div>
                {est.moves && est.moves.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-lg font-bold">Which answers move your 9-in-10 amount</h3>
                    <p className="mt-1 text-[15px] text-muted">If one answer were different, you would land in another group. These are what those groups paid, not a forecast of what a change would do for you.</p>
                    <table className="mt-3 w-full text-[15px]">
                      <caption className="sr-only">The 9-in-10 cushion for the group you would be in if one answer were different</caption>
                      <thead><tr className="border-b-2 border-ink text-left"><th scope="col" className="py-2 font-semibold">If you answered</th><th scope="col" className="fig py-2 pl-2 text-right font-semibold">9 in 10</th><th scope="col" className="fig py-2 pl-2 text-right font-semibold">Change</th></tr></thead>
                      <tbody>
                        <tr className="border-b border-line"><th scope="row" className="py-2 text-left font-normal">as you did</th><td className="fig py-2 pl-2 text-right font-semibold">{usd(est.cushions.p90)}</td><td className="fig py-2 pl-2 text-right text-muted">&nbsp;</td></tr>
                        {est.moves.map((m) => (
                          <tr key={m.change} className="border-b border-line">
                            <th scope="row" className="py-2 text-left font-normal">{m.change}</th>
                            <td className="fig py-2 pl-2 text-right">{usd(m.p90)}</td>
                            <td className="fig py-2 pl-2 text-right">{m.diff > 0 ? "+" : "−"}{usd(Math.abs(m.diff))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-2 text-[15px] text-muted">When two rows show the same amount, both answers lead to the same group. A small group&apos;s amount is less certain.</p>
                  </div>
                )}
              </div>

              <div className="no-print">
                <h2 className="text-xl font-bold">Household</h2>
                <div className="opener mt-3">
                  <p>Add this person, change the answers for the next person, and add again. Cushion adds up 20,000 simulated years.</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button type="button" className="btn btn-plain" onClick={addMember} disabled={members.length >= 8}>Add this person to the household</button>
                    {members.length > 0 && <button type="button" className="btn btn-plain" onClick={() => { setMembers([]); setHouse(null); }}>Clear household</button>}
                  </div>
                  {members.length > 0 && (
                    <>
                      <div className="mt-4">{members.map((m, i) => <div key={i} className="lrow"><span>{m.label}</span><span className="lead" /><span className="fig">{house ? usd(house.perMember[i]?.p90 ?? 0) : "…"}</span></div>)}</div>
                      {house && <p className="mt-3 text-lg">Together: a cushion of <strong className="fig">{usd(house.cushions.p90)}</strong> covers 9 in 10 simulated years (half under {usd(house.cushions.p50)}).{house.pExceed !== null && <> With {usd(Number(savings) || 0)} saved, about <strong>{pct(house.pExceed)}</strong> of years would need more.</>}</p>}
                      {house && members.length > 1 && (
                        <label className="mt-4 block max-w-xs font-semibold">Family yearly max ($)<input className="field fig" inputMode="numeric" placeholder="optional" aria-describedby="fam-hint" value={familyMax} onChange={(e) => setFamilyMax(dollars(e.target.value))} />
                          <span id="fam-hint" className="mt-1 block text-[14px] font-normal text-muted">The family out-of-pocket maximum on your plan, if you know it.</span></label>
                      )}
                      {house && members.length > 1 && (() => {
                        const t = savingsTarget(house.cushions.p90, Number(familyMax) || null);
                        const hg = savingsGap(Number(savings) || 0, t.amount, months);
                        return <>
                          <p className="mt-3 border-y-2 border-ink py-2 text-lg">{hg.covered ? <>Household savings already cover the {t.basis === "oopMax" ? "family out-of-pocket maximum" : "9-in-10 household cushion"}.</> : <>Household target: <strong className="fig">{usd(t.amount)}</strong>. Still to save: <strong className="fig">{usd(hg.gap)}</strong>, about <strong className="fig">{usd(hg.monthly)}</strong> a month for {months} months.</>}</p>
                          {t.basis === "oopMax" && <p className="mt-2 text-[15px] text-muted">The target is your family maximum of {usd(t.amount)}, which is lower than the 9-in-10 household cushion of {usd(house.cushions.p90)}. The maximum covers in-network, covered care in one plan year; out-of-network or uncovered care and premiums are extra.</p>}
                        </>;
                      })()}
                      <p className="mt-2 text-[15px] text-muted">The simulation treats each person&apos;s costs as independent. Families often share risks (an accident, a new baby), so the real chance of a costly year can be higher.</p>
                    </>
                  )}
                </div>
              </div>

              <div>
                <h2 className="text-xl font-bold">Before you rely on this, check</h2>
                <ul className="opener mt-3 list-disc space-y-1 pl-6">
                  <li>Your plan&apos;s deductible and out-of-pocket maximum, and whether your doctors are in network.</li>
                  <li>Care you already know is coming (a surgery, a pregnancy, a new prescription). The model only knows your answers, not your plans.</li>
                  <li>Premiums, which are separate from these costs.</li>
                  <li>That this is a survey of past spending in 2022 and 2023 dollars. Prices rise; in the test year, 9-in-10 cushions covered 88.6% of people instead of 90%.</li>
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
