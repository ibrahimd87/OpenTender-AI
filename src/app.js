/* OpenTender AI — browser UI. All rendering and calculations stay on this device. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const e = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = x => JSON.parse(JSON.stringify(x));
const num = TenderEngine.parseNumber, evaluate = TenderEngine.evaluate;
const money = x => loc.display(x);
const paths = {
 search:'M21 21l-5.2-5.2M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
 real:'M3 21v-2c0-3 3-5 6-5h6c3 0 6 2 6 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 numbered:'M10 3 6 21 M18 3l-4 18 M4 9h17 M3 15h17',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 table:'M3 4h18v16H3z M3 9h18 M3 15h18 M10 9v11',
 report:'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h6',
 pencil:'m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1z M14 6l4 4',
 upload:'M12 16V3 M7 8l5-5 5 5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 save:'M12 3v13 M7 11l5 5 5-5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 plus:'M12 4v16 M4 12h16',close:'m6 6 12 12 M6 18 18 6',
 check:'m5 12 4 4L19 6',ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7.5 12 11 15.5l6-7',
 flag:'M12 3 2 21h20z M12 9v5 M12 17v.25',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7v.2',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-9 10 0 20 9-10 0-20',
 trash:'M3 6h18 M5 6l1 15h12l1-15 M9 6V3h6v3 M10 10v7 M14 10v7',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 next:'m9 6 6 6-6 6', bars:'M4 4h16 M4 10h10 M4 16h13 M4 22h6',
 print:'M6 8V3h12v5 M6 18H3V8h18v10h-3 M6 14h12v7H6z M17 11h1',
 folder:'M2 6a2 2 0 0 1 2-2h6l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
 reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
 shield:'M12 2 3 6v6c0 6 9 10 9 10s9-4 9-10V6z M8 12l3 3 5-6',
 dots:'M5 12h.2M12 12h.2M19 12h.2',
 filter:'M3 6h5 M12 6h9 M3 18h9 M16 18h5 M8 4h4v4H8z M12 16h4v4h-4z',
};
const ic = (k,w=18)=>`<svg class="ico ${k}" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const logo = `<span class="logo" dir="ltr"><svg width="35" height="37" viewBox="0 0 36 38" fill="none" aria-hidden="true"><path d="M1 9 18 0l17 9-17 9z" fill="#0c887a"/><path d="M1 13.8 18 23l17-9.2v7L18 30 1 20.8Z" fill="#29bb9d"/><path d="M1 24.5 18 33.7 35 24.5v4.7L18 38 1 29.2Z" fill="#113f42"/></svg><span>OpenTender <i>AI</i></span></span>`;
let lang='ar', view='home', filter='all', demo=true, modified=false, dirty=false, undo=null;
let p=clone(DEMO), a=evaluate(p), draft=null, toastTimer, activeBid;
let loc;
const t = (ar,en)=>loc.translate(ar,en);
const enMap = new Map([
 ['توريد أجهزة ومعدات مكتبية','Office technology procurement'],['حاسب محمول','Laptop'],['شاشة مكتبية','Monitor'],['محطة توصيل','Docking station'],['طابعة شبكية','Network printer'],
 ['أفق التقنية','Horizon Tech'],['مدار الأنظمة','Orbit Systems'],['نواة للحلول','Core Solutions'],['سحابة الأعمال','Cloudworks'],['رُكن الرقمية','Corner Digital']
]);
const txt = x=>e(localized(x));
const title = s=>`<bdi>${txt(s)}</bdi>`;
const supplier = i=>title(p.bids[i].name || t('عرض بدون اسم','Unnamed bid'));
const btn = (action,icon,label,cls='',extra='')=>source&&writeActions.has(action.split(':')[0])?'':`<button type="button" data-action="${action}" class="btn ${cls}" ${extra}>${icon?ic(icon):''}${label}</button>`;
const iconBtn=(action,k,label,cls='')=>btn(action,k,'','icon-btn '+cls,`aria-label="${e(label)}" title="${e(label)}"`);
const currency=()=>lang==='ar'?({SAR:'ر.س',USD:'دولار',EUR:'يورو',AED:'د.إ'})[p.currency]:p.currency;
const amount = x=>`<bdi class="num" dir="ltr">${money(x)}</bdi>`;
const cash = x=>amount(x)+' <small>'+currency()+'</small>';
const labels=()=>({all:t('الكل','All'),eligible:t('مستوفٍ','Eligible'),review:t('للمراجعة','Review'),failed:t('غير مستوفٍ','Ineligible')});
const status = r=>`<span class="tag ${r.status}">${ic({eligible:'ok',review:'clock',failed:'close'}[r.status],15)}${labels()[r.status]}</span>`;
const comp = k=>({yes:t('مطابق','Meets specifications'),no:t('غير مطابق','Does not meet specifications'),pending:t('قيد التحقق','Not verified')})[k];
const absBudget = ()=>num(p.budget)>0 ? num(p.budget):null;
const message=i=>e(loc.issue(i,localized));
const count = s => a.results.filter(r=>s==='all'||r.status===s).length;
const sorted = ()=>[...a.results].sort((x,y)=>(x.total??Infinity)-(y.total??Infinity)||x.index-y.index);
const m=(id,...args)=>loc.m(id,...args);
const review=TenderReview;
let formDirty=false, onlyEligible=false, searchText='', sheetDraft=null, importToken=0;
// Editing and importing happen only on the original project. In presentation
// mode all existing renderers and download paths receive the numbered copy.
const privacy=TenderPrivacy;
let series=privacy.numbers(p.bids.length), earlierNames=[], source=null, awaitingReveal=false, screenVersion=0;
const writeActions=new Set(['grid','fillGrid','checkGrid','applyGrid','backGrid','excelPick','templateFile',
 'import','pick','bid','saveBid','edit','new','saveProject','addItem','removeItem','delete','remove',
 'undo','load','sample','demo','restore']);
// A locked session retains only the encrypted envelope and its numbered view.
// It never uses the ordinary reversible "source.project" shortcut.
const vault=TenderVault;
let vaultPrompt=null, pendingLock=null;
const locked=()=>!!source?.vault;
function forgetPrompt(){
 if(!vaultPrompt)return;
 for(const sel of ['#vaultPass','#vaultRepeat']){const el=$(sel);if(el)el.value=''}
 vaultPrompt=null;
}
function askPassword(){
 if(!vault.available()){showToast(m(289));return}
 const unlock=locked();
 const field=(id,label)=>`<label>${m(label)}<input type="password" id="${id}" dir="auto" autocomplete="${unlock?'current-password':'new-password'}" autocapitalize="off" spellcheck="false" required></label>`;
 modal(ic('lock',21)+' '+m(unlock?286:280),
  `<p class="vault-intro">${m(unlock?296:292)}</p>
  ${unlock?'':'<p class="vault-public">'+e(m(291))+'</p>'}
  <div class="vault-fields">${field('vaultPass',281)}${unlock?'':field('vaultRepeat',282)}</div>
  ${unlock?'':'<p class="vault-notice">'+ic('info',17)+e(m(283))+'</p>'}
  <div id="vaultProgress" role="status" aria-live="polite"></div>`,
  cancel()+btn('runVault','lock',m(unlock?287:285),'primary','id="vaultSubmit"'),'vault-modal');
 vaultPrompt={unlock,busy:false};
 for(const id of unlock?['#vaultPass']:['#vaultPass','#vaultRepeat']){
   $(id).value='';
   $(id).onkeydown=ev=>{
     if(ev.key!=='Enter'||ev.isComposing)return;
     ev.preventDefault();
     if(!unlock&&id==='#vaultPass')$('#vaultRepeat').focus();
     else void runVault();
   };
 }
 $('#vaultPass').focus?.();
}
function restoreData(payload,box){
 const project=inspectProject(payload.project);
 const numbering=privacy.numbers(project.bids.length,payload.series);
 if(JSON.stringify(numbering.ids)!==JSON.stringify(box.visible.ids) ||
   project.items.length!==box.visible.items.length)throw Error();
 // Both datasets must yield the same numeric inputs and decisions. Descriptions
 // can differ because the public copy replaces names embedded in item labels.
 const projected=vault.visible(privacy.project(project,numbering,loc),numbering.ids,box.visible.demo,box.visible.modified);
 const figures=x=>JSON.stringify([x.currency,x.maxDays,x.minWarranty,x.budget,
    x.items.map(i=>i.qty),x.bids.map(b=>[b.days,b.warranty,b.extra,b.declared,b.compliant,b.prices])]);
 if(figures(projected)!==figures(box.visible))throw Error();
 return {project,numbering,analysis:evaluate(project)};
}
function enterLocked(box,fromFile){
 const visible=box.visible;
 const numbered=vault.presentation(visible,loc);
 const result=evaluate(numbered);
 source={vault:box,unverified:fromFile};
 p=numbered;a=result;
 series=privacy.numbers(p.bids.length,{ids:visible.ids});
 earlierNames=[];undo=null;pendingLock=null;activeBid=undefined;
 demo=visible.demo;modified=visible.modified;
 dirty=!fromFile;awaitingReveal=false;
 if(fromFile){view='home';filter='all';onlyEligible=false}
 clearSensitiveUI();render();
 $('#vaultSave')?.focus?.({preventScroll:true});
}
async function runVault(){
 const task=vaultPrompt;
 if(!task||task.busy||!$('#modal').open||task.unlock!==locked())return;
 const pass=$('#vaultPass'), repeat=task.unlock?null:$('#vaultRepeat');
 let secret=pass.value;
 if(!vault.passwordOK(secret)){
   error({label:task.unlock?288:283});pass.focus?.();return;
 }
 if(repeat&&secret.normalize('NFC')!==repeat.value.normalize('NFC')){
   repeat.value='';error({label:284});repeat.focus?.();return;
 }
 task.busy=true;
 const active=()=>task===vaultPrompt&&$('#modal').open;
 const submit=$('#vaultSubmit');
 submit.disabled=true;pass.disabled=true;pass.value='';
 if(repeat){repeat.disabled=true;repeat.value=''}
 $('.error').hidden=true;
 $('#vaultProgress').textContent=m(299);
 try{
   if(task.unlock){
     const box=source.vault;
     const payload=await vault.open(secret,box);
     if(!active()||source?.vault!==box)return;
     const original=restoreData(payload,box);
     // Keep previously redacted labels private if the original is relocked.
     earlierNames=original.project.items.flatMap((item,i)=>
       item.name!==box.visible.items[i].name?[item.name]:[]);
     p=original.project;a=original.analysis;series=original.numbering;
     source=null;undo=null;awaitingReveal=false;
     clearSensitiveUI();render();
     $('#originalTab')?.focus?.({preventScroll:true});
   }else{
     const original=source?.project||p;
     const projected=source?p:makePresentation(original,loc).copy;
     const visible=vault.visible(projected,series.ids,demo,modified);
     const payload={project:inspectProject(original),series};
     const box=await vault.seal(secret,visible,payload);
     if(!active())return;
     // Prove recoverability before discarding the editable original.
     const roundTrip=await vault.open(secret,box);
     if(!active())return;
     restoreData(roundTrip,box);
     enterLocked(box,false);
   }
 }catch{
   if(active())error({label:task.unlock?288:297});
 }finally{
   secret='';
   if(active()){
     task.busy=false;submit.disabled=false;pass.disabled=false;
     if(repeat)repeat.disabled=false;
     $('#vaultProgress').textContent='';pass.focus?.();
   }
 }
}
function saveVault(){
 if(!locked())return;
 download('OpenTender-encrypted.json',JSON.stringify(source.vault),'application/json',true);
 dirty=false;render();
}
function lockedBar(){
 return `<div class="vault-summary" role="status">
 <div><strong>${m(291)}</strong><span>${m(293)} ${m(294)}</span>
 ${source.unverified?'<span class="vault-alert">'+e(m(298))+'</span>':''}
 ${dirty?'<span class="vault-alert">'+e(m(295))+'</span>':''}</div>
 <div class="vault-buttons">${btn('saveVault','save',m(290),'primary','id="vaultSave"')}
 ${btn('requestNames','lock',m(286))}</div></div>`;
}
function previewLocked(data){
 try{
   vault.validate(data);
   const preview=vault.presentation(data.visible,loc);
   evaluate(preview);
   pendingLock=data;
   modal(ic('lock',20)+' '+m(280),`<p>${m(292)}</p>
   <p>${money(preview.items.length)} ${m(155)} · ${money(preview.bids.length)} ${m(156)} · ${e(preview.currency)}</p>
   <div class="tip">${m(298)}</div><p>${m(158)}</p>
   ${btn('backup','save',m(159),'plain')}`,cancel()+btn('load','lock',m(154),'primary'));
 }catch{pendingLock=null;throw {label:297}}
}


function makePresentation(original,locale) {
 const copy=privacy.project(original,series,locale,v=>demoLabel(v,locale),earlierNames);
 const comparison=evaluate(copy);
 return {copy,comparison};
}
function clearSensitiveUI(){
 forgetPrompt();pendingLock=null;
 ++importToken; ++screenVersion;
 searchText=''; draft=null; sheetDraft=null; formDirty=false;
 $('#modal').close();$('#modal').innerHTML='';
 $('#toast').classList.remove('visible');$('#toast').textContent='';
 $('#picker').value='';$('#excelPicker').value='';
 clearTimeout(toastTimer);
}
function hideNames(){
 if(source)return;
 const {copy,comparison}=makePresentation(p,loc);
 source={project:p,analysis:a};p=copy;a=comparison;
 awaitingReveal=false;clearSensitiveUI();render();
 $('#numbersTab')?.focus?.({preventScroll:true});
}
function requestNames(){
 if(locked())return askPassword();
 if(!source)return;
 confirmBox(ic('lock',21)+' '+m(270),m(276),'revealNames',m(275));
 awaitingReveal=true;
}
function revealNames(){
 if(!source||locked()||!awaitingReveal||!$('#modal').open)return;
 awaitingReveal=false;
 p=source.project;a=source.analysis;source=null;
 clearSensitiveUI();render();
 $('#originalTab')?.focus?.({preventScroll:true});
}
function privacyBar(){
 const protectedNow=locked(),masked=!!source&&!protectedNow;
 const choice=(on,id,act,text,icon,disabled=false)=>btn(act,icon,text,on?'current':'',
   `id="${id}" aria-pressed="${on}" ${disabled?'disabled':''} ${on?'aria-disabled="true"':''}`);
 return `<section class="identity-bar ${protectedNow?'password-mode':masked?'numbered':''}" aria-label="${e(m(270))}">
 <div class="identity-top">
 <div class="identity-label">${ic(source?'lock':'shield',19)}<strong>${m(270)}</strong></div>
 <div role="group" class="identity-options" aria-label="${e(m(270))}">
 ${choice(!source,'originalTab','requestNames',m(271),'real')}
 ${choice(masked,'numbersTab','hideNames',m(272),'numbered',protectedNow)}
 ${choice(protectedNow,'vaultTab','protect',m(280),'lock')}
 </div></div>
 ${protectedNow?lockedBar():masked?`<div class="identity-info" role="status"><span>${m(278)} ${m(277)}</span><span>${m(279)}</span></div>`:''}
 </section>`;
}
function numberedActions(){
 return view==='report'
   ?btn('book','table',m(258))+btn('print','print',m(21),'primary')
   :btn('exportResults','save',m(20))+btn('nav:report','report',m(13),'primary');
}
function backup(){
 if(locked())return saveVault();
 // A shared copy has no reverse lookup table. Numbering contains only the
 // numbers already displayed. It is never a backup of unsaved original edits.
 const ids=source?{ids:series.ids}:series;
 const data={...p,companyNumbers:ids};
 download('OpenTender-backup.json',JSON.stringify(data,null,2),'application/json');
 if(!source){dirty=false;$('.save-strip')?.remove?.();}
}


function sampleGrid(){
 const saved=demo;demo=true;
 try{return [[m(72),m(73),...DEMO.bids.map(b=>localized(b.name))],
   ...DEMO.items.map((it,j)=>[localized(it.name),it.qty,...DEMO.bids.map(b=>b.prices[j])])];}
 finally { demo=saved }
}
function asText(rows){return rows.map(row=>row.map(s=>/["\t\n]/.test(String(s))?'"'+String(s).replaceAll('"','""')+'"':s).join('\t')).join('\n')}
function excelFile(data,label) {
 const file=TenderBook.write(data);
 download('OpenTender-'+label+'.xlsx',file,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function templateFile() {
 const [headers,...rows]=sampleGrid();
 excelFile({rtl:loc.dir==='rtl',sheets:[{name:m(69),template:true,headers,rows,
   widths:[34,15,...headers.slice(2).map(()=>25)],money:headers.slice(2).map((_,i)=>i+2)}]},'template');
}
// A locked import is a preview until the owner authenticates it. Keep that
// warning on copies leaving this page, even when the privacy toolbar is hidden.
function verificationNotice(){return source?.unverified?m(298):''}
function exportBook(){
 if(!p.bids.length)return showToast(m(78));
 excelFile(review.workbook(p,a,loc,localized,[verificationNotice(),demo?m(modified?17:18):''].filter(Boolean).join(' · ')),'review');
}
function tableStart(previous=''){
 modal(ic('table',22)+' '+m(240),
 `<div class="stepbar"><b>1 · ${m(265)}</b><span>2 · ${m(154)}</span></div>
 <p>${m(241)}</p>
 <div class="paste-tools">${btn('excelPick','upload',m(152)+' · XLSX')+btn('templateFile','save',m(266),'plain')}</div>
 <textarea id="pasteGrid" aria-label="${e(m(265))}" rows="7" dir="${loc.dir}" wrap="off" spellcheck="false" placeholder="${e(asText(sampleGrid().slice(0,4)))}">${e(previous)}</textarea>
 <div class="pair"><small>XLSX · 8 MB &nbsp; / &nbsp; 100 × 100</small>${btn('fillGrid','table',m(242),'plain')}</div>`,
 cancel()+btn('checkGrid','check',m(243),'primary'),'sheet-modal');
}
function readTable(source,example=false){
 const grid=review.parse(source,loc);
 const prior=sheetDraft;
 const d={...grid,title:example?sampleGridTitle():'',ref:'',currency:'SAR',minWarranty:'',maxDays:'',budget:''};
 if(example&&prior?.example&&prior.raw===source){
   Object.assign(d,prior.d);
 }else if(example){
   Object.assign(d,{ref:DEMO.ref,minWarranty:DEMO.minWarranty,maxDays:DEMO.maxDays,budget:DEMO.budget});
   d.bids=d.bids.map((b,i)=>({...DEMO.bids[i],name:b.name,prices:b.prices}));
 }else if(prior&&!prior.example&&prior.raw===source){
   for(const key of ['title','ref','budget','minWarranty','maxDays','currency'])d[key]=prior.d[key];
   const old=new Map(prior.d.bids.map(b=>[b.name,b]));
   d.bids=d.bids.map(b=>{
     const last=old.get(b.name);
     if(!last)return b;
     return {...last,prices:b.prices};
   });
 }
 const raw=typeof source==='string'?source:asText([[source[0][0],source[0][1],...d.bids.map(b=>b.name)],
   ...d.items.map((it,i)=>[it.name,loc.plain(num(it.qty)),...d.bids.map(b=>b.prices[i]===''?'':loc.plain(num(b.prices[i])))])]);
 sheetDraft={d,raw,example};
 previewSheet();
}
function sampleGridTitle(){
 return lang==='ar'?DEMO.title:m(175);
}
function previewSheet(){
 const {d,example}=sheetDraft;
 const field=(k,j,val,mode='numeric')=>input('batch'+k+j,'<span class="sr">'+m(k)+'</span>',val,mode);
 const checks=['pending','yes','no'].map(k=>[k,comp(k)]);
 const termsHelp=lang==='ar'?'يمكنك لصق عدة صفوف من Excel بدءًا من خانة التوريد. طابق ترتيب المورّدين أولًا.':
   lang==='en'?'Paste multiple rows from Excel starting in the delivery field. Check the supplier order first.':
   m(240)+' · '+[125,126,74,92].map(n=>m(n)).join(' / ');
 const rows=d.bids.map((b,j)=>`<tr><th scope="row"><bdi>${e(b.name)}</bdi></th>
 <td>${field(125,j,b.days)}</td><td>${field(126,j,b.warranty)}</td>
 <td>${field(74,j,b.extra,'decimal')}</td><td>${field(92,j,b.declared,'decimal')}</td>
 <td>${select('batch124_'+j,'<span class="sr">'+m(124)+'</span>',b.compliant,checks)}</td>
 <td id="batchSum${j}"></td></tr>`).join('');
 modal(m(154),`<div class="stepbar"><span>1 · ${m(265)}</span><b>2 · ${m(154)}</b></div>
 <div id="batch">
 <div class="pair"><h3>${money(d.items.length)} ${m(155)} · ${money(d.bids.length)} ${m(156)}</h3>${example?'<span class="sample">'+m(18)+'</span>':''}</div>
 <div class="cols batch-head">${input('batchTitle',m(109),d.title,'text',m(110))}${input('batchref',m(111),d.ref)}
 ${select('batchcurrency',m(112),d.currency,['SAR','USD','EUR','AED'].map(s=>[s,s]))}
 ${input('batchbudget',m(113),d.budget,'decimal')+input('batchmaxDays',m(114),d.maxDays,'numeric')+input('batchminWarranty',m(115),d.minWarranty,'numeric')}</div>
 <details class="grid-source"><summary>${m(127)}</summary><div class="scroll"><table><thead><tr>${[m(72),m(73),...d.bids.map(b=>b.name)].map(h=>'<th>'+e(h)+'</th>').join('')}</tr></thead>
 <tbody>${d.items.map((it,j)=>`<tr><th>${e(it.name)}</th><td>${amount(num(it.qty))}</td>${d.bids.map(b=>'<td>'+amount(num(b.prices[j]))+'</td>').join('')}</tr>`).join('')}</tbody></table></div></details>
 <h3>${m(246)}</h3><p class="muted">${m(247)}</p>
 <p class="paste-note">${ic('table',16)} ${termsHelp}</p>
 <div class="scroll" tabindex="0"><table class="batch-table"><thead><tr>${[63,125,126,74,92,124,64].map(n=>'<th>'+m(n)+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>
 <div class="tip replace">${m(158)} ${btn('backup','save',m(108),'plain')}</div></div>`,
 btn('backGrid',null,m(249),'plain')+btn('applyGrid','check',m(248),'primary'),'bulk-modal');
 formDirty=true;
 $('#batch').oninput=event=>{
   const hit=event.target.id.match(/^batch(?:74|92|125|126|124_)(\d+)$/);
   if(hit)batchTotal(Number(hit[1]));
 };
 $('#batch').onpaste=ev=>{
   const match=ev.target.id.match(/^batch(125|126|74|92)(\d+)$/);
   if(!match)return;
   const raw=ev.clipboardData?.getData('text/plain')||'';
   if(!/[\t\n\r]/.test(raw))return;
   ev.preventDefault();
   try{
     const keys=['125','126','74','92'], first=keys.indexOf(match[1]), start=Number(match[2]);
     const block=review.terms(raw,loc,start,first,d.bids.length);
     block.forEach((row,i)=>{
       row.forEach((v,j)=>{ $('#batch'+keys[first+j]+(start+i)).value=v; });
       batchTotal(start+i);
     });
     $('.error').hidden=true;
   }catch(err){error(err)}
 };
 d.bids.forEach((_,i)=>batchTotal(i));
}
function batchBid(b,j){
 return {...b,days:value('batch125'+j),warranty:value('batch126'+j),extra:value('batch74'+j),
   declared:value('batch92'+j),compliant:value('batch124_'+j)};
}
function batchTotal(j){
 const d=sheetDraft.d,b=batchBid(d.bids[j],j);
 // Display a price even when the reviewer has not yet set the tender criteria.
 const r=evaluate({title:'Preview',currency:'SAR',maxDays:0,minWarranty:0,items:d.items,bids:[b]}).results[0];
 const failed=r.issues.find(i=>['invalid_extra','total_mismatch','invalid_declared','invalid_price','total_limit','line_limit'].includes(i.code));
 $('#batchSum'+j).innerHTML='<span class="sr">'+m(64)+'</span><b>'+amount(r.total)+'</b>'+(failed?'<small class="warn">'+e(loc.issue(failed))+'</small>':'');
}
function readSheet(apply){
 const {d,example,raw}=sheetDraft;
 d.title=value('batchTitle');
 for(const key of ['ref','currency','maxDays','minWarranty','budget'])d[key]=value('batch'+key);
 d.bids=d.bids.map(batchBid);
 if(!apply){tableStart(raw);formDirty=true;return}
 const verified=inspectProject(d);
 view='home';change(verified,example,true,null);sheetDraft=null;
 showToast(m(121));
}
$('#excelPicker').addEventListener('change',async ev=>{
 const file=ev.target.files[0];ev.target.value='';if(source||!file)return;
 const token=++importToken;
 try{
   if(file.size>8388608)throw {label:206};
   const matrix=await TenderExcel.read(new Uint8Array(await file.arrayBuffer()));
   if(token!==importToken||!$('#modal').open)return;
   readTable(matrix);
 }catch(err){if(token===importToken&&$('#modal').open)error(err)}
});
function reviewNote(b){
 return b.notes?`<p class="review-note"><b>${m(253)}</b> <bdi>${e(b.notes)}</bdi></p>`:'';
}
function flagsPanel(){
 const list=review.queue(a);
 return `<section class="panel workstrip">
 <div class="quick"><span class="signal">${ic('flag',19)}</span><div><strong>${m(250)}</strong>
 <small>${list.length?m(251)+' · '+money(list.length)+' '+m(36)+' '+money(p.bids.length):m(52)}</small></div></div>
 <div class="quick-actions">${list.length?btn('review','bars',m(250)+' <bdi>'+money(list.length)+'</bdi>','soft'):''}
 ${btn('book','save',m(258),'plain')}</div></section>`;
}
function reviewQueue(){
 const list=review.queue(a);
 const body=list.map(r=>`<section class="queue-row"><div class="pair"><h3>${supplier(r.index)} ${status(r)}</h3><strong>${cash(r.total)}</strong></div>
 ${issueList(r)}${reviewNote(p.bids[r.index])}
 <div class="pair">${btn('detail:'+r.index,'table',m(12),'plain')+btn('bid:'+r.index,'pencil',m(105))}</div></section>`).join('');
 modal(ic('flag',21)+' '+m(250)+' <small class="counter">'+money(list.length)+'</small>',
 '<p class="muted">'+m(237)+'</p>'+body,
 btn('book','save',m(258),'plain')+btn('close','check',m(141),'primary'),'sheet-modal');
}
function nextPrice(){
 const ranked=review.ordered(a).filter(r=>r.rank!==null);
 if(ranked.length<2 || a.best.length!==1)return '';
 const next=ranked[1], gap=review.gap(next,a);
 const all=ranked.filter(row=>row.total===next.total).map(row=>supplier(row.index)).join(' · ');
 return `<div class="next-price"><div><small>${m(256)}</small><b>${cash(next.total)}</b><span>${all}</span></div>
 <div><small>${m(255)}</small><b>${cash(gap)}</b></div></div>`;
}
function filterSearch(s){
 const normalize=x=>review.identity(x).normalize('NFD').replace(/\p{M}/gu,'');
 return normalize(s).includes(normalize(searchText));
}
async function copyMatrix(){
 const snapshot=screenVersion;
 const cols=a.results.filter(r=>!onlyEligible||r.status==='eligible');
 if(!cols.length)return showToast(m(78));
 const data=[[[m(72),verificationNotice()].filter(Boolean).join(' · '),m(73),...cols.map(r=>localized(p.bids[r.index].name))],
 ...p.items.map((it,j)=>[localized(it.name),loc.plain(num(it.qty)),...cols.map(r=>{
   const price=num(p.bids[r.index].prices[j]);
   return price>0?loc.plain(price):'';
 })])];
 const raw=asText(data.map(row=>row.map(v=>/^[\s\p{Cf}]*[=+\-@＝＋－＠']/u.test(v)?"'"+v:v)));
 try{await navigator.clipboard.writeText(raw);if(snapshot===screenVersion)showToast(m(261))}
 catch{
   if(snapshot!==screenVersion)return;
   modal(m(260),`<p>${m(262)}</p><textarea readonly wrap="off" id="copyField" aria-label="${e(m(260))}">${e(raw)}</textarea>`,btn('close',null,m(141),'primary'));
   $('#copyField').select();
 }
}

function showToast(msg){
 $('#toast').textContent=msg; $('#toast').classList.add('visible'); clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3600);
}
function change(next,isDemo=demo,isModified=true,nextSeries=series,replaceProject=false){
 if(source)return;
 const res=evaluate(next);
 undo={p,demo,modified,dirty,series,earlierNames};
 // A renamed or deleted bidder may still be named in an item description.
 // Never store old names in any download or browser preference.
 earlierNames=nextSeries&&!replaceProject?Array.from(new Set([...earlierNames,...p.bids.map(b=>b.name)])):[];
 series=privacy.numbers(next.bids.length,nextSeries);
 p=next; a=res; demo=isDemo; modified=isModified; dirty=isModified;
 filter='all'; searchText=''; onlyEligible=false; $('#modal').close(); render();
}
function render(){
 document.documentElement.lang=lang;document.documentElement.dir=loc.dir;
 document.title=t('مقارنة العروض','Bid comparison')+' | OpenTender AI';
 $('#top').innerHTML=`<div class="wrap topinner">${logo}
 <nav aria-label="${t('الأقسام','Sections')}">${[['home','home',t('نظرة عامة','Overview')],['matrix','table',t('مقارنة البنود','Line items')],['report','report',t('تقرير اللجنة','Committee report')]].map(([id,k,s])=>btn('nav:'+id,k,s,view===id?'active':'',view===id?'aria-current="page"':'')).join('')}</nav>
 <div class="tools">${languages.button()}${iconBtn('help','info',t('كيف تتم المقارنة؟','How do comparisons work?'))}${btn('files','folder',t('الملفات','Files'),'file-action')}</div></div>`;
 $('#app').innerHTML=`<div class="wrap"><section class="heading">
 <div class="headline"><div class="meta">${p.ref?'<bdi>'+e(p.ref)+'</bdi>':''}${demo?'<span class="sample">'+(modified?t('مثال معدّل','Edited example'):t('بيانات تجريبية','Sample data'))+'</span>':''}</div>
 <div class="name"><h1>${title(p.title)}</h1>${iconBtn('edit','pencil',t('تعديل المنافسة والشروط','Edit tender and criteria'))}</div></div>
 <div class="actions">${source?numberedActions():view==='report'?btn('book','table',m(258))+btn('print','print',t('طباعة / PDF','Print / PDF'),'primary'):btn('import','upload',t('استيراد ملف','Import file'))+btn('grid','table',m(240),'soft')+btn('bid:-1','plus',t('إضافة عرض','Add bid'),'primary')}</div></section>
 ${privacyBar()}
 ${source?.unverified?'<p class="print-verification report-warning">'+e(verificationNotice())+'</p>':''}
 ${view==='home'?overview():view==='matrix'?matrix():report()}
 ${dirty&&!source?`<div class="save-strip">${ic('info',18)}<span>${m(263)}</span>${btn('backup','save',m(28),'plain')}</div>`:''}
 <div class="bottom">${btn('edit','filter',t('تعديل الشروط والبنود','Edit criteria and items'),'plain')}${undo?btn('undo','reset',t('تراجع عن آخر تغيير','Undo last change'),'plain'):''}${btn('new','plus',t('منافسة جديدة','New tender'),'plain')}</div></div>`;
 if(view==='home') $('#searchSupplier').oninput=event=>{
   searchText=event.target.value;$('.bid-list').innerHTML=bidRows();
 };
 $('#footer').innerHTML=`<div class="wrap foot"><span>${ic('lock',15)}${locked()?m(293):source?m(277):t('المعالجة محلية. نزّل نسخة من الملف قبل إغلاق الصفحة.','Processed on this device. Save a file before closing the page.')}</span>${btn('backup','save',locked()?m(290):source?m(272)+' · JSON':t('حفظ نسخة','Save a copy'),'plain')}</div>`;
}
function hero(){
 const r=a.results[a.best[0]], budget=absBudget(), diff=r&&budget?Math.round((budget-r.total)*100)/100:null;
 const rings=`<svg class="rings" viewBox="0 0 400 320" fill="none" aria-hidden="true">${Array.from({length:25},(_,i)=>`<ellipse cx="115" cy="145" rx="${62+i*5.8}" ry="${98+i*3}" transform="rotate(${-48+i*2.6} 115 145)"/>`).join('')}</svg>`;
 return `<section class="hero">${rings}<div class="heroContent">
 <div class="kicker">${ic('shield',22)}${t('أقل عرض مستوفٍ للشروط','Lowest eligible bid')}</div>
 ${r?`<div class="total">${cash(r.total)}</div><div class="leadname">${a.best.length===1?supplier(r.index):money(a.best.length)+' '+loc.m(84)}</div>`: `<h2>${p.bids.length?t('لا يوجد عرض مستوفٍ','No eligible bids'):t('بانتظار أول عرض','Waiting for bids')}</h2>`}
 <div class="herobottom">${diff!=null?`<div><span>${t('الفرق عن الميزانية','Below budget by')}</span><strong>${amount(diff)} <em dir="ltr">${loc.percent(diff/budget)}</em></strong></div>`:`<div><span>${t('سقف الميزانية','Budget ceiling')}</span><strong>${budget?amount(budget):t('غير محدد','No limit')}</strong></div>`}
 <div><span>${t('العروض المستوفية','Eligible bids')}</span><strong>${money(a.eligibleCount)} <small>${t('من','of')}</small> ${money(p.bids.length)}</strong></div></div></div></section>`;
}
function chart(){
 const rows=sorted().filter(r=>r.total!=null), max=Math.max(absBudget()||0,...rows.map(r=>r.total));
 return `<section class="panel chart"><div class="panelHeading"><h2>${t('مقارنة الأسعار','Bid totals')} <small>(${currency()})</small></h2>
 <span class="budget">${t('الميزانية','Budget')} <b>${absBudget()?amount(absBudget()):t('مفتوحة','Uncapped')}</b></span></div>
 <div class="barsbox" style="--digits:${Math.max(7,...rows.map(r=>money(r.total).length))}ch">${rows.length?rows.map(r=>`<button type="button" data-action="detail:${r.index}" class="barrow ${r.status} ${r.rank===1?'first':''}"><span class="barlabel">${supplier(r.index)}</span><span class="track"><span class="fill" style="width:${100*r.total/max}%"></span></span>${amount(r.total)}<span class="sr">${labels()[r.status]}</span></button>`).join(''):`<div class="empty">${t('يظهر الرسم بعد إدخال أسعار مكتملة.','Complete the prices to see the chart.')}</div>`}</div>
 <div class="legend">${[['first',t('الأقل المستوفي','Lowest eligible')],['eligible',t('مستوفٍ آخر','Other eligible')],['review',labels().review],['failed',labels().failed]].map(([c,s])=>`<span class="${c}"><i></i>${s}</span>`).join('')}</div></section>`;
}
function criteria(){
 return `<div class="criteria"><span>${ic('table',17)}${t('عدد البنود','Items')} <b>${money(p.items.length)}</b></span><span>${ic('clock',17)}${t('أقصى مدة للتوريد','Delivery limit')} <b>${money(num(p.maxDays))} ${t('يوم','days')}</b></span><span>${ic('shield',17)}${t('أقل ضمان','Min. warranty')} <b>${money(num(p.minWarranty))} ${t('شهر','mo')}</b></span>${btn('edit','pencil',t('تعديل','Edit'),'plain')}</div>`;
}
function overview(){
 return `<div class="overview">${hero()}${chart()}</div>${criteria()}
 ${p.bids.length?flagsPanel():''}
 <section class="panel offers"><div class="panelHeading"><h2>${t('عروض المورّدين','Supplier bids')} <small class="counter">${money(p.bids.length)}</small></h2>
 <div class="filters">${Object.entries(labels()).map(([s,label])=>btn('filter:'+s,null,label+(s==='all'?'':' <small>'+count(s)+'</small>'),s===filter?'chosen':'',`aria-pressed="${s===filter}"`)).join('')}</div></div>
 <div class="search-row">${ic('search',18)}<input type="search" id="searchSupplier" placeholder="${e(source?m(273)+' #…':m(252))}" aria-label="${e(m(252))}" value="${e(searchText)}" autocomplete="off"></div>
 <div class="bid-list">${bidRows()}</div></section>`;
}
function brief(r){
 const issue=r.issues.find(i=>i.level==='fail')||r.issues.find(i=>i.level==='review')||r.issues[0];
 if(!issue) return r.rank===1?(a.best.length>1?t('تعادل في السعر','Price tie'):t('الأقل سعرًا بين المستوفين','Lowest eligible price')):t('لا توجد ملاحظات','No flags');
 const labels={
 late_delivery:t('تجاوز مدة التوريد','Late delivery'),short_warranty:t('ضمان أقصر من المطلوب','Short warranty'),
 total_mismatch:t('فرق في الإجمالي','Total mismatch'),price_outlier:t('تفاوت سعر الوحدة','Unit price outlier'),
 pending:t('المطابقة قيد التحقق','Specs pending'),over_budget:t('تجاوز الميزانية','Over budget'),
 invalid_price:t('سعر ناقص أو غير صالح','Check unit price'),noncompliant:t('عدم مطابقة المواصفات','Specs not met')};
 return (labels[issue.code]||message(issue))+(r.issues.length>1?` <bdi class="more">+${money(r.issues.length-1)}</bdi>`:'');
}
function bidRows(){
 const rows=sorted().filter(r=>(filter==='all'||r.status===filter)&&filterSearch(localized(p.bids[r.index].name)+' '+privacy.pad(series.ids[r.index])));
 if(!rows.length) return `<div class="empty">${searchText?m(167):p.bids.length?t('لا توجد عروض بهذه الحالة.','No bids with this status.'):t('أضف أول عرض لبدء المقارنة.','Add the first bid to start comparing.')}</div>`;
 const field=(value,ar,en)=>`<div><small class="mobile">${t(ar,en)}</small>${value}</div>`;
 return `<div class="bidrow head">${[t('المورّد','Supplier'),t('الإجمالي المحسوب','Calculated total'),t('التوريد','Delivery'),t('الضمان','Warranty'),t('الحالة','Status'),t('الملاحظات','Notes'),''].map(s=>'<span>'+s+'</span>').join('')}</div>
 ${rows.map(r=>{const b=p.bids[r.index];return `<button class="bidrow line" type="button" data-action="detail:${r.index}"><div class="supplier"><span class="avatar serial tone${r.index%5}" dir="ltr" title="${e(m(278))}">${privacy.pad(series.ids[r.index])}</span>${supplier(r.index)}</div>
 <div class="price">${cash(r.total)}</div>
 ${field(amount(num(b.days))+' '+t('يوم','days'),'التوريد','Delivery')}${field(amount(num(b.warranty))+' '+t('شهر','mo'),'الضمان','Warranty')}
 <div class="state">${status(r)}</div><div class="note">${brief(r)}</div>${ic('next',17)}</button>`}).join('')}`;
}
function matrix(){
 const selected=a.results.filter(r=>!onlyEligible||r.status==='eligible');
 const bids=selected.map(r=>p.bids[r.index]);
 return `<section class="panel matrix"><div class="panelHeading"><h2>${t('أسعار الوحدات','Unit prices')} <small>(${currency()})</small></h2>
 <div class="quick-actions">${btn('copyMatrix','table',m(260),'plain')+btn('edit','pencil',t('تعديل البنود','Edit items'),'plain')}</div></div>
 <label class="matrix-check"><input type="checkbox" data-action="eligibleOnly" id="eligibleOnly" ${onlyEligible?'checked':''}>${m(259)} · ${money(a.eligibleCount)}</label>
 <p class="hint">${source&&!onlyEligible?m(69)+' · '+m(1):onlyEligible?(selected.length?m(259):m(30)):t('اختر اسم المورّد لتعديل أسعاره. اللون الأخضر يبيّن أدنى سعر للبند من جميع العروض، بما فيها غير المستوفية.','Select a supplier to edit prices. Green indicates the lowest price per item across all bids, including ineligible bids.')}</p>
 <div class="scroll" tabindex="0"><table><thead><tr><th>${t('البند','Item')}</th><th>${t('الكمية','Qty')}</th>${selected.map(({index:i})=>'<th>'+btn((source?'detail:':'bid:')+i,source?'info':'pencil',supplier(i),'plain')+'</th>').join('')}</tr></thead>
 <tbody>${p.items.map((item,j)=>{const vals=bids.map(b=>num(b.prices[j])),min=Math.min(...vals.filter(x=>x>0));return `<tr><th>${title(item.name)}</th><td>${amount(num(item.qty))}</td>${vals.map((v,i)=>`<td class="${min===v?'low':''}">${amount(v)} ${selected[i].issues.some(x=>x.code==='price_outlier'&&x.itemIndex===j)?ic('flag',14):''}</td>`).join('')}</tr>`}).join('')}
 <tr><th colspan="2">${t('الرسوم الإضافية','Additional charges')}</th>${bids.map(b=>'<td>'+amount(num(b.extra||0))+'</td>').join('')}</tr>
 <tr><th colspan="2">${t('الإجمالي المحسوب','Calculated total')}</th>${selected.map(r=>'<td><b>'+amount(r.total)+'</b></td>').join('')}</tr>
 <tr><th colspan="2">${m(165)}</th>${selected.map(r=>'<td>'+amount(r.rank)+'</td>').join('')}</tr>
 <tr><th colspan="2">${m(255)}</th>${selected.map(r=>'<td>'+amount(review.gap(r,a))+'</td>').join('')}</tr>
 <tr><th colspan="2">${t('الحالة','Status')}</th>${selected.map(r=>'<td>'+status(r)+'</td>').join('')}</tr></tbody></table></div>
 <div class="hint">${ic('flag',15)} ${t('تفاوت بمقدار 25٪ أو أكثر عن وسيط سعر البند عند توفر ثلاثة أسعار صالحة على الأقل.','At least 25% from the item median when three or more prices are valid.')}</div></section>${criteria()}`;
}

function issueList(r){
 return r.issues.length?`<ul class="issues">${r.issues.map(i=>`<li class="${i.level}">${ic(i.level==='info'?'info':'flag',17)} <span>${message(i)}</span></li>`).join('')}</ul>`:`<p class="fine">${ic('ok',17)}${t('استوفى العرض فحوص المقارنة المسجّلة.','The bid met the recorded checks.')}</p>`;
}
function summary(){
 if(!a.best.length) return p.bids.length?t('لم يستوفِ أي عرض جميع الشروط المسجّلة. راجع الملاحظات قبل اتخاذ القرار.','No bid meets all recorded criteria. Resolve the findings before deciding.'):t('لم تُسجّل عروض بعد.','No bids recorded.');
 const low=a.results[a.best[0]];
 const lower=sorted().filter(r=>r.total!=null&&r.total<low.total);
 const ties=a.best.length>1;
 return (ties?t('تعادلت العروض التالية عند أقل سعر مستوفٍ','These bids share the lowest eligible price'):t('صاحب أقل عرض مستوفٍ هو','Lowest eligible bidder'))+' <strong>'+a.best.map(supplier).join((loc.dir==='rtl'?'، ':', '))+'</strong> '+t('بإجمالي','at')+' '+cash(low.total)+'. '+
 (ties?t('يلزم الرجوع إلى آلية فض التعادل لدى اللجنة. ','Apply the committee’s tie procedure. '):'')+
 (lower.length?t('راجع أدناه سبب عدم تأهّل كل عرض بسعر أقل.','The findings below explain why lower prices did not qualify.'):'');
}
function report(){
 const date=new Date().toLocaleDateString(loc.base,{year:'numeric',month:'short',day:'numeric'});
 return `<article class="panel report"><div class="panelHeading"><h2>${ic('report',22)}${t('محضر مقارنة العروض','Bid evaluation record')}</h2><span class="date">${date}</span></div>
 <div class="reportbody"><div class="reportbox">${summary()}</div>
 ${a.results.some(r=>r.issues.some(i=>i.level==='review'))?'<p class="report-warning">'+ic('flag',17)+' '+m(257)+'</p>':''}
 ${nextPrice()}
 <div class="criteria"><span>${t('سقف الميزانية','Budget cap')} <b>${absBudget()?cash(absBudget()):t('غير محدد','None')}</b></span>
 <span>${t('عدد العروض','Bids')} <b>${money(p.bids.length)}</b></span><span>${t('التوريد خلال','Delivery within')} <b>${amount(num(p.maxDays))} ${t('يوم','days')}</b></span>
 <span>${t('الضمان من','Warranty from')} <b>${amount(num(p.minWarranty))} ${t('شهر','mo')}</b></span></div>
 <h3>${t('نطاق التوريد','Scope of supply')}</h3><p class="scope">${p.items.map(i=>title(i.name)+' × '+amount(num(i.qty))).join(' &nbsp; · &nbsp; ')}</p>
 ${review.ordered(a).map(r=>{const b=p.bids[r.index];return `<section class="finding"><div class="pair"><h3>${r.rank?'<span class="rank">'+m(165)+' '+money(r.rank)+'</span>':''}${supplier(r.index)} ${status(r)}</h3><strong>${cash(r.total)}</strong></div>
 <div class="facts"><span>${t('الإجمالي المعلن','Stated total')} <bdi>${amount(num(b.declared))}</bdi></span><span>${t('التوريد بالأيام','Days to deliver')} ${amount(num(b.days))}</span><span>${t('الضمان بالأشهر','Warranty (months)')} ${amount(num(b.warranty))}</span><span>${comp(b.compliant)}</span></div>
 <div class="facts"><span>${m(74)} ${amount(num(b.extra||0))}</span>${r.total!=null&&a.best.length?'<span>'+m(255)+' '+amount(review.gap(r,a))+'</span>':''}</div>
 ${issueList(r)}${reviewNote(b)}</section>`}).join('')}
 <div class="endnote">${t('يعتمد هذا المحضر على الأسعار والمدد وإقرار المطابقة المُدخل يدويًا. تُحسب الكميات بسعر الوحدة الشامل ثم تضاف الرسوم مرة واحدة. تنبيه تفاوت سعر الوحدة عن الوسيط لا يستبعد العرض. القرار النهائي للجنة.','This record uses entered amounts, durations and a manual compliance check. Totals sum quantity × gross unit price plus one set of charges. Median price flags are advisory. The committee makes the final decision.')}</div>
 <div class="sign"><span>${t('أعدّ المحضر','Prepared by')}</span><span>${t('مراجعة اللجنة','Committee review')}</span></div>
 </div></article>`;
}
function modal(heading,body,footer='',kind=''){
 forgetPrompt();formDirty=false;
 ++importToken;
 awaitingReveal=false;
 const dialog=$('#modal');
 dialog.innerHTML=`<div class="dialoghead"><h2 id="dialog-title">${heading}</h2>${iconBtn('close','close',t('إغلاق','Close'))}</div>
 <div class="dialogbody">${body}<div class="error" hidden role="alert"></div></div>${footer?'<div class="dialogfoot">'+footer+'</div>':''}`;
 dialog.className=kind;if(!dialog.open) dialog.showModal();
 $('.dialogbody').scrollTop=0;
}
function error(err){
 let msg=err.label?m(err.label,...(err.params||[])):loc.problem(err);
 if(err.message==='Unsupported or invalid Excel price matrix.'){
   msg=lang==='ar'?'تعذّرت قراءة جدول الأسعار. استخدم ورقة واحدة بقيم ظاهرة دون صيغ أو خلايا مدمجة، أو انسخ الجدول واختر «لصق من Excel».':
     lang==='en'?'Use a single visible worksheet of values without formulas or merged cells, or copy the table and select Paste from Excel.':
     m(99)+' '+m(241)+' '+m(240);
 }
 if($('#modal').open){const el=$('.error');el.hidden=false;el.textContent=msg;el.scrollIntoView({block:'nearest'})}
 else showToast(msg);
}
function fail(ar,en){throw Object.assign(new Error(en),{ar,en})}
const cancel=()=>btn('close',null,t('إلغاء','Cancel'));
function detail(i){
 const r=a.results[i],b=p.bids[i];
 modal(supplier(i),`<div class="pair"><span class="large">${cash(r.total)}</span>${status(r)}</div>
 ${issueList(r)}${reviewNote(b)}<div class="facts"><span>${t('التوريد بالأيام','Days to deliver')} <b>${amount(num(b.days))}</b></span><span>${t('الضمان بالأشهر','Warranty (months)')} <b>${amount(num(b.warranty))}</b></span><span>${comp(b.compliant)}</span></div>
 <div class="scroll"><table class="sm"><thead><tr><th>${t('البند','Item')}</th><th>${t('الكمية','Qty')}</th><th>${t('سعر الوحدة','Unit')}</th><th>${t('المجموع','Total')}</th></tr></thead>
 <tbody>${p.items.map((item,j)=>`<tr><td>${title(item.name)}</td><td>${amount(num(item.qty))}</td><td>${amount(num(b.prices[j]))}</td><td>${amount(r.lines[j])}</td></tr>`).join('')}
 <tr><td colspan="3">${t('رسوم إضافية','Extra charges')}</td><td>${amount(num(b.extra||0))}</td></tr>
 <tr><td colspan="3">${t('الإجمالي المعلن','Stated total')}</td><td>${amount(num(b.declared))}</td></tr>
 <tr><th colspan="3">${t('الإجمالي المحسوب','Calculated total')}</th><th>${cash(r.total)}</th></tr></tbody></table></div>`,
 source?btn('close','check',m(141),'primary'):btn('delete:'+i,'trash',t('حذف','Delete'),'danger plain')+btn('bid:'+i,'pencil',t('تعديل العرض','Edit bid'),'primary'));
}
function confirmBox(heading,question,action,yes,destructive=false){
 modal(heading,'<p>'+question+'</p>',cancel()+btn(action,null,yes,destructive?'danger':'primary'));
}
function input(id,label,val='',mode='text',ph=''){
 const unresolved=mode!=='text' && String(val??'').trim()!=='' && !Number.isFinite(num(val));
 if(mode!=='text' && Number.isFinite(num(val)))val=loc.plain(num(val));
 return `<label>${label}<input id="${id}" value="${e(val)}" autocomplete="off" ${unresolved?'data-unresolved="true"':''} maxlength="${mode==='text'?160:64}" inputmode="${mode}" dir="${mode==='text'?'auto':'ltr'}" placeholder="${e(ph)}"></label>`;
}
const value=id=>{const el=$('#'+id);if(el.dataset?.unresolved&&el.defaultValue===el.value)return el.defaultValue;
 return ['numeric','decimal'].includes(el.inputMode)?loc.canonicalNumber(el.value):el.value.trim()};
function select(id,label,val,choices){
 return `<label>${label}<select id="${id}">${choices.map(([v,s])=>`<option value="${v}" ${v===val?'selected':''}>${s}</option>`).join('')}</select></label>`;
}
function localized(value){
 return source?value:demoLabel(value,loc);
}
function demoLabel(value,locale){
 if(!demo||locale.locale==='ar'||!enMap.has(value))return value;
 const index=[DEMO.title,...DEMO.items.map(it=>it.name)].indexOf(value);
 return index>=0?locale.m(175+index):enMap.get(value);
}
function canonical(value,original){
 return original!==undefined && localized(original)===value ? original : value;
}
function editProject(isNew){
 draft=isNew?{title:'',ref:'',currency:'SAR',maxDays:30,minWarranty:12,budget:'',items:[{name:'',qty:1}],bids:[]}:clone(p);
 const d=draft;
 modal(isNew?t('منافسة جديدة','New tender'):t('بيانات المنافسة','Tender details'),`
 ${isNew?'<div class="tip">'+t('عند الحفظ ستحل المنافسة الجديدة محل الحالية. نزّل نسخة إذا احتجتها لاحقًا.','Saving replaces this tender. Download a copy first if needed.')+' '+btn('backup','save',t('حفظ الحالية','Save current'),'plain')+'</div>':''}
 ${input('projTitle',t('اسم المنافسة','Tender title'),localized(d.title),'text',t('مثال، توريد أثاث مكتبي','e.g. Office furniture'))}
 <div class="cols">${input('ref',t('الرقم المرجعي (اختياري)','Reference (optional)'),d.ref)}
 ${select('currency',t('العملة','Currency'),d.currency,['SAR','USD','EUR','AED'].map(x=>[x,x]))}
 ${input('budget',t('سقف الميزانية (اختياري)','Budget cap (optional)'),d.budget,'decimal')}
 ${input('maxDays',t('أقصى مدة توريد بالأيام','Max delivery days'),d.maxDays,'numeric')}
 ${input('minWarranty',t('أقل ضمان بالأشهر','Min warranty months'),d.minWarranty,'numeric')}</div>
 <p class="muted">${t('اترك الميزانية فارغة أو صفرًا لإلغاء السقف. تغيير العملة يغيّر الرمز فقط.','A blank or zero budget removes the cap. Changing currency only changes its label.')}</p>
 <div class="pair"><h3>${t('بنود المنافسة','Line items')}</h3>${btn('addItem','plus',t('إضافة بند','Add item'),'plain')}</div>
 <div id="editItems">${d.items.map((it,i)=>itemRow(it,i)).join('')}</div>
 ${d.bids.length?'<p class="muted">'+t('حذف بند يحذف أسعاره من كل عرض. تعديل الكمية يعيد حساب الإجماليات.','Removing an item clears its prices from every bid. Quantity changes recalculate totals.')+'</p>':''}`,
 cancel()+btn('saveProject:'+Number(isNew),'check',t('حفظ المنافسة','Save tender'),'primary'));
}
let itemId=0;
function itemRow(it,idx){
 const id=++itemId;
 return `<div class="itemrow" data-idx="${idx}">${input('item'+id,t('اسم البند','Item'),localized(it.name))}${input('qty'+id,t('الكمية','Qty'),it.qty,'numeric')}${iconBtn('removeItem','trash',t('حذف البند','Remove item'),'danger')}</div>`;
}
function saveProject(isNew){
 for(const k of ['ref','currency','budget','maxDays','minWarranty']) draft[k]=value(k);
 draft.title=isNew?value('projTitle'):canonical(value('projTitle'),p.title);
 const rows=[...document.querySelectorAll('.itemrow')];
 draft.items=rows.map(row=>{const [n,q]=row.querySelectorAll('input');return {name:isNew?n.value.trim():canonical(n.value.trim(),p.items[row.dataset.idx]?.name),qty:loc.canonicalNumber(q.value)}});
 draft.bids=draft.bids.map((b,i)=>({...b,prices:rows.map(r=>p.bids[i].prices[r.dataset.idx]??'')}));
 draft=inspectProject(draft); const current=view;view=isNew?'home':current;change(draft,isNew?false:demo,true,isNew?null:series);
 showToast(t('تم تحديث المقارنة','Comparison updated'));
}
function editBid(i){
 if(i===-1&&p.bids.length>=100) return showToast(t('الحد الأقصى 100 عرض.','Maximum of 100 bids.'));
 activeBid=i;
 const b=p.bids[i]||{name:'',days:'',warranty:'',compliant:'pending',prices:[],extra:0,declared:''};
 modal(i<0?t('إضافة عرض','Add bid'):t('تعديل العرض','Edit bid'),`<div id="bidFields">
 <div class="cols">${input('supplier',t('اسم المورّد','Supplier name'),localized(b.name))}
 ${select('compliant',t('مطابقة المواصفات','Specification check'),b.compliant,['pending','yes','no'].map(x=>[x,comp(x)]))}
 ${input('days',t('التوريد بالأيام','Delivery days'),b.days,'numeric')}
 ${input('warranty',t('الضمان بالأشهر','Warranty months'),b.warranty,'numeric')}</div>
 <h3>${t('سعر الوحدة شامل الضرائب','Tax-inclusive unit prices')} (${currency()})</h3>
 <div class="cols">${p.items.map((it,j)=>input('price'+j,txt(it.name)+' <bdi>× '+money(num(it.qty))+'</bdi>',b.prices[j],'decimal')).join('')}</div>
 <div class="cols divide">${input('extra',t('رسوم إضافية للعرض','Additional charges'),b.extra,'decimal')}${input('declared',t('الإجمالي المعلن (اختياري)','Stated total (optional)'),b.declared,'decimal')}</div>
 <p class="muted">${t('أدخل الرسوم الشاملة مرة واحدة. القيم الناقصة أو غير الصالحة تمنع ترتيب العرض.','Include gross charges once. Missing or invalid required values prevent ranking.')}</p>
 ${input('notes',m(253),b.notes||'','text',m(254))}
 <div id="live" aria-live="polite"></div></div>`,cancel()+btn('saveBid','check',t('حفظ العرض','Save bid'),'primary'));
 $('#bidFields').oninput=liveBid; liveBid();
}
function readBid(){
 const b={notes:value('notes'),name:canonical(value('supplier'),p.bids[activeBid]?.name),days:value('days'),warranty:value('warranty'),compliant:value('compliant'),prices:p.items.map((_,i)=>value('price'+i)),extra:value('extra'),declared:value('declared')};
 const bids=p.bids.slice(); bids[activeBid<0?p.bids.length:activeBid]=b;
 return {...p,bids};
}
function liveBid(){
 const result=evaluate(readBid()).results[activeBid<0?p.bids.length:activeBid];
 $('#live').innerHTML=`<div class="pair"><div><small>${t('الإجمالي المحسوب','Calculated total')}</small><br><strong>${cash(result.total)}</strong></div>${status(result)}</div>${(activeBid>=0||value('supplier'))?issueList(result):''}`;
}
function saveBid(){
 const next=readBid();
 if(!review.identity(value('supplier')))fail('أدخل اسم المورّد.','Enter the supplier name.');
 if(new Set(next.bids.map(b=>review.identity(localized(b.name)))).size!==next.bids.length||evaluate(next).results.some(r=>r.issues.some(i=>i.code==='duplicate_name')))fail('اسم المورّد مسجّل بالفعل. اختر اسمًا مميزًا.','Supplier already exists. Enter a distinct name.');
 change(inspectProject(next),demo,true,activeBid<0?privacy.append(series):series);showToast(t('تم حفظ العرض في المقارنة','Bid added to this comparison'));
}
function help(){
 const items=[
 [t('كيف يُحدَّد أقل عرض؟','How is the lowest eligible bid determined?'),t('نضرب سعر كل وحدة شامل الضرائب في الكمية، ثم نجمع البنود والرسوم الإضافية مرة واحدة. تُرتّب العروض المستوفية فقط بالسعر، وتحصل الأسعار المتساوية على الترتيب نفسه.','We multiply tax-inclusive unit prices by quantities and add charges once. Only eligible bids are ranked by total, with equal prices sharing a rank.')],
 [t('متى يتوقف ترتيب العرض؟','What prevents ranking?'),t('عدم المطابقة أو تجاوز شروط المدة والميزانية أو نقص الضمان يجعل العرض غير مستوفٍ. نقص البيانات أو اختلاف الإجمالي المعلن يوقفه للمراجعة. الأولوية لعدم الاستيفاء عند اجتماع الحالتين.','Unmet specifications, excess lead time or budget, or short warranty fail the check. Missing data and total mismatches require review. Failed checks take precedence.')],
 [t('ماذا يعني تفاوت السعر؟','What does a price flag mean?'),t('عند وجود ثلاثة أسعار صالحة للبند أو أكثر، ننبّه إذا ابتعد سعر الوحدة عن وسيطها بنسبة 25٪ أو أكثر. التنبيه وحده لا يغيّر الترتيب.','With three or more valid prices for an item, deviations of 25% or more from its median are highlighted without affecting rank.')],
 [t('الخصوصية ودور الذكاء الاصطناعي','Privacy and AI'),t('الصفحة تحسب محليًا دون رفع ملفاتك أو حفظها بعد الإغلاق. تدخل تقييم المواصفات بنفسك. في حزمة المطوّرين خيار منفصل لتوليد أسئلة مراجعة بالذكاء الاصطناعي باستخدام أعداد مجمّعة فقط. القرار للجنة.','The page runs locally and does not upload or persist your files. You check the specifications. The developer toolkit includes an optional AI checklist using aggregate counts only. Decisions stay with the committee.')]
 ];
 modal(t('دليل المقارنة','Comparison guide'),items.map(([h,v])=>'<h3>'+h+'</h3><p>'+v+'</p>').join(''),btn('close',null,t('تم','Done'),'primary'));
}
function files(){
 if(locked()){
  const shares=[['book','table',m(258)],['exportResults','report',m(145)],['csv','table',m(144)]];
  modal(ic('lock',20)+' '+m(280),`<div class="tip">${m(292)} ${m(293)}</div>
   ${btn('saveVault','save',m(290)+' · JSON','primary')}<p>${m(294)}</p>
   <div class="filelist">${shares.map(([k,icon,text])=>btn(k,icon,text)).join('')}</div>`,
   btn('close',null,m(98),'plain'));return;
 }
 if(source){
  const shares=[['book','table',m(258)],['exportResults','report',m(145)],
    ['csv','table',m(144)],['backup','save',m(272)+' · JSON']];
  modal(ic('lock',20)+' '+m(272),`<p class="tip">${m(277)}</p><div class="filelist">${shares.map(([k,icon,text])=>btn(k,icon,text)).join('')}</div>`,btn('close',null,m(98),'plain'));
  return;
 }
 const entries=[['grid','table',m(240)],['book','save',m(258)],['templateFile','table',m(266)+' · XLSX'],['new','plus',t('منافسة جديدة','New tender')],['import','upload',t('استيراد CSV أو JSON','Import CSV or JSON')],['backup','save',t('حفظ المنافسة بصيغة JSON','Save tender as JSON')],['csv','table',t('تصدير بيانات العروض CSV','Export bid data CSV')],['exportResults','report',t('تصدير نتائج التقييم CSV','Export results CSV')],['sample','save',t('تنزيل نموذج CSV','Download sample CSV')],['demo','reset',t('استعادة المثال التجريبي','Restore demo')]];
 modal(t('إدارة الملفات','Manage files'),`<div class="filelist">${entries.map(([k,i,s])=>btn(k,i,s)).join('')}</div><p class="muted">${t('احفظ نسخة JSON لمتابعة العمل لاحقًا. استخدم ملف بيانات العروض لاستيراد أسعار قابلة للتعديل.','Use a JSON backup to resume later. Import the bid data CSV to edit prices.')}</p>`);
}
function imports(){
 pendingLock=null;draft=null;
 modal(t('استيراد المنافسة','Import tender'),`<div class="tip"><strong>${m(267)} · XLSX</strong><p>${m(241)}</p><div class="paste-tools">${btn('excelPick','upload',m(152)+' · XLSX','primary')+btn('grid','table',m(240),'plain')}</div></div><p>${t('اختر ملف CSV بترميز UTF-8 مطابقًا للنموذج، أو نسخة JSON محفوظة من الأداة. الحد الأقصى 8 ميغابايت.','Choose a UTF-8 CSV matching the template or an exported JSON backup. Maximum 8 MB.')}</p><div class="drop">${ic('upload',30)}${btn('pick',null,t('اختيار ملف من الجهاز','Choose a local file'),'primary')}<small>CSV · TSV · JSON</small><small>${ic('lock',15)} ${m(280)} · JSON</small></div>${btn('sample','save',t('تنزيل نموذج CSV','Download sample CSV'),'plain')}<p class="muted">${t('يمثل كل صف سعر بند واحد لمورّد واحد. تكرّر بيانات المنافسة في جميع الصفوف. راجع الملخص قبل استبدال البيانات.','Each row is one supplier’s price for one item. Repeat tender fields on every row. You can review before replacing data.')}</p>`);
}
function inspectProject(obj){
 evaluate(obj);
 const clean=(v,n=64)=>{
  if(v==null)return '';
  if(!['number','string'].includes(typeof v)||String(v).length>n||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(String(v)))fail('تأكد من طول الحقول وخلوّها من محارف التحكم.','Check field lengths and remove control characters.');
  return String(v).trim();
 };
 const seen=new Set();
 const d={title:clean(obj.title,160),ref:clean(obj.ref,160),currency:obj.currency,maxDays:clean(obj.maxDays),minWarranty:clean(obj.minWarranty),budget:clean(obj.budget),
   items:obj.items.map(x=>({name:clean(x.name,160),qty:clean(x.qty)})),
   bids:obj.bids.map(b=>{
     if(!b||typeof b.name!=='string'||!b.name.trim()||!Array.isArray(b.prices)||b.prices.length>obj.items.length)fail('تأكد من أسماء المورّدين وعدد الأسعار.','Check supplier names and price counts.');
     const name=clean(b.name,160), k=review.identity(name);
     if(!k)throw {label:190};
     if(seen.has(k))fail('هناك اسم مورّد مكرر.','Duplicate supplier name.');seen.add(k);
     return {name,notes:clean(b.notes,160),days:clean(b.days),warranty:clean(b.warranty),compliant:['yes','no','pending'].includes(b.compliant)?b.compliant:'pending',extra:clean(b.extra),declared:clean(b.declared),prices:obj.items.map((_,i)=>clean(b.prices[i]))};
   })};
 evaluate(d);return d;
}
$('#picker').addEventListener('change',async ev=>{
 const file=ev.target.files[0];ev.target.value='';if(source||!file)return;
 const token=++importToken;
 try{
  if(file.size>8388608)fail('الحد الأقصى 8 ميغابايت.','The file exceeds 8 MB.');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  const json=/\.json$/i.test(file.name);
  const data=json?JSON.parse(raw):TenderCSV.parse(raw);
  if(token!==importToken||!$('#modal').open)return;
  pendingLock=null;
  if(json && (data?.format===vault.FORMAT||Object.hasOwn(data??{},'ciphertext')||
    String(data?.format||'').startsWith('OpenTender-locked/')))return previewLocked(data);
  const d=inspectProject(data);
  if(json)d.companyNumbers=privacy.numbers(d.bids.length,data.companyNumbers);
  if(token!==importToken||!$('#modal').open)return;
  draft=d;
  const n=evaluate(d).eligibleCount;
  modal(t('معاينة الاستيراد','Review import'),`<h3>${e(d.title)}</h3><p>${money(d.items.length)} ${t('بنود','items')} · ${money(d.bids.length)} ${t('عروض','bids')} · ${money(n)} ${t('مستوفية','eligible')} · ${d.currency}</p><p>${t('سيحل الملف محل المنافسة الحالية.','This file will replace the current tender.')}</p>${btn('backup','save',t('حفظ المنافسة الحالية','Save current tender'),'plain')}`,cancel()+btn('load','check',t('اعتماد الاستيراد','Import tender'),'primary'));
 }catch(err){if(token===importToken&&$('#modal').open)error(err)}
});
function download(filename,content,type='text/csv',encrypted=false){
 if(source&&!encrypted)filename=filename.replace('OpenTender-','OpenTender-numbered-');
 const url=URL.createObjectURL(new Blob([content],{type:typeof content==='string'?type+';charset=utf-8':type}));
 const link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function resultsCSV(){
 const fields=[t('المنافسة','Tender'),t('المرجع','Reference'),t('المورّد','Supplier'),t('العملة','Currency'),t('المبلغ المعلن','Stated'),t('المبلغ المحسوب','Calculated'),t('التوريد بالأيام','Delivery days'),t('الضمان بالأشهر','Warranty months'),t('المطابقة','Specs'),t('الحالة','Status'),t('الترتيب','Rank'),t('الملاحظات','Findings'),m(255),m(269),m(253)];
 return TenderCSV.encode([fields,...sorted().map(r=>{const b=p.bids[r.index];return [verificationNotice()||localized(p.title),p.ref,localized(b.name),p.currency,b.declared,r.total??'',b.days,b.warranty,comp(b.compliant),labels()[r.status],r.rank??'',r.issues.map(i=>loc.issue(i,localized)).join(' | '),review.gap(r,a)??'',review.delta(r,b)??'',b.notes||'']})]);
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button[data-action]'); if(!button)return;
 const [action,arg]=button.dataset.action.split(':'),i=Number(arg);
 if(action!=='revealNames')awaitingReveal=false;
 if(source&&writeActions.has(action)){showToast(m(279));return}
 try{
 if(languages.handle(action,arg))return;
 switch(action){
 case 'protect':if(!locked())askPassword();break;
 case 'runVault':return runVault();
 case 'saveVault':saveVault();break;
 case 'hideNames':hideNames();break;
 case 'requestNames':requestNames();break;
 case 'revealNames':revealNames();break;
 case 'grid':sheetDraft=null;tableStart();break;
 case 'fillGrid':$('#pasteGrid').value=asText(sampleGrid());$('#pasteGrid').dataset.sample='1';break;
 case 'checkGrid':{
  const raw=$('#pasteGrid').value;
  readTable(raw,raw===asText(sampleGrid())&&($('#pasteGrid').dataset?.sample==='1'||sheetDraft?.example===true));break;}
 case 'applyGrid':readSheet(true);break;
 case 'backGrid':readSheet(false);break;
 case 'excelPick':sheetDraft=null;$('#excelPicker').click();break;
 case 'templateFile':templateFile();break;
 case 'book':exportBook();break;
 case 'review':reviewQueue();break;
 case 'copyMatrix':copyMatrix();break;
 case 'nav':view=arg;render();window.scrollTo(0,0);break;
 
 case 'close':forgetPrompt();pendingLock=null;$('#modal').close();break;
 case 'help':help();break;
 case 'files':files();break;
 case 'import':imports();break;
 case 'pick':$('#picker').click();break;
 case 'filter':filter=arg;document.querySelectorAll('.filters button').forEach(el=>{el.classList.toggle('chosen',el===button);el.setAttribute('aria-pressed',String(el===button))});$('.bid-list').innerHTML=bidRows();break;
 case 'bid':editBid(i);break;
 case 'saveBid':saveBid();break;
 case 'detail':detail(i);break;
 case 'edit':case 'new':editProject(action==='new');break;
 case 'saveProject':saveProject(!!i);break;
 case 'addItem':{
  if(document.querySelectorAll('.itemrow').length>=100)fail('الحد الأقصى 100 بند.','Maximum of 100 items.');
  $('#editItems').insertAdjacentHTML('beforeend',itemRow({name:'',qty:1},-1));$('#editItems').lastElementChild.querySelector('input').focus();break;}
 case 'removeItem':if(document.querySelectorAll('.itemrow').length===1)fail('يجب إبقاء بند واحد على الأقل.','Keep at least one item.');button.closest('.itemrow').remove();break;
 case 'delete':confirmBox(t('حذف العرض','Delete bid'),t('حذف عرض ','Delete bid from ')+supplier(i)+(loc.dir==='rtl'?'؟':'?'),'remove:'+i,t('حذف العرض','Delete bid'),true);break;
 case 'remove':change({...p,bids:p.bids.filter((_,j)=>j!==i)},demo,true,privacy.remove(series,i));break;
 case 'undo':if(undo){({p,demo,modified,dirty,series,earlierNames}=undo);undo=null;a=evaluate(p);filter='all';onlyEligible=false;searchText='';render();showToast(t('تم التراجع','Change undone'))}break;
 case 'load':
  if(pendingLock)enterLocked(pendingLock,true);
  else if(draft){view='home';change(draft,false,false,draft.companyNumbers,true)}
  else break;
  showToast(t('تم الاستيراد','Tender imported'));break;
 case 'sample':download('OpenTender-sample.csv',TenderCSV.stringify(DEMO));break;
 case 'csv':download('OpenTender-bids.csv',TenderCSV.stringify(source?.unverified?{...p,title:verificationNotice()}:p));break;
 case 'backup':backup();break;
 case 'exportResults':download('OpenTender-results.csv',resultsCSV());break;
 case 'print':window.print();break;
 case 'demo':confirmBox(t('استعادة المثال','Restore demo'),t('ستستبدل هذه الخطوة المنافسة الحالية بالمثال التجريبي.','Replace the current tender with the sample data?'),'restore',t('استعادة','Restore'));break;
 case 'restore':view='home';change(clone(DEMO),true,false,null);break;
 }
 }catch(err){error(err)}
});
document.addEventListener('change',ev=>{
 if(ev.target.id==='eligibleOnly'){onlyEligible=ev.target.checked;render();$('#eligibleOnly').focus();}
});
window.addEventListener('beforeunload',ev=>{if(dirty||formDirty){ev.preventDefault();ev.returnValue=true}});
function applyLanguage(code){
 const nextLocale=TenderI18n.create(code,LANG_PACKS);
 if(locked()){
   const numbered=vault.presentation(source.vault.visible,nextLocale);
   a=evaluate(numbered);p=numbered;searchText='';
 }else if(source){
   const {copy,comparison}=makePresentation(source.project,nextLocale);
   p=copy;a=comparison;searchText='';
 }
 lang=code;loc=nextLocale;
 $('#toast').classList.remove('visible');render();
}
$('#modal').addEventListener('input',ev=>{
 if(ev.target?.closest?.('#batch,#bidFields,.itemrow')||['projTitle','currency','budget','maxDays','minWarranty','ref','pasteGrid'].includes(ev.target?.id))formDirty=true;
});
$('#modal').addEventListener('close',()=>{
 if(!$('#modal').open){forgetPrompt();pendingLock=null;formDirty=false;sheetDraft=null;awaitingReveal=false}
});
const languages=languageController({catalog:LANG_PACKS,dialog:$('#modal'),btn,ic,esc:e,open:modal,
  download,apply:applyLanguage,current:()=>loc});
applyLanguage(languages.initial());
})();
