'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto,pbkdf2Sync,createDecipheriv}=require('node:crypto');
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const vault=require('../src/vault');
const privacy=require('../src/privacy');
const i18n=require('../src/i18n');
const catalog=require('../src/catalog');
const sample=require('../examples/sample.json');
const {evaluate}=require('../src/engine');
const loc=i18n.create('ar',catalog);
const phrase='هذا مثال اختبار مؤقت 2026';
const source=structuredClone(sample);
source.bids[1].notes='fixture text withheld';
source.items[0].name+=' · '+source.bids[1].name;
const series=privacy.numbers(5,{ids:[1,3,4,5,8],next:12});
const body={project:source,series};
const view=vault.visible(privacy.project(source,series,loc),series.ids,false,true);

test('password requires a phrase, with Unicode counted by code point',()=>{
  assert.ok(vault.passwordOK(phrase));
  assert.ok(vault.passwordOK('abcdefghijklmno'));
  for(const x of [' '.repeat(20),'ⓐ'.repeat(14),'short','🧾'.repeat(8),'test'.repeat(257)])
    assert.equal(vault.passwordOK(x),false);
});

test('authenticated encryption has fresh salts and nonces, no plain names and full recovery',async()=>{
  const first=await vault.seal(phrase,view,body);
  const second=await vault.seal(phrase,view,body);
  assert.notEqual(first.salt,second.salt);assert.notEqual(first.iv,second.iv);
  assert.notEqual(first.ciphertext,second.ciphertext);
  const json=JSON.stringify(first);
  for(const text of [phrase,source.title,source.ref,source.bids[1].notes,...source.bids.map(b=>b.name)])
    assert.ok(!json.includes(text));
  assert.equal(first.iterations,600000);
  assert.equal(Buffer.from(first.iv,'base64').length,12);
  assert.equal(Buffer.from(first.salt,'base64').length,16);
  assert.deepEqual(await vault.open(phrase,JSON.parse(json)),body);
  // Independent decryption against the Node crypto API.
  const v=first.visible;
  const encoded=[v.ids,v.demo,v.modified,v.currency,v.maxDays,v.minWarranty,v.budget,v.items.map(i=>[i.name,i.qty]),
    v.bids.map(b=>[b.days,b.warranty,b.compliant,b.declared,b.extra,b.prices])];
  const aad=Buffer.from(JSON.stringify([first.format,first.kdf,first.iterations,first.algorithm,first.salt,first.iv,encoded]));
  const key=pbkdf2Sync(phrase.normalize('NFC'),Buffer.from(first.salt,'base64'),600000,32,'sha256');
  const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(first.iv,'base64'));
  const ciphertext=Buffer.from(first.ciphertext,'base64');
  decipher.setAuthTag(ciphertext.subarray(-16));decipher.setAAD(aad);
  const recovered=Buffer.concat([decipher.update(ciphertext.subarray(0,-16)),decipher.final()]);
  assert.deepEqual(JSON.parse(recovered.toString('utf8')),body);
});

test('wrong phrase, price and identity edits, changed ciphertext and metadata do not unlock',async()=>{
 const file=await vault.seal(phrase,view,body);
 await assert.rejects(vault.open('Different passphrase for a test',file));
 for(const change of [
  f=>{f.visible.bids[0].prices[2]+=0.01},
  f=>{f.visible.ids[4]=9},
  f=>{f.visible.items[0].name='changed'},
  f=>{f.ciphertext=(f.ciphertext[0]==='A'?'B':'A')+f.ciphertext.slice(1)},
  f=>{f.salt=Buffer.alloc(16,42).toString('base64')},
  f=>{f.iv=Buffer.alloc(12,42).toString('base64')},
  f=>{f.algorithm='other'},f=>{f.iterations=500000000},f=>{f.format='OpenTender-locked/0'},
  f=>{f.visible.bids[0].notes='untrusted'},f=>{f.visible.bids[0].name='untrusted'},
  f=>{f.visible.items[0].qty='bad'},f=>{f.ciphertext='@!'},f=>{f.key='fake'}
 ]){
  const changed=structuredClone(file);change(changed);
  await assert.rejects(vault.open(phrase,changed));
 }
});
test('same public prices, ranks and identifiers in every language including after reordering keys',async()=>{
 const expected=evaluate(source).results.map(r=>[r.total,r.rank,r.status]);
 const reverse=x=>Array.isArray(x)?x.map(reverse):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).reverse().map(([k,v])=>[k,reverse(v)])):x;
 const file=reverse(await vault.seal(phrase,view,body));
 for(const tag of Object.keys(catalog)){
   const current=i18n.create(tag,catalog);
   const report=vault.presentation(file.visible,current);
   assert.equal(report.bids[4].name,current.m(273)+' 008');
   assert.deepEqual(evaluate(report).results.map(r=>[r.total,r.rank,r.status]),expected);
 }
 assert.deepEqual(await vault.open(phrase,file),body);
});
