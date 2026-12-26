// Download the public data the message check is measured on, into tests/realworld/
// (gitignored: these files are not ours to redistribute).
//   - IMC 2025 "Fishing for Smishing" user-reported scam SMS, CC BY 4.0
//     (Agarwal, Papasavva, Suarez-Tangil, Vasek; doi:10.1145/3730567.3764431)
//   - Bank SMS fixtures from two MIT-licensed parsers (legitimate-format Indian bank SMS)
//   - UCI SMS Spam Collection is fetched by tests/realworld/fetch.py
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'realworld');
mkdirSync(OUT, { recursive: true });

async function get(url) {
  const auth = process.env.GITHUB_TOKEN && url.startsWith('https://api.github.com') ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const r = await fetch(url, { headers: auth });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
}

const imc = await (await get('https://raw.githubusercontent.com/reportsmishing/Smishing-Dataset-IMC25/main/dataset/final_dataset_output.csv')).text();
writeFileSync(join(OUT, 'imc25.csv'), imc);
console.log('imc25.csv', imc.length, 'bytes');

const legit = [];
const tree = await (await get('https://api.github.com/repos/harshsingh-io/indian-bank-sms-parser/git/trees/HEAD?recursive=1')).json();
for (const t of tree.tree.filter((x) => x.path.startsWith('tests/fixtures/') && x.path.endsWith('.json'))) {
  const j = await (await get('https://raw.githubusercontent.com/harshsingh-io/indian-bank-sms-parser/main/' + t.path)).json();
  if (j.text) legit.push({ source: 'harshsingh-io/indian-bank-sms-parser/' + t.path, sender: j.sender || '', text: j.text });
}
const tx = await (await get('https://raw.githubusercontent.com/akshar2324/txnparse/main/src/test/resources/corpus/bank-sms-samples.json')).json();
for (const c of tx.cases) legit.push({ source: 'akshar2324/txnparse#' + c.id, sender: c.sender || '', text: c.sms });
writeFileSync(join(OUT, 'bank_legit.json'), JSON.stringify(legit, null, 1));
console.log('bank_legit.json', legit.length, 'messages');
