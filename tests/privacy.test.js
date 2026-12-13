'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {numbers,append,remove,project,pad}=require('../src/privacy');
const {evaluate}=require('../src/engine');
const {create}=require('../src/i18n');
const catalog=require('../src/catalog');
const demo=require('../examples/sample.json');
const en=create('en',catalog);
function numericResults(p){
  const {results,best,median}=evaluate(p);
  return {best,median,results:results.map(({total,rank,status,lines,issues})=>({
    total,rank,status,lines,flags:issues.map(i=>[i.code,i.itemIndex,i.level])
  }))};
}
test('company numbers survive deletion and backup without reusing a deleted number',()=>{
  const original=numbers(4);
  const cut=remove(original,1);
  assert.deepEqual(cut.ids,[1,3,4]);
  const restored=numbers(3,JSON.parse(JSON.stringify(cut)));
  assert.deepEqual(append(restored).ids,[1,3,4,5]);
  assert.deepEqual(append(remove(original,3)).ids,[1,2,3,5]);
  assert.deepEqual(original.ids,[1,2,3,4]);
  assert.equal(pad(1),'001');assert.equal(pad(100),'100');
});
test('untrusted identity metadata can never override the aliases with arbitrary strings',()=>{
  for(const ids of [[3,2],['confidential',3],[1,1],[0,2],[1.1,9],[1,2000000000],[],[null,3]]){
    assert.deepEqual(numbers(2,{ids,next:'Confidential'}),{ids:[1,2],next:3});
  }
  const good=numbers(2,{ids:[4,9],next:1,private:'Secret'});
  assert.deepEqual(good,{ids:[4,9],next:10});
});
test('every bundled language has distinct company aliases with identical calculations and ranking',()=>{
  const before=JSON.stringify(demo);
  const expected=numericResults(demo);
  const ids=numbers(demo.bids.length);
  for(const [tag,strings] of Object.entries(catalog)){
    const out=project(demo,ids,create(tag,catalog));
    assert.equal(out.bids[2].name,strings[273]+' 003');
    assert.equal(new Set(out.bids.map(b=>b.name)).size,5);
    assert.deepEqual(numericResults(out),expected,tag);
    assert.equal(out.ref,'');
    assert.deepEqual(out.items,demo.items);
    for(const b of demo.bids)assert.ok(!JSON.stringify(out).includes(b.name));
  }
  assert.equal(JSON.stringify(demo),before);
});
test('free text in invalid fields is removed without clearing the underlying review flags',()=>{
 const p=structuredClone(demo);
 const secret='PRIVATE42';
 p.items[0].name='لشركة الـنُّور للـتوريد';
 p.items[1].name='Item 001';
 p.items[2].name='Case for Ed-Ge  CÓ';
 p.bids[0].name='النور للتوريد';
 p.bids[1].name='Edge Co';
 p.bids[0].prices[0]=secret;
 p.bids[1].extra=secret;
 p.bids[2].declared=secret;
 p.bids[3].warranty=secret;
 p.bids[4].days=secret;
 p.bids[0].notes=p.title=p.ref=p.attachments=secret;
 p.bids[0].contact=secret;
 const out=project(p,numbers(5),en);
 assert.doesNotMatch(JSON.stringify(out),/PRIVATE42|توريد|Ed-Ge|Edge Co/);
 assert.equal(out.items[3].name,p.items[3].name);
 assert.equal(new Set(out.items.map(i=>i.name)).size,4);
 assert.deepEqual(numericResults(out),numericResults(p));
});
