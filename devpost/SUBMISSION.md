# Project name
Cushion

# Tagline
How much should you set aside for medical bills? A model trained on the federal Medical Expenditure Panel Survey shows the range of costs for people like you, tested on a year it never saw.

# About the project

## Inspiration
Medical bills are the surprise expense people are least ready for. In KFF's 2022 Health Care Debt Survey, 41% of US adults said they had debt from medical or dental bills. In the Federal Reserve's household survey for 2025, 63% of adults said they would cover a $400 emergency expense with cash or its equivalent, which leaves a lot of people for whom a single ER visit becomes debt.

The advice people get about this is a single number: keep three to six months of expenses, or keep your deductible in savings. Health spending is very uneven, though. In the 2023 Medical Expenditure Panel Survey, the median person paid $174 out of pocket for care in the year, the 90th percentile paid $2,443, and the average was $1,001, pulled up by a few very large bills. A single average is too much for most people and far too little for some. I wanted a tool that shows the range, for people like you, and is honest about how often it's right.

## What it does
Cushion asks a few non-identifying questions: age, sex, region, household income band (relative to the poverty line), type of coverage, self-rated physical and mental health, and a checklist of nine common conditions. It then shows:

- **The cushion that would have covered 50%, 75%, 90% and 95% of people like you** for a year of out-of-pocket health costs, plus the average and the share who paid nothing.
- **A curve of the chance of spending more than each amount**, against everyone in the survey, with your savings and the 90% cushion marked.
- **How sure the 9-in-10 amount is**: a 95% bootstrap interval that reflects how many survey respondents are in your group.
- **The chance your savings fall short**: "With $1,000 set aside, about 42% of people like you would have needed more than that in a year." It also gives the gap to the 9-in-10 cushion in plain arithmetic: "$2,726 more: about $228 a month for a year" (no investment returns assumed).
- **Who "people like you" are**: the rules that placed you in your group, in plain words ("not Medicaid or other public coverage", "2 of the listed conditions", "income 200–400% of the poverty line"), and how big the group is.
- **Your plan's out-of-pocket maximum**, if you enter it, with an explanation of what it does and doesn't cap.
- **A household cushion**: add members one by one and get a combined cushion from 20,000 simulated years, with the independence assumption stated.
- **A "before you rely on this, check" list**: plan limits, known upcoming care, premiums, and price growth.

## Intended users
Individuals and families deciding how much to keep in an emergency fund, HSA or FSA; financial counselors and coaches; teachers using a real dataset to show what financial risk means.

## Data sources
- **AHRQ Medical Expenditure Panel Survey, Household Component, full-year consolidated public-use files** for 2021 (HC-233), 2022 (HC-243) and 2023 (HC-251): 67,542 person-records with survey weights representing the US civilian non-institutionalized population. Outcome: `TOTSLF`, the total paid out of pocket by the person or family for health care in the year (excludes premiums and over-the-counter purchases).
- Context statistics: KFF Health Care Debt Survey (2022), Federal Reserve Economic Well-Being of U.S. Households in 2025, and the HHS 2026 poverty guidelines.
- Sample data in the repository: `data/sample_meps_2023.csv`, 300 records of model inputs and outcomes from the 2023 public-use file, plus the leaf each record lands in.

## AI methods
- **Distributional regression tree.** A scikit-learn regression tree fitted to log spending with survey weights. Each of its 79 leaves stores the weighted distribution of what its members actually paid at 17 levels (5th to 99th percentile), the share paying nothing and the mean. A prediction walks the tree, so the output is a full distribution plus the human-readable path that produced it. Between stored levels the distribution is interpolated; above the 99th percentile an exponential tail is fitted.
- **Monte Carlo simulation** for households, sampling each member's distribution by inverse transform with a seeded generator.
- **Benchmarks:** gradient-boosted quantile regression (one scikit-learn `HistGradientBoostingRegressor` per percentile), an age-band x coverage lookup table, and unconditional percentiles.

## Key design choices
- **A tree over a stronger black box.** Gradient boosting was about 1% better on loss but less well calibrated at the 90th percentile, and it can't give one coherent distribution or say why. For a money decision, I chose calibration and an explanation over that last 1%, and I report the gap.
- **Only answers people know before the year starts.** No spending or utilisation variables are inputs, so nothing leaks from the outcome.
- **Out-of-time evaluation, no look-ahead.** Settings are chosen on 2021→2022. The final test trains on 2021–2022 and scores once on 2023. The deployed model is refit on 2022–2023 with the same settings.
- **Model in the browser.** The tree runs in two API handlers (`/api/estimate`, `/api/household`). The live site is a static build on GitHub Pages that runs the API handlers in the browser, so answers never leave the device. Inputs are validated and clamped, and nothing is stored.
- **Plain language.** "9 in 10 people like you spent less than…" instead of "P90". Every chart has a table beside it.
- **Original logo:** a stitched pillow (the cushion) with a health cross, drawn as SVG.

## Evaluation results against a baseline
Test period: calendar year 2023 (18,463 people, survey-weighted). Training: 2021–2022. Metric: weighted pinball (quantile) loss, lower is better; coverage should equal the level.

| Model | 50th: loss · coverage | 75th | 90th | 95th |
|---|---|---|---|---|
| Everyone the same | 485 · 47.7% | 627 · 73.0% | 558 · 88.9% | 448 · 94.2% |
| Age band x coverage table | 461 · 50.4% | 581 · 72.6% | 519 · 88.6% | 418 · 94.2% |
| **Cushion (distribution tree)** | **450 · 51.0%** | **563 · 72.8%** | **500 · 88.6%** | **405 · 94.1%** |
| Gradient boosting per quantile | 446 · 50.9% | 556 · 72.4% | 494 · 87.8% | 400 · 93.5% |

- Paired bootstrap (500 resamples of 2023 people), 90th-percentile loss: **10.3% lower than the unconditional baseline** (95% interval 8.9% to 11.7%) and **3.6% lower than the lookup table** (2.6% to 4.5%); 1.4% higher than gradient boosting (0.6% to 2.1%).
- Calibration: stated 90% cushions covered 88.6% of people in 2023; 95% covered 94.1%. Average out-of-pocket spending rose 8.7% from 2022 to 2023. Restating the training years in 2023 prices with the CPI for medical care (which rose only 0.5%) moved 90th-percentile coverage just to 88.9%, so prices explain little of the drift.
- By group, 90% cushions covered between 87.0% (under 18) and 90.6% (uninsured) of people.
- The cushion really does differ by person: the 9-in-10 cushion ranges from $303 (10th percentile of people) through $2,017 (median) to $4,218 (90th percentile).

## Limitations and risks
- **Groups, not individuals.** The model describes what people with the same answers spent. It can't know planned care, plan design or local prices.
- **Drift.** The deployed model uses 2022–2023 spending. In the test year, cushions built on earlier years covered about one percentage point fewer people than stated, and a medical price index didn't fix it, so expect some drift in later years.
- **Small groups.** Each estimate shows a 95% bootstrap interval for the 9-in-10 amount, which is wide for small groups.
- **What's counted.** Out-of-pocket payments for care and prescriptions in MEPS. Premiums, over-the-counter purchases and non-medical costs of illness (lost wages, travel) are not included.
- **Rare catastrophic years.** Above the 99th percentile the tail is extrapolated and may understate the worst cases.
- **Survey data.** Conditions are self-reported diagnoses; small groups carry more uncertainty than a single number suggests.
- **Households.** Simulated as independent members; real families share risks, so costly years can be more likely than shown.
- **Uninsured results look low** because people uninsured all year used little care in the survey. That is not evidence that going without coverage is cheap.
- **What users should verify:** their plan's deductible and out-of-pocket maximum, network status, known upcoming care, and premiums. Cushion is an educational estimate, not financial or medical advice, and it recommends no products.

## How we built it
Python (pandas, NumPy, scikit-learn, pyreadstat) reads the MEPS Stata files, builds the features, runs the model-selection grid (24 settings of depth and leaf size), the out-of-time test, the bootstrap, calibration and subgroup checks, and exports the tree as JSON. The website is Next.js (App Router, TypeScript) with Tailwind CSS and hand-drawn SVG charts with hover tooltips. A Vitest suite checks that the TypeScript tree routes all 300 sample records to exactly the same leaf as scikit-learn, that the distribution functions invert each other and handle the point mass at $0 and the tail, that cushions are ordered and consistent with the savings probability, that households are seeded and plausible, and that untrusted inputs are cleaned.

## Challenges we ran into
- **A spike at zero.** Many people spend nothing in a year, so the lower percentiles are all $0 and a naive calibration plot looks broken below the median. I store the share paying nothing separately and evaluate calibration from the median up.
- **Being honest about the benchmark.** My first instinct was to show only the baselines the tree beats. Gradient boosting is slightly better on loss, so it's in the table, with the reason I still chose the tree.
- **Dollar drift.** Training on older years means a newer year runs a little hotter. I measured it on the test year, tried correcting it with the medical CPI (it barely helped), and wrote it into the "check before you rely" list instead of hiding it.
- **Keeping two languages in sync.** The tree is trained in Python and served in TypeScript. The cross-language test caught nothing wrong, but it's the reason I trust it.

## Accomplishments that we're proud of
- A full distribution with a plain-language explanation, not just a point estimate.
- An out-of-time test with baselines, a benchmark, bootstrap intervals, calibration and subgroup checks, all reproducible from public files with one script.
- An interface that says "9 in 10 people like you" instead of "P90".

## What we learned
I learned how much risk an average hides, and that a slightly less accurate model can be the better product when it's calibrated and can explain itself. I also learned to work with survey weights: every percentile, loss and coverage figure here is weighted, so the numbers describe the US population rather than just the people who happened to be surveyed.

## What's next
- Model the year-to-year drift directly (for example, weighting recent years more) since a price index doesn't capture it.
- Add premiums and plan design (deductible, coinsurance) so the estimate can compare plans.
- Model households directly from MEPS family records instead of assuming independence.
- Show uncertainty bands for small groups.

# Attribution
- Agency for Healthcare Research and Quality. Medical Expenditure Panel Survey, Household Component full-year consolidated files 2021 (HC-233), 2022 (HC-243), 2023 (HC-251). https://meps.ahrq.gov/mepsweb/data_stats/download_data_files_detail.jsp?cboPufNumber=HC-251
- KFF Health Care Debt Survey (2022). https://www.kff.org/health-costs/kff-health-care-debt-survey/
- Board of Governors of the Federal Reserve System. Economic Well-Being of U.S. Households in 2025. https://www.federalreserve.gov/publications/2026-economic-well-being-of-us-households-in-2025-executive-summary.htm
- U.S. Bureau of Labor Statistics, CPI for All Urban Consumers: Medical Care (CPIMEDSL), via FRED. https://fred.stlouisfed.org/series/CPIMEDSL
- HHS 2026 Poverty Guidelines, 91 FR 1797. https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm
- Libraries: scikit-learn, pandas, NumPy, pyreadstat, Next.js, React, Tailwind CSS, Vitest, Playwright.

# Built with
Python, scikit-learn, pandas, NumPy, pyreadstat, Next.js, React, TypeScript, Tailwind CSS, SVG, Vitest, Playwright, GitHub Pages, MEPS

# Links
- GitHub: https://github.com/boandme/cushion
- Website: https://boandme.github.io/cushion/
