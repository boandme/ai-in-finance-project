import Link from "next/link";
import ev from "@/model/evaluation.json";
import { estimate, savingsGap, MODEL, type Profile } from "@/lib/model";
import { pct1 } from "@/lib/format";

const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;

const SAMPLE: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };
const SAMPLE_SAVINGS = 1000;

const EXAMPLES: { label: string; p: Profile }[] = [
  { label: "28, private plan, excellent health", p: { age: 28, female: false, region: 4, income: 4, coverage: "private", health: 1, mental: 1, conditions: [] } },
  { label: "52, private plan, high blood pressure and cholesterol", p: SAMPLE },
  { label: "70, Medicare, diabetes and arthritis", p: { age: 70, female: true, region: 2, income: 3, coverage: "medicare", health: 4, mental: 3, conditions: ["DIABDX_M18", "ARTHDX", "HIBPDX"] } },
  { label: "35, uninsured, good health", p: { age: 35, female: false, region: 3, income: 3, coverage: "uninsured", health: 3, mental: 2, conditions: [] } },
];

export default function Home() {
  const s = estimate(SAMPLE, { savings: SAMPLE_SAVINGS });
  const gap = savingsGap(SAMPLE_SAVINGS, s.cushions.p90);
  const rows = EXAMPLES.map((e) => ({ ...e, r: estimate(e.p) }));
  const max = Math.max(...rows.map((x) => x.r.cushions.p95));
  const y23 = ev.years["2023"];
  return (
    <div>
      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-12 pt-8 sm:pt-12 lg:grid-cols-[1fr_1fr] lg:gap-12">
        <div>
          <h1 className="text-4xl font-bold sm:text-5xl">How much should you keep aside for next year&apos;s medical bills?</h1>
          <p className="mt-4 text-lg text-muted">
            For US households setting a savings goal. Answer nine questions about age, coverage and health. Cushion finds people in the federal Medical Expenditure Panel Survey who answered the same way ({(ev.years["2022"].n + y23.n).toLocaleString()} people, 2022 and 2023) and shows what they actually paid out of pocket in a year.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href="/estimate" className="btn btn-primary">Estimate my cushion</Link>
            <Link href="/evaluation" className="py-2 font-semibold text-ledger underline hover:text-ledger-dark hover:decoration-2">How accurate is it?</Link>
          </div>
          <p className="mt-4 text-[15px] text-muted">Free, no account, nothing stored. An educational estimate, not advice.</p>
        </div>

        <figure className="sheet p-4 sm:p-6" aria-labelledby="sample-cap">
          <figcaption id="sample-cap">
            <span className="block text-lg font-bold">A real estimate</span>
            <span className="block text-[15px] text-muted">A 52-year-old woman in the South, private plan, high blood pressure and high cholesterol, {usd(SAMPLE_SAVINGS)} saved. {s.n} people in the survey answered like her.</span>
          </figcaption>
          <div className="opener mt-4">
            {([["Half paid less than", s.cushions.p50], ["3 in 4 paid less than", s.cushions.p75], ["9 in 10 paid less than", s.cushions.p90], ["19 in 20 paid less than", s.cushions.p95]] as const).map(([l, v]) => (
              <div key={l} className={`lrow ${l.startsWith("9 in 10") ? "marked font-semibold" : ""}`}><span>{l}</span><span className="lead" /><span className="fig">{usd(v)}</span></div>
            ))}
          </div>
          <p className="mt-4 text-[15px]">
            Her savings target is <strong className="fig">{usd(s.cushions.p90)}</strong>. With {usd(SAMPLE_SAVINGS)} saved, {Math.round((s.savings?.pExceed ?? 0) * 100)}% of people like her needed more. The gap is <strong className="fig">{usd(gap.gap)}</strong>, about <strong className="fig">{usd(gap.monthly)}</strong> a month for a year.
          </p>
        </figure>
      </section>

      <section className="border-y border-rule bg-sheet">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold sm:text-3xl">One number for everyone is wrong for most people</h2>
          <p className="mt-2 max-w-3xl text-muted">What people paid out of pocket in a year, by who they are. The thick bar ends where 9 in 10 were covered; the thin line runs to 19 in 20.</p>
          <table className="mt-6 w-full text-left">
            <caption className="sr-only">Cushion that covered half, 9 in 10 and 19 in 20 people like each example</caption>
            <thead>
              <tr className="border-b-2 border-ink text-[15px]"><th className="py-2 pr-4 font-semibold">People like this</th><th className="hidden py-2 font-semibold md:table-cell">Spread</th><th className="py-2 pl-4 text-right font-semibold">9 in 10 under</th></tr>
            </thead>
            <tbody>
              {rows.map(({ label, r }) => (
                <tr key={label} className="border-b border-rule align-middle">
                  <td className="py-3 pr-4">
                    {label}
                    <svg className="mt-2 block h-3 w-full md:hidden" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
                      <rect x="0" y="2" width={(r.cushions.p90 / max) * 100} height="8" fill="#1d5b45" />
                      <rect x={(r.cushions.p90 / max) * 100} y="5.5" width={((r.cushions.p95 - r.cushions.p90) / max) * 100} height="1" fill="#18241f" />
                    </svg>
                  </td>
                  <td className="hidden w-[45%] py-3 md:table-cell">
                    <svg className="block h-4 w-full" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
                      <rect x="0" y="3" width={(r.cushions.p90 / max) * 100} height="10" fill="#1d5b45" />
                      <rect x={(r.cushions.p90 / max) * 100} y="7.5" width={((r.cushions.p95 - r.cushions.p90) / max) * 100} height="1" fill="#18241f" />
                    </svg>
                  </td>
                  <td className="fig py-3 pl-4 text-right text-lg font-semibold">{usd(r.cushions.p90)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 max-w-3xl text-[15px] text-muted">Out-of-pocket payments for care and prescriptions, 2022 and 2023 survey dollars. Premiums not included. People uninsured all year used little care in the survey, so their recorded spending is low; that doesn&apos;t make going without coverage cheap when something serious happens.</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-2 lg:gap-12">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">Why a cushion, not an average</h2>
          <dl className="mt-4">
            {[
              ["41%", "of US adults had debt from medical or dental bills (KFF Health Care Debt Survey, 2022)."],
              ["63%", "of adults would cover a $400 emergency expense with cash or its equivalent (Federal Reserve, 2025)."],
              [`${usd(y23.p50)} / ${usd(y23.p90)}`, "median and 90th-percentile yearly out-of-pocket spending in MEPS 2023. Planning on the typical year leaves the costly one uncovered."],
            ].map(([n, t]) => (
              <div key={n} className="border-b border-rule py-3 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="fig text-xl font-semibold text-ledger">{n}</dt><dd className="text-[15px]">{t}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">What you give, what you get</h2>
          <table className="mt-4 w-full text-left text-[15px]">
            <caption className="sr-only">Inputs and outputs</caption>
            <tbody>
              <tr className="border-b border-rule align-top"><th scope="row" className="w-28 py-3 pr-4 font-semibold">You give</th><td className="py-3">Age, sex, region, income band, coverage, how you rate your health, and which of nine common conditions a doctor has named. No names, no account, no bank details.</td></tr>
              <tr className="border-b border-rule align-top"><th scope="row" className="py-3 pr-4 font-semibold">The model</th><td className="py-3">A decision tree places you in one of {MODEL.nLeaves} groups of similar people and reads that group&apos;s full spread of yearly costs. It says which answers decided the group.</td></tr>
              <tr className="border-b border-rule align-top"><th scope="row" className="py-3 pr-4 font-semibold">You get</th><td className="py-3">A savings target, the gap from what you have and a monthly pace, the chance your savings fall short, a household total, and a printout to share with whoever handles the money.</td></tr>
              <tr className="border-b border-rule align-top"><th scope="row" className="py-3 pr-4 font-semibold">Tested on</th><td className="py-3">All {ev.test.nTest.toLocaleString()} people in 2023, a year the model never saw: {pct1(ev.bootstrapP90["Age band x coverage table"].meanPct)}% lower 90th-percentile error than an age-and-coverage lookup table. <Link className="text-ledger underline hover:decoration-2" href="/evaluation">See the test</Link>.</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
