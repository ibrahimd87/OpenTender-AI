'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CSV = require('../src/csv.js');
const engine = require('../src/engine.js');

function sample() {
  return {
    title: 'تجهيز مكتب', ref: 'RFQ-171', currency: 'SAR',
    maxDays: '٣٠', minWarranty: '12', budget: '25,000.00',
    items: [{name: 'Chair, "Royal"', qty: '٢'}, {name: 'مكتب\nأبيض', qty: '1'}],
    bids: [
      {name: 'نجم', days: '20', warranty: '١٢', compliant: 'yes', declared: '١٬١٠٠٫٥٠', extra: '', prices: ['٥٠٫٢٥','1000']},
      {name: 'حزم', days: '15', warranty: '24', compliant: 'pending', declared: '', extra: '10', prices: ['75','820']}
    ]
  };
}
function rows() {
  return [
    ['title','ref','currency','maxDays','minWarranty','budget','supplier','days','warranty','compliant','declared','extra','item','qty','unitPrice'],
    ['Test','RFQ', 'USD', 30, 0, '', 'North', 2, 3, 'yes', '', 13, 'Desk', 10, 19.5],
    ['Test','RFQ', 'USD', 30, 0, '', 'North', 2, 3, 'yes', '', 13, 'Lamp', 1, 25],
    ['Test','RFQ', 'USD', 30, 0, '', 'South', 2, 3, 'no', '', 13, 'Desk', 10, 33],
    ['Test','RFQ', 'USD', 30, 0, '', 'South', 2, 3, 'no', '', 13, 'Lamp', 1, 26]
  ];
}
const bilingual = err => err instanceof Error && !!err.en && !!err.ar && err.en !== err.ar;

test('classic browser global and CommonJS exports agree', () => {
  assert.equal(globalThis.TenderCSV, CSV);
});
test('round trip includes Arabic numbers, quoted commas, quotes and newlines', () => {
  const csv = CSV.stringify(sample());
  assert.ok(csv.startsWith('\uFEFFtitle,ref,currency,'));
  assert.ok(csv.includes('"Chair, ""Royal"""'));
  const p = CSV.parse(csv);
  assert.deepEqual(p, sample());
  assert.equal(engine.evaluate(p).results[0].total, 1100.5);
  assert.deepEqual(engine.evaluate(p).best, [0]);
  assert.deepEqual(CSV.parse(csv.trim()), sample());
});
test('item-only tender round trips with empty bids', () => {
  const p = sample();
  p.bids = [];
  assert.deepEqual(CSV.parse(CSV.stringify(p)), p);
});
test('Arabic headers, reversed columns, Arabic compliance, tabs and semicolons', () => {
  const r = rows();
  const expected = CSV.parse(CSV.encode(r));
  r[0] = ['المنافسة','المرجع','العملة','أقصى مدة للتوريد','أدنى مدة للضمان','الميزانية','المورد','أيام التوريد','أشهر الضمان','المطابقة','الإجمالي المعلن','تكاليف إضافية','البند','الكمية','سعر الوحدة'];
  for (const line of r.slice(1)) line[9] = line[9] === 'yes' ? 'نعم' : 'لا';
  r.forEach(line => line.reverse());
  for (const delimiter of [',', ';', '\t']) {
    const csv = r.map(line => line.join(delimiter)).join('\n');
    assert.deepEqual(CSV.parse(csv), expected);
  }
});
test('interleaved suppliers and missing pairs preserve item order and prompt review', () => {
  const [h,n1,n2,s1,s2] = rows();
  const p = CSV.parse(CSV.encode([h,n1,s2,n2,s1]));
  assert.deepEqual(p.bids[1].prices, ['33','26']);
  const incomplete = CSV.parse(CSV.encode([h,n2,s1,s2]));
  assert.deepEqual(incomplete.bids[0].prices, ['25','']);
  assert.equal(engine.evaluate(incomplete).results[0].status, 'review');
  assert.equal(engine.evaluate(incomplete).results[0].total, null);
});
test('all exports protect formula-like cells and preserve names on import', () => {
  for (const name of ['=1+1', '-100', '+x', '@T', '=IF(1,"Q","Z")', "'=1+1", "'Respect", '＋1+1', '\u200B=1']) {
    const p = sample();
    p.bids[0].name = name;
    const csv = CSV.stringify(p);
    assert.ok(csv.includes(",'" + name) || csv.includes(",\"'" + name.replace(/"/g, '""')));
    assert.deepEqual(CSV.parse(csv), p);
  }
  assert.equal(CSV.encode([[' \t=1', '\r+X', 'safe']]), '\uFEFF"\' \t=1","\'\r+X",safe\r\n');
});
test('supplier names are data even when named after object properties', () => {
  const p = sample();
  p.bids[0].name = '__proto__';
  p.items[1].name = 'constructor';
  assert.deepEqual(CSV.parse(CSV.stringify(p)), p);
});
test('malformed or duplicate rows and inconsistent terms have bilingual errors', () => {
  const bad = [
    r => r.push([...r[1]]), r => { r[2][0] = 'X'; }, r => { r[2][10] = '2'; },
    r => { r[4][13] = 20; }, r => { r[2][2] = 'BAD'; }, r => { r[4][9] = 'maybe'; },
    r => { r[3][6] = ''; }, r => { r[2][12] = ''; }, r => { r[0][0] = 'extra'; },
    r => { r[1].pop(); }, r => { r[1].push(0); }, r => { r.length = 1; }
  ];
  for (const mutate of bad) {
    const data = rows();
    mutate(data);
    assert.throws(() => CSV.parse(CSV.encode(data)), bilingual);
  }
  for (const csv of ['', 'a,b', '\0', 'a"b', '"bad"tail', '"unfinished', null, 'a'.repeat(8388609)]) {
    assert.throws(() => CSV.parse(csv), bilingual);
  }
});
test('row numbers in errors count quoted physical line breaks', () => {
  const r = rows();
  r[1][12] = 'a\r\nb';
  r[2][7] = '10';
  assert.throws(() => CSV.parse(CSV.encode(r)), err => bilingual(err) && err.en.startsWith('Line 4'));
});
test('accepts exactly 100 items and suppliers but rejects 101', () => {
  for (const field of [6, 12]) {
    const [header, row] = rows();
    const data = [header];
    for (let i = 0; i < 100; i++) data.push(row.with(field, 'Entry' + i));
    const p = CSV.parse(CSV.encode(data));
    assert.equal(field === 6 ? p.bids.length : p.items.length, 100);
    data.push(row.with(field, 'Entry101'));
    assert.throws(() => CSV.parse(CSV.encode(data)), bilingual);
  }
});

test('published examples give the documented amounts and preserve analysis', () => {
  const doc = require('node:fs').readFileSync(require('node:path').join(__dirname, '../docs/CSV.md'), 'utf8');
  const example = doc.split('```csv\n')[1].split('```')[0];
  const result = engine.evaluate(CSV.parse(example));
  assert.deepEqual(result.results.map(r => r.total), [2620, 2675]);
  assert.equal(result.eligibleCount, 2);
  const demo = require('../examples/sample.json');
  assert.deepEqual(engine.evaluate(CSV.parse(CSV.stringify(demo))), engine.evaluate(demo));
});

test('Excel separator declarations, spacing rows and physical line numbers', () => {
  const source = rows();
  const expected = CSV.parse(CSV.encode(source));
  for (const delimiter of [',', ';', '\t']) {
    const raw = source.map(row => row.join(delimiter));
    const blank = delimiter.repeat(14);
    const body = [blank,raw[0],raw[1],blank,...raw.slice(2),blank].join('\r\n');
    for (const preamble of ['sep=' + delimiter, '"SEP=' + delimiter + '"']) {
      const file = '\uFEFF' + preamble + '\r\n' + body;
      assert.deepEqual(CSV.parse(file),expected);
      assert.throws(() => CSV.parse(file.replace(raw[2],raw[1])),
        err => bilingual(err) && err.en.startsWith('Line 6 — Duplicate supplier and item.'));
    }
  }
  assert.throws(() => CSV.parse('sep=;\n' + CSV.encode(source)), bilingual);
  assert.throws(() => CSV.parse(CSV.encode([source[0],['', '', '', '', '','','','','','','','','','',5]])), bilingual);
});

test('formatting variants of equal repeated quantities, limits and charges preserve meaning', () => {
  const r = rows();
  for (const row of r.slice(1)) row[5] = '1,000.00';
  r[1][10] = r[2][10] = '233';
  const expected = CSV.parse(CSV.encode(r));
  r[2][3]='٣٠'; r[2][4]='٠'; r[2][5]='١٬٠٠٠٫٠٠';
  r[2][7]='۲'; r[2][8]='03.00'; r[2][10]='233.0'; r[2][11]='13.00';
  r[3][13]='١٠٫٠٠';
  assert.deepEqual(CSV.parse(CSV.encode(r)),expected);
  for (const [index, value] of [[3, '3,0'], [5, '1,000.01'], [7, '2.001'], [11, ''], [10, '233.01']]) {
    const copy=structuredClone(r);
    copy[2][index] = value;
    assert.throws(() => CSV.parse(CSV.encode(copy)), err => bilingual(err) && err.en.startsWith('Line 3'));
  }
  // Do not turn an absent declaration into a zero declaration or lose reference digits.
  for (const [index, first, second] of [[10,'','0'], [1,'001','1'], [7,'foo','bar'], [5,'','0']]) {
    const copy=rows(); copy[1][index]=first; copy[2][index]=second;
    assert.throws(() => CSV.parse(CSV.encode(copy)), bilingual);
  }
});

test('vocalized Arabic headers and labels are recognized without modifying bid identifiers', () => {
  const r = rows();
  r[0][6]='\u200fالمُورِّد'; r[0][3]='اقصى مدة للتوريد'; r[0][10]='الاجمالي المُعلَن';
  for (const line of r.slice(1)) {
    if (line[6]==='North') { line[6]='المُورِّد ٠٠١'; line[9]='نَعَم'; }
    else line[9]='قيد التحقّق';
  }
  const p = CSV.parse(CSV.encode(r));
  assert.equal(p.bids[0].name, 'المُورِّد ٠٠١');
  assert.deepEqual(p.bids.map(b => b.compliant), ['yes','pending']);
  assert.deepEqual(engine.evaluate(p).results.map(r => r.status), ['eligible','review']);
});

test('an export cannot drop an unmatched price and make an incomplete bid look eligible', () => {
  const p = sample();
  p.bids[0].prices.push('500');
  assert.equal(engine.evaluate(p).results[0].status, 'review');
  assert.throws(() => CSV.stringify(p), bilingual);
  p.bids[0].prices.length = 1;
  const back = CSV.parse(CSV.stringify(p));
  assert.equal(back.bids[0].prices[1], '');
  assert.equal(engine.evaluate(back).results[0].status, 'review');
  assert.throws(() => CSV.stringify({...p,items:[]}), bilingual);
});
