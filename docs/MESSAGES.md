# Is this message a scam? The message check, and how it was tested

**Try it:** `npm run demo`, then open http://localhost:8090/check.html. The page also works from GitHub Pages (`docs/check.html`) once Pages is on.

## What it is for

Someone gets an SMS or WhatsApp message: "Dear SBI user your YONO account will be blocked today, update PAN card, click here." They want two answers in their own language: is it a scam, and what do I do now?

The page answers on the phone, offline. The message never leaves the device.
- You can paste one message, several, or a whole WhatsApp chat export.
- Once the page is installed as an app, you can share a message to it from another app.
- It answers in English, Hindi or Marathi, and can read the answer aloud.
- It can send a warning to a family group.
- Like the rest of DhvaniShield, it never says "safe". Its three answers are DANGER, BE CAREFUL, and "no known pattern (that does not mean it is safe)".

## The idea

The old message path learned scam words from UK spam texts from the 2000s. On real Indian scam reports it said HIGH_RISK to almost none (0.5%), and showed a green "no scam pattern" on 32%.

This check looks instead for **a rule the real institution keeps that the scam has to break.** No bank, telecom or power company:
- texts you that your account, SIM or power will be cut, and then asks you to fix it through a link or a phone number it gives you;
- asks for an OTP, PIN or CVV;
- asks you to install an app or a screen-sharing tool;
- asks for a fee before paying out a prize or refund;
- sends SMS from a personal 10-digit number. Under TRAI's DLT rules, businesses in India send from registered sender names such as `VM-SBIINB-S`.

Links are checked against each brand's own domains:
- banks' new `.bank.in` addresses and government `.gov.in` addresses, which only regulated bodies can hold, count as genuine;
- lookalikes such as `hdfcbnak.com` and brand names on strange sites such as `sbi-kyc.top` are flagged;
- so are shorteners, throw-away hosts and `.apk` files.

Before any of this, the text is un-disguised. Real scam texts are full of disguises, and each of these appears in the data:
- digits and symbols for letters: `Y0N0`, `A!RTEL`;
- dots and spaces inside names: `S.B.I`, `Hd fc`, `K Y C`;
- hyphens and accents inside words: `dis-connected`, `cüstomer`;
- Cyrillic letters that look Latin;
- hidden zero-width characters;
- defanged links: `hxxps://x[.]y`.

## Data

| set | what | size |
|---|---|---|
| Scam reports, India | IMC 2025 "Fishing for Smishing" user reports from Indian phone networks (CC BY 4.0, [repo](https://github.com/reportsmishing/Smishing-Dataset-IMC25)); exact duplicates removed | 2,276 |
| dev | 40% of the Indian reports, split by a hash of the first eight words so a template stays on one side | 945 |
| **test** | the other 60%; **not scored until the rules were frozen** and [predictions committed](MESSAGES_PREREG.md) | 1,331 |
| world | English reports from outside India: USPS, toll, HMRC, "hi mum" | 13,323 |
| everyday texts | UCI SMS Spam Collection, "ham" messages | 4,827 |
| bank alerts | legitimate-format Indian bank SMS: fixtures from two MIT-licensed parsers ([1](https://github.com/harshsingh-io/indian-bank-sms-parser), [2](https://github.com/akshar2324/txnparse)) | 250 |

The paper's authors replaced every link, phone number, date and name with a tag, so a placeholder is put back:
- **main:** an unknown website for links, an ordinary mobile number for phones, a plain date for dates;
- **toll-free:** every phone number becomes an 1800 number;
- **links removed:** only the words are left.

## Results

| held-out set | DANGER | careful | no pattern | old DhvaniShield on the same messages |
|---|---|---|---|---|
| **India test, 1,331** | **71.0%** | 15.5% | 13.5% | HIGH_RISK 0.5%, NO_PATTERN 32.1% |
| India test, readable messages only (1,293) | 73.1% | 15.8% | 11.1% | |
| India test, phone numbers as toll-free | 57.6% | 28.3% | 14.0% | |
| India test, links removed | 67.5% | 17.6% | 14.9% | |
| World, 13,323 (English, outside India) | 25.6% | 22.2% | 52.2% | HIGH_RISK 1.0%, NO_PATTERN 68.1% |

**DANGER by scam type on the India test set:**
- banking (807 reports): 81%;
- telecom (159): 72%;
- government (46): 65%;
- "others" (283): 50%;
- spam (23): 13%.

The dev split, where the rules were written, gave 77.9%; the drop to 71.0% on test is the honest cost of unseen templates.

**False alarms** (these sets were used while writing the rules, so they are not held out):
- **Everyday texts:** 1 of 4,827 marked DANGER ("Send me your id and password"); 0.1% marked careful.
- **Bank alerts:** 2 of 250 marked DANGER.
  - One is a scam message inside the parser corpus ("Send OTP to TEST SUPPORT immediately").
  - The other is a real false alarm: a PhonePe payment request with a "click to approve" link.
  - When each fixture's sender is given, one more is flagged, because its sender is a +91 mobile number.

## Predictions: 2 of 6 held

| # | Prediction | Result |
|---|---|---|
| P1 | test DANGER ≥ 65% | **held** (71.0%) |
| P2 | test "no pattern" ≤ 12% | missed (13.5%) |
| P3 | test DANGER ≥ 50 points above the old system | **held** (+70.5 points) |
| P4 | toll-free phones cost ≤ 10 points | missed (13.4 points). An ordinary mobile number is a bigger part of the signal than I thought |
| P5 | world DANGER ≥ 35% | missed (25.6%) |
| P6 | world "no pattern" ≤ 30% | missed (52.2%) |

## What the misses show

These came from reading misses after the test. The rules were **not** changed afterwards, so the numbers above stand.
- **Truncated reports.** Many reports are cut off ("Dear Customer,", "Dear SBI user your YONO Account will b..."). Nobody could judge those; the readable subset shows the effect.
- **Fake credit alerts and "loan approved".** Messages that look like a real credit alert, sent to set up a "refund my money" call, are the hardest. Without the follow-up call the text is identical to a genuine alert.
- **Outside India, the brands and tricks differ.** Toll-road fees, "hi mum, new number", wrong-number openers and US delivery texts dominate. The rules have few words for them; that is the 52% "no pattern".
- **Hindi and Marathi.** Coverage of these is hand-written and smaller than English. The data has only 49 Hindi reports from Indian networks.

## Limits

- **The reports come from people who chose to report.** Scams that fooled people are under-represented.
- **Links were hidden by the dataset authors.** The link checks (lookalike domains, `.apk`, official domains) are tested by unit tests, not on these reports.
- **It reads text only.** It does not look at screenshots, voice calls, or what is behind a link.
- **The Hindi and Marathi wording is my own and needs a native speaker's review.**

## Reproduce

```bash
node bench/fetch_smish.mjs          # IMC 2025 reports + bank fixtures into tests/realworld/ (gitignored)
python tests/realworld/fetch.py     # UCI everyday texts
node bench/smish_eval.mjs all       # the tables above; CI checks they reproduce results/smish.json
npm test                            # unit tests for the page logic
```
