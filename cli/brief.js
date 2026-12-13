#!/usr/bin/env node
'use strict';
// A local review brief with opt-in, aggregate-only AI questions. No third-party packages.
const fs = require('node:fs');
const I = require('../src/i18n.js');
const catalog = require('../src/catalog.js');
const { evaluate } = require('../src/engine.js');

const CODES = new Set([
  'missing_name', 'duplicate_name', 'invalid_days', 'invalid_warranty', 'pending',
  'invalid_extra', 'extra_prices', 'invalid_price', 'line_limit', 'total_limit',
  'invalid_declared', 'total_mismatch', 'late_delivery', 'short_warranty',
  'noncompliant', 'over_budget', 'price_outlier'
]);
const USAGE = 'node cli/brief.js FILE.json|FILE.csv [--lang CODE] [--preview-upload | --ai --allow-upload]';
const HELP = USAGE + '\n--lang ' + Object.keys(catalog).join(', ') + '\n\nالتقرير محلي افتراضيًا. يعرض خيار المعاينة الأعداد المجمعة دون إرسالها.\n' +
  'The default report is offline. Preview the counts before you authorize an API call.\n' +
  'AI requires OPENAI_API_KEY and OPENAI_MODEL. Read docs/AI.md before use.';

class BriefError extends Error {}

function options(args) {
  let lang = 'ar', file;
  const flags = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('-') && !file) file = arg;
    else if (['--lang', '--preview-upload', '--ai', '--allow-upload'].includes(arg) && !flags.has(arg)) {
      flags.add(arg);
      if (arg === '--lang') lang = args[++i];
    } else throw new BriefError(USAGE);
  }
  const ai = flags.has('--ai'), preview = flags.has('--preview-upload');
  lang = I.match(lang,catalog);
  if (!/\.(csv|json)$/i.test(file || '') || !lang || (preview && ai)) {
    throw new BriefError(USAGE);
  }
  if (ai !== flags.has('--allow-upload')) {
    throw new BriefError(lang === 'ar'
      ? 'يتطلب إرسال الأعداد المجمعة الخيارين --ai و --allow-upload معًا.'
      : 'Sending aggregate counts requires both --ai and --allow-upload.');
  }
  return { lang, file, ai, preview };
}

function readReport(file, lang) {
  const ar = lang === 'ar';
  let raw;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 10 * 1024 * 1024) throw new Error();
    raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    throw new BriefError(ar ? 'تعذّرت قراءة الملف. الحد الأقصى 10 ميغابايت.' :
      'Cannot read input. Use a regular file up to 10 MiB.');
  }
  try {
    const project = /\.csv$/i.test(file) ? require('../src/csv.js').parse(raw) : JSON.parse(raw);
    return { result: evaluate(project), currency: project.currency };
  } catch (error) {
    const message = I.create(lang,catalog).problem(error);
    throw new BriefError(clean(message));
  }
}

// Deliberately construct a new object. Never send prices, labels, issue messages or source data.
function aggregate({ results, best }) {
  const issues = {};
  for (const row of results) {
    for (const { code } of row.issues) {
      if (CODES.has(code)) issues[code] = (issues[code] || 0) + 1;
    }
  }
  const count = status => results.filter(r => r.status === status).length;
  return {
    bids: results.length, eligible: count('eligible'), review: count('review'), failed: count('failed'),
    lowestPriceTieSize: best.length > 1 ? best.length : 0, issueOccurrences: issues
  };
}

function clean(value) {
  // Keep user text on one line, without terminal escape or direction overrides.
  return String(value).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, 400);
}

function localBrief({ result, currency }, lang) {
  const local = I.create(lang, catalog);
  const {m,display} = local;
  if(lang !== 'ar' && lang !== 'en'){
    const facts=aggregate(result);
    const names={eligible:m(2),review:m(3),failed:m(4)};
    const lines=['OpenTender AI | '+m(230),m(35)+'  '+display(facts.eligible)+' / '+display(facts.bids),''];
    const rows=[...result.results].sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity));
    for(const row of rows) {
      lines.push([m(231)+' '+display(row.index+1), names[row.status], ...(row.rank?[m(165)+' '+display(row.rank)]:[]),
        display(row.total)+' '+currency].join(' | '));
      for(const issue of row.issues) {
        const note=m(issue.level==='info'?232:issue.level==='fail'?233:3);
        lines.push('  • ['+note+'] '+clean(local.issue(issue)));
      }
    }
    lines.push('',m(234));
    if(!facts.bids) lines.push(m(62));
    else {
      if(!facts.eligible) lines.push(m(77));
      if(facts.lowestPriceTieSize) lines.push(m(235),m(82));
      if(facts.issueOccurrences.price_outlier) lines.push(m(236));
      lines.push(m(237));
    }
    lines.push(m(238));
    return lines.join('\n');
  }
  const t = (ar, en) => lang === 'ar' ? ar : en;
  const labels = {
    eligible: t('مؤهل', 'Eligible'), review: t('للمراجعة', 'Review'), failed: t('غير مستوفٍ', 'Failed')
  };
  const facts = aggregate(result);
  const lines = [
    t('OpenTender AI | مراجعة محلية', 'OpenTender AI | Local review'),
    t('العروض المؤهلة', 'Eligible bids') + '  ' + facts.eligible + ' / ' + facts.bids,
    t('أرقام العروض تتبع ترتيب الإدخال. الترتيب بالسعر للمؤهلين فقط.',
      'Bid numbers follow input order. Only eligible bids receive price ranks.'), ''
  ];
  const sorted = result.results.slice().sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  for (const row of sorted) {
    const mark = row.rank ? ' | ' + t('الترتيب', 'Rank') + ' ' + row.rank : '';
    const value = row.total == null ? t('غير محسوب', 'Unavailable') : row.total.toFixed(2) + ' ' + currency;
    lines.push(t('العرض', 'Bid') + ' ' + (row.index + 1) + ' | ' + labels[row.status] + mark + ' | ' + value);
    for (const issue of row.issues) {
      const note = issue.level === 'info' ? t('تنبيه فقط', 'Advisory')
        : issue.level === 'fail' ? t('شرط غير مستوفى', 'Failed check') : t('يلزم التحقق', 'Review');
      lines.push('  • [' + note + '] ' + clean(issue[lang]));
    }
  }
  lines.push('', t('نقاط التحقق البشري', 'Human review checks'));
  if (!facts.bids) lines.push(t('أضف العروض قبل المقارنة.', 'Add bids before comparing.'));
  else {
    if (!facts.eligible) lines.push(t('لا يوجد عرض مؤهل حاليًا. راجع أسباب كل حالة.',
      'No bid currently qualifies. Review each reason.'));
    if (facts.lowestPriceTieSize) lines.push(t('تساوت أقل الأسعار المؤهلة. راجع قاعدة فض التعادل المعتمدة.',
      'Lowest eligible totals are tied. Check the approved tie procedure.'));
    if (facts.issueOccurrences.price_outlier) lines.push(t(
      'تحقق من وحدة القياس ونطاق التوريد للبنود ذات الفروق الكبيرة.',
      'Check units and scope for unusually priced items.'));
    lines.push(t('طابق الكميات والرسوم والضمان ومدد التوريد مع المستندات الأصلية.',
      'Match quantities, charges, warranty and delivery terms to the original documents.'));
  }
  lines.push(t('تتخذ اللجنة قرار الترسية بعد التحقق.', 'The committee retains the award decision.'));
  return lines.join('\n');
}

function requestBody(result, lang, model) {
  return {
    model, store: false, max_output_tokens: 1600,
    instructions: [
      'Write two to four short procurement evidence questions in ' + I.label(lang,'en') + '.',
      'Use only the supplied aggregate counts and issue codes. Prioritize the checks that address observed issues.',
      'Each question must stand alone on one line, at most 200 characters, using a question mark appropriate to the language if customary.',
      'Do not identify bidders, quote counts, invent facts, apply law, change eligibility, rank, select or recommend an award.'
    ].join(' '),
    input: JSON.stringify(aggregate(result)),
    text: { format: {
      type: 'json_schema', name: 'evidence_questions', strict: true,
      schema: {
        type: 'object', additionalProperties: false, required: ['questions'],
        properties: { questions: { type: 'array', items: { type: 'string' } } }
      }
    } }
  };
}

async function aiQuestions(result, lang, env, fetchFn) {
  const ar = lang === 'ar';
  const key = env.OPENAI_API_KEY?.trim(), model = env.OPENAI_MODEL?.trim();
  if (!key || !model) throw new BriefError(ar ? 'اضبط OPENAI_API_KEY و OPENAI_MODEL أولًا.' :
    'Set OPENAI_API_KEY and OPENAI_MODEL first.');
  try {
    const response = await fetchFn('https://api.openai.com/v1/responses', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody(result, lang, model))
    });
    if (!response.ok) throw new BriefError('OpenAI HTTP ' + response.status + (ar
      ? ' — راجع صلاحية المفتاح والنموذج وحدود الاستخدام.' : ' — Check the key, model access and usage limits.'));
    const data = await response.json();
    if (data.status !== 'completed') throw new Error();
    const parts = data.output.filter(part => part.type === 'message').flatMap(m => m.content);
    if (parts.some(part => part.type === 'refusal')) throw new Error();
    const text = parts.filter(part => part.type === 'output_text').map(part => part.text).join('');
    const { questions } = JSON.parse(text);
    if (!Array.isArray(questions) || questions.length < 2 || questions.length > 4 ||
        questions.some(q => typeof q !== 'string' || q.length > 200 || q !== clean(q) ||
          ((ar || lang === 'en') ? !/^[^?؟]+[?؟]$/u.test(q) : (!q || /[<>]/.test(q))) || q.includes(key))) throw new Error();
    return questions;
  } catch (e) {
    if (e instanceof BriefError) throw e;
    throw new BriefError(ar ? 'تعذّر الحصول على أسئلة صالحة خلال المهلة. يبقى التقرير المحلي متاحًا.' :
      'No valid AI questions received within the timeout. The local report remains available.');
  }
}

async function main(args, { env = process.env, fetchFn = globalThis.fetch, print = console.log } = {}) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) return print(HELP);
  const { file, lang, preview, ai } = options(args);
  const report = readReport(file, lang);
  if (preview) return print(JSON.stringify(aggregate(report.result), null, 2));
  print(localBrief(report, lang));
  if (!ai || !report.result.results.length) return;
  const questions = await aiQuestions(report.result, lang, env, fetchFn);
  print('\n' + (lang === 'ar' ? 'أسئلة مقترحة بالذكاء الاصطناعي للمراجعة البشرية' :
    lang === 'en' ? 'AI draft questions for human review' : catalog[lang][239]) + '\n' + questions.map(q => '  • ' + q).join('\n'));
}

module.exports = { main, aggregate, localBrief, requestBody };
if (require.main === module) {
  main(process.argv.slice(2)).catch(e => {
    console.error(e instanceof BriefError ? e.message : 'تعذر إكمال المراجعة. Review failed.');
    process.exitCode = 1;
  });
}
