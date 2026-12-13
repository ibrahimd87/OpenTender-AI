'use strict';
// Exercise the actual generated script with a minimal DOM adapter. No browser or network needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const path = name => join(__dirname, '..', name);
const html = readFileSync(path('index.html'), 'utf8');
const code = html.match(/<script>([\s\S]+?)<\/script>/)[1];

function boot(overrides = {}) {
  const callbacks = {};
  const nodes = {};
  function node(id) {
    return nodes[id] ??= {
      innerHTML: '', open: false, classList: {add() {}, remove() {}},
      showModal() { this.open = true; }, close() { this.open = false; },
      addEventListener(key, fn) { callbacks[id + key] = fn; },
      scrollIntoView() {}
    };
  }
  const document = {
    documentElement: {}, querySelector: node,
    addEventListener(key, fn) { callbacks[key] = fn; }
  };
  const context = vm.createContext({
    document, window: {addEventListener() {}, scrollTo() {}},
    TextDecoder, setTimeout() {}, clearTimeout() {}, ...overrides
  });
  vm.runInContext(code, context, {timeout: 3000});
  return {
    node, document,
    act(action) { callbacks.click({target: { closest: () => ({dataset: { action }}) }}); },
    async load(name, raw) {
      this.act('import');
      const file = {name, size: Buffer.byteLength(raw), arrayBuffer: async () => Buffer.from(raw)};
      await callbacks['#pickerchange']({target: {files: [file]}});
    }
  };
}

test('the standalone download includes the complete license notice', () => {
  const license = readFileSync(path('LICENSE'), 'utf8').trim();
  assert.ok(html.includes(license));
});

test('the shipped page has a local-only security policy and renders the initial comparison', () => {
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /<(script|link|img)\b[^>]*\b(src|href)\s*=/i);
  assert.doesNotMatch(html, /OPENAI_API_KEY|api\.openai\.com/);
  const ui = boot();
  assert.equal(ui.document.documentElement.dir, 'rtl');
  assert.match(ui.node('#app').innerHTML, /129,300/);
  ui.act('setLang:en');
  assert.equal(ui.document.documentElement.dir, 'ltr');
  assert.match(ui.node('#app').innerHTML, /Horizon Tech/);
  ui.act('nav:matrix');
  assert.match(ui.node('#app').innerHTML, /Network printer/);
  ui.act('nav:report');
  assert.match(ui.node('#app').innerHTML, /42 days/);
  assert.match(ui.node('#app').innerHTML, /1000\.00/);
});

test('import preview, price recalculation and undo use the same generated file', async () => {
  const ui = boot();
  const sample = JSON.parse(readFileSync(path('examples/sample.json'), 'utf8'));
  sample.bids[2].days = '٢٨';
  await ui.load('change.json', JSON.stringify(sample));
  assert.match(ui.node('#modal').innerHTML, /اعتماد الاستيراد/);
  assert.match(ui.node('#app').innerHTML, /class="total">[^<]*<bdi[^>]+>129,300/);
  ui.act('load');
  assert.match(ui.node('#app').innerHTML, /class="total">[^<]*<bdi[^>]+>124,800/);
  ui.act('undo');
  assert.match(ui.node('#app').innerHTML, /class="total">[^<]*<bdi[^>]+>129,300/);
  await ui.load('example.csv', readFileSync(path('examples/sample.csv'), 'utf8'));
  assert.match(ui.node('#modal').innerHTML, /اعتماد الاستيراد/);
  ui.act('load');
  assert.match(ui.node('#app').innerHTML, /class="total">[^<]*<bdi[^>]+>129,300/);
});

test('supplier and item markup is escaped in details, matrix, report and forms', async () => {
  const ui = boot();
  const sample = JSON.parse(readFileSync(path('examples/sample.json'), 'utf8'));
  sample.title = sample.items[0].name = sample.bids[0].name = '<strong data-example="a">demo</strong>';
  await ui.load('escaped.json', JSON.stringify(sample));
  ui.act('load');
  for (const action of ['nav:home', 'nav:matrix', 'nav:report', 'detail:0', 'bid:0', 'edit']) {
    ui.act(action);
    const out = ui.node(ui.node('#modal').open ? '#modal' : '#app').innerHTML;
    assert.doesNotMatch(out, /<strong data-example/);
    assert.match(out, /&lt;strong data-example/);
    ui.act('close');
  }
});

test('invalid CSV leaves the active comparison intact and shows an actionable error', async () => {
  const ui = boot();
  const original = ui.node('#app').innerHTML;
  await ui.load('wrong.csv', 'a,b,c\n1,2,3');
  assert.match(ui.node('.error').textContent, /أعمدة/);
  assert.equal(ui.node('#app').innerHTML, original);
});

test('the bundled UI renders each language, including item details, report and edit forms',()=>{
  const catalog=require('../src/catalog.js'), I=require('../src/i18n');
  const ui=boot();
  for(const tag of Object.keys(catalog)){
    const strings=catalog[tag];
    ui.act('setLang:'+tag);
    assert.equal(ui.document.documentElement.lang,tag);
    assert.equal(ui.document.documentElement.dir,I.direction(tag));
    for(const [action,expected] of [['nav:home',29],['nav:matrix',69],['nav:report',85],['detail:2',64],['bid:1',123],['edit',109],['files',144],['help',140],['import',152]]){
      ui.act(action);
      const node=ui.node(ui.node('#modal').open?'#modal':'#app');
      assert.ok(node.innerHTML.includes(strings[expected]),tag+' '+action+' '+strings[expected]);
      assert.doesNotMatch(node.innerHTML,/undefined|NaN|\{\d+\}/);
      ui.act('close');
    }
  }
});

test('switching language preserves imported customer names and evaluated prices',async()=>{
  const sample = JSON.parse(readFileSync(path('examples/sample.json'), 'utf8'));
  sample.bids[0].name='Inc · شركة ٢';
  const ui=boot();
  await ui.load('offer.json', JSON.stringify(sample));
  ui.act('load');
  for(const tag of ['de','fr','ja','ur','ar']){
    ui.act('setLang:'+tag);
    assert.match(ui.node('#app').innerHTML,/Inc · شركة ٢/);
    assert.match(ui.node('#app').innerHTML,/129[., ]300/);
    assert.match(ui.node('#app').innerHTML,/توريد أجهزة ومعدات مكتبية/);
  }
});


test('a custom JSON pack adds a language without replacing the active tender',async()=>{
  const ui=boot();
  const messages=[...require('../src/catalog.js').en];
  messages[9]='Cymharu cynigion';
  messages[11]='Trosolwg';
  ui.act('otherLanguages');
  const picker=ui.node('#packFile');
  const upload=async tag=>{
    const file={size:50000,text:async()=>JSON.stringify({format:'OpenTender/1',locale:tag,messages})};
    await picker.onchange({target:{files:[file]}});
  };
  await upload('ar');
  assert.equal(ui.document.documentElement.lang,'ar');
  await upload('cy');
  assert.equal(ui.document.documentElement.lang,'cy');
  assert.ok(ui.node('#top').innerHTML.includes('Trosolwg'));
  assert.ok(ui.node('#app').innerHTML.includes('129,300'));
  ui.act('setLang:ar');
  assert.equal(ui.document.documentElement.dir,'rtl');
  assert.match(ui.node('#app').innerHTML,/أفق التقنية/);
});

test('an explicit locale search returns the exact code first',()=>{
  const ui=boot();
  ui.node('#langSearch').value='';
  ui.act('lang');
  const search=ui.node('#langSearch');
  for(const [input,tag] of [['de','de'],['عربي','ar'],['français','fr'],['فارسي','fa'],['中文','zh-Hans']]){
    search.value=input;
    search.oninput();
    const buttons=ui.node('#languageChoices').innerHTML;
    assert.ok(buttons.includes('setLang:'+tag),input);
    if(input==='de') assert.equal(buttons.match(/setLang:([^"]+)/)[1],'de');
  }
});

test('the optional browser translator sees only static UI labels and ignores partial translations', async () => {
  const catalog = require('../src/catalog');
  for (const fail of [false, true]) {
    const calls = [];
    let options, released = false;
    const Translator = {
      async create(o) {
        options = o;
        return {
          async translate(source) {
            calls.push(source);
            if (fail && calls.length === 12) throw Error('Model unavailable');
            return 'Test ' + source;
          },
          destroy() { released = true; }
        };
      }
    };
    const ui = boot({ Translator, AbortController });
    const sample = JSON.parse(readFileSync(path('examples/sample.json'), 'utf8'));
    sample.bids[0].name = 'Test supplier 9471';
    await ui.load('input.json', JSON.stringify(sample));
    ui.act('load');
    ui.node('#otherTag').value = 'cy';
    ui.act('otherLanguages');
    ui.act('localTranslate');
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(released);
    assert.equal(options.sourceLanguage, 'en');
    assert.equal(options.targetLanguage, 'cy');
    assert.deepEqual(calls, fail ? catalog.en.slice(0,12) : catalog.en);
    assert.equal(ui.document.documentElement.lang, fail ? 'ar' : 'cy');
    assert.match(ui.node('#app').innerHTML, /Test supplier 9471/);
    if (fail) assert.equal(ui.node('#modal .error').hidden, false);
  }
});

test('review queue, translated spreadsheet actions and committee gaps are available in the shipped page',()=>{
  const catalog=require('../src/catalog');
  const ui=boot();
  for(const tag of Object.keys(catalog)){
    ui.act('setLang:'+tag);
    ui.act('nav:home');
    const pack=catalog[tag];
    assert.ok(ui.node('#app').innerHTML.includes(pack[258]));
    for(const [action,id] of [['review',250],['grid',241]]){
      ui.act(action);
      assert.ok(ui.node('#modal').innerHTML.includes(pack[id]));
      ui.act('close');
    }
    ui.act('nav:report');
    assert.ok(ui.node('#app').innerHTML.includes(pack[255]));
    assert.ok(ui.node('#app').innerHTML.includes(pack[257]));
  }
});

test('an invalid source price keeps its original value when unrelated German fields change',async()=>{
  const sample=JSON.parse(readFileSync(path('examples/sample.json'),'utf8'));
  const b=sample.bids[0];
  b.prices[0]='1.234';
  b.declared='';
  sample.bids=[b];
  const ui=boot();
  await ui.load('quote.json',JSON.stringify(sample));
  ui.act('load');
  ui.act('setLang:de');ui.act('bid:0');
  assert.match(ui.node('#modal').innerHTML,/id="price0"[^>]*data-unresolved/);
  for(const [key,val] of Object.entries({supplier:b.name,days:'25',warranty:'36',compliant:'yes',
    price0:'1.234',price1:'715',price2:'240',price3:'1450',extra:'400',declared:'',notes:'<i>checked</i>'})){
    Object.assign(ui.node('#'+key),{value:val,defaultValue:val,
      inputMode:['supplier','compliant','notes'].includes(key)?'text':'decimal',
      dataset:key==='price0'?{unresolved:'true'}:{}});
  }
  ui.act('saveBid');ui.act('nav:report');
  assert.ok(ui.node('#app').innerHTML.includes(require('../src/catalog').de[77]));
  assert.match(ui.node('#app').innerHTML,/&lt;i&gt;checked&lt;\/i&gt;/);
  ui.act('bid:0');ui.node('#price0').value='1234,50';ui.act('saveBid');
  assert.match(ui.node('#app').innerHTML,/73\.335/);
});

test('notes, total mismatch and tie handling survive a project backup import',async()=>{
  const ui=boot();
  const p=JSON.parse(readFileSync(path('examples/sample.json'),'utf8'));
  p.bids[0].notes='Price confirmed · Doc 109';
  p.bids[1]={...p.bids[0],name:'Equal quote'};
  await ui.load('backup.json',JSON.stringify(p));
  ui.act('load');ui.act('nav:report');
  const s=ui.node('#app').innerHTML;
  assert.match(s,/Price confirmed · Doc 109/);assert.match(s,/تعادلت العروض/);
  assert.doesNotMatch(s,/سعر العرض المستوفي التالي/);
  assert.match(s,/1000\.00/);
});

