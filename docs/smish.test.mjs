import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess, normalize, inspectLink, inspectSender, splitMessages, phones } from './smish.mjs';

const level = (t, o) => assess(t, o).level;

test('the common Indian bank scam is DANGER, disguised or not', () => {
  for (const t of [
    'Dear SBI user your YONO account will be blocked today. Click here to update your PAN card http://yono-sbi.example/k',
    'Dear User your SBI Y0N0 Account will be b l0cked today. Please click on the link to update your PAN CARD',
    'Dear Customer your S.B.I NET BANKING Account will be Blocked. Please Update Your Pan card now visit the link',
    'Dear Customer Your HDFC A/C has been suspended. please update your KYC click here link',
    'Dear Customer Your A!RTEL S.I.M KYC Has Been Expired Please Call Customer care No 9876543210 Immediately',
    'Dear cüstomer your Electricity will be dis-connected tonight 9.30pm bill not update Please Call electricity officer 9876543210',
    'Dear Сustomer your SBI аccount will be blocked, click hxxps://sbi-kyc[.]xyz/a', // Cyrillic С and а, defanged link
  ]) assert.equal(level(t), 'danger', t);
});

test('Hindi and Hinglish threats are read', () => {
  assert.equal(level('प्रिय उपभोक्ता आपकी बिजली आज रात 9.30 बजे काट दी जाएगी। कृपया तुरंत बिजली अधिकारी 9876543210 से संपर्क करें'), 'danger');
  assert.equal(level('Aapka SBI khata band ho jayega, KYC update karne ke liye link par click karein'), 'danger');
});

test('real bank alerts are not accused', () => {
  for (const [t, sender] of [
    ['Rs.500.00 debited from A/c XX1234 on 12-12-26 to VPA shop@okaxis. Not you? Call 18002586161', 'VM-HDFCBK-S'],
    ['Your OTP for login is 482910. Do not share it with anyone. -SBI', 'AD-SBIINB-T'],
    ['Rs.2,499.00 spent on Example Bank Card XX5678 at BLUE LEAF STORES on 16/09/26.', 'AX-EXBANK-S'],
    ['Your Pay Later bill of Rs 1338 will be debited on 5th of this month from registered bank a/c.', 'AXIOF-S'],
    ['Dear customer, your KYC is due. Please visit https://www.onlinesbi.sbi to update.', 'VM-SBIINB-S'],
  ]) assert.notEqual(level(t, { sender }), 'danger', t);
  assert.equal(level('hey are we still meeting tonight? call me when you are free'), 'none');
  assert.equal(level('Did u download the fring app?'), 'none');
});

test('it never says safe', () => {
  const r = assess('hello, lunch at 1?');
  assert.equal(r.level, 'none');
  assert.match(r.title.en, /does not mean it is safe/);
});

test('an SMS from a personal number claiming to be a bank is DANGER', () => {
  const t = 'Dear customer your SBI account needs attention. Visit branch.';
  assert.equal(level(t, { sender: '+91 98765 43210', channel: 'sms' }), 'danger');
  assert.notEqual(level(t, { sender: 'VM-SBIINB-S' }), 'danger');
});

test('links: lookalikes, apk files, shorteners, official sites', () => {
  assert.equal(inspectLink('https://hdfcbnak.com/login').impersonates, 'hdfc');
  assert.equal(inspectLink('http://sbi-rewards.top/x').impersonates, 'sbi');
  assert.ok(inspectLink('http://x.example/app.apk').flags.includes('apk'));
  assert.ok(inspectLink('bit.ly/3abc').flags.includes('shortener'));
  assert.equal(inspectLink('https://www.onlinesbi.sbi/kyc').official, 'sbi');
  assert.equal(inspectLink('https://netbanking.hdfc.bank.in/').official, 'hdfc');
  assert.equal(inspectLink('https://incometax.gov.in/iec').impersonates, null);
  assert.equal(level('Install this app to get your refund http://refund-help.example/app.apk'), 'danger');
});

test('asking for an OTP is DANGER, warning about it is not', () => {
  assert.equal(level('Please share the OTP you received to complete your KYC'), 'danger');
  assert.equal(level('OTP is 123456. Never share your OTP with anyone.'), 'none');
});

test('prize and advance-fee scams', () => {
  assert.equal(level('YOUR MOBILE NO HAS WON 2.25 CRORE FROM SAMSUNG. TO CLAIM SEND NAME, ADDRESS, AGE TO winner@mail.example'), 'danger');
  assert.equal(level('Congratulations you are lucky winner of TATA Safari car, pay registration fee of Rs 6,900 to get your prize'), 'danger');
});

test('normalising undoes disguises', () => {
  assert.match(normalize('Y0N0 A!RTEL S.B.I dis-connected K Y C').words, /yono airtel sbi disconnected kyc/);
  assert.equal(normalize('३०').text, '30');
  assert.doesNotMatch(normalize('SB\u200BI').text, /\u200B/);
});

test('senders, phone numbers and pasted conversations', () => {
  assert.equal(inspectSender('VM-SBIINB-S').kind, 'header');
  assert.equal(inspectSender('+91 98765 43210').kind, 'mobile');
  assert.equal(inspectSender('+44 7700 900123').kind, 'foreign');
  assert.deepEqual(phones('call 1800 425 3800 or 98765 43210').map((p) => p.kind), ['tollfree', 'mobile']);
  const wa = '[12/03/24, 10:15 am] Ravi: hi\n[12/03/24, 10:16 am] +91 90000 00000: Your SBI account will be blocked today, click http://x.example';
  const msgs = splitMessages(wa);
  assert.equal(msgs.length, 2);
  const r = assess(wa);
  assert.equal(r.messages, 2);
  assert.equal(r.level, 'danger');
});

test('every finding and step has English, Hindi and Marathi text', () => {
  const r = assess('Dear SBI user your account will be blocked today, call 9876543210 or click http://sbi-help.xyz/a and share OTP');
  for (const item of [...r.why, ...r.steps, r.title]) for (const l of ['en', 'hi', 'mr']) assert.ok(item[l] && !item[l].includes('{'), JSON.stringify(item));
});
