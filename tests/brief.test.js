'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { main, aggregate, localBrief, requestBody } = require('../cli/brief.js');
const { evaluate } = require('../src/engine.js');
const { stringify } = require('../src/csv.js');

const file = path.resolve(__dirname, '../examples/sample.json');
const sample = JSON.parse(fs.readFileSync(file, 'utf8'));
const env = { OPENAI_API_KEY: 'fake-test-key', OPENAI_MODEL: 'mock-model' };
const enabled = [file, '--lang', 'en', '--ai', '--allow-upload'];
const noop = () => {};
const reply = (questions, status = 'completed') => ({
  ok: true, json: async () => ({ status, output: [
    { type: 'reasoning' },
    { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ questions }) }] }
  ] })
});

test('brief defaults to Arabic and works offline even with credentials', async () => {
  let calls = 0;
  const out = [];
  const settings = { env, fetchFn: () => { calls++; }, print: x => out.push(x) };
  await main([file], settings);
  await main([file, '--lang', 'en'], settings);
  await main([file, '--preview-upload'], settings);
  assert.equal(calls, 0);
  assert.match(out[0], /مراجعة محلية/);
  assert.match(out[1], /Rank 1/);
  assert.doesNotMatch(out[1], /AI draft/);
  assert.ok(sample.bids.every(b => !out[0].includes(b.name)));
  assert.deepEqual(JSON.parse(out[2]), aggregate(evaluate(sample)));
});

test('CSV and JSON inputs yield the same local report', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tender-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const csv = path.join(root, 'bids.csv');
  fs.writeFileSync(csv, stringify(sample));
  const out = [];
  for (const input of [csv, file]) await main([input], { print: x => out.push(x) });
  assert.equal(out[0], out[1]);
});

test('both flags and both settings are required, and preview never enables API', async () => {
  let calls = 0;
  const stub = { fetchFn: () => { calls++; }, print: noop };
  for (const args of [[file, '--ai'], [file, '--allow-upload'], [...enabled, '--preview-upload'],
    [file, '--lang', 'en', '--lang', 'ar'], [file, '--lang', 'x'], [file, '--upload']]) {
    await assert.rejects(main(args, { ...stub, env }), /--ai|--lang/);
  }
  for (const missing of ['OPENAI_API_KEY', 'OPENAI_MODEL']) {
    await assert.rejects(main(enabled, { ...stub, env: { ...env, [missing]: '' } }), /OPENAI_/);
  }
  assert.equal(calls, 0);
});

test('aggregate ignores text, unknown codes, prices and individual supplier records', () => {
  const privateResult = { best: [0, 1], results: [{ status: 'eligible', total: 123456.78,
    issues: [{ code: 'price_outlier', en: 'secret vendor' }, { code: 'secret' }, { code: '__proto__' }] },
  { status: 'eligible', total: 123456.78, issues: [] }] };
  const body = requestBody(privateResult, 'ar', 'mock-model');
  assert.deepEqual(JSON.parse(body.input), {
    bids: 2, eligible: 2, review: 0, failed: 0, lowestPriceTieSize: 2, issueOccurrences: { price_outlier: 1 }
  });
  assert.doesNotMatch(JSON.stringify(body), /secret|123456/);
  assert.match(body.instructions, /Arabic/);
});

test('mock response adds a separate checklist without changing local results', async () => {
  let sent;
  const out = [];
  await main(enabled, { env, print: x => out.push(x), fetchFn: async (url, init) => {
    sent = { url, init };
    return reply(['Were amounts reconciled?', 'Were delivery dates verified?']);
  } });
  assert.equal(sent.url, 'https://api.openai.com/v1/responses');
  assert.equal(sent.init.redirect, 'error');
  assert.ok(sent.init.signal instanceof AbortSignal);
  const body = JSON.parse(sent.init.body);
  assert.equal(body.store, false);
  assert.equal(body.text.format.strict, true);
  assert.equal(body.model, env.OPENAI_MODEL);
  assert.ok(!sent.init.body.includes(env.OPENAI_API_KEY));
  assert.deepEqual(JSON.parse(body.input), aggregate(evaluate(sample)));
  assert.equal(out[0], localBrief({ result: evaluate(sample), currency: sample.currency }, 'en'));
  assert.match(out[1], /AI draft.*\n.*amounts reconciled/);
});

test('refusals, malformed output and API errors keep local results without exposing details', async () => {
  for (const fetchFn of [
    async () => { throw new Error('private-failure'); },
    async () => ({ ok: false, status: 401, json: async () => ({ message: 'private-failure' }) }),
    async () => reply(['text?', 'incomplete?'], 'incomplete'),
    async () => reply(['Not a question.', 'One more?']),
    async () => reply(['Do we trust\nthis?', 'A second question?']),
    async () => ({ ok: true, json: async () => ({
      status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'private-failure' }] }]
    }) })
  ]) {
    const out = [];
    await assert.rejects(main(enabled, { env, print: x => out.push(x), fetchFn }),
      e => !/private-failure|fake-test-key/.test(e.message) && /HTTP 401|No valid AI questions/.test(e.message));
    assert.equal(out.length, 1);
    assert.match(out[0], /Local review/);
  }
});
