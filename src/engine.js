/* Deterministic bid comparison, shared by the offline UI and Node.js.
 * Price arithmetic and ranking use integer cents. Reported values use major units.
 */
(function (root) {
  'use strict';

  // Keep sums, differences and the cross-products used for outliers exact.
  const MAX_CENTS = 99_999_999_999_999;
  const MAX_COUNT = 100;

  function blank(v) {
    return v == null || (typeof v === 'string' && !v.trim());
  }

  // Keep a single interpretation for every accepted value. A comma always
  // groups thousands. A decimal separator must be followed by one or two digits.
  function cents(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return NaN;
    const raw = String(value).trim();
    if (!raw || raw.length > 64) return NaN;
    const text = raw.replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
      .replace(/٫/g, '.').replace(/٬/g, ',').replace(/^\./, '0.');
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return NaN;
    const [whole, fraction = ''] = text.replace(/,/g, '').split('.');
    const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return amount <= MAX_CENTS ? amount : NaN;
  }

  function parseNumber(value) {
    return cents(value) / 100;
  }

  function integer(value) {
    const n = parseNumber(value);
    return Number.isInteger(n) ? n : NaN;
  }

  function key(value) {
    if (typeof value !== 'string') return '';
    // Copying from spreadsheets and RTL documents often inserts invisible
    // separators and direction marks. Compare without those marks, keeping
    // the entered text intact for display, reports and backup files.
    const visible = value.replace(/\p{Default_Ignorable_Code_Point}/gu, '')
      .normalize('NFKC').replace(/\s+/g, ' ').replace(/\p{Cc}/gu, '').trim();
    return visible.toLowerCase();
  }

  function isRecord(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function check(condition, en, ar) {
    if (!condition) throw Object.assign(new Error(en), { en, ar });
  }

  function validate(p) {
    check(isRecord(p) && key(p.title), 'Enter a tender title.', 'أدخل اسم المنافسة.');
    check(p.ref == null || typeof p.ref === 'string', 'Use text for the reference.', 'أدخل رقم المنافسة كنص.');
    check(['SAR', 'USD', 'EUR', 'AED'].includes(p.currency),
      'Choose a supported currency.', 'اختر عملة مدعومة.');
    const maxDays = integer(p.maxDays);
    const minWarranty = integer(p.minWarranty);
    const budget = blank(p.budget) ? 0 : cents(p.budget);
    check(Number.isFinite(maxDays), 'Use a nonnegative whole number for the delivery limit.',
      'أدخل الحد الأقصى لمدة التوريد بالأيام كعدد صحيح لا يقل عن صفر.');
    check(Number.isFinite(minWarranty), 'Use a nonnegative whole number for the minimum warranty.',
      'أدخل الحد الأدنى للضمان بالأشهر كعدد صحيح لا يقل عن صفر.');
    check(Number.isFinite(budget), 'Enter a valid budget with up to two decimal places.',
      'أدخل ميزانية صالحة بمنزلتين عشريتين كحد أقصى.');
    check(Array.isArray(p.items) && p.items.length >= 1 && p.items.length <= MAX_COUNT,
      'Use between 1 and 100 items.', 'يجب أن يتراوح عدد البنود بين 1 و100.');
    check(Array.isArray(p.bids) && p.bids.length <= MAX_COUNT,
      'Supply a list of at most 100 bids.', 'أدخل قائمة تضم 100 عرض كحد أقصى.');
    const names = new Set();
    const items = Array.from(p.items, (item, i) => {
      const n = i + 1;
      const name = isRecord(item) && key(item.name);
      check(name, `Enter a name for item ${n}.`, `أدخل اسم البند رقم ${n}.`);
      check(!names.has(name), `Item ${n} has a duplicate name.`, `اسم البند رقم ${n} مكرر.`);
      names.add(name);
      const qty = integer(item.qty);
      check(qty > 0, `Enter a positive whole quantity for item ${n}.`,
        `أدخل كمية صحيحة أكبر من صفر للبند رقم ${n}.`);
      return { name: item.name.trim(), qty };
    });
    return { maxDays, minWarranty, budget, items };
  }

  // Twice the median in cents, including when the median falls on half a cent.
  function doubleMedian(values) {
    if (!values.length) return null;
    const sorted = values.slice().sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)];
  }

  function evaluate(p) {
    const { maxDays, minWarranty, budget, items } = validate(p);
    const bids = Array.from(p.bids, v => isRecord(v) ? v : {});
    const counts = new Map();
    const prices = bids.map(b => {
      const name = key(b.name);
      counts.set(name, (counts.get(name) || 0) + 1);
      return items.map((_, i) => Array.isArray(b.prices) ? cents(b.prices[i]) : NaN);
    });
    const medians = items.map((_, i) => {
      const valid = prices.map(row => row[i]).filter(c => c > 0);
      return valid.length >= 3 ? doubleMedian(valid) : null;
    });
    const totals = [];
    const results = bids.map((b, index) => {
      const issues = [];
      function add(code, level, en, ar, itemIndex, args, high) {
        const issue = { code, level, en, ar };
        if (itemIndex !== undefined) issue.itemIndex = itemIndex;
        if (args) issue.args = args;
        if (high != null) issue.high = high;
        issues.push(issue);
      }
      const name = key(b.name);
      if (!name) add('missing_name', 'review', 'Enter the supplier name.', 'أدخل اسم المورد.');
      else if (counts.get(name) > 1) add('duplicate_name', 'review',
        'Supplier name appears more than once.', 'اسم المورد مكرر في أكثر من عرض.');

      const days = integer(b.days), warranty = integer(b.warranty);
      if (!Number.isFinite(days)) add('invalid_days', 'review',
        'Check the delivery period in whole days.', 'تحقق من مدة التوريد بالأيام الكاملة.');
      else if (days > maxDays) add('late_delivery', 'fail',
        `Delivery takes ${days} days, above the ${maxDays}-day limit.`,
        `مدة التوريد ${days} يومًا وتتجاوز الحد الأقصى البالغ ${maxDays} يومًا.`, undefined, [days,maxDays]);
      if (!Number.isFinite(warranty)) add('invalid_warranty', 'review',
        'Check the warranty in whole months.', 'تحقق من مدة الضمان بالأشهر الكاملة.');
      else if (warranty < minWarranty) add('short_warranty', 'fail',
        `Warranty is ${warranty} months, below the minimum of ${minWarranty}.`,
        `الضمان ${warranty} شهرًا وأقل من الحد الأدنى البالغ ${minWarranty} شهرًا.`, undefined, [warranty,minWarranty]);
      if (b.compliant === 'no') add('noncompliant', 'fail',
        'Marked as noncompliant with the specifications.', 'العرض مسجّل على أنه غير مطابق للمواصفات.');
      else if (b.compliant !== 'yes') add('pending', 'review',
        'Confirm compliance with the specifications.', 'يلزم تأكيد مطابقة المواصفات.');

      let sum = blank(b.extra) ? 0 : cents(b.extra);
      if (!Number.isFinite(sum)) add('invalid_extra', 'review',
        'Check additional charges.', 'تحقق من الرسوم الإضافية.');
      if (Array.isArray(b.prices) && b.prices.length > items.length) {
        add('extra_prices', 'review', 'Found prices with no matching item.', 'توجد أسعار زائدة لا يقابلها بند.');
        sum = NaN;
      }
      const lines = items.map(({ name, qty }, i) => {
        const price = prices[index][i], median = medians[i];
        if (!(price > 0)) {
          add('invalid_price', 'review',
            `Enter a valid positive unit price for “${name}”.`, `أدخل سعر وحدة صالحًا أكبر من صفر لبند «${name}».`, i, [name]);
          sum = NaN;
          return null;
        }
        // |price - M| / M >= 1/4. M is represented by twice its value.
        if (median !== null && 4 * Math.abs(2 * price - median) >= median) {
          const high = 2 * price > median;
          const base = (median / 200).toFixed(median % 2 ? 3 : 2);
          add('price_outlier', 'info',
            `“${name}” unit price is at least 25% ${high ? 'above' : 'below'} the median (${base}).`,
            `سعر وحدة «${name}» ${high ? 'أعلى' : 'أقل'} من الوسيط (${base}) بفارق 25٪ على الأقل.`, i, [name,Number(base)], high);
        }
        const line = qty * price;
        if (line > MAX_CENTS) {
          add('line_limit', 'review', `“${name}” line total exceeds the supported range.`,
            `إجمالي بند «${name}» يتجاوز الحد المدعوم.`, i, [name]);
          sum = NaN;
          return null;
        }
        sum += line;
        return line / 100;
      });
      if (sum > MAX_CENTS) {
        add('total_limit', 'review', 'Bid total exceeds the supported range.', 'إجمالي العرض يتجاوز الحد المدعوم.');
        sum = NaN;
      }
      const validTotal = Number.isFinite(sum);
      if (budget && validTotal && sum > budget) add('over_budget', 'fail',
        `Exceeds budget by ${((sum - budget) / 100).toFixed(2)}.`,
        `يتجاوز الميزانية بمقدار ${((sum - budget) / 100).toFixed(2)}.`, undefined, [(sum-budget)/100]);
      if (!blank(b.declared)) {
        const declared = cents(b.declared);
        if (!Number.isFinite(declared)) add('invalid_declared', 'review',
          'Check the stated bid total.', 'تحقق من الإجمالي المعلن للعرض.');
        else if (validTotal && declared !== sum) {
          const delta = (Math.abs(declared - sum) / 100).toFixed(2);
          add('total_mismatch', 'review', `Stated and calculated totals differ by ${delta}.`,
            `الفرق بين الإجمالي المعلن والمحسوب هو ${delta}.`, undefined, [Number(delta)]);
        }
      }
      const status = issues.some(i => i.level === 'fail') ? 'failed'
        : issues.some(i => i.level === 'review') ? 'review' : 'eligible';
      totals.push(validTotal ? sum : null);
      return { index, total: validTotal ? sum / 100 : null, status, issues, lines, rank: null };
    });
    // Competition ranks: tied bids share a rank, e.g. 1, 1, 3.
    const ranked = results.filter(b => b.status === 'eligible')
      .sort((a, b) => totals[a.index] - totals[b.index]);
    const best = [];
    ranked.forEach((b, i) => {
      const previous = ranked[i - 1];
      b.rank = i && totals[b.index] === totals[previous.index] ? previous.rank : i + 1;
      if (b.rank === 1) best.push(b.index);
    });
    const median = doubleMedian(totals.filter(m => m !== null));
    return { results, best, median: median === null ? null : median / 200, eligibleCount: ranked.length };
  }

  const engine = Object.freeze({ evaluate, parseNumber });
  root.TenderEngine = engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
})(globalThis);
