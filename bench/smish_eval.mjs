// Measure the message check on real data.
//   node bench/fetch_smish.mjs          (once; plus python tests/realworld/fetch.py for UCI)
//   node bench/smish_eval.mjs dev       rules were written while looking at this split only
//   node bench/smish_eval.mjs test      held out; run after the rules were frozen
//   node bench/smish_eval.mjs all --json results/smish.json
//
// Scam texts: IMC 2025 user reports. The paper's authors replaced each link,
// phone number, date and name with a tag (<URL>, <PHONE_NUMBER>, ...), so we
// put a placeholder back. That choice matters, so three versions are scored:
//   main     link -> an unknown non-bank website, phone -> an ordinary mobile
//   tollfree phone -> a toll-free 1800 number (the scam loses that sign)
//   nolink   links deleted (only the words are left)
// Dates go back as a plain date, so a tag never adds urgency the original may not have had.
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assess } from '../docs/smish.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RW = join(ROOT, 'tests', 'realworld');

export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const key = (t) => t.toLowerCase().replace(/[^a-z\u0900-\u097f ]+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 8).join(' ');
const bucket = (t) => Number(BigInt('0x' + createHash('md5').update(key(t), 'utf8').digest('hex')) % 10n);

/** Deduplicated IMC splits: dev (40% of Indian templates), test (the other 60%), world (English, outside India). */
export function imcSplits() {
  const rows = parseCSV(readFileSync(join(RW, 'imc25.csv'), 'utf8'));
  const seen = new Set(); const out = { dev: [], test: [], world: [] };
  for (const r of rows) {
    const t = String(r.text).trim();
    const norm = t.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(norm)) continue;
    seen.add(norm);
    const row = { text: t, type: r.scam_type, lang: r.language, short: r.url_shortener };
    if (r.original_network_country === 'IND') out[bucket(t) < 4 ? 'dev' : 'test'].push(row);
    else if (r.language === 'English') out.world.push(row);
  }
  return out;
}

const FILLS = {
  main: { URL: 'http://secure-link.example/x', PHONE: '9876543210' },
  tollfree: { URL: 'http://secure-link.example/x', PHONE: '18001234567' },
  nolink: { URL: '', PHONE: '9876543210' },
};
export const fillTags = (t, f) => t
  .replace(/<URL>/g, f.URL).replace(/<PHONE_NUMBER>/g, f.PHONE).replace(/<DATE_TIME>/g, 'on 12/05/2023')
  .replace(/<EMAIL_ADDRESS>|<EMAIL>/g, 'someone@mail.example').replace(/<[A-Z_]+>/g, 'XYZ');

function score(texts, opts = {}) {
  const c = { danger: 0, careful: 0, none: 0 };
  const byType = {};
  const misses = [];
  for (const x of texts) {
    const r = assess(x.text, opts);
    c[r.level]++;
    if (x.type) { byType[x.type] ??= { n: 0, danger: 0, none: 0 }; byType[x.type].n++; if (r.level === 'danger') byType[x.type].danger++; if (r.level === 'none') byType[x.type].none++; }
    if (r.level !== 'danger') misses.push({ level: r.level, text: x.text.slice(0, 160) });
  }
  const n = texts.length;
  return { n, ...c, dangerRate: c.danger / n, noneRate: c.none / n, byType, misses };
}

/** At least 6 words of two or more letters: enough text for a person, or a rule, to judge. */
export const readable = (t) => (t.replace(/<[A-Z_]+>/g, ' ').match(/[A-Za-z\u0900-\u097f]{2,}/g) || []).length >= 6;

const pct = (x) => (100 * x).toFixed(1) + '%';

export function run(which) {
  const report = {};
  const need = ['imc25.csv', 'bank_legit.json', 'sms.tsv'].filter((f) => !existsSync(join(RW, f)));
  if (need.length) { console.error('missing', need.join(', '), '- run node bench/fetch_smish.mjs and python tests/realworld/fetch.py'); process.exit(2); }
  const sp = imcSplits();
  const sets = which === 'all' ? ['dev', 'test', 'world'] : [which];
  for (const s of sets) {
    for (const [fname, f] of Object.entries(FILLS)) {
      report[`${s}/${fname}`] = score(sp[s].map((x) => ({ ...x, text: fillTags(x.text, f) })));
    }
    // Some user reports are not readable scam messages (hashes, "Hi", one word, cut off).
    report[`${s}/main_readable`] = score(sp[s].filter((x) => readable(x.text)).map((x) => ({ ...x, text: fillTags(x.text, FILLS.main) })));
  }
  const ham = readFileSync(join(RW, 'sms.tsv'), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('ham\t')).map((l) => ({ text: l.slice(4) }));
  report['uci_ham'] = score(ham);
  const bank = JSON.parse(readFileSync(join(RW, 'bank_legit.json'), 'utf8'));
  report['bank_legit'] = score(bank.map((b) => ({ text: b.text })));
  // the sender variant: score each with its own sender
  const withSender = { danger: 0, careful: 0, none: 0 };
  for (const b of bank) withSender[assess(b.text, { sender: b.sender }).level]++;
  report['bank_legit_with_sender'] = { n: bank.length, ...withSender };
  return report;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/').replace(/^\//, '')}`) {
  const which = process.argv[2] || 'dev';
  const r = run(which);
  console.log(`\nset                         n    DANGER   careful  no pattern`);
  for (const [k, v] of Object.entries(r)) console.log(`${k.padEnd(26)} ${String(v.n).padStart(5)}  ${pct(v.danger / v.n).padStart(7)}  ${pct(v.careful / v.n).padStart(7)}  ${pct(v.none / v.n).padStart(7)}`);
  const j = process.argv.indexOf('--json');
  if (j > 0) { mkdirSync(dirname(process.argv[j + 1]), { recursive: true }); writeFileSync(process.argv[j + 1], JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { ...v, misses: undefined }])), null, 1)); }
  if (process.argv.includes('--misses')) for (const m of r[`${which === 'all' ? 'dev' : which}/main`].misses.slice(0, +process.argv[process.argv.indexOf('--misses') + 1] || 40)) console.log(m.level.padEnd(8), m.text);
}
