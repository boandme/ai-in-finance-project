import Link from "next/link";
import ev from "@/model/evaluation.json";
import { estimate, MODEL, type Profile } from "@/lib/model";
import { Logo } from "@/components/Logo";

const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;

const EXAMPLES: { label: string; p: Profile }[] = [
  { label: "28, private plan, excellent health", p: { age: 28, female: false, region: 4, income: 4, coverage: "private", health: 1, mental: 1, conditions: [] } },
  { label: "52, private plan, high blood pressure and cholesterol", p: { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] } },
  { label: "70, Medicare, diabetes and arthritis", p: { age: 70, female: true, region: 2, income: 3, coverage: "medicare", health: 4, mental: 3, conditions: ["DIABDX_M18", "ARTHDX", "HIBPDX"] } },
  { label: "35, uninsured, good health", p: { age: 35, female: false, region: 3, income: 3, coverage: "uninsured", health: 3, mental: 2, conditions: [] } },
];

export default function Home() {
  const rows = EXAMPLES.map((e) => ({ ...e, r: estimate(e.p) }));
  const y23 = ev.years["2023"];
  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="flex items-center gap-3"><Logo size={48} /><span className="text-3xl font-bold tracking-tight">Cushion</span></div>
          <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">How much should you set aside for medical bills?</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Not one number for everyone. Cushion uses a machine-learning model trained on {(ev.years["2022"].n + y23.n).toLocaleString()} people in the US Medical Expenditure Panel Survey to show the range of yearly out-of-pocket health costs for people like you, and the savings cushion that would have covered 9 in 10 of them.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/estimate" className="btn btn-primary px-6 py-3 text-base">Estimate my cushion</Link>
            <Link href="/evaluation" className="btn btn-ghost px-6 py-3 text-base">See how well it works</Link>
          </div>
          <p className="mt-4 text-sm text-muted">Free, no account, nothing stored. An educational estimate, not advice.</p>
        </div>
        <div className="card p-5">
          <h2 className="text-lg font-semibold">The same advice doesn&apos;t fit everyone</h2>
          <p className="text-sm text-muted">Cushion that covered 9 in 10 people like each of these:</p>
          <ul className="mt-4 space-y-3">
            {rows.map(({ label, r }) => {
              const max = Math.max(...rows.map((x) => x.r.cushions.p90));
              return (
                <li key={label}>
                  <div className="flex justify-between gap-3 text-sm"><span>{label}</span><strong className="tabular">{usd(r.cushions.p90)}</strong></div>
                  <div className="mt-1 h-2.5 rounded-full bg-paper"><div className="h-2.5 rounded-full bg-brand" style={{ width: `${(r.cushions.p90 / max) * 100}%` }} /></div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted">Out-of-pocket payments for care and prescriptions, 2022–2023 survey dollars. Premiums not included. People uninsured all year used little care in the survey, so their recorded spending is low; that doesn&apos;t make going without coverage cheap when something serious happens.</p>
        </div>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["41%", "of US adults had debt from medical or dental bills (KFF Health Care Debt Survey, 2022)"],
            ["63%", "of adults would cover a $400 emergency expense with cash or its equivalent (Federal Reserve, 2025)"],
            [`${usd(y23.p50)} vs ${usd(y23.p90)}`, "median vs 90th-percentile yearly out-of-pocket spending in MEPS 2023: averages hide the risk"],
            [`${Math.abs(ev.bootstrapP90["Age band x coverage table"].meanPct).toFixed(1)}%`, "lower 90th-percentile error than an age-and-coverage lookup table, on a year the model never saw"],
          ].map(([n, t]) => <div key={t} className="rounded-xl bg-paper p-4"><p className="text-3xl font-bold tabular text-brand-dark">{n}</p><p className="mt-1 text-sm text-muted">{t}</p></div>)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-3xl font-bold">How it works</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {[
            ["1 · Answer a few questions", "Age, coverage, income band, how you rate your health, and a checklist of common conditions. No names, no account, no financial records."],
            ["2 · The model finds people like you", `A decision tree trained on the federal Medical Expenditure Panel Survey places you in one of ${MODEL.nLeaves} groups and returns that group's full distribution of yearly out-of-pocket costs.`],
            ["3 · See the risk, not just an average", "The chance of spending nothing, the cushion for 50% to 95% of people like you, the chance your savings run short, and a household total by simulation."],
          ].map(([h, p]) => <div key={h} className="card p-5"><h3 className="text-xl font-semibold">{h}</h3><p className="mt-2 text-muted">{p}</p></div>)}
        </div>
      </section>
    </div>
  );
}
