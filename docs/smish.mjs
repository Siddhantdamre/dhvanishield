// Message check: "I got this SMS or WhatsApp. Is it a scam, and what do I do now?"
//
// Runs entirely in the browser (docs/check.html) or in Node; the text never
// leaves the device. It never answers "safe": the three levels are DANGER,
// CAREFUL and "no known pattern".
//
// The main idea: a scam has to break a rule the real institution keeps. Banks,
// telecoms and power companies do not block accounts by SMS link, do not ask
// for KYC over a phone number they text you, and send SMS from registered
// sender names, not personal numbers. So the check looks for an institution
// claim plus a threat plus a request through a channel the institution does
// not use, after undoing the disguises scammers use ("Y0N0", "S.B.I", "A!RTEL",
// "dis-connected", Cyrillic letters, hidden characters, defanged links).

// ---------------------------------------------------------------- brands

const B = (id, name, kind, words, domains, squeeze = []) => ({ id, name, kind, words, domains, squeeze });

export const BRANDS = [
  B('sbi', 'SBI', 'bank', ['sbi', 'yono', 'state bank of india', 'state bank'], ['sbi.co.in', 'onlinesbi.sbi', 'sbi.bank.in', 'onlinesbi.com', 'sbicard.com', 'yonosbi.sbi', 'bank.sbi', 'sbi'], ['yono']),
  B('hdfc', 'HDFC Bank', 'bank', ['hdfc'], ['hdfcbank.com', 'hdfc.bank.in', 'hdfcbank.bank.in', 'hdfcbank.net'], ['hdfc']),
  B('icici', 'ICICI Bank', 'bank', ['icici', 'imobile'], ['icicibank.com', 'icici.bank.in', 'icicibank.bank.in'], ['icici']),
  B('axis', 'Axis Bank', 'bank', ['axis bank'], ['axisbank.com', 'axis.bank.in', 'axisbank.bank.in']),
  B('kotak', 'Kotak Mahindra Bank', 'bank', ['kotak', 'kotak811'], ['kotak.com', 'kotak.bank.in', 'kotakbank.bank.in'], ['kotak']),
  B('pnb', 'Punjab National Bank', 'bank', ['pnb', 'punjab national bank'], ['pnbindia.in', 'pnb.bank.in', 'pnb.co.in']),
  B('bob', 'Bank of Baroda', 'bank', ['bank of baroda', 'bob world'], ['bankofbaroda.in', 'bankofbaroda.com', 'bankofbaroda.bank.in']),
  B('canara', 'Canara Bank', 'bank', ['canara'], ['canarabank.com', 'canarabank.in', 'canarabank.bank.in']),
  B('union', 'Union Bank of India', 'bank', ['union bank'], ['unionbankofindia.co.in', 'unionbankofindia.bank.in']),
  B('idfc', 'IDFC FIRST Bank', 'bank', ['idfc'], ['idfcfirstbank.com', 'idfcfirst.bank.in']),
  B('yes', 'YES Bank', 'bank', ['yes bank'], ['yesbank.in', 'yesbank.bank.in']),
  B('indusind', 'IndusInd Bank', 'bank', ['indusind'], ['indusind.com', 'indusind.bank.in']),
  B('citi', 'Citibank', 'bank', ['citi', 'citibank'], ['citi.com', 'citibank.co.in', 'online.citibank.co.in']),
  B('paytm', 'Paytm', 'wallet', ['paytm'], ['paytm.com', 'paytmbank.com', 'paytm.in'], ['paytm']),
  B('phonepe', 'PhonePe', 'wallet', ['phonepe', 'phone pe'], ['phonepe.com'], ['phonepe']),
  B('gpay', 'Google Pay', 'wallet', ['gpay', 'google pay', 'g pay'], ['google.com', 'pay.google.com']),
  B('airtel', 'Airtel', 'telecom', ['airtel'], ['airtel.in', 'airtel.com'], ['airtel']),
  B('jio', 'Jio', 'telecom', ['jio', 'reliance jio'], ['jio.com', 'ril.com']),
  B('vi', 'Vi (Vodafone Idea)', 'telecom', ['vodafone', 'vi sim', 'vi team', 'team vi', 'idea sim', 'vodafone idea', 'vi user'], ['myvi.in', 'vodafoneidea.com']),
  B('bsnl', 'BSNL', 'telecom', ['bsnl'], ['bsnl.co.in', 'bsnl.in'], ['bsnl']),
  B('mtnl', 'MTNL', 'telecom', ['mtnl'], ['mtnl.net.in', 'mtnl.in'], ['mtnl']),
  B('power', 'your electricity company', 'power', ['electricity', 'electric city', 'bijli', 'power supply', 'electricity board', 'eb officer', 'electricity officer', 'mseb', 'msedcl', 'mahadiscom', 'bescom', 'tneb', 'tangedco', 'tata power', 'adani electricity', 'bses', 'बिजली', 'वीज'], ['mahadiscom.in', 'bescom.co.in', 'tnebltd.gov.in', 'tangedco.gov.in', 'tatapower.com', 'adanielectricity.com', 'bsesdelhi.com'], ['electricity', 'bijli']),
  B('incometax', 'the Income Tax Department', 'govt', ['income tax', 'incometax', 'itr refund', 'it department', 'it dept'], ['incometax.gov.in', 'incometaxindia.gov.in'], ['incometax']),
  B('uidai', 'UIDAI (Aadhaar)', 'govt', ['uidai'], ['uidai.gov.in', 'myaadhaar.uidai.gov.in'], ['uidai']),
  B('epfo', 'EPFO', 'govt', ['epfo', 'epf ', 'provident fund'], ['epfindia.gov.in'], ['epfo']),
  B('indiapost', 'India Post', 'delivery', ['india post', 'indiapost', 'speed post'], ['indiapost.gov.in'], ['indiapost']),
  B('challan', 'the traffic police (e-challan)', 'govt', ['challan', 'e challan', 'echallan', 'parivahan', 'rto', 'traffic police'], ['parivahan.gov.in', 'echallan.parivahan.gov.in'], ['echallan', 'parivahan']),
  B('fastag', 'FASTag', 'govt', ['fastag', 'fast tag'], ['ihmcl.co.in', 'npci.org.in', 'netc.org.in'], ['fastag']),
  B('pmscheme', 'a government scheme', 'govt', ['pm yojana', 'pm kisan', 'pradhan mantri', 'yojana', 'modi govt', 'government scheme', 'sarkari yojana'], ['pmkisan.gov.in', 'india.gov.in', 'myscheme.gov.in']),
  B('police', 'the police or an investigating agency', 'govt', ['cbi', 'crime branch', 'cyber cell', 'narcotics', 'customs', 'police', 'enforcement directorate', 'ed officer', 'trai', 'rbi', 'reserve bank'], ['cbi.gov.in', 'trai.gov.in', 'rbi.org.in', 'cybercrime.gov.in']),
  B('bluedart', 'Blue Dart', 'delivery', ['blue dart', 'bluedart'], ['bluedart.com'], ['bluedart']),
  B('delhivery', 'Delhivery', 'delivery', ['delhivery'], ['delhivery.com'], ['delhivery']),
  B('dtdc', 'DTDC', 'delivery', ['dtdc'], ['dtdc.in', 'dtdc.com']),
  B('fedex', 'FedEx', 'delivery', ['fedex'], ['fedex.com'], ['fedex']),
  B('dhl', 'DHL', 'delivery', ['dhl'], ['dhl.com', 'dhl.co.in']),
  B('amazon', 'Amazon', 'shop', ['amazon'], ['amazon.in', 'amazon.com', 'amazon.co.uk', 'amzn.in', 'amzn.to'], ['amazon']),
  B('flipkart', 'Flipkart', 'shop', ['flipkart'], ['flipkart.com', 'fkrt.it'], ['flipkart']),
  B('meesho', 'Meesho', 'shop', ['meesho'], ['meesho.com'], ['meesho']),
  B('snapdeal', 'Snapdeal', 'shop', ['snapdeal'], ['snapdeal.com'], ['snapdeal']),
  B('myntra', 'Myntra', 'shop', ['myntra'], ['myntra.com'], ['myntra']),
  B('kbc', 'KBC / a lottery', 'shop', ['kbc', 'kaun banega crorepati', 'lottery'], []),
  B('whatsapp', 'WhatsApp', 'app', ['whatsapp'], ['whatsapp.com', 'wa.me']),
  // A few global brands, so the check is not useless outside India.
  B('paypal', 'PayPal', 'wallet', ['paypal'], ['paypal.com'], ['paypal']),
  B('apple', 'Apple', 'app', ['apple id', 'icloud', 'apple pay'], ['apple.com', 'icloud.com']),
  B('netflix', 'Netflix', 'app', ['netflix'], ['netflix.com'], ['netflix']),
  B('usps', 'USPS', 'delivery', ['usps', 'postal service'], ['usps.com'], ['usps']),
  B('royalmail', 'Royal Mail', 'delivery', ['royal mail', 'royalmail'], ['royalmail.com'], ['royalmail']),
  B('evri', 'Evri', 'delivery', ['evri', 'hermes'], ['evri.com']),
  B('ups', 'UPS', 'delivery', ['ups'], ['ups.com']),
  B('hmrc', 'HMRC', 'govt', ['hmrc'], ['gov.uk'], ['hmrc']),
  B('irs', 'the IRS', 'govt', ['irs', 'internal revenue'], ['irs.gov']),
  B('dmv', 'the DMV / toll road', 'govt', ['dmv', 'toll', 'e-zpass', 'ezpass', 'fastrak', 'sunpass'], ['dmv.ca.gov', 'e-zpassny.com']),
  B('chase', 'Chase', 'bank', ['chase'], ['chase.com']),
  B('boa', 'Bank of America', 'bank', ['bank of america', 'bofa'], ['bankofamerica.com']),
  B('wells', 'Wells Fargo', 'bank', ['wells fargo'], ['wellsfargo.com'], ['wellsfargo']),
];

// Words that claim an institution without naming one ("your bank account").
const GENERIC_INSTITUTION = /\b(bank|a ?c|account|net ?banking|credit card|debit card|atm card|sim|sim card|kyc|wallet|electricity|power|connection|parcel|package|consignment|shipment|delivery)\b/;

// ------------------------------------------------------------ normalising

const CONFUSABLE = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'һ': 'h',
  'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'І': 'I',
  'α': 'a', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'ι': 'i', 'κ': 'k', 'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Χ': 'X',
  'ı': 'i', 'ł': 'l', 'ø': 'o', 'ß': 'ss', '¡': 'i',
};
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '@': 'a', '!': 'i', '$': 's', '|': 'l' };

/** Undo the disguises in a message; returns the forms the checks read. */
export function normalize(raw) {
  let s = String(raw ?? '').normalize('NFKC');
  s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g, '');
  s = s.replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966)); // Devanagari digits
  s = [...s].map((c) => CONFUSABLE[c] ?? c).join('');
  // Latin accents only (keep Devanagari vowel signs, which are also marks).
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
  const text = s;
  const lower = s.toLowerCase();
  // Leetspeak inside words: Y0N0 -> yono, A!RTEL -> airtel, b l0cked -> b locked.
  const unleet = lower.replace(/\S+/g, (tok) => {
    if (!/[a-z]/.test(tok)) return tok;
    let out = '';
    for (let i = 0; i < tok.length; i++) {
      const c = tok[i], m = LEET[c];
      const prevL = i > 0 && /[a-z]/.test(out[out.length - 1] ?? '');
      const next = tok[i + 1];
      const nextL = next === undefined || /[a-z]/.test(next) || /[.,:;)]/.test(next);
      out += m && prevL && nextL ? m : c;
    }
    return out;
  });
  // Punctuation inside a word is a disguise (s.b.i, dis-connected, docu-ment);
  // anywhere else it is a separator.
  const words = (' ' + unleet
    .replace(/([a-z\u0900-\u097f])['’.\-_*:~^`]+(?=[a-z\u0900-\u097f])/g, '$1')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .replace(/\b([a-z]) (?=[a-z]\b)/g, '$1') // k y c -> kyc, but only runs of single letters
    .trim() + ' ');
  const squeezed = unleet.replace(/[^a-z\u0900-\u097f]/g, '');
  return { text, lower, words, squeezed };
}

// --------------------------------------------------------------- extracting

const SHORTENERS = new Set(['bit.ly', 'bitly.com', 'tinyurl.com', 't.ly', 'cutt.ly', 'is.gd', 'v.gd', 'rb.gy', 'shorturl.at', 'tiny.cc', 'ow.ly', 'goo.gl', 'rebrand.ly', 's.id', 't.co', 'shrtco.de', 'surl.li', 'urlz.fr', 'qrco.de', 'shorturl.asia', 'u.to', 'clck.ru', 'bl.ink', 'short.gy', 'linktr.ee', 'tinu.be', 'i8.ae', 'kutt.it']);
const FREE_HOSTS = ['ngrok.io', 'ngrok-free.app', 'ngrok.app', 'vercel.app', 'netlify.app', 'web.app', 'firebaseapp.com', 'github.io', 'pages.dev', 'workers.dev', 'weebly.com', 'wixsite.com', 'blogspot.com', '000webhostapp.com', 'glitch.me', 'herokuapp.com', 'repl.co', 'replit.app', 'godaddysites.com', 'sites.google.com', 'forms.gle', 'webflow.io', 'framer.app', 'onrender.com', 'square.site', 'carrd.co', 'mystrikingly.com', 'duckdns.org', 'serveo.net', 'trycloudflare.com'];
const RISKY_TLDS = new Set(['xyz', 'top', 'icu', 'site', 'online', 'live', 'click', 'link', 'buzz', 'club', 'shop', 'vip', 'cn', 'ru', 'tk', 'ml', 'ga', 'cf', 'gq', 'rest', 'monster', 'quest', 'cyou', 'sbs', 'cfd', 'bond', 'lol', 'mom', 'work', 'support', 'help', 'win', 'loan', 'cam', 'pw', 'cc', 'ws', 'su', 'zip', 'mov']);
const SECOND_LEVEL = new Set(['co.in', 'gov.in', 'org.in', 'net.in', 'ac.in', 'nic.in', 'bank.in', 'firm.in', 'gen.in', 'ind.in', 'res.in', 'co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'com.au', 'net.au', 'gov.au', 'co.nz', 'com.br', 'com.sg', 'com.my', 'co.za', 'com.pk', 'com.bd', 'gov.uk']);
const HOST_BAIT = ['kyc', 'update', 'verify', 'verification', 'secure', 'login', 'signin', 'reward', 'refund', 'redeem', 'bank', 'account', 'blocked', 'support', 'helpdesk', 'customer', 'care', 'pancard', 'aadhaar', 'aadhar', 'bonus', 'gift', 'prize', 'claim', 'parcel', 'delivery', 'tracking', 'challan', 'toll', 'billing', 'payment'];
const TLD_RE = '(?:com|in|net|org|co|info|biz|xyz|top|icu|site|online|live|app|link|ly|me|io|cc|tk|ml|ga|cf|gq|club|shop|vip|cn|ru|bank|gov|sbi|uk|us|ws|pw|su|buzz|click|cyou|sbs|cfd|bond|work|support|help|win|loan|cam|rest|monster|quest|lol|mom|zip|mov|gl|gy|to|ee|be|ae|it|de|fr|li|at|dev|page|pro|asia|tv|my|pk)';
const URL_RE = new RegExp(String.raw`\b((?:https?:\/\/|www\.)[^\s<>"'()]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z][a-z0-9-]{1,62}\.${TLD_RE}(?![a-z0-9-])(?::\d+)?(?:\/[^\s<>"'()]*)?)`, 'gi');
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

function defang(s) {
  return s
    .replace(/h[xX]{2}p(s?)/g, 'http$1').replace(/H[xX]{2}P(S?)/g, 'http$1')
    .replace(/\s*\[\s*(?:\.|dot)\s*\]\s*|\s*\(\s*(?:\.|dot)\s*\)\s*|\s*\{\s*(?:\.|dot)\s*\}\s*/gi, '.')
    .replace(/\[\s*:\s*\]/g, ':').replace(/\[\s*\/\s*\]/g, '/')
    .replace(/\b(bit|tinyurl|cutt|rb|is|t)\s*\.\s*(ly|com|gy|gd)\b/gi, '$1.$2');
}

export function registrable(host) {
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const last2 = parts.slice(-2).join('.');
  return SECOND_LEVEL.has(last2) ? parts.slice(-3).join('.') : last2;
}

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

const isOfficialFor = (host, brand) => brand.domains.some((d) => host === d || host.endsWith('.' + d));
/** A host only a regulated body can hold: .gov.in, .nic.in, and banks' .bank.in. */
const restrictedKind = (host) => (/\.(gov|nic)\.in$|\.gov$|\.gov\.uk$/.test(host) ? 'govt' : /\.bank\.in$/.test(host) ? 'bank' : null);

/** Look at one link and say what is wrong with it. */
export function inspectLink(rawUrl) {
  let u = rawUrl.replace(/[.,;:!?)\]]+$/, '');
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
  let host = '', path = '';
  try { const p = new URL(u); host = p.hostname.toLowerCase(); path = p.pathname + p.search; } catch { host = u.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].toLowerCase(); }
  host = host.replace(/^www\./, '');
  const reg = registrable(host);
  const flags = [];
  const official = BRANDS.find((b) => isOfficialFor(host, b));
  const restricted = restrictedKind(host);
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) flags.push('ip');
  if (host.split('.').some((l) => l.startsWith('xn--'))) flags.push('punycode');
  if (SHORTENERS.has(reg) || SHORTENERS.has(host)) flags.push('shortener');
  if (FREE_HOSTS.some((f) => host === f || host.endsWith('.' + f)) || /docs\.google\.com\/forms/.test(host + path)) flags.push('freehost');
  if (RISKY_TLDS.has(host.split('.').pop())) flags.push('tld');
  if (/\.apk(\b|$)/i.test(path) || /\.apk$/i.test(host)) flags.push('apk');
  let impersonates = null;
  if (!official && !restricted) {
    const flat = host.replace(/[-_]/g, '');
    const label = reg.split('.')[0].replace(/[-_]/g, '');
    for (const b of BRANDS) {
      const toks = [...b.squeeze, ...b.words.filter((w) => !w.includes(' ') && w.length >= 3)].filter((t) => /^[a-z]+$/.test(t) && t.length >= 3);
      if (toks.some((t) => flat.includes(t))) { impersonates = b; break; }
      const offLabels = b.domains.map((d) => d.split('.')[0]).filter((l) => l.length >= 5);
      if (offLabels.some((l) => label !== l && lev(label, l) <= (l.length >= 8 ? 2 : 1))) { impersonates = b; break; }
    }
    if (impersonates) flags.push('impersonates');
    if (HOST_BAIT.some((w) => flat.includes(w))) flags.push('bait');
  }
  return { url: rawUrl, host, reg, flags, official: official ? official.id : null, restricted, impersonates: impersonates ? impersonates.id : null };
}

/** Phone numbers and how they look. Indian banks text from sender names and print toll-free numbers. */
export function phones(text) {
  const out = [];
  const re = /(?:\+|\b00)?(?:\d[\s-]?){6,13}\d\b/g;
  for (const m of text.matchAll(re)) {
    const d = m[0].replace(/\D/g, '');
    let kind = 'other';
    if (/^(91)?[6-9]\d{9}$/.test(d) || /^0[6-9]\d{9}$/.test(d)) kind = 'mobile';
    else if (/^(1800|1860|1600)\d{6,7}$/.test(d)) kind = 'tollfree';
    else if (d.length >= 11 && !d.startsWith('91') && m[0].trim().startsWith('+')) kind = 'foreign';
    else if (d.length < 8) continue;
    out.push({ raw: m[0].trim(), digits: d, kind });
  }
  return out;
}

const WA_LINE = /^\s*\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?)\]?\s*(?:-\s*)?([^:\n]{1,48}):\s?(.*)$/i;

/** Split a paste into messages: WhatsApp exports, several SMS separated by blank lines, or one message. */
export function splitMessages(raw) {
  const lines = String(raw ?? '').replace(/\r\n?/g, '\n').split('\n');
  const wa = lines.filter((l) => WA_LINE.test(l)).length;
  if (wa >= 1) {
    const msgs = [];
    for (const l of lines) {
      const m = l.match(WA_LINE);
      if (m) msgs.push({ sender: m[3].trim(), text: m[4], channel: 'whatsapp' });
      else if (msgs.length && l.trim()) msgs[msgs.length - 1].text += '\n' + l;
    }
    return msgs.filter((m) => m.text.trim());
  }
  const blocks = String(raw ?? '').split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
  // Several pasted SMS each start with a greeting or sender line; one long SMS with paragraphs stays whole.
  if (blocks.length > 1 && blocks.length <= 12 && blocks.every((b) => b.length >= 25)) return blocks.map((text) => ({ sender: '', text, channel: '' }));
  return [{ sender: '', text: String(raw ?? '').trim(), channel: '' }];
}

/** What a sender field tells us. India: businesses send from registered headers like VM-SBIINB-S. */
export function inspectSender(sender) {
  const s = String(sender ?? '').trim();
  if (!s) return { kind: 'none' };
  if (/@/.test(s)) return { kind: 'email', raw: s };
  const d = s.replace(/[\s()-]/g, '');
  if (/^\+?\d{7,15}$/.test(d)) {
    const digits = d.replace(/\D/g, '');
    if (/^(91)?[6-9]\d{9}$/.test(digits)) return { kind: 'mobile', raw: s };
    if (d.startsWith('+') && !digits.startsWith('91')) return { kind: 'foreign', raw: s };
    return { kind: 'number', raw: s };
  }
  const h = s.toUpperCase().match(/^([A-Z]{2})-([A-Z0-9]{3,9})(?:-([SPTG]))?$/);
  if (h) return { kind: 'header', raw: s, name: h[2], suffix: h[3] || '' };
  return { kind: 'name', raw: s };
}

// ------------------------------------------------------------------ signals

const RX = {
  threat: [
    /\b(will|shall|wil|would|may|can|to|has|have|had|is|are|was|were|get|gets|got|getting)\s+(be|been|get|getting)\s+(?:temporarily\s+|permanently\s+)?(block|blocked|bloked|blok|bloke|suspend|suspended|suspande|deactivat\w*|de activat\w*|closed|close|hold|on hold|freez\w*|frozen|expire|expired|disconnect\w*|dis connect\w*|cut|cut off|terminat\w*|stopped|stop|restricted|discontinued|barred)\b/,
    /\b(is|are|was|has|have|had|now)\s+(?:been\s+)?(?:temporarily\s+|permanently\s+)?(blocked|bloked|locked|suspended|suspande|deactivated|disconnected|terminated|frozen|barred|expired|on hold|closed)\b/,
    /\b(will|shall|wil)\s+(disconnect|deactivate|block|suspend|expire|terminate|cut|discontinue|close)\b/,
    /\b(could not|couldn t|unable to|failed to|cannot|can t)\s+(be\s+)?(deliver\w*|reach you|ship\w*)\b|\b(attempted|failed|missed|unsuccessful)\s+delivery\b|\b(parcel|package|shipment|consignment|order)\s+(is\s+|has\s+been\s+)?(on hold|held|pending|returned|suspended|stuck)\b|\bincomplete (address|house number|delivery address)\b|\bredeliver\w*|\b(unpaid|outstanding|overdue)\s+(toll|tolls|balance|amount|invoice|bill|fine|charges?)\b/,
    /\b(account|a ?c|sim|card|netbanking|net banking|yono|wallet|number|service|services|connection|power|electricity|kyc|ekyc|document|documents|pan|id)\s+(blocked|suspended|deactivated|closed|expired|frozen|disconnected|terminated|on hold|rejected|pending|incomplete|not updated|not update|is pending|has expired|have expired)\b/,
    /\b(blocked|suspended|deactivated|disconnected|expired)\s+(today|tonight|to night|within|by|in|after)\b/,
    /\bbill\s+(was\s+|is\s+|has\s+)?(not|nt)\s+(update|updated|paid|pay)\b/,
    /\b(kyc|ekyc|documents?|aadhaa?r|adhaa?r|pan)\b[^.]{0,30}\b(pending|expired?|incomplete|rejected|suspended|not (verified|updated|update))\b/,
    /\b(legal action|legal notice|litigation|arrest warrant|warrant|fir against|court notice|(case|complaint|litigation) (has been |is )?(registered|filed) against)\b/,
    /\b(going to|about to)\s+(be\s+)?(discontinu\w*|block\w*|clos\w*|suspend\w*|deactivat\w*|disconnect\w*|terminat\w*|expire)\b|\bpermanent(ly)? clos\w*\b/,
    /(बंद\s*(हो|कर|किया|कर दिया|हो जाएगा|हो जाएगी|हो जायेगा|होईल|करण्यात)|ब्लॉक|निलंबित|काट दी|कट जाएगी|काटी जाएगी|डिस्कनेक्ट|खंडित|स्थगित)/,
    /\b(band|block|bandh)\s+(ho|kar|kr)\s*(jayega|jaega|jayegi|jaegi|diya|di|dia|denge|jayenge)\b|\bkat\s+(jayegi|jaegi|di)\b/,
  ],
  threatSqueezed: /(willbe|hasbeen|havebeen|wilbe|isbeen|getting|willget)(temporarily|permanently)?(blocked|block|bloke|suspend|deactivat|closed|disconnect|terminat|expire)/,
  updateId: /\b(kyc|ekyc|pan|pancard|pan card|pan no|pan number|aadhaa?r|adhaa?r|addhaa?r|addhar|aadhar|ad dahr|document|documents|docs|re ?verif\w*|reverif\w*|verification|verify|verified|update your details|kyc update)\b|(केवाईसी|पैन|आधार|दस्तावेज|कागजात|कागदपत्र)/,
  reward: /\b(reward points?|redeem|lucky (draw|winner|customer|number)|winner|you (have |ve )?won|u won|(has|have) won|\bwon (rs|inr|a |an |\d)|win (rs|inr|upto|up to|\d)|selected for (rs|inr|a prize|\d)|award|prize|lottery|lucky|jackpot|(got|won|received) (a )?gift|free gift|gift (for you|voucher)|refund (is )?(pending|due|approved|processed)|tax refund|income tax refund|pre ?approved|loan (amount )?(of \S+ )?(is |has been )?(approved|sanctioned)|approved loan|free (data|recharge|calls)|congratulation\w*|congrats|selected to win|claim (your|now|it)|cash ?back (activated|pending|waiting|of rs \d+ (receive|claim)))\b|(इनाम|लॉटरी|कैशबैक|जीत गए|बधाई)/,
  advanceFee: /\b(transfer|donat\w*|inherit\w*|fund|charity|compensation|beneficiary)\b[^.]{0,60}\b(million|\$|£|€|usd|gbp|dollars|pounds|euros)\b|\b(million|\$|£|usd|dollars|pounds)\b[^.]{0,60}\b(to you|for you|charity|donat\w*)\b/,
  detailsAsk: /\b(send|share|provide|submit|reply with|forward|fill)\b[^.]{0,40}\b(name|address|age|sex|occupation|bank details|a ?c no|account (number|details)|card details|aadhaa?r|pan|your details|details)\b/,
  claimAsk: /\b(claim|withdraw\w*|register|redeem|collect|activate)\b/,
  fakeCredit: /\b(is|has been|been|was|be) credited\b|\b(received|receive) (a )?payment\b|\bpayment (of rs|received)\b|\btransaction (successfully )?done of rs\b/,
  bait: /\b(rummy|teen patti|casino|betting|aviator|satta|matka)\b|\b(bitcoin|crypto|usdt|forex|trading)\b[^.]{0,60}\b(discount|profit|returns?|double|guaranteed)\b|\b(part ?time|work from home|home based|online)\s+(job|work|income)\b|\b(like|subscribe)\b[^.]{0,40}\b(youtube|video|videos)\b|\bearn (rs\s?)?\d|\bdaily (income|earning)\b/,
  fakeCreditAsk: /\b(register|download|claim|receive your|to receive|to get|accept|login|log in|click|withdraw|check (it |your |balance )?now|check now)\b/,
  urgent: /\b(today|tonight|to night|immediately|immediatly|immediatle|immediatley|imediately|immeadiatetly|urgent|urgently|asap|right now|act now|within \d+ ?(hrs?|hours?|mins?|minutes?|days?)|\d+ ?(hrs|hours|mins?|minutes)|\d{1,2} ?[.:] ?\d{2} ?pm|last (date|day|chance|warning)|expires? (today|tonight|soon))\b|(तुरंत|आज रात|आज ही|ताबडतोब|आज रात्री)/,
  linkWords: /\b(click|clik|tap|visit|follow|login|log in|sign in|link|url|website)\b|(लिंक|क्लिक)/,
  callWords: /\b(call|cal|contact|whatsapp|dial|ph|phone|reach|ring|missed call|helpline)\b|(कॉल|संपर्क|फोन)/,
  callWho: /\b(number per|number par|no per|is number|contact karo|call karo|customer ?care|customer service|customer services|officer|executive|helpline|support|agent|manager|department|team|cust care|care no|care number)\b/,
  app: /\b(download|install)\b[^.]{0,40}\b(app|apk|application|software)\b|\bdownload (now|the app|app|link)\b/,
  appHard: /\.apk\b|\b(anydesk|any desk|teamviewer|team viewer|quick ?support|rustdesk|airdroid|screen share|screen sharing)\b/,
  secret: /\b(share|send|tell|give|provide|enter|forward|reply with|reply|type)\b[^.]{0,30}\b(otp|o t p|pin|cvv|password|mpin|upi pin|card number|card details|card no|atm pin|net ?banking password|login details)\b/,
  secretNeg: /\b(do not|don t|dont|never|not|no one|nobody|won t|will never)\b[^.]{0,20}$/,
  payToGet: [
    /\b(pay|deposit|transfer|send)\b[^.]{0,50}\b(fee|fees|tax|gst|charge|charges|registration|processing|token amount|clearance)\b[^.]{0,60}\b(get|receive|claim|release|prize|car|amount|loan|reward|delivery|refund)\b/,
    /\b(registration|processing|clearance|delivery)\s+(fee|fees|charge|charges)\b[^.]{0,40}\b(prize|car|loan|reward|lottery|winner)\b/,
  ],
};

const any = (res, s) => res.some((r) => r.test(s));

function brandsIn(n) {
  const found = [];
  for (const b of BRANDS) {
    const hitWord = b.words.some((w) => {
      if (/[\u0900-\u097f]/.test(w)) return n.words.includes(w);
      const t = w.trim();
      return new RegExp(`\\b${t.replace(/ /g, '\\s+')}\\b`).test(n.words);
    });
    const hitSqueeze = b.squeeze.some((t) => t.length >= 4 && n.squeezed.includes(t));
    if (hitWord || hitSqueeze) found.push(b);
  }
  return found;
}

// ------------------------------------------------------------------- text

const T = {
  danger: { en: 'DANGER: this is a scam pattern', hi: 'खतरा: यह धोखाधड़ी का तरीका है', mr: 'धोका: ही फसवणुकीची पद्धत आहे' },
  careful: { en: 'BE CAREFUL: check before you do anything', hi: 'सावधान: कुछ भी करने से पहले जाँच करें', mr: 'सावध राहा: काहीही करण्याआधी खात्री करा' },
  none: { en: 'No known scam pattern found (that does not mean it is safe)', hi: 'कोई ज्ञात धोखाधड़ी पैटर्न नहीं मिला (इसका मतलब सुरक्षित नहीं है)', mr: 'ओळखीची फसवणूक पद्धत आढळली नाही (म्हणजे सुरक्षित असे नाही)' },
  stepNoClick: { en: 'Do not click the link, call the number, or reply.', hi: 'लिंक न खोलें, नंबर पर कॉल न करें, जवाब न दें।', mr: 'लिंक उघडू नका, नंबरवर कॉल करू नका, उत्तर देऊ नका.' },
  stepOfficial: { en: 'If you are worried, open {brand}\'s own app or website yourself, or call the number printed on your card or bill.', hi: 'चिंता हो तो {brand} का अपना ऐप या वेबसाइट खुद खोलें, या अपने कार्ड/बिल पर छपे नंबर पर कॉल करें।', mr: 'काळजी वाटल्यास {brand} चे स्वतःचे ॲप किंवा वेबसाइट स्वतः उघडा, किंवा कार्ड/बिलावर छापलेल्या नंबरवर कॉल करा.' },
  stepNever: { en: 'Never share an OTP, PIN, CVV or password, and never install an app someone sends you.', hi: 'OTP, PIN, CVV या पासवर्ड कभी न बताएं, और किसी के भेजे ऐप को इंस्टॉल न करें।', mr: 'OTP, PIN, CVV किंवा पासवर्ड कधीही सांगू नका, आणि कोणी पाठवलेले ॲप इन्स्टॉल करू नका.' },
  stepPaid: { en: 'Already paid or shared details? Call 1930 now (national cyber-fraud helpline) and your bank, or report at cybercrime.gov.in.', hi: 'पैसे दे दिए या जानकारी बता दी? अभी 1930 (राष्ट्रीय साइबर धोखाधड़ी हेल्पलाइन) और अपने बैंक को कॉल करें, या cybercrime.gov.in पर शिकायत करें।', mr: 'पैसे दिले किंवा माहिती सांगितली? लगेच 1930 (राष्ट्रीय सायबर फसवणूक हेल्पलाइन) आणि तुमच्या बँकेला कॉल करा, किंवा cybercrime.gov.in वर तक्रार करा.' },
  stepReport: { en: 'Report the message at sancharsaathi.gov.in (Chakshu), then delete it.', hi: 'संदेश की शिकायत sancharsaathi.gov.in (चक्षु) पर करें, फिर उसे हटा दें।', mr: 'संदेशाची तक्रार sancharsaathi.gov.in (चक्षु) वर करा, मग तो हटवा.' },
  stepVerify: { en: 'Still, do not act on the message itself: check in the official app, and never share an OTP or PIN.', hi: 'फिर भी, संदेश के भरोसे कुछ न करें: आधिकारिक ऐप में जाँचें, OTP या PIN कभी न बताएं।', mr: 'तरीही, संदेशावर विसंबून काही करू नका: अधिकृत ॲपमध्ये तपासा, OTP किंवा PIN कधीही सांगू नका.' },
};

const WHY = {
  rule: { en: '{brand} does not text you a threat to block, cut or close your service and then ask you to fix it through a link or a phone number. That is the scam.', hi: '{brand} SMS में सेवा बंद करने की धमकी देकर लिंक या फोन नंबर से ठीक करने को नहीं कहता। यही धोखाधड़ी है।', mr: '{brand} SMS मध्ये सेवा बंद करण्याची धमकी देऊन लिंक किंवा फोन नंबरवरून दुरुस्त करायला सांगत नाही. हीच फसवणूक आहे.' },
  threat: { en: 'It threatens that something will be blocked, cut or closed.', hi: 'इसमें कुछ बंद या ब्लॉक होने की धमकी है।', mr: 'यात काहीतरी बंद किंवा ब्लॉक होण्याची धमकी आहे.' },
  update: { en: 'It asks you to "update" KYC, PAN, Aadhaar or documents.', hi: 'यह KYC, PAN, आधार या दस्तावेज़ "अपडेट" करने को कहता है।', mr: 'हे KYC, PAN, आधार किंवा कागदपत्रे "अपडेट" करायला सांगते.' },
  reward: { en: 'It offers a prize, reward points, cashback, a refund or a loan.', hi: 'इसमें इनाम, रिवॉर्ड पॉइंट, कैशबैक, रिफंड या लोन का लालच है।', mr: 'यात बक्षीस, रिवॉर्ड पॉइंट, कॅशबॅक, परतावा किंवा कर्जाचे आमिष आहे.' },
  urgent: { en: 'It rushes you ("today", "immediately", "within 24 hours").', hi: 'यह जल्दबाज़ी कराता है ("आज", "तुरंत", "24 घंटे में")।', mr: 'हे घाई करायला लावते ("आज", "ताबडतोब", "24 तासांत").' },
  link: { en: 'It wants you to open a link.', hi: 'यह आपसे लिंक खुलवाना चाहता है।', mr: 'हे तुम्हाला लिंक उघडायला सांगते.' },
  call: { en: 'It wants you to call or message a number it gives you.', hi: 'यह आपसे अपने दिए नंबर पर कॉल या मैसेज करवाना चाहता है।', mr: 'हे दिलेल्या नंबरवर कॉल किंवा मेसेज करायला सांगते.' },
  mobileNo: { en: 'The number to call ({num}) is an ordinary mobile number. Banks and companies print toll-free or official numbers.', hi: 'कॉल करने का नंबर ({num}) एक साधारण मोबाइल नंबर है। बैंक और कंपनियाँ टोल-फ्री या आधिकारिक नंबर देती हैं।', mr: 'कॉल करण्याचा नंबर ({num}) साधा मोबाइल नंबर आहे. बँका आणि कंपन्या टोल-फ्री किंवा अधिकृत नंबर देतात.' },
  app: { en: 'It asks you to download or install an app, or a screen-sharing app. This lets them take over your phone.', hi: 'यह ऐप या स्क्रीन-शेयरिंग ऐप डाउनलोड करने को कहता है। इससे वे आपका फोन चला सकते हैं।', mr: 'हे ॲप किंवा स्क्रीन-शेअरिंग ॲप डाउनलोड करायला सांगते. त्याने ते तुमचा फोन ताब्यात घेऊ शकतात.' },
  secret: { en: 'It asks for an OTP, PIN, CVV or password. No real bank or company ever asks for these.', hi: 'यह OTP, PIN, CVV या पासवर्ड माँगता है। कोई असली बैंक या कंपनी यह कभी नहीं माँगती।', mr: 'हे OTP, PIN, CVV किंवा पासवर्ड मागते. कोणतीही खरी बँक किंवा कंपनी हे कधीच मागत नाही.' },
  details: { en: 'It asks you to send your name, address, bank or ID details to a stranger.', hi: 'यह आपसे नाम, पता, बैंक या पहचान की जानकारी किसी अनजान को भेजने को कहता है।', mr: 'हे तुमचे नाव, पत्ता, बँक किंवा ओळखपत्राची माहिती अनोळखी व्यक्तीला पाठवायला सांगते.' },
  payToGet: { en: 'It asks you to pay a fee or tax first to receive money or a prize. Real prizes and refunds never need that.', hi: 'पैसा या इनाम पाने के लिए पहले फीस या टैक्स भरने को कहता है। असली इनाम या रिफंड में ऐसा नहीं होता।', mr: 'पैसे किंवा बक्षीस मिळवण्यासाठी आधी फी किंवा कर भरायला सांगते. खऱ्या बक्षिसात किंवा परताव्यात असे होत नाही.' },
  impersonates: { en: 'The link {host} pretends to be {brand} but is not {brand}\'s website.', hi: 'लिंक {host} खुद को {brand} बताता है, पर यह {brand} की वेबसाइट नहीं है।', mr: 'लिंक {host} स्वतःला {brand} दाखवते, पण ती {brand} ची वेबसाइट नाही.' },
  apk: { en: 'The link downloads an Android app file (.apk). Installing it can hand over your phone and bank app.', hi: 'लिंक एक Android ऐप फ़ाइल (.apk) डाउनलोड करता है। इसे इंस्टॉल करने से फोन और बैंक ऐप उनके हाथ जा सकते हैं।', mr: 'लिंक Android ॲप फाइल (.apk) डाउनलोड करते. ती इन्स्टॉल केल्यास फोन आणि बँक ॲप त्यांच्या हाती जाऊ शकतात.' },
  shortener: { en: 'The link {host} is a link shortener that hides where it really goes.', hi: 'लिंक {host} छोटा किया गया लिंक है, जो असली पता छिपाता है।', mr: 'लिंक {host} लहान केलेली लिंक आहे, जी खरा पत्ता लपवते.' },
  badhost: { en: 'The link {host} is on a free or throw-away web address.', hi: 'लिंक {host} मुफ़्त या अस्थायी वेब पते पर है।', mr: 'लिंक {host} मोफत किंवा तात्पुरत्या वेब पत्त्यावर आहे.' },
  ip: { en: 'The link is a bare number ({host}), not a company website.', hi: 'लिंक सिर्फ़ एक नंबर ({host}) है, किसी कंपनी की वेबसाइट नहीं।', mr: 'लिंक फक्त एक नंबर ({host}) आहे, कंपनीची वेबसाइट नाही.' },
  bait: { en: 'The link {host} uses words like "kyc", "verify" or "reward" in an unknown website name.', hi: 'लिंक {host} अनजान वेबसाइट नाम में "kyc", "verify" या "reward" जैसे शब्द रखता है।', mr: 'लिंक {host} अनोळखी वेबसाइट नावात "kyc", "verify" किंवा "reward" असे शब्द वापरते.' },
  official: { en: 'The link {host} is {brand}\'s own website. Even so, open the app yourself rather than the link.', hi: 'लिंक {host} {brand} की अपनी वेबसाइट है। फिर भी, लिंक के बजाय ऐप खुद खोलें।', mr: 'लिंक {host} ही {brand} ची स्वतःची वेबसाइट आहे. तरीही, लिंकऐवजी ॲप स्वतः उघडा.' },
  senderMobile: { en: 'It came by SMS from an ordinary mobile number ({s}). Banks, telecoms and power companies send SMS from registered names such as VM-SBIINB-S, never from a personal number.', hi: 'यह साधारण मोबाइल नंबर ({s}) से SMS आया है। बैंक, टेलीकॉम और बिजली कंपनियाँ VM-SBIINB-S जैसे पंजीकृत नाम से SMS भेजती हैं, निजी नंबर से कभी नहीं।', mr: 'हा SMS साध्या मोबाइल नंबरवरून ({s}) आला आहे. बँका, टेलिकॉम आणि वीज कंपन्या VM-SBIINB-S सारख्या नोंदणीकृत नावाने SMS पाठवतात, खाजगी नंबरवरून कधीच नाही.' },
  senderForeign: { en: 'It came from a foreign number ({s}).', hi: 'यह विदेशी नंबर ({s}) से आया है।', mr: 'हे परदेशी नंबरवरून ({s}) आले आहे.' },
  senderEmail: { en: 'It came from an email address ({s}) in place of a registered sender name.', hi: 'यह पंजीकृत नाम की जगह ईमेल पते ({s}) से आया है।', mr: 'हे नोंदणीकृत नावाऐवजी ईमेल पत्त्यावरून ({s}) आले आहे.' },
  senderWa: { en: 'On WhatsApp, a real bank or company account shows a green verified tick next to its name. A plain number is not them.', hi: 'WhatsApp पर असली बैंक या कंपनी के नाम के आगे हरा सत्यापित निशान होता है। साधारण नंबर वे नहीं हैं।', mr: 'WhatsApp वर खऱ्या बँकेच्या किंवा कंपनीच्या नावापुढे हिरवी पडताळणी खूण असते. साधा नंबर म्हणजे ते नव्हेत.' },
};

const LOCAL_NAMES = {
  'your electricity company': { hi: 'आपकी बिजली कंपनी', mr: 'तुमची वीज कंपनी' },
  'Your bank or company': { hi: 'आपका बैंक या कंपनी', mr: 'तुमची बँक किंवा कंपनी' },
  'the company': { hi: 'कंपनी', mr: 'कंपनी' },
  'the Income Tax Department': { hi: 'आयकर विभाग', mr: 'आयकर विभाग' },
  'a government scheme': { hi: 'सरकारी योजना', mr: 'सरकारी योजना' },
  'the police or an investigating agency': { hi: 'पुलिस या जाँच एजेंसी', mr: 'पोलीस किंवा तपास यंत्रणा' },
  'the traffic police (e-challan)': { hi: 'ट्रैफिक पुलिस (ई-चालान)', mr: 'वाहतूक पोलीस (ई-चलान)' },
};
const fill = (s, v, l) => s.replace(/\{(\w+)\}/g, (_, k) => (k === 'brand' && LOCAL_NAMES[v[k]]?.[l]) || (v[k] ?? ''));
const say = (table, key, vars = {}) => Object.fromEntries(['en', 'hi', 'mr'].map((l) => [l, fill(table[key][l], vars, l)]));

// ------------------------------------------------------------------ verdict

const RANK = { danger: 2, careful: 1, none: 0 };

/** Check one message. opts: { sender, channel: 'sms' | 'whatsapp' | '' } */
export function assessOne(raw, opts = {}) {
  const defanged = defang(String(raw ?? ''));
  const n = normalize(defanged);
  const emails = [...n.text.matchAll(EMAIL_RE)].map((m) => m[0]);
  const noEmail = n.text.replace(EMAIL_RE, ' ');
  const links = [...noEmail.matchAll(URL_RE)].map((m) => m[1]).filter((u) => !/^\d+(\.\d+)+$/.test(u) || /^\d{1,3}(\.\d{1,3}){3}/.test(u)).map(inspectLink);
  const nums = phones(noEmail.replace(URL_RE, ' '));
  const sender = inspectSender(opts.sender);
  const channel = opts.channel || (sender.kind === 'none' ? '' : 'sms');

  const brands = brandsIn(n);
  const brand = brands[0] || null;
  const generic = GENERIC_INSTITUTION.test(n.words);
  const claims = !!brand || generic;

  const s = {
    threat: any(RX.threat, n.words) || RX.threatSqueezed.test(n.squeezed),
    update: RX.updateId.test(n.words),
    reward: RX.reward.test(n.words),
    urgent: RX.urgent.test(n.words),
    linkAsk: links.length > 0 || RX.linkWords.test(n.words),
    callAsk: RX.callWords.test(n.words) && (nums.length > 0 || RX.callWho.test(n.words)),
    app: false,
    secret: false,
    payToGet: any(RX.payToGet, n.words),
  };
  s.reward = s.reward || (RX.fakeCredit.test(n.words) && RX.fakeCreditAsk.test(n.words)) || RX.bait.test(n.words) || RX.advanceFee.test(n.words);
  const details = RX.detailsAsk.test(n.words);
  const emailAsk = emails.length > 0 && /\b(contact|send|email|mail|reply|get back|write|via|to)\b/.test(n.words);
  // Installing an app is a scam move only with a reason to install it, or a remote-control tool / .apk.
  s.app = RX.appHard.test(n.words) || links.some((l) => l.flags.includes('apk'))
    || (RX.app.test(n.words) && (claims || s.reward || s.threat || s.update || links.length > 0 || /\b(to (receive|get|claim|activate|update|verify)|support|kyc)\b/.test(n.words)));
  for (const m of n.words.matchAll(new RegExp(RX.secret.source, 'g'))) {
    const before = n.words.slice(Math.max(0, m.index - 40), m.index);
    if (!RX.secretNeg.test(before)) { s.secret = true; break; }
  }
  const mobileToCall = s.callAsk ? nums.find((p) => p.kind === 'mobile' || p.kind === 'foreign') : null;
  const onlyTollFree = s.callAsk && nums.length > 0 && nums.every((p) => p.kind === 'tollfree' || p.kind === 'other');
  const offLinks = links.filter((l) => !l.official && !l.restricted);
  const allLinksOfficial = links.length > 0 && offLinks.length === 0;
  // A request through a channel the institution does not use.
  const offChannel = (s.linkAsk && !allLinksOfficial) || (s.callAsk && !onlyTollFree) || s.app || emailAsk;

  const why = [];
  const add = (key, vars) => why.push({ id: key, ...say(WHY, key, vars) });
  let level = 'none';
  const raise = (l) => { if (RANK[l] > RANK[level]) level = l; };
  const bname = brand ? brand.name : 'Your bank or company';

  // Hard rules: things no real institution does.
  if (claims && (s.threat || s.update) && offChannel) { raise('danger'); add('rule', { brand: bname }); }
  if (s.secret) { raise('danger'); add('secret'); }
  if (s.app) { raise('danger'); add('app'); }
  if (s.payToGet) { raise('danger'); add('payToGet'); }
  if (s.reward && offChannel && (claims || s.urgent || details || RX.claimAsk.test(n.words) || links.some((l) => l.flags.length))) { raise('danger'); add('reward'); }
  if (s.reward && details) { raise('danger'); if (!why.some((w) => w.id === 'reward')) add('reward'); add('details'); }
  const context = claims || s.threat || s.update || s.reward || s.urgent || s.secret || s.app;
  for (const l of links) {
    const b = l.impersonates ? BRANDS.find((x) => x.id === l.impersonates) : null;
    if (b) { raise('danger'); add('impersonates', { host: l.host, brand: b.name }); }
    if (l.flags.includes('apk')) { raise('danger'); add('apk', { host: l.host }); }
    if (l.flags.includes('shortener')) { if (context || l.flags.length > 1) { raise('careful'); add('shortener', { host: l.host }); } }
    if (l.flags.includes('freehost') || l.flags.includes('tld') || l.flags.includes('punycode')) { if (context || l.flags.length > 1) { raise('careful'); add('badhost', { host: l.host }); } }
    if (l.flags.includes('ip')) { if (context || l.flags.length > 1) { raise('careful'); add('ip', { host: l.host }); } }
    if (l.flags.includes('bait') && !l.impersonates) { if (context || l.flags.length > 1) { raise('careful'); add('bait', { host: l.host }); } }
    if (l.official) add('official', { host: l.host, brand: BRANDS.find((x) => x.id === l.official).name });
  }
  if (sender.kind === 'mobile' && channel === 'sms' && (claims || s.reward || s.threat)) { raise('danger'); add('senderMobile', { s: sender.raw }); }
  if (sender.kind === 'foreign') { raise('careful'); add('senderForeign', { s: sender.raw }); }
  if (sender.kind === 'email' && channel === 'sms') { raise('careful'); add('senderEmail', { s: sender.raw }); }
  if (channel === 'whatsapp' && claims && (s.threat || s.update || s.reward)) { raise('careful'); add('senderWa'); }

  // Softer signs.
  if (claims && (s.threat || s.update || s.reward)) raise('careful');
  if (s.reward && (s.urgent || RX.claimAsk.test(n.words))) raise('careful');
  if ((s.threat || s.reward || s.urgent) && offChannel) raise('careful');
  if (s.threat && (s.urgent || s.callAsk)) raise('careful');
  if (level !== 'none') {
    if (s.threat && !why.some((w) => w.id === 'rule')) add('threat');
    if (s.update && !why.some((w) => w.id === 'rule')) add('update');
    if (s.reward && !why.some((w) => w.id === 'reward')) add('reward');
    if (s.urgent) add('urgent');
    if (mobileToCall) add('mobileNo', { num: mobileToCall.raw });
    else if (s.callAsk && !onlyTollFree && !why.some((w) => w.id === 'rule')) add('call');
    if (s.linkAsk && !links.length && !why.some((w) => w.id === 'rule')) add('link');
  }

  const steps = level === 'none'
    ? [say(T, 'stepVerify')]
    : [say(T, 'stepNoClick'), say(T, 'stepOfficial', { brand: brand ? brand.name : 'the company' }), say(T, 'stepNever'), say(T, 'stepPaid'), say(T, 'stepReport')];
  return {
    level,
    title: say(T, level),
    brand: brand ? { id: brand.id, name: brand.name, kind: brand.kind } : null,
    why,
    steps,
    signals: s,
    links,
    phones: nums,
    emails,
    sender,
  };
}

/** Check a paste that may hold several messages; the overall level is the worst one. */
export function assess(raw, opts = {}) {
  const msgs = splitMessages(raw);
  const results = msgs.map((m) => ({ ...m, result: assessOne(m.text, { sender: m.sender || opts.sender, channel: m.channel || opts.channel }) }));
  const worst = results.reduce((a, b) => (RANK[b.result.level] > RANK[a.result.level] ? b : a), results[0]);
  return { ...worst.result, messages: results.length, all: results };
}

// CLI: node docs/smish.mjs "message" [--sender=VM-SBIINB-S]
if (typeof process !== 'undefined' && process.argv?.[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, '/').replace(/^([A-Za-z]):/, '/$1:')}`).href) {
  const args = process.argv.slice(2);
  const sender = (args.find((a) => a.startsWith('--sender=')) || '').slice(9);
  const lang = (args.find((a) => a.startsWith('--lang=')) || '--lang=en').slice(7);
  const text = args.filter((a) => !a.startsWith('--')).join(' ');
  const r = assess(text, { sender });
  console.log(`\n${r.title[lang]}\n`);
  for (const w of r.why) console.log(`  - ${w[lang]}`);
  console.log('');
  for (const st of r.steps) console.log(`  > ${st[lang]}`);
  console.log('');
}
