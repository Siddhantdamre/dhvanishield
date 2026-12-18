# Investment-scam guard: check the payment, not the chat

## The problem, in numbers

- India lost about **Rs 22,495 crore** to cyber fraud in 2025, across 24.0 lakh complaints on the
  national portal (Ministry of Home Affairs, Rajya Sabha reply, February 2026).
- **Investment and trading scams are about three quarters of that loss**. Digital arrest, the
  category most tools and this repo started with, is under a tenth (I4C/MHA figures as reported
  in Parliament, 2025–26).
- Unsolicited contact is close to universal. In LocalCircles' survey (about 22,000 respondents in
  312 districts), 97% of mobile users get spam calls every day and 42% of WhatsApp users had
  received job or earning-scheme messages.

## Why the usual approaches miss it

| approach | what it does | why it misses investment scams |
|---|---|---|
| Call and SMS spam filters (Truecaller, Airtel's network filter, Google's on-device detection on Pixel 9+ and some Samsung phones) | label calls and SMS | the scam runs inside WhatsApp/Telegram groups and a fake app, over weeks |
| Message classifiers (research: arXiv 2502.03964, PreScam arXiv 2605.12243, arXiv 2607.11707) | score chat text | groups are friendly and expert-sounding for weeks. Real-time LLM detection has high recall but low precision. Papers report precision/recall, never money, and none use Indian cases |
| Advice at the end ("never pay a fee to withdraw") | catches the last step | by the withdrawal demand every deposit is already gone |

## The idea

A fake trading scheme has to break rules of the Indian market that it cannot comply with. The guard
checks those rules **at the moment of payment**:

| rule | fact | source |
|---|---|---|
| `ipo_money_leaves_account` | IPO money is only **blocked** in the applicant's own account (ASBA). UPI is mandatory for retail IPO bids up to Rs 5 lakh. Nobody legitimate asks you to transfer money "for allotment". | SEBI ASBA/UPI circulars (2018–2022); [SEBI FAQ on UPI in ASBA](https://www.bseindia.com/downloads1/SEBI_FAQ_pertaining_to_use_of_UPI_in_ASBA.pdf) |
| `pay_to_withdraw` | No tax, fee or charge is paid in advance to a broker or app to release money. Tax is paid by the taxpayer to the government; broker charges are debited. | Income-tax law; broker contract notes |
| `retail_qib` | Individuals cannot be Qualified Institutional Buyers. QIBs are institutions listed in SEBI ICDR Reg. 2(1)(ss). | SEBI (ICDR) Regulations 2018 |
| `payee_not_valid` | Since 1 October 2025, SEBI-registered brokers and mutual funds collect UPI payments through validated handles `name.brk@valid<bank>` / `name.mf@valid<bank>`. Bank accounts can be verified on SEBI Check (account number + IFSC). | SEBI circular, June 2025; [Groww explainer](https://groww.in/blog/what-are-validated-upi-handles-and-sebi-check-tool), [ICICI Direct explainer](https://www.icicidirect.com/ilearn/personal-finance/articles/all-about-sebi-s-valid-upi-handles-to-prevent-fraudulent-practices) |

Softer signs (an app from a private link, guaranteed returns, an unsolicited group, a "SEBI
certificate" shown as proof, "pay into these accounts") raise `UNCERTAIN`. Three of them together
raise `HIGH_RISK`. As in the rest of DhvaniShield there is no "safe" output. A validated `@valid`
payee is reported as a fact about who receives the money. It never cancels a hard rule and never
certifies the advice.

```bash
python check.py --invest --payee=rk.traders@okaxis "add 50,000 margin for the IPO allotment"
python check.py --invest --lang=hi "profit nikalne ke liye pehle 15% tax jama karo"
```

## The data: 29 real Indian cases

[`data/invest_cases.jsonl`](../data/invest_cases.jsonl) has one row per reported case: Rs 72.4 crore
of losses from 2024–2026, read from police-sourced news reports (Tribune, Free Press Journal,
Deccan Herald, The420, Coastal Digest and others). Every row has a source URL. Rows hold facts
only: dates, amounts, number of payments, how contact began, which firm was impersonated, and
how the withdrawal was blocked. Victim and accused names are left out. Fields a report does not
give are `null`, not guessed.

What the cases show (computed by `tests/eval_invest.py`):

- **The first payment is tiny.** In the five cases that report it (Rs 1,046 to Rs 50,000), it was
  0.1%–0.7% of the final loss.
- **The fake app showed a balance of 6.3x the money paid in** (median of 7 cases; range 1.6x to 13.8x).
- **All 29 paid accounts supplied in chat**, including the 6 that impersonated a real registered broker
  (Angel One, Anand Rathi, HDFC Securities, IIFL, ICICI Securities).
- **14 of 29 ended with a demand to pay tax, a fee or a service charge to withdraw**: the point at
  which most warnings fire.

## Results: rupees saved

A warning helps only if the person acts on it. The adherence rate *a* is unknown, so results are
reported across a range of *a*. The reference value *a* = 0.51 is the Stanford Center on Longevity /
FINRA (2019) finding that 51% of people who reported a third-party intervention did not lose
money. Two adherence models bracket the truth: **once** (heed the first warning or none) and
**repeated** (each payment re-warns).

| method (share of Rs 72.4 cr kept, a = 0.51) | once | repeated |
|---|---|---|
| warn at the withdrawal-fee demand | 0.1% | 0.1% |
| DhvaniShield rules, text only | 9.2% | 17.0% |
| DhvaniShield rules + payee check at payment | **51.0%** | **94.2%** |

The full sweep over *a* is in [`results/invest_eval.md`](../results/invest_eval.md).

False alarms: on **4,827 real legitimate SMS** (UCI corpus) the guard flags **none** (95% upper
bound 0.08%). It also leaves 17 legitimate investment texts alone: IPO mandate approvals, ASBA
blocks, contract notes, SIP debits, advance tax paid to the government, and validated payees.
That gate is `tests/eval_invest_rules.py`.

## Limits, stated plainly

- News reports over-represent large losses. Cases that stopped early are missing, so the
  savings are measured on cases that went badly.
- Per-payment amounts are mostly unreported. Where the count is missing, the 'repeated' model
  imputes an even split over the median known number of payments (16).
- The payee check must run when the person pays: inside a UPI or banking app, or by the person
  pasting the payee in. That integration is where the deployment work lies. The text rules run anywhere.
- A scam that routes money through a real registered account (compromised or complicit) passes
  the payee rule. The IPO, QIB and pay-to-withdraw rules still catch it.
- Search snippets mention at least one case (Hyderabad, age 69) whose *first* deposit was
  Rs 13.56 lakh. The source page was not read, so it is not in the dataset. Large first payments
  happen, and a payment-time check still fires on them.
