'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('../src/i18n');
const packs=require('../src/catalog');
const {evaluate,parseNumber}=require('../src/engine');
const demo=require('../examples/sample.json');
const {localBrief,requestBody}=require('../cli/brief');
const result=evaluate(demo);
const names=Object.keys(packs);

test('each language contains the complete interface and preserves every replacement field',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
  for (const match of source.matchAll(/\bt\('[^']*','([^']*)'\)/g))
    assert.ok(packs.en.includes(match[1].trim()),match[1]);
  for(const tag of names){
    const terms=packs[tag];
    assert.equal(terms.length,300);
    assert.equal(I.canonical(tag),tag);
    assert.ok(terms.every((s,i)=>I.marks(s)===I.marks(packs.en[i])));
    if(tag!=='en')assert.ok(terms.filter((x,i)=>x===packs.en[i]).length<40,tag);
  }
});

test('language variants select a suitable script and maintain the correct reading direction',()=>{
  for (const [input,out] of [['zh-TW','zh-Hant'],['zh-CN','zh-Hans'],['en-GB','en'],['ar-SA','ar'],['pt-BR','pt'],['fa-IR','fa'],['unknown',null]])
    assert.equal(I.match(input,packs),out);
  for (const tag of ['ar','fa','he','ur','ckb','ps','az-Arab'])assert.equal(I.direction(tag),'rtl',tag);
  for (const tag of ['en','az','de','zh-Hant','hi','ja'])assert.equal(I.direction(tag),'ltr',tag);
});

test('preserve native and grouped currency input in every bundled language',()=>{
  for(const tag of names){
    const loc=I.create(tag,packs);
    for(const value of [0,0.01,12.5,1234.50,129300,12345678.91,999999999999.99]){
      for(const style of ['display','plain']){
        const text=loc[style](value);
        assert.equal(parseNumber(loc.canonicalNumber(text)),value,tag+' '+style+' '+text);
      }
    }
  }
  const de=I.create('de',packs);
  assert.equal(parseNumber(de.canonicalNumber('12,50')),12.5);
  assert.equal(parseNumber(de.canonicalNumber('1.234,56')),1234.56);
  assert.ok(Number.isNaN(parseNumber(de.canonicalNumber('12,500'))));
  assert.equal(parseNumber(I.create('ar',packs).canonicalNumber('١٬٢٣٤٫٥٠')),1234.5);
});

test('dynamic findings, CLI reports and question-language instructions work for every catalog',()=>{
  const edge=structuredClone(demo);
  edge.minWarranty=50;
  edge.budget=125000;
  edge.bids.push({...edge.bids[0], name:'Mixed',prices:['',5,0,21],compliant:'pending'});
  const details=evaluate(edge).results.flatMap(r=>r.issues);
  for (const tag of names) {
    const loc=I.create(tag,packs);
    for(const i of details){
      assert.doesNotMatch(loc.issue(i),/undefined|NaN|\{\d+\}/);
      if(i.code==='price_outlier')assert.ok(loc.issue(i).includes(edge.items[i.itemIndex].name));
    }
    const brief=localBrief({result,currency:'SAR'},tag);
    assert.ok(brief.includes('SAR'));
    assert.doesNotMatch(brief,/undefined|\{\d+\}/);
    const body=requestBody(result,tag,'mock');
    assert.ok(body.instructions.includes(I.label(tag,'en')));
    assert.equal(JSON.parse(body.input).eligible,3);
  }
});

test('incomplete or unsafe language packs are rejected',()=>{
  assert.throws(()=>I.validate(packs.en.slice(1),packs.en));
  for(const cell of ['<b>text</b>', '', 'a\nb', '\u202e', '&lt;']) {
    const bad=[...packs.en];bad[3]=cell;assert.throws(()=>I.validate(bad,packs.en));
  }
  const wrong=[...packs.en];wrong[180]='No placeholders';
  assert.throws(()=>I.validate(wrong,packs.en));
  for (const tag of ['<a>','../test','constructor','a','__proto__','en_US'])
    assert.throws(()=>I.canonical(tag));
});
