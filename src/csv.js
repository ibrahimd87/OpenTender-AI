// CSV transport for one tender. Economic validation stays in TenderEngine.
(function () {
  'use strict';

  const fields = [
    'title', 'ref', 'currency', 'maxDays', 'minWarranty', 'budget',
    'supplier', 'days', 'warranty', 'compliant', 'declared', 'extra',
    'item', 'qty', 'unitPrice'
  ];
  const arabic = [
    'المنافسة', 'المرجع', 'العملة', 'أقصى مدة للتوريد', 'أدنى مدة للضمان', 'الميزانية',
    'المورد', 'أيام التوريد', 'أشهر الضمان', 'المطابقة', 'الإجمالي المعلن', 'تكاليف إضافية',
    'البند', 'الكمية', 'سعر الوحدة'
  ];
  // Spreadsheet headers and Arabic control words may be vocalized. Never apply
  // these substitutions to supplier names, item names or tender references.
  const token = s => s.normalize('NFC').toLowerCase()
    .replace(/[\u061c\u0640\u064b-\u0652\u200e\u200f]/gu, '')
    .replace(/[أإآ]/gu, 'ا').trim().replace(/\s+/gu, ' ');
  const key = s => token(s).replace(/[ _-]/g, '');
  const aliases = new Map();
  fields.forEach((name, index) => {
    aliases.set(key(name), name);
    aliases.set(key(arabic[index]), name);
  });
  const compliance = new Map([
    ['yes', 'yes'], ['نعم', 'yes'], ['مطابق', 'yes'],
    ['no', 'no'], ['لا', 'no'], ['غير مطابق', 'no'],
    ['pending', 'pending'], ['قيد المراجعة', 'pending'], ['قيد التحقق', 'pending'],
    ['معلق', 'pending'], ['', 'pending']
  ]);

  // Excel may write 30, 30.00 and ٣٠ on different rows for the same limit.
  // Use exactly the calculation engine's grammar. Keep the first spelling,
  // never coerce missing terms to zero or compare text identifiers as numbers.
  const engine = typeof module === 'object' && module.exports ? require('./engine.js') : globalThis.TenderEngine;
  const repeatedNumbers = new Set(['maxDays','minWarranty','budget','qty','days','warranty','declared','extra']);
  function sameValue(field, first, other) {
    if (first === other) return true;
    if (!repeatedNumbers.has(field) || !engine) return false;
    const value = engine.parseNumber(first);
    return Number.isFinite(value) && value === engine.parseNumber(other);
  }

  function fail(line, en, ar) {
    const err = new Error(line ? 'Line ' + line + ' — ' + en : en);
    err.en = err.message;
    err.ar = line ? 'السطر ' + line + ' — ' + ar : ar;
    throw err;
  }

  // Quote fields including embedded delimiters, quotes and physical line breaks.
  // Double an existing leading apostrophe to distinguish it from our safety prefix.
  const dangerous = /^(?:'|[\s\p{Cc}\p{Cf}]*[=+@\-＝＋＠－]|[\s\p{Cc}\p{Cf}]*[\t\r\n])/u;
  function encodeField(value) {
    let s = String(value ?? '');
    if (dangerous.test(s)) s = "'" + s;
    return /[",;\t\n\r]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function decodeField(s) {
    return (s.startsWith("'") && dangerous.test(s.slice(1)) ? s.slice(1) : s).trim();
  }
  function encode(rows) {
    return '\uFEFF' + rows.map(row => row.map(encodeField).join(',')).join('\r\n') + '\r\n';
  }
  function stringify(p) {
    const rows = [fields];
    const common = [p.title, p.ref, p.currency, p.maxDays, p.minWarranty, p.budget];
    if (!p.items.length) fail(0, 'Add at least one item row.', 'أضف صفًا واحدًا على الأقل لأحد البنود.');
    for (const bid of p.bids.length ? p.bids : [null]) {
      // Dropping an unpaired price could turn a review-only bid into an
      // eligible bid after exporting and importing the same data.
      if (bid && (!Array.isArray(bid.prices) || bid.prices.length > p.items.length)) {
        fail(0, 'Check supplier names and price counts.', 'تأكد من أسماء المورّدين وعدد الأسعار.');
      }
      const terms = [bid?.name, bid?.days, bid?.warranty, bid?.compliant, bid?.declared, bid?.extra];
      p.items.forEach((item, index) => {
        rows.push([...common, ...terms, item.name, item.qty, bid?.prices[index]]);
      });
    }
    return encode(rows);
  }

  // Stream completed rows. Count physical lines, even inside quoted fields.
  function readRows(text, delimiter, onRow, firstLine = 1) {
    let row = [], cell = '', quoted = false, closed = false, start = firstLine, line = firstLine;
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i];
      const newline = ch === '\r' || ch === '\n';
      const pair = ch === '\r' && text[i + 1] === '\n';
      if (quoted) {
        if (ch === undefined) fail(start, 'Unclosed quoted field.', 'حقل بين علامتي اقتباس غير مكتمل.');
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else { quoted = false; closed = true; }
        } else {
          cell += ch;
          if (pair) cell += text[++i];
          if (newline) line++;
        }
      } else if (ch === delimiter || newline || ch === undefined) {
        if (row.length >= fields.length) fail(start, 'Too many columns.', 'عدد الأعمدة أكبر من المطلوب.');
        row.push(decodeField(cell));
        cell = '';
        closed = false;
        if (ch !== delimiter) {
          if (row.some(Boolean)) onRow(row, start);
          if (pair) i++;
          row = [];
          start = ++line;
        }
      } else if (closed || (ch === '"' && cell)) {
        fail(line, 'Unexpected character near a quote.', 'حرف غير متوقع بجانب علامة اقتباس.');
      } else if (ch === '"') quoted = true;
      else cell += ch;
    }
  }

  function parse(text) {
    if (typeof text !== 'string' || text.includes('\0') || text.includes('\uFFFD')) {
      fail(0, 'Choose a UTF-8 CSV file.', 'اختر ملف CSV بترميز UTF-8.');
    }
    if (text.length > 8 * 1024 * 1024) fail(0, 'CSV is too large.', 'حجم ملف CSV كبير جدًا.');
    text = text.replace(/^\uFEFF/, '');
    // Some spreadsheet programs prepend a separator declaration. Count it in
    // physical line numbers so the user can find bad cells in the source file.
    const preamble = text.match(/^(?:sep=([,;\t])|"sep=([,;\t])")(?:\r\n?|\n)/i);
    if (preamble) text = text.slice(preamble[0].length);
    const delimiter = preamble?.[1] ?? preamble?.[2] ?? text.match(/[,;\t]/)?.[0] ?? ',';
    const items = new Map(), suppliers = new Map();
    let columns, meta, template, count = 0;
    readRows(text, delimiter, (row, line) => {
      if (!columns) {
        columns = row.map(name => aliases.get(key(name)));
        if (columns.length !== fields.length || columns.includes(undefined) || new Set(columns).size !== fields.length) {
          fail(line, 'Invalid columns. Use the 15 headers from the template once each.',
            'أعمدة غير صحيحة. استخدم عناوين القالب الخمسة عشر مرة واحدة لكل عنوان.');
        }
        return;
      }
      if (++count > 10000) fail(line, 'Limit of 10,000 data rows exceeded.', 'تجاوز الملف ١٠٬٠٠٠ صف من البيانات.');
      if (row.length !== fields.length) fail(line, 'Expected 15 fields.', 'يجب أن يحتوي الصف على ١٥ حقلًا.');
      const r = Object.fromEntries(columns.map((name, i) => [name, row[i]]));
      r.currency = r.currency.toUpperCase();
      if (!['SAR','USD','EUR','AED'].includes(r.currency)) {
        fail(line, 'Use SAR, USD, EUR or AED.', 'اختر العملة SAR أو USD أو EUR أو AED.');
      }
      if (!meta) {
        meta = Object.fromEntries(fields.slice(0, 6).map(k => [k, r[k]]));
        template = !r.supplier;
      }
      for (const k of Object.keys(meta)) {
        if (!sameValue(k, meta[k], r[k])) fail(line, 'Conflicting tender field ' + k + '.', 'تعارض في بيانات المنافسة ضمن حقل «' + arabic[fields.indexOf(k)] + '».');
      }
      if (!r.item) fail(line, 'Missing item name.', 'اسم البند مطلوب.');
      if (template !== !r.supplier || (!r.supplier && (r.days || r.warranty || r.compliant || r.declared || r.extra || r.unitPrice))) {
        fail(line, 'Each bid row must have a supplier.', 'يجب تحديد المورد في كل صف من صفوف العروض.');
      }
      if (items.has(r.item)) {
        if (template) fail(line, 'Duplicate item.', 'بند مكرر.');
        if (!sameValue('qty', items.get(r.item).qty, r.qty)) fail(line, 'Item quantity changed.', 'تعارض في كمية البند.');
      } else {
        if (items.size >= 100) fail(line, 'Maximum 100 items.', 'الحد الأقصى ١٠٠ بند.');
        items.set(r.item, {name: r.item, qty: r.qty});
      }
      if (template) return;

      const compliant = compliance.get(token(r.compliant));
      if (!compliant) fail(line, 'Use yes, no or pending for compliance.', 'اختر نعم أو لا أو قيد المراجعة للمطابقة.');
      const terms = {days: r.days, warranty: r.warranty, compliant, declared: r.declared, extra: r.extra};
      if (!suppliers.has(r.supplier)) {
        if (suppliers.size >= 100) fail(line, 'Maximum 100 suppliers.', 'الحد الأقصى ١٠٠ مورد.');
        suppliers.set(r.supplier, {name: r.supplier, ...terms, prices: new Map()});
      }
      const bid = suppliers.get(r.supplier);
      if (bid.prices.has(r.item)) fail(line, 'Duplicate supplier and item.', 'تكرار المورد والبند في أكثر من صف.');
      for (const k of Object.keys(terms)) {
        if (!sameValue(k, bid[k], terms[k])) fail(line, 'Conflicting supplier field ' + k + '.', 'تعارض في بيانات المورد ضمن حقل «' + arabic[fields.indexOf(k)] + '».');
      }
      bid.prices.set(r.item, r.unitPrice);
    }, preamble ? 2 : 1);

    if (!meta) fail(0, 'Add at least one item row.', 'أضف صفًا واحدًا على الأقل لأحد البنود.');
    const list = [...items.values()];
    const bids = Array.from(suppliers.values(), bid => ({
      ...bid, prices: list.map(item => bid.prices.get(item.name) ?? '')
    }));
    return {...meta, items: list, bids};
  }

  const api = Object.freeze({parse, stringify, encode});
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof globalThis !== 'undefined') globalThis.TenderCSV = api;
})();
