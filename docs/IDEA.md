# Idea: Cushion — how much to set aside for medical bills, for someone like you

## Problem
Medical bills are the surprise expense people plan for worst. In KFF's 2022 Health Care Debt Survey, 41% of US
adults had current debt from medical or dental bills. In the Federal Reserve's survey for 2025, 63% of adults said
they would cover a $400 emergency expense with cash or its equivalent. Standard advice ("keep 3–6 months of
expenses", "keep your deductible in savings") ignores how unequal health spending is: in MEPS 2023 the median person
paid about $160 out of pocket for care while the 90th percentile paid about $2,400 and the mean was $1,001.
Most people hear one number, when what they need is a distribution for people like them.

## Who it helps
Individuals and families choosing how much to keep in an emergency fund, HSA or FSA; financial counselors and
financial-literacy teachers who need an honest, data-driven example of risk.

## Solution
A distributional machine-learning model trained on the Medical Expenditure Panel Survey (AHRQ, public use) that
predicts the full distribution of a person's yearly out-of-pocket health spending from a handful of non-identifying
answers (age band, sex, region, income band, coverage type, self-rated health, a checklist of common conditions).
It shows: chance of spending nothing; the cushion that covers 50/75/90/95% of people like you; the chance a given
savings amount is not enough; a plain-language description of the group the model placed you in; and a household
total by simulation. An evaluation page reports out-of-time test results against baselines.

## Ideas considered (8)
1. Cushion: medical-cost cushion from MEPS (distributional ML, health + finance).
2. Elder-scam message classifier from public SMS spam data.
3. Retirement sequence-of-returns risk explainer with bootstrapped history.
4. Fee-drag visualizer for index vs active funds.
5. HSA invest-or-spend simulator.
6. Paycheck volatility emergency-fund sizing from public panel data.
7. Credit-card APR payoff optimizer.
8. Insurance plan chooser (deductible vs premium) from MEPS spending distributions.

Uniqueness: research papers predict MEPS out-of-pocket costs (for example random forests on MEPS 2016–2017), and
AHRQ publishes percentiles, but I found no tool that turns a conditional out-of-pocket distribution into an
emergency-cushion estimate with out-of-time evaluation. Scam classifiers and fee calculators are common.

## Scoring (1-10; weights: Technical 25, Rigor 25, Relevance & honesty 25, Quality 25)
| Idea | Technical | Rigor | Relevance | Quality | Weighted |
|---|---|---|---|---|---|
| Cushion (MEPS) | 8 | 9 | 9 | 8 | 8.50 |
| Plan chooser | 8 | 7 | 9 | 7 | 7.75 |
| Scam classifier | 7 | 7 | 7 | 8 | 7.25 |
| Sequence risk | 7 | 8 | 7 | 7 | 7.25 |

## Critique rounds
**Round 1:** "A survey model can't know my bills." Fix: it never claims to; it shows a range for a group, how often
it was right on a later year, and which answers moved it.
**Round 1b:** "ML for its own sake?" Fix: compare honestly with an unconditional baseline and a lookup table; also a
gradient-boosting benchmark; report where the simpler model is nearly as good.
**Round 2:** "Look-ahead or leakage?" Fix: model selection only on 2021→2022, final test on 2023 untouched,
features are known before the year starts (no spending variables).
**Round 2b:** "Financial advice?" Fix: educational estimate, no product recommendations, a "what to verify" list
(plan out-of-pocket maximum, premiums, known upcoming care).

## Final scope
Next.js site with estimator, household simulator, evaluation page, method/attribution; API routes `/api/estimate`,
`/api/household`; Python training script; model as JSON; tests; original logo.

## Sources
- KFF Health Care Debt Survey (2022): https://www.kff.org/health-costs/kff-health-care-debt-survey/
- Federal Reserve, Economic Well-Being of U.S. Households in 2025: https://www.federalreserve.gov/publications/2026-economic-well-being-of-us-households-in-2025-executive-summary.htm
- AHRQ MEPS Household Component full-year consolidated files 2021 (HC-233), 2022 (HC-243), 2023 (HC-251): https://meps.ahrq.gov/
