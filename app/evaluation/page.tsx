import type { Metadata } from "next";
import { pct1 } from "@/lib/format";
import ev from "@/model/evaluation.json";
import { Calibration } from "@/components/Calibration";

export const metadata: Metadata = { title: "How well it works · Cushion" };
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const NAMES = Object.keys(ev.test.models) as (keyof typeof ev.test.models)[];
const TREE = "Cushion model (distribution tree)";
const LV = ["0.5", "0.75", "0.9", "0.95"] as const;

export default function Evaluation() {
  const m = ev.test.models;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-4xl font-bold">How well it works</h1>
      <p className="mt-3 text-lg text-muted">Tested on a year the model never saw. Settings were chosen by training on 2021 and checking on 2022; the final model was then trained on 2021–2022 and scored once on all {ev.test.nTest.toLocaleString()} people in the 2023 survey.</p>

      <section className="opener mt-8">
        <h2 className="text-2xl font-bold">Test year 2023 against baselines</h2>
        <p className="mt-1 text-[15px] text-muted">Pinball loss measures how far a predicted percentile is from what people actually spent, penalising misses on the wrong side more (lower is better). Coverage is the share of people who spent at or below the predicted amount; it should match the level. All numbers use the MEPS survey weights.</p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Test results table"><table className="mt-4 w-full min-w-[720px] text-left text-[15px] tabular">
          <caption className="sr-only">Pinball loss, coverage and average cushion by model and level</caption>
          <thead><tr className="border-b-2 border-ink"><th className="py-2 pr-3 font-semibold">Model</th>{LV.map((t) => <th key={t} className="pr-3 font-semibold">{Number(t) * 100}th percentile</th>)}</tr></thead>
          <tbody>
            {NAMES.map((n) => (
              <tr key={n} className={`border-b border-rule ${n === TREE ? "bg-ledger-soft font-semibold" : ""}`}>
                <td className="py-2 pr-3 align-top">{n}</td>
                {LV.map((t) => <td key={t} className="py-2 pr-3 align-top whitespace-nowrap"><span className="block">loss {m[n][t].pinball.toFixed(0)}</span><span className="block">{(m[n][t].coverage * 100).toFixed(1)}% covered</span><span className="block font-normal text-muted">avg {usd(m[n][t].meanCushion)}</span></td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
        <dl className="mt-6">
          {Object.entries(ev.bootstrapP90).map(([k, b]) => (
            <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-rule py-3">
              <dt className="fig text-xl font-semibold text-ledger">{b.meanPct > 0 ? "+" : "−"}{pct1(b.meanPct)}%</dt>
              <dd className="text-[15px]">90th-percentile loss of the Cushion model vs <strong>{k.split(" (")[0]}</strong> (95% interval {b.lo.toFixed(1).replace("-", "−")}% to {b.hi.toFixed(1).replace("-", "−")}%, paired bootstrap, 500 resamples)</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[15px]">The Cushion model beats both simple baselines at every level. A gradient-boosting model (a separate model per percentile) is about 1% better on loss, but at the 90th percentile it covers {(m["Gradient boosting, one model per quantile (benchmark)"]["0.9"].coverage * 100).toFixed(1)}% of people instead of {(m[TREE]["0.9"].coverage * 100).toFixed(1)}%, and it can&apos;t give a full distribution or a reason. I chose the tree for calibration and explainability, and report the gap.</p>
      </section>

      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <section className="opener">
          <h2 className="text-xl font-bold">Calibration in 2023</h2>
          <Calibration pts={ev.calibration} />
          <p className="mt-2 text-[15px] text-muted">Points sit slightly under the line: 2023 costs were higher than 2021–2022 (average {usd(ev.years["2023"].meanOOP)} vs {usd(ev.years["2022"].meanOOP)}), so cushions built on past years cover a little less than stated. Below the median many people spend $0, so lower levels are not shown.</p>
          <p className="mt-2 text-[15px] text-muted">Does a price index fix it? Restating the training years in 2023 prices with the CPI for medical care moved 90th-percentile coverage only from {(ev.test.models[TREE]["0.9"].coverage * 100).toFixed(1)}% to {(ev.cpiExperiment.cov90 * 100).toFixed(1)}%: medical prices rose {(ev.cpiExperiment.cpiGrowth2022to2023 * 100).toFixed(1)}% from 2022 to 2023 while average out-of-pocket spending rose {(ev.cpiExperiment.meanOOPgrowth2022to2023 * 100).toFixed(1)}%. Prices explain little of the drift.</p>
        </section>
        <section className="opener">
          <h2 className="text-xl font-bold">Does it work for everyone?</h2>
          <p className="mt-1 text-[15px] text-muted">Share of 2023 people covered by their 90th-percentile cushion (target 90%).</p>
          <table className="mt-3 w-full text-left text-[15px] tabular">
            <caption className="sr-only">Coverage at the 90th percentile by group</caption>
            <thead><tr className="border-b-2 border-ink"><th className="py-2 font-semibold">Group</th><th className="font-semibold">People</th><th className="font-semibold">Covered</th></tr></thead>
            <tbody>{Object.entries(ev.subgroups).map(([k, v]) => <tr key={k} className="border-b border-rule"><td className="py-2">{k}</td><td>{v.n.toLocaleString()}</td><td>{(v.cov90 * 100).toFixed(1)}%</td></tr>)}</tbody>
          </table>
          <p className="mt-3 text-[15px] text-muted">Cushions differ a lot between people: the 9-in-10 cushion is {usd(ev.cushionSpread.p10)} for the 10th percentile of people, {usd(ev.cushionSpread.p50)} at the median and {usd(ev.cushionSpread.p90)} at the 90th percentile. One number for everyone is too much for many and far too little for some.</p>
        </section>
      </div>

      <section className="opener mt-12">
        <h2 className="text-2xl font-bold">Limitations and risks</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px]">
          <li><strong>Groups, not individuals.</strong> The model predicts what people with the same answers spent. Your own year depends on things it doesn&apos;t know: planned care, your plan&apos;s design, your providers&apos; prices.</li>
          <li><strong>Drift.</strong> The deployed model uses 2022–2023 spending. In the test year, cushions built on earlier years covered about one percentage point fewer people than stated, and a medical price index did not fix it, so expect some drift in later years.</li>
          <li><strong>What&apos;s counted.</strong> Out-of-pocket payments for care and prescriptions recorded by MEPS. Premiums, over-the-counter purchases and non-medical costs of illness (lost wages, travel) are not included.</li>
          <li><strong>The tail is thin.</strong> Very large bills are rare and hard to predict. Above the 99th percentile the model uses a fitted exponential tail, which may understate catastrophic years.</li>
          <li><strong>Survey answers.</strong> MEPS relies on household reports checked against providers; conditions are self-reported diagnoses. Small groups (for example the uninsured with several conditions) are more uncertain than one number suggests.</li>
          <li><strong>Households.</strong> The household view assumes members&apos; costs are independent; real families share risks.</li>
          <li><strong>Not advice.</strong> Cushion is an educational estimate. It recommends no products. Its savings target is the amount that covered 9 in 10 people with the same answers, a starting point to check against your own plan and budget, not personal financial advice.</li>
        </ul>
      </section>

      <section className="opener mt-12 overflow-x-auto text-[15px]">
        <h2 className="text-xl font-bold">Model selection (train 2021, validate 2022)</h2>
        <p className="mt-1 text-muted">Tree depth and minimum leaf size (share of population weight) were chosen by the summed pinball loss at four levels on 2022. Best eight settings:</p>
        <table className="mt-2 w-full text-left tabular">
          <thead><tr className="border-b-2 border-ink"><th className="py-1 font-semibold">Depth</th><th className="font-semibold">Min leaf</th><th className="font-semibold">Summed loss</th><th className="font-semibold">90th coverage</th></tr></thead>
          <tbody>{ev.selection.grid.map((g) => <tr key={`${g.depth}-${g.leaf}`} className="border-b border-rule"><td className="py-1">{g.depth}</td><td>{(g.leaf * 100).toFixed(1)}%</td><td>{g.score.toFixed(1)}</td><td>{(g.cov90 * 100).toFixed(1)}%</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}
