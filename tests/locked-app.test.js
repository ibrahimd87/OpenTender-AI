'use strict';
// Exercise the generated page end to end. Downloads and clipboard stay in memory.
const {test}=require('node:test');
const {webcrypto}=require('node:crypto');
// Synthetic test values only. Never use these credentials outside this fixture.
const pass='Expected Test Passphrase #987';
const wrong='Another test phrase #554!';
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
const hidden=[pass,wrong,project.title,project.ref,...project.bids.flatMap(b=>[b.name,b.notes])];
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

async function boot(input){
  const nodes=new Map(), events=new Map(), downloads=[],urls=new Map();
  let copied='',printed='';
  function element(id){
    if(!nodes.has(id))nodes.set(id,{
      innerHTML:'',textContent:'',value:'',open:false,dataset:{},classList:{add(){},remove(){},toggle(){}},
      addEventListener(k,fn){events.set(id+k,fn)},
      setAttribute(){},removeAttribute(){},select(){},showModal(){this.open=true},close(){this.open=false},focus(){},scrollIntoView(){},remove(){}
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
  const window={crypto:webcrypto,isSecureContext:true,addEventListener(){},scrollTo(){},print(){printed=page()}};
  const navigator={clipboard:{async writeText(value){copied=value}}};
  vm.runInNewContext(code,{crypto:webcrypto,atob,btoa,Uint8Array,ArrayBuffer,DataView,isSecureContext:true,document,window,navigator,Blob,URL:DownloadURL,TextEncoder,TextDecoder,setTimeout(){},clearTimeout(){}},{timeout:3000});
  const act=action=>events.get('click')({target:{closest:()=>({dataset:{action}})}});
  await act('import');
  const raw=input||Buffer.from(JSON.stringify(project));
  const file={name:'offers.json',size:raw.length,arrayBuffer:async()=>Uint8Array.from(raw).buffer};
  await events.get('#pickerchange')({target:{files:[file]}});
  if(input)privateOnly(page(),'locked file preview');
  await act('load');
  if(input)aliases(page(),ar,'locked file in fresh session');
  else assert.ok(element('#app').innerHTML.includes(project.bids[0].name));
  return {
    act,page,element,clipboard:()=>copied,printout:()=>printed,
    async download(action){
      const count=downloads.length;
      await act(action);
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

async function protect(ui){
  await ui.act('protect');
  assert.ok(ui.element('#modal').open);
  assert.match(ui.element('#modal').innerHTML,/vaultPass/);
  assert.match(ui.element('#modal').innerHTML,/vaultRepeat/);
  ui.element('#vaultPass').value=pass;
  ui.element('#vaultRepeat').value=pass;
  await ui.act('runVault');
  aliases(ui.page(),ar,'just locked');
}

async function unlock(ui,entry){
  await ui.act('requestNames');
  assert.ok(ui.element('#modal').open);
  assert.match(ui.element('#modal').innerHTML,/vaultPass/);
  assert.doesNotMatch(ui.element('#modal').innerHTML,/vaultRepeat/);
  privateOnly(ui.page(),'unlock confirmation');
  ui.element('#vaultPass').value=entry;
  await ui.act('runVault');
}

function checkRestored(ui){
  const report=ui.element('#app').innerHTML;
  for(const value of [project.title,project.ref,...project.bids.flatMap(b=>[b.name,b.notes])]){
    assert.ok(report.includes(value),'did not recover '+value);
  }
  assert.match(report,/1,200/);
  assert.match(report,/1,400/);
  assert.ok(report.includes(project.items[0].name));
  assert.ok(!ui.page().includes(pass));
}

test('password confirmation must match before a tender is locked',async()=>{
  const ui=await boot();
  await ui.act('protect');
  ui.element('#vaultPass').value=pass;
  ui.element('#vaultRepeat').value=wrong;
  await ui.act('runVault');
  assert.ok(ui.element('#modal').open);
  assert.ok(ui.element('#app').innerHTML.includes(project.bids[0].name));
  assert.ok(!ui.page().includes(pass)&&!ui.page().includes(wrong));
});

test('locked tender requires the actual password after changing language or attempting simple reveal',async()=>{
  const ui=await boot();
  await protect(ui);
  await ui.act('setLang:en');
  await ui.act('nav:report');
  for(const action of ['hideNames','revealNames','requestNames','revealNames']){
    await ui.act(action);
    aliases(ui.page(),en,action);
  }
  await ui.act('close');
  await unlock(ui,wrong);
  aliases(ui.page(),en,'incorrect password');
  assert.ok(ui.element('#modal').open);
  const errorText=ui.element('.error').textContent||ui.element('#vaultError').textContent;
  assert.ok(errorText.trim()||/role="alert"[^>]*>[^<]*\S[^<]*<\//.test(ui.element('#modal').innerHTML),'Missing error feedback');
  await ui.act('close');
  await unlock(ui,pass);
  await ui.act('nav:report');
  checkRestored(ui);
});

test('locked spreadsheet, CSV, clipboard and printed report contain only numbered supplier identities',async()=>{
  const ui=await boot();
  await protect(ui);
  for(const action of ['csv','exportResults','book']){
    const {name,bytes}=await ui.download(action);
    privateOnly(name,action+' filename');
    aliases(action==='book'?workbookXML(bytes):bytes.toString('utf8'),ar,action);
  }
  await ui.act('nav:matrix');
  await ui.act('copyMatrix');
  await new Promise(resolve=>setImmediate(resolve));
  aliases(ui.clipboard(),ar,'copied price matrix');
  await ui.act('nav:report');
  await ui.act('print');
  aliases(ui.printout(),ar,'printed report');
});

test('both protected JSON downloads require the password and restore all original data in a fresh session',async()=>{
  const ui=await boot();
  await protect(ui);
  for(const action of ['saveVault','backup']){
    const {name,bytes}=await ui.download(action);
    privateOnly(name,action+' filename');
    const saved=bytes.toString('utf8');
    privateOnly(saved,action+' JSON');
    privateOnly(JSON.stringify(JSON.parse(saved)),action+' decoded JSON');
    const fresh=await boot(bytes);
    await unlock(fresh,wrong);
    aliases(fresh.page(),ar,action+' rejected password');
    await fresh.act('close');
    await unlock(fresh,pass);
    await fresh.act('nav:report');
    checkRestored(fresh);
    const backup=JSON.parse((await fresh.download('backup')).bytes.toString('utf8'));
    assert.deepEqual(backup.bids.map(b=>[b.name,b.notes,b.prices.map(Number)]),
      project.bids.map(b=>[b.name,b.notes,b.prices]));
    assert.equal(backup.title,project.title);
    assert.equal(backup.ref,project.ref);
    aliases(ui.page(),ar,'separate session remains locked');
  }
});

test('unauthenticated comparison travels with a warning until checked, and a changed price fails to unlock',async()=>{
  const original=await boot();
  await protect(original);
  const {bytes}=await original.download('saveVault');
  const file=JSON.parse(bytes.toString('utf8'));
  file.visible.bids[0].prices[0]+=0.01;
  const fresh=await boot(Buffer.from(JSON.stringify(file)));
  const warning='لم تُفحص سلامة المقارنة بعد';
  assert.ok(!original.page().includes(warning));
  await fresh.act('nav:report');
  await fresh.act('print');
  assert.ok(fresh.printout().includes('print-verification report-warning">'+warning));
  assert.equal(workbookXML((await fresh.download('book')).bytes).split(warning).length-1,4);
  for(const action of ['csv','exportResults']){
    assert.ok((await fresh.download(action)).bytes.toString('utf8').includes(warning));
  }
  await fresh.act('copyMatrix');
  assert.ok(fresh.clipboard().includes(warning));
  await unlock(fresh,pass);
  assert.ok(fresh.element('#modal').open);
  aliases(fresh.page(),ar,'tampered comparison');
});
