"""Investment-scam guard: check the rules a fake trading scheme has to break.

Investment and trading scams are about three quarters of India's reported cyber-fraud losses
(MHA, Rajya Sabha reply, Feb 2026). They run for weeks in WhatsApp/Telegram groups with a fake
app, so a message-level "scam / not scam" classifier sees mostly friendly, expert-sounding chat.

This module does not try to judge whether a message *sounds* like a scam. It checks claims and
payments against facts of the Indian market that a fake scheme cannot comply with:

  H1  IPO money never leaves your own account before allotment. Applications go through ASBA:
      the amount is only BLOCKED in the applicant's bank account (retail up to Rs 5 lakh via a
      UPI mandate). A request to transfer money to someone "for an IPO / allotment" is not how
      an Indian IPO works.
  H2  No tax, fee or charge is ever prepaid to a broker or app to release your money. Tax on
      gains is paid to the government by the taxpayer; brokers deduct charges from the account.
      "Pay X% tax / service charge to withdraw" is the end-game of every fake trading app.
  H3  Individuals cannot be Qualified Institutional Buyers. The QIB categories in SEBI ICDR
      Regulation 2(1)(ss) are institutions (mutual funds, banks, insurers, FPIs ...). An
      "institutional / QIB account" offered to a person is a fiction.
  H4  SEBI-registered brokers and mutual funds collect UPI payments through validated handles of
      the form <name>.brk@valid<bank> / <name>.mf@valid<bank> (live since 1 Oct 2025). An
      investment payment to any other UPI ID is not going to a registered intermediary.

Soft signals (unsolicited group, app from a private link, guaranteed returns, "SEBI
certificate" shown as proof, "pay into these accounts") raise UNCERTAIN; enough of them raise
HIGH_RISK. As in the rest of DhvaniShield there is no "safe" output: the levels are HIGH_RISK,
UNCERTAIN and NO_PATTERN. A validated @valid payee is reported as a fact about who receives the
money; it never downgrades a hard finding and never certifies the advice.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field

W = 70  # max characters between the two halves of a paired pattern


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKC", text or "").lower()
    return re.sub(r"\s+", " ", text).strip()


def _any(words):
    return "(?:" + "|".join(words) + ")"


def _near(a, b, w=W):
    # a then b, or b then a, within w characters (same message)
    return re.compile(rf"{a}.{{0,{w}}}{b}|{b}.{{0,{w}}}{a}", re.S)


# --- vocabulary (English, Hinglish, Hindi, Marathi) -------------------------------------
INTENT = re.compile(_any([
    r"\bipo\b", r"allot", r"\bshares?\b", r"\bstocks?\b", r"\btrading\b", r"\bdemat\b", r"portfolio",
    r"invest", r"nivesh", r"\bcrypto", r"bitcoin", r"\busdt\b", r"\breturns?\b", r"\bprofit",
    r"munafa", r"मुनाफ", r"निवेश", r"शेयर", r"ट्रेडिंग", r"आईपीओ", r"गुंतवणूक", r"शेअर", r"नफा", r"परतावा",
]))
PAY = _any([r"\bpay\b", r"\bpaid\b", r"payment", r"transfer", r"deposit", r"\bsend\b", r"\bbhej", r"\bjama\b",
            r"\bdaal", r"\btop.?up", r"\badd (?:more )?(?:funds|money|amount)", r"भुगतान", r"ट्रांसफर", r"जमा",
            r"भेज", r"डाल", r"भरा", r"भरावे", r"पाठवा", r"\brtgs\b", r"\bneft\b", r"\bimps\b"])
IPO = _any([r"\bipo\b", r"allotment", r"\ballot", r"आईपीओ", r"आवंटन", r"वाटप", r"एलॉटमेंट"])
LEGIT_IPO = re.compile(_any([r"mandate", r"\bblock", r"\basba\b", r"ब्लॉक", r"approve the", r"upi app to approve"]))
WITHDRAW = _any([r"withdraw", r"\bnikal", r"nikasi", r"निकाल", r"निकास", r"release (?:your |the )?(?:funds|money|amount|profit)",
                 r"unlock", r"unfreeze", r"काढ", r"credited to your bank"])
CHARGE = _any([r"\btax", r"\btds\b", r"\bgst\b", r"\bfees?\b", r"charges?\b", r"commission", r"processing",
               r"security deposit", r"clearance", r"activation", r"margin money", r"\bshulk", r"टैक्स", r"टॅक्स",
               r"शुल्क", r"चार्ज", r"फीस", r"कमीशन"])
QIB = _any([r"\bqib\b", r"qualified institutional", r"institutional (?:account|trading|quota|channel|investor account)",
            r"संस्थागत", r"इंस्टीट्यूशनल"])
PERSONAL = _any([r"\byour\b", r"\byou\b", r"aapk", r"aap\b", r"tumh", r"आपक", r"आप ", r"तुम्ह", r"\bjoin", r"\bopen\b",
                 r"\baccess\b", r"\bfor members\b"])
UPI_ID = re.compile(r"\b([a-z0-9][a-z0-9.\-_]{1,63})@([a-z][a-z0-9]{1,30})\b")
VALID_UPI = re.compile(r"^[a-z0-9][a-z0-9.\-_]*\.(brk|mf)@valid[a-z0-9]+$")
VALID_ANY = re.compile(r"^[a-z0-9][a-z0-9.\-_]*\.([a-z]{2,4})@valid[a-z0-9]+$")
ACCOUNT_NO = re.compile(r"\b(?:a/?c|account|खाता|खाते)\s*(?:no\.?|number|नंबर|क्रमांक)?\s*[:\-]?\s*(\d{9,18})\b")
IFSC = re.compile(r"\b([a-z]{4}0[a-z0-9]{6})\b")

SOFT = {
    "offstore_app": (re.compile(_any([
        r"\.apk\b", r"\bapk\b", r"download (?:the |our |this )?(?:\w+ )?app (?:from|via|using|through) (?:this |the )?link",
        r"not (?:on|available on|in) (?:the )?play ?store", r"vip app", r"app (?:ka |का )?link",
        r"(?:ऐप|एप|अ‍ॅप|ॲप).{0,30}(?:लिंक|link)", r"link.{0,30}(?:ऐप|app) (?:download|डाउनलोड)",
    ])), "the app comes from a private link, not the Play/App Store page of a registered broker"),
    "guaranteed_return": (re.compile(_any([
        r"guarantee(?:d)? (?:returns?|profits?|income)", r"assured returns?", r"risk.?free (?:returns?|profit|trading)",
        r"\d{1,4}\s?% (?:daily|weekly|monthly|per day|per week|per month|a day|a month|returns?|profit)",
        r"\d{1,3}\s?x (?:returns?|profit|growth)", r"गारंटी", r"पक्का मुनाफा", r"हमखास", r"हमी",
    ])), "guaranteed or fixed high returns; SEBI-registered entities may not promise returns"),
    "unsolicited_group": (re.compile(_any([
        r"whatsapp group", r"telegram (?:group|channel)", r"vip (?:group|club|channel)", r"study circle",
        r"investment club", r"(?:added|add) you (?:to|in)", r"stock (?:tips )?group", r"ग्रुप", r"समूह",
    ])), "investment advice from an unsolicited chat group; registered firms do not recruit clients this way"),
    "registration_as_proof": (re.compile(_any([
        r"sebi (?:registered|registration|certificate|approved|licen[cs]e)", r"registration certificate",
        r"सेबी (?:रजिस्टर्ड|पंजीकृत|प्रमाणपत्र)",
    ])), "a 'SEBI certificate' is being offered as proof; certificates are easy to forge, check the registry"),
    "pay_into_supplied_accounts": (re.compile(_any([
        r"foreign (?:institutions?|companies|firms) (?:cannot|can't|can not) (?:have|hold|maintain|open)",
        r"(?:deposit|transfer|send|pay) (?:it |the amount |money )?(?:in|into|to) (?:this|these|the following|below|our partner|company) (?:bank )?accounts?",
        r"(?:different|another|new) (?:bank )?account (?:for|this time)", r"इस खाते में", r"इन खातों में", r"या खात्यात",
    ])), "you are asked to pay into accounts supplied in chat, not the firm's own verified account"),
    "pressure": (re.compile(_any([
        r"limited (?:seats|slots|time|quota)", r"last (?:chance|day|few hours)", r"before (?:the )?market (?:opens|closes)",
        r"invest more", r"bigger (?:amount|position)", r"increase (?:your )?(?:investment|capital)",
        r"जल्दी", r"आज ही", r"शेवटची संधी",
    ])), "time pressure or pressure to add more money"),
}

HARD_WHY = {
    "ipo_money_leaves_account": ("Money for an IPO is only blocked in your own bank account (ASBA / UPI mandate) "
                                 "until allotment. Nobody legitimate asks you to transfer it to them.",
                                 "SEBI ASBA rules; UPI mandatory for retail IPO bids up to Rs 5 lakh"),
    "pay_to_withdraw": ("No tax, fee or charge is ever paid in advance to a broker or app to release your money. "
                        "Tax on gains is paid by you to the government; brokers deduct charges from your account.",
                        "Income-tax law; broker charges are debited, not prepaid"),
    "retail_qib": ("Individuals cannot be Qualified Institutional Buyers. QIBs are institutions listed in SEBI ICDR "
                   "Regulation 2(1)(ss) (mutual funds, banks, insurers, FPIs and similar).",
                   "SEBI (ICDR) Regulations 2018, Reg. 2(1)(ss)"),
    "payee_not_valid": ("SEBI-registered brokers and mutual funds collect UPI payments only through validated handles "
                        "like name.brk@validbank. This UPI ID is not one, so the money is not going to a registered firm.",
                        "SEBI circular on validated UPI handles, live 1 Oct 2025"),
}

ACTION = {
    "HIGH_RISK": {
        "en": "Do not pay. This breaks a rule no real investment can break. Do not pay any 'tax' or 'fee' to get "
              "money out. Report at cybercrime.gov.in or call 1930 now: quick reports can freeze the money.",
        "hi": "पैसे मत भेजिए। यह किसी असली निवेश में नहीं होता। पैसा निकालने के लिए कोई 'टैक्स' या 'फीस' मत दीजिए। "
              "तुरंत 1930 पर कॉल करें या cybercrime.gov.in पर शिकायत करें।",
        "mr": "पैसे पाठवू नका. खऱ्या गुंतवणुकीत असे कधीच होत नाही. पैसे काढण्यासाठी कोणताही 'टॅक्स' किंवा 'फी' भरू नका. "
              "लगेच 1930 वर कॉल करा किंवा cybercrime.gov.in वर तक्रार करा.",
    },
    "UNCERTAIN": {
        "en": "Before paying, check the payee on SEBI Check (SEBI website or Saarthi app): a registered broker's UPI ID "
              "ends in .brk@valid<bank>, and its bank account can be verified there. Install trading apps only from "
              "the broker's official store page.",
        "hi": "पैसे भेजने से पहले SEBI Check (SEBI वेबसाइट या Saarthi ऐप) पर पाने वाले को जाँचें। असली ब्रोकर का UPI ID "
              ".brk@valid... पर खत्म होता है।",
        "mr": "पैसे भरण्यापूर्वी SEBI Check (SEBI वेबसाइट किंवा Saarthi अ‍ॅप) वर घेणाऱ्याची खात्री करा. खऱ्या ब्रोकरचा UPI ID "
              ".brk@valid... ने संपतो.",
    },
    "NO_PATTERN": {
        "en": "No investment-scam rule was broken in this text. That is not a guarantee: verify any payee on SEBI Check.",
        "hi": "इस संदेश में कोई नियम टूटा नहीं दिखा, पर यह गारंटी नहीं है। भुगतान से पहले SEBI Check पर जाँचें।",
        "mr": "या संदेशात कोणताही नियम मोडलेला दिसला नाही, पण ही हमी नाही. पैसे भरण्यापूर्वी SEBI Check वर तपासा.",
    },
}

HARD_SOFT_COUNT_FOR_HIGH = 3


@dataclass
class Finding:
    rule: str
    hard: bool
    evidence: str
    why: str
    source: str = ""


@dataclass
class InvestVerdict:
    level: str
    findings: list = field(default_factory=list)
    payee: dict | None = None
    intent: bool = False
    action: dict = field(default_factory=dict)

    @property
    def hard_rules(self):
        return [f.rule for f in self.findings if f.hard]


def check_payee(payee: str | None) -> dict | None:
    """Classify a payee string: UPI ID (validated or not) or bank account."""
    if not payee:
        return None
    p = _norm(payee).replace(" ", "")
    m = UPI_ID.fullmatch(p)
    if m:
        v = VALID_UPI.match(p)
        any_valid = VALID_ANY.match(p)
        return {"kind": "upi", "id": p, "validated": bool(v),
                "category": {"brk": "stock broker", "mf": "mutual fund"}.get(v.group(1)) if v else
                (any_valid.group(1) if any_valid else None),
                "valid_suffix_unknown_category": bool(any_valid and not v)}
    acct = re.search(r"(?<!\d)\d{9,18}(?!\d)", _norm(payee))
    if acct:
        digits = acct.group(0)
        ifsc = IFSC.search(_norm(payee))
        return {"kind": "bank_account", "account": "x" * (len(digits) - 4) + digits[-4:],
                "ifsc": ifsc.group(1).upper() if ifsc else None, "validated": None}
    return {"kind": "unknown", "validated": None}


def _snip(text, m):
    a, b = max(0, m.start() - 15), min(len(text), m.end() + 15)
    return text[a:b].strip()


def assess_invest(text: str, payee: str | None = None) -> InvestVerdict:
    t = _norm(text)
    intent = bool(INTENT.search(t))
    findings: list[Finding] = []

    def hard(rule, m):
        why, src = HARD_WHY[rule]
        findings.append(Finding(rule, True, _snip(t, m) if m else "", why, src))

    m = _near(IPO, PAY).search(t)
    if m and not LEGIT_IPO.search(t):
        hard("ipo_money_leaves_account", m)
    m = _near(CHARGE, WITHDRAW).search(t)
    if m and (intent or re.search(r"profit|balance|wallet|your funds|release (?:the )?funds|munafa|मुनाफ|नफा|बैलेंस", t)):
        hard("pay_to_withdraw", m)
    m = _near(QIB, PERSONAL, 90).search(t)
    if m:
        hard("retail_qib", m)

    pay = check_payee(payee)
    in_text_upis = [f"{a}@{b}" for a, b in UPI_ID.findall(t)]
    upis = ([pay["id"]] if pay and pay["kind"] == "upi" else []) + in_text_upis
    if intent and upis:
        bad = [u for u in upis if not VALID_UPI.match(u)]
        if bad:
            why, src = HARD_WHY["payee_not_valid"]
            findings.append(Finding("payee_not_valid", True, bad[0], why, src))
        if pay is None and not bad:
            v = VALID_UPI.match(upis[0])
            pay = {"kind": "upi", "id": upis[0], "validated": True,
                   "category": {"brk": "stock broker", "mf": "mutual fund"}[v.group(1)]}

    if intent:
        for rule, (rx, why) in SOFT.items():
            m = rx.search(t)
            if m:
                findings.append(Finding(rule, False, _snip(t, m), why))
        if pay and pay["kind"] == "bank_account" and not any(f.hard for f in findings):
            findings.append(Finding("bank_payee_unverified", False, pay["account"],
                                    "investment money to a bank account: verify it on SEBI Check (account + IFSC) first"))

    n_hard = sum(f.hard for f in findings)
    n_soft = sum(not f.hard for f in findings)
    if n_hard or n_soft >= HARD_SOFT_COUNT_FOR_HIGH:
        level = "HIGH_RISK"
    elif n_soft:
        level = "UNCERTAIN"
    else:
        level = "NO_PATTERN"
    return InvestVerdict(level, findings, pay, intent, ACTION[level])


def explain(v: InvestVerdict, lang: str = "en") -> str:
    head = {"HIGH_RISK": "DANGER: investment scam rules broken", "UNCERTAIN": "CAREFUL: verify before you pay",
            "NO_PATTERN": "No rule broken (not a guarantee)"}[v.level]
    lines = [head]
    for f in v.findings:
        lines.append(f"- [{'RULE' if f.hard else 'sign'}] {f.why}" + (f"  ({f.source})" if f.source else ""))
    if v.payee and v.payee.get("kind") == "upi" and v.payee.get("validated"):
        lines.append(f"- Fact: {v.payee['id']} is a SEBI-validated UPI handle ({v.payee['category']}). That confirms who "
                     "receives the money, not that the advice is sound.")
    lines.append(v.action[lang])
    return "\n".join(lines)
