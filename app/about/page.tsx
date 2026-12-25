import type { Metadata } from "next";
import { MODEL } from "@/lib/model";
import ev from "@/model/evaluation.json";

export const metadata: Metadata = { title: "Method and data · Cushion" };

const FEATURE_NAMES: Record<string, string> = {
  cov_public: "Medicaid or other public coverage", n_cond: "number of listed conditions", cov_uninsured: "uninsured", age: "age", income: "income band",
  female: "sex", health: "self-rated health", mental: "self-rated mental health", region: "region", cov_medicare: "Medicare", cov_private: "private coverage",
};

export default function About() {
  const imp = Object.entries(MODEL.importance).filter(([, v]) => v > 0.005).slice(0, 8);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-bold">Method and data</h1>

      <h2 className="opener mt-10 text-2xl font-bold">Data</h2>
      <p className="mt-2">The Medical Expenditure Panel Survey Household Component (MEPS-HC), run by the Agency for Healthcare Research and Quality. I use the public-use full-year consolidated files for 2021 (HC-233), 2022 (HC-243) and 2023 (HC-251): {Object.values(ev.years).reduce((a, y) => a + y.n, 0).toLocaleString()} person-records with survey weights that make them represent the US civilian non-institutionalized population. The outcome is <code>TOTSLF</code>, the total a person or their family paid out of pocket for health care in the year.</p>
      <p className="mt-2">Inputs are things a person knows before the year starts: age, sex, region, income relative to the poverty line, coverage type (Medicare, private, Medicaid/other public, uninsured), self-rated physical and mental health, and whether a doctor has ever told them they have high blood pressure, coronary heart disease, stroke, emphysema, high cholesterol, cancer, diabetes, arthritis or asthma. No spending or utilisation variables are used as inputs, so nothing leaks from the outcome.</p>

      <h2 className="opener mt-10 text-2xl font-bold">Model</h2>
      <p className="mt-2">A regression tree (scikit-learn) is fitted to the logarithm of spending with survey weights. Its {MODEL.nLeaves} leaves (depth {MODEL.depth}, each holding at least {(MODEL.minLeafShare * 100).toFixed(1)}% of the population weight) define groups of similar people. Each leaf stores the weighted distribution of what its members actually paid at 17 levels from the 5th to the 99th percentile, the share who paid nothing, and the mean. A prediction walks the tree and reads the leaf, so the result is a full distribution that can be explained in plain words. Between stored levels the distribution is interpolated linearly; above the 99th percentile an exponential tail is fitted to the last two levels. Household totals add independent draws (20,000 simulated years).</p>
      <p className="mt-2">The tree was chosen over a gradient-boosting benchmark because it is better calibrated at the 90th percentile, gives one coherent distribution instead of separate models per percentile, and can say which answers placed a person in their group. The deployed tree is refit on 2022–2023 with the settings chosen on 2021→2022 data.</p>
      <h3 className="mt-4 text-lg font-semibold">What drives the splits</h3>
      <ul className="mt-2 space-y-1">
        {imp.map(([k, v]) => (
          <li key={k} className="flex items-center gap-3 border-b border-rule py-1 text-[15px]"><span className="w-40 shrink-0 sm:w-64">{FEATURE_NAMES[k] ?? (k.startsWith("c_") ? MODEL.conditions[k.slice(2)] : k)}</span><span className="h-2.5 bg-ledger" style={{ width: `${v * 300}px` }} /><span className="tabular text-muted">{(v * 100).toFixed(1)}%</span></li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted">Share of the tree&apos;s total error reduction. Medicaid or other public coverage matters most: in the data, people with it pay very little out of pocket. The number of conditions comes next.</p>

      <h2 className="opener mt-10 text-2xl font-bold">Evaluation design</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Model selection: train on 2021, validate on 2022 (24 settings of depth and leaf size).</li>
        <li>Final test: train on 2021–2022, score once on 2023. Nothing from 2023 was used for any choice.</li>
        <li>Baselines: the same percentiles for everyone, and a lookup table of 5 age bands by 4 coverage types (what simple calculators do). Benchmark: gradient-boosted quantile regression.</li>
        <li>Metrics: weighted pinball loss and coverage at the 50th, 75th, 90th and 95th percentiles; a paired bootstrap for the 90th-percentile difference; calibration by subgroup.</li>
      </ul>

      <h2 className="opener mt-10 text-2xl font-bold">Reproduce</h2>
      <pre tabIndex={0} className="mt-2 overflow-x-auto bg-ink p-4 text-sm text-white">{`# download h233dta.zip, h243dta.zip, h251dta.zip from meps.ahrq.gov and unzip into ./meps
pip install pandas numpy scikit-learn pyreadstat
python3 scripts/train.py ./meps      # writes model/cushion-tree.json and model/evaluation.json
npm install && npm test && npm run dev`}</pre>
      <p className="mt-2 text-sm text-muted"><code>data/sample_meps_2023.csv</code> holds 300 records of model inputs and outcomes from the 2023 public-use file, with the leaf the deployed model assigns, so the web model can be checked against the Python one without downloading MEPS.</p>

      <h2 className="opener mt-10 text-2xl font-bold">Attribution</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>Agency for Healthcare Research and Quality, Medical Expenditure Panel Survey, full-year consolidated data files 2021, 2022, 2023. <a className="text-ledger underline" href="https://meps.ahrq.gov/mepsweb/data_stats/download_data_files.jsp">meps.ahrq.gov</a>. MEPS public-use data may not be used to try to identify any person.</li>
        <li>KFF Health Care Debt Survey (2022). <a className="break-words text-ledger underline hover:decoration-2" href="https://www.kff.org/health-costs/kff-health-care-debt-survey/">kff.org</a></li>
        <li>Board of Governors of the Federal Reserve System, Economic Well-Being of U.S. Households in 2025. <a className="break-words text-ledger underline hover:decoration-2" href="https://www.federalreserve.gov/publications/2026-economic-well-being-of-us-households-in-2025-executive-summary.htm">federalreserve.gov</a></li>
        <li>U.S. Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers: Medical Care (CPIMEDSL), retrieved from FRED, Federal Reserve Bank of St. Louis. <a className="break-words text-ledger underline hover:decoration-2" href="https://fred.stlouisfed.org/series/CPIMEDSL">fred.stlouisfed.org/series/CPIMEDSL</a> (used only in a test-year experiment)</li>
        <li>HHS 2026 poverty guidelines, Federal Register 91 FR 1797. <a className="break-words text-ledger underline hover:decoration-2" href="https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm">govinfo.gov</a></li>
        <li>Libraries: scikit-learn, pandas, NumPy, pyreadstat (training); Next.js, React, Tailwind CSS (site); Vitest and Playwright (testing).</li>
      </ul>
    </div>
  );
}
