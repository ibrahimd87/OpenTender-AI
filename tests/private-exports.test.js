'use strict';
// Exercise the generated page end to end. Downloads and clipboard stay in memory.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {inflateRawSync}=require('node:zlib');

const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const project={
  title:'WarehouseProject884',ref:'PrivateRef942',currency:'SAR',
  maxDays:30,minWarranty:12,budget:10000,
  items:[{name:'Cable for Cedar Works 71',qty:2},{name:'Stand',qty:3}],
  bids:[
    {name:'Cedar Works 71',days:14,warranty:18,compliant:'yes',prices:[400,200],extra:0,declared:1400,notes:'InternalMark750'},
    {name:'الورشة الزرقاء',days:12,warranty:24,compliant:'yes',prices:[300,200],extra:0,declared:1200,notes:'InternalMark721'},
    {name:'Westward 95',days:40,warranty:12,compliant:'yes',prices:[100,200],extra:0,declared:780,notes:'InternalMark782'}
  ]
};
const hidden=[project.title,project.ref,...project.bids.flatMap(b=>[b.name,b.notes])];
const ar=['شركة 001','شركة 002','شركة 003'], en=['Company 001','Company 002','Company 003'];
const text=s=>s.replace(/<[^>]+>/g,'').replace(/[\u061c\u200e\u200f\u2066-\u2069]/g,'').replace(/\s+/g,' ');
function privateOnly(out,where){
  for(const value of hidden){
    assert.ok(!out.includes(value)&&!text(out).includes(value),where+' leaks '+value);
  }
}
function aliases(out,labels,where){
  privateOnly(out,where);
  for(const label of labels) assert.ok(text(out).includes(label),where+' lacks '+label);
}

async function boot(){
  const nodes=new Map(), events=new Map(), downloads=[],urls=new Map();
  let copied='',printed='';
  function element(id){
    if(!nodes.has(id))nodes.set(id,{
      innerHTML:'',textContent:'',value:'',open:false,dataset:{},classList:{add(){},remove(){},toggle(){}},
      addEventListener(k,fn){events.set(id+k,fn)},
      showModal(){this.open=true},close(){this.open=false},focus(){},scrollIntoView(){},remove(){}
    });
    return nodes.get(id);
  }
  function page(){
    return ['#top','#app','#footer','#toast','#modal'].map(id=>{
      const el=element(id);
      return el.innerHTML+' '+el.textContent;
    }).join('\n');
  }
  class DownloadURL extends URL {
    static createObjectURL(blob){const url='blob:local-'+urls.size;urls.set(url,blob);return url}
    static revokeObjectURL(url){urls.delete(url)}
  }
  const document={
    documentElement:{},querySelector:element,querySelectorAll(){return []},
    addEventListener(k,fn){events.set(k,fn)},body:{append(){}},
    createElement(){return {click(){downloads.push({name:this.download,blob:urls.get(this.href)})},remove(){}}}
  };
  const window={addEventListener(){},scrollTo(){},print(){printed=page()}};
  const navigator={clipboard:{async writeText(value){copied=value}}};
  vm.runInNewContext(code,{document,window,navigator,Blob,URL:DownloadURL,TextEncoder,TextDecoder,setTimeout(){},clearTimeout(){}},{timeout:3000});
  const act=action=>events.get('click')({target:{closest:()=>({dataset:{action}})}});
  act('import');
  const raw=Buffer.from(JSON.stringify(project));
  const file={name:'offers.json',size:raw.length,arrayBuffer:async()=>raw};
  await events.get('#pickerchange')({target:{files:[file]}});
  act('load');
  assert.ok(element('#app').innerHTML.includes(project.bids[0].name));
  return {
    act,page,element,clipboard:()=>copied,printout:()=>printed,
    async download(action){
      const count=downloads.length;
      act(action);
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(downloads.length,count+1,action+' should download one file');
      const {name,blob}=downloads[count];
      return {name,bytes:Buffer.from(await blob.arrayBuffer())};
    }
  };
}

// Check all worksheet and metadata entries, including any separate shared-string table.
function workbookXML(data){
  const end=data.lastIndexOf(Buffer.from('504b0506','hex'));
  assert.ok(end>0,'Expected a ZIP download');
  let pos=data.readUInt32LE(end+16), xml='';
  for(let i=0;i<data.readUInt16LE(end+10);i++){
    assert.equal(data.readUInt32LE(pos),0x02014b50);
    const method=data.readUInt16LE(pos+10), size=data.readUInt32LE(pos+20);
    const len=data.readUInt16LE(pos+28),local=data.readUInt32LE(pos+42);
    const offset=local+30+data.readUInt16LE(local+26)+data.readUInt16LE(local+28);
    const packed=data.subarray(offset,offset+size);
    assert.ok(method===0||method===8);
    xml+=data.toString('utf8',pos+46,pos+46+len)+'\n'+(method===8?inflateRawSync(packed):packed).toString('utf8')+'\n';
    pos+=46+len+data.readUInt16LE(pos+30)+data.readUInt16LE(pos+32);
  }
  assert.match(xml,/xl\/worksheets\/sheet1.xml/);
  return xml;
}

test('numbered mode removes sensitive text from the UI, findings, clipboard and printable report',async()=>{
  const ui=await boot();
  ui.act('detail:0');
  assert.match(ui.page(),/InternalMark750/);
  ui.act('close');
  ui.act('hideNames');
  // A previously closed dialog should not leave a supplier name in hidden DOM.
  aliases(ui.page(),ar,'overview');
  for(const action of ['detail:0','detail:2','review','files']){
    ui.act(action);
    privateOnly(ui.page(),action);
    ui.act('close');
  }
  ui.act('nav:matrix');
  aliases(ui.page(),ar,'price comparison');
  ui.act('copyMatrix');
  await new Promise(resolve=>setImmediate(resolve));
  aliases(ui.clipboard(),ar,'clipboard');
  assert.match(ui.clipboard(),/400/);
  ui.act('setLang:en');
  ui.act('nav:report');
  ui.act('print');
  aliases(ui.printout(),en,'print');
  assert.match(ui.printout(),/1,200/);
  assert.match(ui.printout(),/1,400/);
  ui.act('requestNames');
  assert.ok(ui.element('#modal').open);
  privateOnly(ui.page(),'reveal confirmation');
  ui.act('close');
  aliases(ui.page(),en,'cancel reveal');
  ui.act('requestNames');
  ui.act('revealNames');
  for(const value of hidden)assert.ok(ui.element('#app').innerHTML.includes(value),'Missing restored '+value);
});

test('private exports contain only aliases and normal backup keeps original names and notes',async()=>{
  const ui=await boot();
  ui.act('hideNames');
  for(const action of ['csv','exportResults','book','backup']){
    const {name,bytes}=await ui.download(action);
    privateOnly(name,action+' filename');
    const content=action==='book'?workbookXML(bytes):bytes.toString('utf8');
    aliases(content,ar,action);
    if(action==='backup'){
      const data=JSON.parse(content);
      assert.deepEqual(data.bids.map(b=>b.name),ar);
      assert.deepEqual(data.bids.map(b=>b.prices.map(Number)),project.bids.map(b=>b.prices));
    }
  }
  ui.act('setLang:en');
  const {bytes}=await ui.download('exportResults');
  const report=bytes.toString('utf8');
  aliases(report,en,'English results');
  // Input order differs from price rank and the least expensive bid is ineligible.
  for(const [i,price] of [1400,1200,800].entries()){
    const row=report.split(/\r?\n/).find(s=>s.includes(en[i]));
    assert.ok(row&&row.includes(String(price)),en[i]+' has the wrong total');
  }
  ui.act('requestNames');
  ui.act('revealNames');
  const original=JSON.parse((await ui.download('backup')).bytes.toString('utf8'));
  assert.equal(original.title,project.title);
  assert.equal(original.ref,project.ref);
  assert.deepEqual(original.bids.map(b=>[b.name,b.notes]),project.bids.map(b=>[b.name,b.notes]));
  assert.equal(original.items[0].name,project.items[0].name);
});

test('numbering survives removal, undo and switching views without reopening an editor',async()=>{
 const ui=await boot();
 ui.act('remove:0');
 ui.act('hideNames');
 aliases(ui.page(),ar.slice(1),'after removal');
 assert.ok(!ui.page().includes(ar[0]));
 ui.act('nav:report');privateOnly(ui.page(),'item mentioning a deleted supplier');
 for(const action of ['undo','edit','new','bid:0','import','grid','demo','restore','remove:1','revealNames']){
    ui.act(action);privateOnly(ui.page(),action);
    assert.equal(ui.element('#modal').open,false);
 }
 ui.act('requestNames');ui.act('close');ui.act('revealNames');
 privateOnly(ui.page(),'cancelled confirmation');
 ui.act('requestNames');ui.act('revealNames');
 ui.act('undo');ui.act('hideNames');aliases(ui.page(),ar,'after undo');
 const blob=await ui.download('backup');
 assert.match(blob.name,/numbered/);
 const data=JSON.parse(blob.bytes.toString());
 assert.ok(!Object.hasOwn(data.bids[0],'notes'));
 assert.deepEqual(data.companyNumbers.ids,[1,2,3]);
});

