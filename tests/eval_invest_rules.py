"""Gate: investment-scam guard (shield/invest.py).

Checks four things and exits 1 if any fails:
  1. Each hard rule fires on scam texts written in the style of the reported cases (English,
     Hinglish, Hindi, Marathi), and on the payee check.
  2. Zero HIGH_RISK on legitimate investment and payment texts: real IPO mandate flows, broker
     contract notes, SIP debits, tax payments to the government, validated @valid payees, and
     everyday money talk. Both sets below are written by the author, so they test the rules'
     intent, not their real-world rate. The real-world false-alarm check is part 4.
  3. The case dataset is well formed: one public source per case, no personal names.
  4. If the real UCI SMS corpus is present (tests/realworld/sms.tsv), no legitimate (ham)
     message is flagged at all.

Run:  python tests/eval_invest_rules.py
"""
import io
import json
import math
import re
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from shield.invest import assess_invest, check_payee, explain  # noqa: E402

# (text, payee, the hard rule that must fire)
SCAM = [
    ("Madam, transfer Rs 50,000 to the company account for guaranteed IPO allotment", None, "ipo_money_leaves_account"),
    ("IPO allotment confirmed! Please deposit the balance 3,20,000 via RTGS today", None, "ipo_money_leaves_account"),
    ("Sir aapka IPO allot ho gaya hai, 2 lakh jama kar dijiye isi account me", None, "ipo_money_leaves_account"),
    ("आईपीओ आवंटन के लिए 50,000 रुपये इस खाते में जमा करें", None, "ipo_money_leaves_account"),
    ("IPO मध्ये वाटप मिळवण्यासाठी या खात्यात पैसे पाठवा", None, "ipo_money_leaves_account"),
    ("To withdraw your profit you must first pay 15% personal income tax", None, "pay_to_withdraw"),
    ("Withdrawal is on hold. Pay capital gains tax of Rs 42,96,603 to release your funds", None, "pay_to_withdraw"),
    ("A 5% service charge must be paid before any withdrawal from your balance", None, "pay_to_withdraw"),
    ("Your account is frozen, pay the security deposit to unfreeze and withdraw profits", None, "pay_to_withdraw"),
    ("Profit nikalne ke liye pehle 20 lakh tax bharna padega", None, "pay_to_withdraw"),
    ("आपका मुनाफा निकालने के लिए पहले 10% टैक्स जमा करें", None, "pay_to_withdraw"),
    ("We will open a QIB account for you so you get institutional allotment in every IPO", None, "retail_qib"),
    ("As a member you can trade through our Qualified Institutional Buyer channel", None, "retail_qib"),
    ("Pay the trading margin of 50,000 for the stock desk", "rk.traders@okaxis", "payee_not_valid"),
    ("Invest now: send to anandrathi.vip@ybl for the VIP stock plan", None, "payee_not_valid"),
    ("Top up capital for the trading account here: hdfcsec99@paytm", None, "payee_not_valid"),
]

BENIGN = [
    ("Your IPO application is placed. Open your UPI app to approve the mandate to block Rs 14,950.", None),
    ("ASBA: Rs 2,14,500 blocked in your account for the IPO bid. It is unblocked if not allotted.", None),
    ("Allotment status: 1 lot of shares credited to your demat account.", None),
    ("Contract note: bought 10 shares of INFY. Brokerage and taxes have been debited from your ledger.", None),
    ("SIP of Rs 5,000 debited for your mutual fund. NAV allotted tomorrow.", None),
    ("Advance tax paid to the Income Tax Department via challan 280. Thank you.", None),
    ("Pay your mutual fund SIP to the validated handle", "xyzfund.mf@validicici"),
    ("Add funds to your trading account", "zerodha.brk@validhdfc"),
    ("Withdrawal of Rs 20,000 from your trading account processed, credited to your bank.", None),
    ("Your redemption request is processed; exit load deducted as per scheme terms.", None),
    ("STT and stamp duty charged on today's trades are shown in your contract note.", None),
    ("Mom I sent 2000 for groceries, check your account", None),
    ("Rent transferred for this month, please confirm", "landlord.name@okhdfcbank"),
    ("Can you send me the notes from today's lecture?", None),
    ("The market fell today, my portfolio is down 3%", None),
    ("IPO mandate approve kar do UPI app me, amount block hoga", None),
    ("Dividend of Rs 1,250 credited to your bank account.", None),
]


def wilson_upper(k, n, z=1.96):
    if n == 0:
        return 1.0
    p = k / n
    d = 1 + z * z / n
    return (p + z * z / (2 * n) + z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d


def main():
    fails = []
    for text, payee, rule in SCAM:
        v = assess_invest(text, payee)
        if v.level != "HIGH_RISK" or rule not in v.hard_rules:
            fails.append(f"missed {rule}: {text!r} -> {v.level} {v.hard_rules}")
    print(f"scam texts: {len(SCAM) - sum(f.startswith('missed') for f in fails)}/{len(SCAM)} caught with the right rule")

    fa = [(t, assess_invest(t, p)) for t, p in BENIGN]
    bad = [(t, v.level, [f.rule for f in v.findings]) for t, v in fa if v.level == "HIGH_RISK"]
    for t, lvl, r in bad:
        fails.append(f"false alarm: {t!r} -> {lvl} {r}")
    print(f"legitimate texts: {len(BENIGN) - len(bad)}/{len(BENIGN)} not flagged HIGH_RISK")

    # never 'safe': a validated payee is a fact, and it never cancels a hard rule
    v = assess_invest("Pay 15% tax to withdraw your profit", "zerodha.brk@validhdfc")
    if v.level != "HIGH_RISK":
        fails.append("validated payee cancelled a hard rule")
    if "safe" in explain(assess_invest("hello"), "en").lower().split():
        fails.append("output says 'safe'")
    p = check_payee("123456789012 HDFC0001234")
    if p["kind"] != "bank_account" or "123456789012" in json.dumps(p):
        fails.append(f"bank account not masked: {p}")

    cases = [json.loads(x) for x in (ROOT / "data" / "invest_cases.jsonl").read_text(encoding="utf-8").splitlines() if x.strip()]
    ids = set()
    for c in cases:
        if c["id"] in ids or not re.match(r"^https?://", c.get("source", "")) or c.get("total_loss_inr", 0) <= 0:
            fails.append(f"bad case row {c.get('id')}")
        ids.add(c["id"])
        if any(k in c for k in ("name", "victim_name", "accused")):
            fails.append(f"personal name field in {c['id']}")
    print(f"case dataset: {len(cases)} rows checked")

    sms = ROOT / "tests" / "realworld" / "sms.tsv"
    if sms.exists():
        ham = [line.split("\t", 1)[1] for line in sms.read_text(encoding="utf-8", errors="replace").splitlines()
               if line.startswith("ham\t")]
        flagged = sum(assess_invest(t).level != "NO_PATTERN" for t in ham)
        print(f"real SMS ham: {flagged}/{len(ham)} flagged (95% upper bound {wilson_upper(flagged, len(ham)):.2%})")
        if flagged:
            fails.append(f"{flagged} real legitimate SMS flagged")
    else:
        print("real SMS ham: corpus not present, skipped (see tests/realworld/fetch.py)")

    if fails:
        print("\nFAIL\n" + "\n".join(fails))
        sys.exit(1)
    print("\nPASS")


if __name__ == "__main__":
    main()
