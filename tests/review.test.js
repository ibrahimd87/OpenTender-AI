'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../src/review');
const I=require('../src/i18n');
const catalog=require('../src/catalog');
const {evaluate}=require('../src/engine');
const demo=require('../examples/sample.json');
const {write}=require('../src/workbook');
const {read}=require('../src/excel-read');
const en=I.create('en',catalog),de=I.create('de',catalog),ar=I.create('ar',catalog);
const check=id=>err=>err.label===id;

test('spreadsheet paste accepts local decimals and keeps quantity, unit price and fees distinct',()=>{
  const pasted=R.parse('البند\tالكمية\tالأول\tالثاني\r\nطاولات\t٣\t٩٠٫٥٠\t١٠٠\r\nكراسي\t٦\t٤٠\t٥٠\r\n',ar);
  const tender={...demo,...pasted,minWarranty:18,budget:1000};
  assert.deepEqual(evaluate(tender).results.map(r=>[r.total,r.status,r.rank]),[[511.50,'review',null],[600,'review',null]]);
  for(const b of pasted.bids)Object.assign(b,{days:20,warranty:24,compliant:'yes'});
  const first=pasted.bids[0];
  first.extra=5;first.declared=517;
  const held=evaluate(tender);
  assert.deepEqual(held.best,[1]);assert.equal(R.delta(held.results[0],first),-0.5);
  assert.equal(R.queue(held).length,1);
  first.declared=516.50;
  const fixed=evaluate(tender);
  assert.deepEqual(fixed.best,[0]);assert.equal(R.gap(fixed.results[1],fixed),83.50);
  assert.equal(R.queue(fixed).length,0);
  assert.equal(R.parse('Name\tQty\tA\nItem\t2\t3.175,60',de).bids[0].prices[0],'3175.6');
});

test('spreadsheet rejects shifted cells, ambiguous files, repeated identifiers and invalid or empty prices',()=>{
  const head='Item\tQty\tA\tB\n';
  for(const [s,id] of [['one\t10\t1',244],['one\t1.5\t1\t2',245],['one\t2\t0\t1',245],['one\t1\t\t',264],
   ['one\t10\t1\t2\nOne\u200b\t10\t3\t4',202],['one\t2\t=4/2\t1',245],['one\t1\t0.001\t25',245]]){
    assert.throws(()=>R.parse(head+s,en),check(id));
  }
  assert.throws(()=>R.parse('Item\tQty\tA\ta\u200b\none\t2\t1\t2',en),check(191));
  assert.throws(()=>R.parse([['Item','Qty','A'],['one','1','1,100']],de),check(245));
  assert.deepEqual(R.parse(head+'one\t2\t1\t',en).bids[1].prices,['']);
  assert.throws(()=>R.parse(head+'one\t0\t1\t2',en),err=>err.label===245&&err.params.join(',')==='2,2');
});

test('pasting supplier terms is atomic and cannot set a compliance decision',()=>{
  assert.deepEqual(R.terms('15\t24\t0\t101,2\r\n22\t18\t3,60\t109,20\r\n',de,0,0,2),
    [['15','24','0','101,2'],['22','18','3,6','109,2']]);
  for(const [text,col,row,id] of [['5\t7\t1\t23\tyes',0,0,244],['2.5\n4',1,0,245],
    ['1\n2',2,1,244],['1\t4\n5',2,0,244],['10\t-1',2,0,245]])
    assert.throws(()=>R.terms(text,en,row,col,2),check(id));
});

test('export reconciles all four review sheets with bid and line totals in each language',()=>{
 const p=structuredClone(demo);
 p.bids[0].notes='Ref. LB-421';p.bids[2].notes='Follow-up';
 const a=evaluate(p);
 for(const tag of Object.keys(catalog)){
   const loc=I.create(tag,catalog);
   const book=R.workbook(p,a,loc);
   const [summary,findings,units,lines]=book.sheets;
   assert.equal(book.rtl,loc.dir==='rtl');
   assert.deepEqual(summary.rows.map(row=>row[2]),[1,2,3,null,null]);
   assert.deepEqual(summary.rows.map(row=>row[4]),[0,8200,16000,-4500,12300]);
   assert.deepEqual(summary.highlight,[0]);
   assert.equal(summary.rows[0][12],'Ref. LB-421');
   assert.equal(findings.rows[0][0],p.bids[3].name);
   assert.equal(findings.rows.length,4);
   assert.equal(lines.rows.length,20);
   assert.equal(units.rows[0][2],3100);
   for(const [name,,rank,total,,,,extra] of summary.rows){
     const sum=lines.rows.filter(row=>row[0]===name).reduce((v,r)=>v+r[5],0);
     assert.equal(total,sum+extra);
   }
   assert.ok(write(book).length>5000);
 }
});

test('no eligible bid has no gap and equal lowest bids share highlights',()=>{
 const p=structuredClone(demo);
 for(const b of p.bids)b.compliant='pending';
 const a=evaluate(p);
 assert.equal(R.gap(a.results[0],a),null);
 assert.deepEqual(R.workbook(p,a,en).sheets[0].highlight,[]);
 p.bids[0].compliant='yes';p.bids[1]={...p.bids[0],name:'Tied'};
 const b=evaluate(p);
 assert.deepEqual(R.workbook(p,b,en).sheets[0].highlight,[0,1]);
});

test('price template from the offline writer recovers 10,000 prices with no approvals',async()=>{
 const ids=Array.from({length:100},(_,i)=>i);
 const template=write({rtl:true,sheets:[{name:'الأسعار',headers:['البند','الكمية',...ids.map(i=>'مورّد '+i)],
   rows:ids.map(i=>['اختبار '+i,i+1,...ids.map(j=>100*i+j+1.25)]),money:ids.map(i=>i+2),template:true}]});
 const matrix=await read(template);
 const d=R.parse(matrix,ar);
 assert.equal(d.items.length,100);assert.equal(d.bids.length,100);
 assert.equal(d.bids[99].prices[99],'10000.25');
 const a=evaluate({...demo,...d,budget:0});
 assert.equal(a.eligibleCount,0);
 assert.equal(a.results[99].total,ids.reduce((s,i)=>s+(i+1)*(100*i+100.25),0));
});
