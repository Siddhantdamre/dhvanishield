# 🛡️ DhvaniShield

**A second opinion on a suspicious call or message, in your language. It can warn you or admit it isn't sure. It is never allowed to tell you something is safe.**

Built for the ET AI Hackathon 2026, Problem 6 (Digital Public Safety). Hindi, Marathi and English markers, with partial Tamil, Telugu, Bengali, Kannada and Gujarati coverage in the registry.

## The idea in one paragraph

Most scam detectors output "scam / not scam". Their worst error is the one that matters most: telling a frightened person "this looks fine" when it is a digital-arrest scam. DhvaniShield removes that error from the *output space*. The verdict engine can only return `HIGH_RISK`, `UNCERTAIN` or `NO_PATTERN`. There is no "safe". A false alarm costs one phone call; a false reassurance can cost someone's savings, so reassurance is not offered, and "false reassurance = 0" is a hard test gate, not a metric to optimise. A failed speech transcription follows the same rule: it returns `UNCERTAIN`, never a default-safe.

Two more design choices a reviewer may not expect:

- **It is built around the coercion sequence, not keywords.** Categories double as *stages* of a digital-arrest call (authority impersonation → false accusation → isolation → money). The streaming assessor reports an **earliness** metric: per the repo's benchmark it raises the alarm at the call's halfway point on average, and at or before the money stage in all 12 benchmark scams.
- **Silence is a feature.** An always-on guardian that interrupts normal calls gets muted. In ambient mode it stays silent unless a call is a confident, structured scam. `tests/eval_policy.py` reports it interrupting 0.02% of 4,827 real legitimate messages, against 9.47% for a naive "warn on anything unsure" policy (needs the public UCI SMS set: `python tests/realworld/fetch.py`).

## New: "is this message a scam?" on your phone, tested on real Indian scam texts

Paste or share an SMS or WhatsApp message into `docs/check.html`. It says DANGER, BE CAREFUL or "no known pattern", and gives the steps to take (1930, Chakshu, what not to click), in English, Hindi or Marathi. It runs offline in the browser; the message never leaves the phone.

It looks for a rule the real institution keeps that the scam must break. For example, banks do not text a threat to block your account and then ask you to fix it through a link or a number they send. It undoes the disguises scammers use first (`Y0N0`, `S.B.I`, `dis-connected`, Cyrillic letters, `hxxps://x[.]y`).

On 1,331 real scam texts reported from Indian networks (IMC 2025), held out until the rules were frozen, it marks **71.0% DANGER**. The previous message model marked **0.5%** of the same texts HIGH_RISK and showed "no scam pattern" on 32%. It marks DANGER on 1 of 4,827 everyday texts. Outside India it is much weaker: 25.6% DANGER on 13,323 English reports. 2 of 6 pre-registered predictions held. Method, misses and limits: [docs/MESSAGES.md](docs/MESSAGES.md).

```bash
npm run demo       # then http://localhost:8090/check.html
node docs/smish.mjs --sender=+919812345678 "Dear SBI user your YONO account will be blocked today, update PAN: http://sbi-kyc.top"
```

## New: the investment-scam guard (rupees saved, on 29 real Indian cases)

Investment and trading scams are about three quarters of India's Rs 22,495 crore cyber-fraud loss in 2025. Digital arrest is under a tenth. They run for weeks in friendly WhatsApp groups, where a chat classifier has little to catch. So `shield/invest.py` checks the **payment** against rules a fake scheme cannot follow:

- IPO money stays blocked in your own account (ASBA).
- No fee is ever prepaid to withdraw.
- Individuals cannot be QIBs.
- Registered brokers collect only through SEBI's `name.brk@valid<bank>` UPI handles.

On 29 reported Indian cases (Rs 72.4 crore, one source URL each), a warning at the withdrawal-fee demand keeps **0.1%** of the money. The payee check at the first payment keeps **51%** (if heeded once) to **94%** (if each payment re-warns), at the survey-based 51% adherence rate. It flags **0 of 4,827** real legitimate SMS. Method, sources and limits: [docs/INVESTMENT.md](docs/INVESTMENT.md).

```bash
python check.py --invest --payee=rk.traders@okaxis "add 50,000 margin for the IPO allotment"
```

## Try it (60 seconds)

```bash
pip install -r requirements.txt

# One line, no server
python check.py "he said he is from CBI and I must transfer money to verify"
echo "your parcel has drugs, stay on the line" | python check.py

# The service and a browser demo UI
uvicorn server:app --port 8000        # then open http://localhost:8000
docker build -t dhvanishield . && docker run -p 8000:8000 dhvanishield
```

The output names what the caller is doing (each line traceable to a marker), a Manipulation Meter, and one action-first instruction ("open your bank app yourself", not "the caller is a fraud").

## What the repo's own evaluations report

Rerun on 2026-12-09 (Python 3.12, Windows) from the suites in `tests/`; `python tests/run_all.py` runs the gate (23/23 pass on 2026-12-18, including the investment guard). Older figures in other docs that differ from this table are superseded by it.

| | rules-only | hybrid (deployed) |
|---|---|---|
| In-distribution false reassurance (`eval_ml.py`) | 27.0% | **0%** |
| Out-of-distribution false reassurance (`eval_ood.py`, 14 hand-written scams) | 10/14 | **0/14** (9 of the 14 are `UNCERTAIN`, not caught outright) |
| Wrongful accusation (benign flagged HIGH_RISK), both distributions | 0 | **0** |
| False alarm (HIGH_RISK) on 4,827 real legitimate SMS (`eval_realworld.py`) | n/a | **0.02%** (1 message) |
| Latency and capacity (`loadtest.py`) | n/a | not rerun; earlier docs report p50 12.9 ms, 143 req/s |

**Known limits, stated by the project itself** ([`MODEL_CARD.md`](MODEL_CARD.md) §5): the deployed model was trained on synthetic templates, so on 5,574 real SMS messages it discriminates only weakly (AUC 0.638) even though it falsely alarms on just 0.02% of 4,827 real legitimate ones. The same method retrained on real data scores 98.1% accuracy on held-out real data, so the gap is training data, not design, but no public dataset of real phone-scam transcripts exists to close it. On real SMS the price of never saying "safe" is visible: 90% of legitimate messages get `UNCERTAIN` rather than a clean pass (ambient mode keeps those silent). Speech input runs end to end with the real `faster-whisper` model: `tests/eval_speech.py` Tier 2 transcribes two synthetic text-to-speech calls (clean English, not real phone audio) and checks both the transcript and the verdict. Real noisy, accented or Hindi/Marathi audio has not been tested.

## Where things are

| Path | What it is |
|---|---|
| `shield/` | The engine: registry, verdict engine, streaming assessor, ML layer, calibration, policy, accessibility renderings, speech, receipts |
| `server.py`, `check.py`, `ui.html` | REST service (with auth, rate limits, `/metrics`), CLI, and demo UI |
| `tests/` | 30+ evaluation suites; `tests/run_all.py` is the single gate that CI runs |
| [`docs/FEATURES.md`](docs/FEATURES.md) | The full feature tour: accessibility profiles (blind, deaf, colour-blind, low-literacy, cognitive), scam-family categoriser, misinformation-rhetoric layer, data flywheel, production hardening |
| [`ARCHITECTURE.md`](ARCHITECTURE.md), [`MODEL_CARD.md`](MODEL_CARD.md), [`THREAT_MODEL.md`](THREAT_MODEL.md), [`PRIVACY.md`](PRIVACY.md), [`SECURITY.md`](SECURITY.md) | How it is built and where it is weak |
| [`RESEARCH.md`](RESEARCH.md), [`RESEARCH_MANIPULATION.md`](RESEARCH_MANIPULATION.md) | Method and the cross-domain manipulation-detection direction |
| [`POSITIONING.md`](POSITIONING.md), [`ENTERPRISE.md`](ENTERPRISE.md), [`SCALING.md`](SCALING.md), [`IMPACT.md`](IMPACT.md) | Why pull-based first, why a bank would buy it, how it scales |
| [`docs/hackathon/`](docs/hackathon/) | Pitch deck, demo script, judge Q&A and submission material |

## Privacy by construction

Content-free logging (no transcript is ever written to logs), a consent-gated and PII-redacted feedback path, and a pull-based v1 that needs no call access and stores nothing. Details in [`PRIVACY.md`](PRIVACY.md) and [`SECURITY.md`](SECURITY.md).

## License

No license has been chosen yet, so all rights are reserved by default. Add a `LICENSE` file before inviting reuse.
