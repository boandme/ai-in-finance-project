# Review (strict judge pass)

Scores before fixes (1-10): Technical depth 8 · Rigor and reproducibility 8 · Financial relevance and honesty 8 · Project quality 8.

Three biggest weaknesses and what I changed:
1. **No uncertainty per estimate.** A single 9-in-10 number hides that some groups are small. Added a 95% bootstrap
   interval for each leaf's 90th percentile (200 resamples at training time), shown under every estimate and tested.
2. **Drift left unexplained.** The test year under-covered by about a point. Ran a price-index experiment (training
   dollars restated with the CPI for medical care, via FRED): coverage moved only from 88.6% to 88.9% because medical
   prices rose 0.5% while out-of-pocket spending rose 8.7%. Reported on the evaluation page and in the writeup.
3. **Wrong scope claims.** Copy said dental and vision were excluded; MEPS out-of-pocket includes them. Fixed the
   estimate page and writeup; also fixed a writeup sentence about survey weights that claimed a comparison I had not run.

Also: plain-language household labels, signed bootstrap numbers, a note on why uninsured estimates look low.

Verification: `npm run build` passes; 9 Vitest tests pass (including exact leaf agreement with scikit-learn on 300
records); no keys or secrets; sources opened (KFF, Federal Reserve SHED 2025, Federal Register poverty guidelines,
MEPS HC-251 page, FRED CPIMEDSL data). Every number in SUBMISSION.md was checked against model/evaluation.json.
