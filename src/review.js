/* Spreadsheet entry and export. No network, persisted state or executable formulas. */
(function(root) {
  'use strict';
  const engine=typeof module!=='undefined'&&module.exports?require('./engine.js'):root.TenderEngine;
  const numeric=engine.parseNumber;
  const value=x=>Number.isFinite(numeric(x))?numeric(x):String(x??'');
  const identity=s=>s.normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu,'')
    .trim().replace(/\s+/gu,' ').toLowerCase();
  function reject(id,...args){throw Object.assign(new Error('Review the spreadsheet.'),{label:id,params:args});}
  const MAX_LENGTH=2*1024*1024;
  function grid(text){
    if(!text.trim())reject(221);
    if(text.length>MAX_LENGTH)reject(208);
    const rows=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
    if(rows.length>101)reject(204);
    return rows.map((s,i)=>{
      const cells=s.split('\t');
      if(cells.length>102)reject(122);
      return cells.map((cell,j)=>{
        if(cell.startsWith('"')){
          if(!/^"(?:[^"]|"")*"$/.test(cell))reject(245,i+1,j+1);
          return cell.slice(1,-1).replace(/""/g,'"');
        }
        return cell;
      });
    });
  }
  // A header row with item, quantity, then one supplier per price column.
  // Native XLSX numbers are already decimal-dot values and are never re-localized.
  function parse(source,loc) {
    const file=Array.isArray(source), rows=file?source:grid(source);
    if(rows.length<2)reject(221);
    if(rows.length>101)reject(204);
    const n=rows[0].length;
    if(n<3)reject(244,1);
    if(n>102)reject(122);
    function clean(i,j,length){
      const s=String(rows[i][j]??'').trim();
      if(s.length>length || /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s))reject(245,i+1,j+1);
      return s;
    }
    const name=(i,j,seen)=>{
      const s=clean(i,j,160), k=identity(s);
      if(!k)reject(245,i+1,j+1);
      if(seen.has(k))reject(j===0?202:191,i);
      seen.add(k);
      return s;
    };
    for(let j=0;j<2;j++)if(!identity(clean(0,j,160)))reject(245,1,j+1);
    const names=new Set(),items=[],used=new Set();
    const bids=rows[0].slice(2).map((_,i)=>({
      name:name(0,i+2,names),prices:[],days:'',warranty:'',compliant:'pending',declared:'',extra:'',notes:''
    }));
    let priced=0;
    for(let i=1;i<rows.length;i++){
      if(rows[i].length!==n)reject(244,i+1);
      function read(j){
        const s=clean(i,j,64);
        if(s===''&&j>1)return '';
        // In an XLSX numeric cell the saved decimal separator is always a dot.
        // A literal comma inside text cannot be disambiguated safely here.
        if(file&&s.includes(','))reject(245,i+1,j+1);
        const raw=file?s:loc.canonicalNumber(s);
        const v=numeric(raw);
        if(!(v>0)|| (j===1&&!Number.isInteger(v)))reject(245,i+1,j+1);
        return String(v);
      }
      items.push({name:name(i,0,used),qty:read(1)});
      bids.forEach((b,k)=>{
        const v=read(k+2);
        if(v!=='')priced++;
        b.prices.push(v);
      });
    }
    if(!priced)reject(264);
    return {items,bids};
  }
  // Validate a whole rectangle before mutating any terms. Technical acceptance
  // is deliberately outside this range and always requires a separate check.
  function terms(raw,loc,row,col,total) {
    const rows=grid(raw),width=rows[0].length;
    if(row+rows.length>total||col+width>4)reject(244,row+1);
    return rows.map((cells,i)=>{
      if(cells.length!==width)reject(244,row+i+1);
      return cells.map((cell,j)=>{
        const v=cell.trim();
        if(v==='')return '';
        const n=numeric(loc.canonicalNumber(v));
        if(!Number.isFinite(n)||(col+j<2&&!Number.isInteger(n)))reject(245,row+i+1,col+j+2);
        return loc.plain(n);
      });
    });
  }
  function gap(r,a) {
    if(!a.best.length || r.total===null)return null;
    return (Math.round(r.total*100)-Math.round(a.results[a.best[0]].total*100))/100;
  }
  function delta(r,b) {
    const stated=numeric(b.declared);
    return r.total===null||!Number.isFinite(stated)?null:
      (Math.round(r.total*100)-Math.round(stated*100))/100;
  }
  const compare=(a,b)=>(a.total??Infinity)-(b.total??Infinity)||a.index-b.index;
  function ordered(a){
    return [...a.results].sort((x,y)=>(x.rank??Infinity)-(y.rank??Infinity)||compare(x,y));
  }
  // Keep each finding mapped to its supplier. A failed bid may also have unresolved checks.
  function queue(a) {
    const priority=r=>r.issues.some(i=>i.level==='review')?0:r.status==='failed'?1:2;
    return a.results.filter(r=>r.issues.length).sort((x,y)=>priority(x)-priority(y)||compare(x,y));
  }
  function workbook(p,a,loc,localize=x=>x,mark='') {
    const {m}=loc;
    const title=[mark,localize(p.title),p.ref,p.currency].filter(Boolean).join('   ·   ');
    const subtitle=[m(86)+' '+(numeric(p.budget)>0?loc.display(numeric(p.budget)):m(87)),
      m(114)+' '+loc.display(numeric(p.maxDays)),m(115)+' '+loc.display(numeric(p.minWarranty))].join('   ·   ');
    const status=r=>m(({eligible:2,review:3,failed:4})[r.status]);
    const sorted=ordered(a);
    const name=r=>localize(p.bids[r.index].name);
    const sheet=(id,cols,widths,money,rows,highlight=[])=>({title,subtitle,name:m(id),
      headers:cols.map(i=>m(i)),widths,money,rows,highlight});
    const main=sheet(267,[63,67,165,64,255,92,269,74,125,126,164,166,253],
      [34,22,14,25,29,24,28,23,22,22,28,18,57],[3,4,5,6,7],
      sorted.map(r=>{
        const b=p.bids[r.index];
        return [name(r),status(r),r.rank,r.total,gap(r,a),value(b.declared),delta(r,b),value(b.extra||0),
          value(b.days),value(b.warranty),m(({yes:5,no:6,pending:7})[b.compliant]??7),r.issues.length,b.notes||''];
      }),sorted.flatMap((r,i)=>r.rank===1?[i]:[]));
    const findings=sheet(250,[63,67,68,72,166,253],[34,23,24,33,72,52],[],
      queue(a).flatMap(r=>r.issues.map(i=>[name(r),status(r),m(({info:232,review:3,fail:233})[i.level]),
        i.itemIndex==null?'':localize(p.items[i.itemIndex].name),loc.issue(i,localize),p.bids[r.index].notes||''])));
    const detail=sheet(12,[63,67,72,73,268,102,56],[32,22,39,16,24,26,60],[4,5],
      sorted.flatMap(r=>{
        const flags=new Map(r.issues.filter(i=>i.code==='price_outlier').map(i=>[i.itemIndex,loc.issue(i,localize)]));
        return p.items.map((it,j)=>[name(r),status(r),localize(it.name),value(it.qty),
          value(p.bids[r.index].prices[j]),r.lines[j],flags.get(j)||'']);
      }));
    const matrix={name:m(69),title,subtitle,headers:[m(72),m(73),...sorted.map(name)],
      widths:[36,15,...sorted.map(()=>25)],money:sorted.map((_,i)=>i+2),
      rows:p.items.map((it,j)=>[localize(it.name),value(it.qty),...sorted.map(r=>value(p.bids[r.index].prices[j]))])};
    return {rtl:loc.dir==='rtl',sheets:[main,findings,matrix,detail]};
  }
  const api={parse,grid,terms,gap,delta,ordered,queue,workbook,identity};
  root.TenderReview=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
