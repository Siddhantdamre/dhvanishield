# Message check: predictions written before the held-out test

Committed with the frozen rules (`docs/smish.mjs`), before `node bench/smish_eval.mjs test` or `world` was run.

## Data

- **Scam texts:** IMC 2025 "Fishing for Smishing" user reports (CC BY 4.0). Deduplicated; Indian-network reports split 40/60 by a hash of the first eight words, so near-identical templates stay on one side.
  - dev: 945 messages.
  - test: 1,331 messages.
  - world: 13,323 English reports from outside India.
- **Everyday texts:** UCI SMS Spam Collection, the 4,827 "ham" messages.
- **Legitimate-format bank SMS:** 250 fixtures from two MIT-licensed Indian bank-SMS parsers.

## What was looked at while writing the rules

- The dev split, many times.
- The everyday texts and bank fixtures: their false alarms were fixed during development, so their numbers below are **not** held out.
- Before the split existed, five Indian reports from the whole set were printed once.
- Neither the test split nor the world set has been scored by this checker.

## Dev results with the frozen rules (main fill)

| set | DANGER | careful | no pattern |
|---|---|---|---|
| dev, 945 | 77.9% | 13.1% | 9.0% |
| dev, readable only (925) | 79.5% | 13.3% | 7.2% |
| dev, phone tag as toll-free | 69.4% | 20.5% | 10.1% |
| dev, links removed | 75.1% | 14.5% | 10.4% |
| everyday texts, 4,827 | 0.0% (1 message) | 0.1% | 99.9% |
| bank fixtures, 250 | 0.8% (2) | 0.4% | 98.8% |

For comparison, the deployed DhvaniShield hybrid on all 3,729 Indian reports (with duplicates) gave HIGH_RISK 0.5%, UNCERTAIN 75.9% and NO_PATTERN 23.6%.

## Predictions for the held-out sets

| # | Prediction |
|---|---|
| P1 | test, main fill: DANGER ≥ 65% (dev 77.9%; I expect a drop on unseen templates) |
| P2 | test, main fill: no pattern ≤ 12% |
| P3 | test, main fill: DANGER at least 50 points above the old hybrid's HIGH_RISK on the same messages |
| P4 | test, toll-free fill: DANGER falls by no more than 10 points from main |
| P5 | world, main fill: DANGER ≥ 35%, because the rules and brand list were written for India |
| P6 | world, main fill: no pattern ≤ 30% |
