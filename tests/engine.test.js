'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, parseNumber } = require('../src/engine.js');

function bid(name, price, changes = {}) {
  return { name, prices: [price], days: 10, warranty: 12, compliant: 'yes', ...changes };
}
function tender(bids = [], changes = {}) {
  return {
    title: 'Equipment', ref: 'T-01', currency: 'SAR', budget: '',
    maxDays: '10', minWarranty: 12, items: [{ name: 'Desk', qty: 1 }], bids, ...changes
  };
}
const codes = result => result.issues.map(i => i.code);

test('parses Arabic, Persian, Latin, grouped and fractional amounts', () => {
  for (const [input, expected] of [
    [' ١٬٢٣٤٫٥٠ ', 1234.5], ['۳۰۰٫۹۹', 300.99], ['2,010.05', 2010.05], [0, 0],
    ['.5', 0.5], [0.29, 0.29], ['١٢٣', 123], ['999999999999.99', 999999999999.99]
  ]) assert.equal(parseNumber(input), expected);
  for (const input of [
    NaN, Infinity, undefined, null, [], {}, true, '', '\t', '-1', '+1', '1e3', '1.234',
    '4,50', '1,0,000', '1 000', '0xff', '5.', '1..12', '1,2', '1000000000000', '٧٥ ريال'
  ]) assert.ok(Number.isNaN(parseNumber(input)), String(input));
});

test('invalid tender structure or terms produce bilingual errors', () => {
  const invalid = [null, {}, ...[
    { title: ' ' }, { ref: {} }, { currency: 'GBP' }, { maxDays: -1 }, { minWarranty: 0.9 },
    { budget: '1.999' }, { maxDays: '' }, { minWarranty: null }, { items: [] }, { items: [null] },
    { items: [{ name: '', qty: 1 }] }, { items: [{ name: 'Test', qty: 0 }] },
    { items: [{ name: 'Item', qty: 1 }, { name: ' ITEM ', qty: 1 }] },
    { items: [{ name: 'Chair', qty: 1.5 }] }, { bids: {} }, { bids: Array(101) },
    { items: Array(101) }
  ].map(fields => tender([], fields))];
  for (const data of invalid) {
    assert.throws(() => evaluate(data), e => e instanceof Error && /[a-z]/i.test(e.en) && /[ء-ي]/.test(e.ar));
  }
});

test('no bidders means no recommendation or median', () => {
  assert.deepEqual(evaluate(tender()), { results: [], best: [], median: null, eligibleCount: 0 });
});

test('handles cents exactly, including charges, and does not mutate inputs', () => {
  const data = tender([bid('أ', 0, { prices: ['٠٫١٠', 0.29], extra: 0.02, declared: '٠٫٩' })], {
    items: [{ name: 'س', qty: '٣' }, { name: 'ص', qty: 2 }], budget: 0.9
  });
  const original = JSON.parse(JSON.stringify(data));
  const r = evaluate(data);
  assert.deepEqual(data, original);
  assert.deepEqual(r.results[0], { index: 0, lines: [0.3, 0.58], total: 0.9, issues: [], status: 'eligible', rank: 1 });
  assert.deepEqual(r.best, [0]);
});

test('a lower-priced failed or unverified bid never displaces an eligible one', () => {
  const r = evaluate(tender([
    bid('A', 140), bid('B', 100, { days: 11 }), bid('C', 105, { compliant: 'pending' }),
    bid('D', 110), bid('E', 110), bid('F', 115, { declared: 115.01 })
  ]));
  assert.deepEqual(r.results.map(b => b.status), ['eligible', 'failed', 'review', 'eligible', 'eligible', 'review']);
  assert.deepEqual(r.results.map(b => b.rank), [3, null, null, 1, 1, null]);
  assert.equal(r.eligibleCount, 3);
  assert.deepEqual(r.best, [3, 4]);
  assert.equal(r.median, 110);
  assert.ok(codes(r.results[5]).includes('total_mismatch'));
});

test('all mandatory failures are reported even for bids with unresolved flags', () => {
  const r = evaluate(tender([bid('A', 99, {
    warranty: 11, days: 12, compliant: 'no', extra: 1.01, declared: 99
  })], { budget: 100 }));
  assert.equal(r.results[0].status, 'failed');
  assert.deepEqual(codes(r.results[0]), ['late_delivery', 'short_warranty', 'noncompliant', 'over_budget', 'total_mismatch']);
  assert.deepEqual(r.best, []);
  assert.equal(r.eligibleCount, 0);
  assert.equal(r.median, 100.01);
});

test('zero limits work, zero budget has no cap and blank declared is optional', () => {
  const r = evaluate(tender([bid('A', '٥٠٠', { days: '٠', warranty: 0, extra: ' ', declared: '' })],
    { maxDays: 0, minWarranty: 0, budget: '٠' }));
  assert.deepEqual(r.best, [0]);
});

test('invalid amounts are never silently converted to zero', () => {
  const r = evaluate(tender([
    null, bid('A', 0), bid('B', '4.444'), bid('C', 100, { extra: -1 }), bid('D', -90),
    bid('E', 2, { prices: [1, 2] }), bid('F', 2, { prices: [] }), bid('G', 1, { prices: '10' })
  ]));
  assert.equal(r.median, null);
  for (const b of r.results) {
    assert.equal(b.status, 'review');
    assert.equal(b.total, null);
    assert.equal(b.rank, null);
    assert.equal(b.lines.length, 1);
  }
  assert.deepEqual(r.results[1].lines, [null]);
  assert.equal(r.results[1].issues[0].itemIndex, 0);
});

test('all duplicates are held, including whitespace and case variants', () => {
  const r = evaluate(tender([
    bid(' Acme   LLC ', 25), bid('ACME llc', 26), bid('  ', 25), bid('D', 24, { days: '', warranty: -2, declared: '5e1' })
  ]));
  assert.deepEqual(r.results.map(codes), [['duplicate_name'], ['duplicate_name'], ['missing_name'],
    ['invalid_days', 'invalid_warranty', 'invalid_declared']]);
  assert.deepEqual(r.best, []);
});

test('invisible names and repeated suppliers pasted with RTL marks never receive a rank', () => {
  const p = tender([
    bid('شركة الشرق', 10), bid('\u200fشركة الشرق', 11),
    bid('\u200b\u2060', 12), bid('Other', 13)
  ]);
  const source = JSON.stringify(p);
  const r = evaluate(p);
  assert.deepEqual(r.results.map(codes), [
    ['duplicate_name'], ['duplicate_name'], ['missing_name'], []
  ]);
  assert.deepEqual(r.results.map(row => row.rank), [null, null, null, 1]);
  assert.deepEqual(r.best, [3]);
  assert.equal(JSON.stringify(p), source);
});

test('hidden formatting does not create a second line item or satisfy a required title', () => {
  assert.throws(() => evaluate(tender([], { title: '\u200e\u200f' })), /title/);
  assert.throws(() => evaluate(tender([], { items: [{ name: '\u00ad', qty: 1 }] })), /name for item/);
  assert.throws(() => evaluate(tender([], {
    items: [{ name: 'Desk', qty: 5 }, { name: 'Ｄｅ\u200bsk', qty: 5 }]
  })), /duplicate name/);
  const lines = evaluate(tender([bid('A', 0, { prices: [20, 15] })], {
    items: [{ name: 'Desk XL', qty: 5 }, { name: 'Desk L', qty: 5 }]
  }));
  assert.equal(lines.results[0].total, 175);
});

test('one cent changes price rank and cap checks even at the supported ceiling', () => {
  const r = evaluate(tender([
    bid('A', '999999999999.99'),
    bid('B', '999999999999.98', { declared: '999999999999.97' }),
    bid('C', '999999999999.97', { extra: '0.01' }),
    bid('D', '999999999999.97')
  ], { budget: '999999999999.98' }));
  assert.deepEqual(r.results.map(codes), [['over_budget'], ['total_mismatch'], [], []]);
  assert.deepEqual(r.results.map(b => b.rank), [null, null, 2, 1]);
  assert.deepEqual(r.results[0].issues[0].args, [0.01]);
  assert.deepEqual(r.results[1].issues[0].args, [0.01]);
  assert.deepEqual(r.best, [3]);
});

test('outlier flags start exactly at ±25%, stay informational and use valid unit prices only', () => {
  const r = evaluate(tender([75, 75.01, 100, 124.99, 125, ''].map((v, i) => bid('Bid ' + i, v))));
  assert.deepEqual(r.results.map(codes), [['price_outlier'], [], [], [], ['price_outlier'], ['invalid_price']]);
  assert.equal(r.results[0].issues[0].level, 'info');
  assert.equal(r.results[0].status, 'eligible');
  assert.deepEqual(r.best, [0]);
  const two = evaluate(tender([bid('A', 1), bid('B', 100), bid('C', null)]));
  assert.deepEqual(two.results[0].issues, []);
  assert.equal(two.median, 50.5);
});

test('even medians preserve half cents and do not include invalid totals', () => {
  const r = evaluate(tender([bid('A', 1.01), bid('B', 1.02), bid('C', null)]));
  assert.equal(r.median, 1.015);
  assert.equal(r.results[2].total, null);
});

test('reject overflow on line totals and sums without compromising other bids', () => {
  const r = evaluate(tender([
    bid('A', 999999999999.99), bid('B', 499999999999.99, { extra: 0.02 }), bid('C', 480000000000)
  ], { items: [{ name: 'Desk', qty: 2 }] }));
  assert.ok(codes(r.results[0]).includes('line_limit'));
  assert.ok(codes(r.results[1]).includes('total_limit'));
  assert.deepEqual(r.results.map(b => b.total), [null, null, 960000000000]);
  assert.deepEqual(r.best, [2]);
});

test('100 bidders and 100 items remain deterministic and ties are preserved', () => {
  const rows = Array.from({ length: 100 }, (_, i) => bid('B' + i, 0, { prices: Array(100).fill(0.29) }));
  const r = evaluate(tender(rows, { items: rows.map((_, i) => ({ name: 'Item ' + i, qty: 3 })) }));
  assert.equal(r.best.length, 100);
  assert.equal(r.median, 87);
  assert.equal(r.results[99].rank, 1);
});
