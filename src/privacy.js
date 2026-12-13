/* Make a separate display/export project so no view needs the original identifiers.
 * A number is local to one tender. Identity and price rank are independent.
 */
(function(root) {
  'use strict';
  const engine=typeof module!=='undefined'&&module.exports?require('./engine'):root.TenderEngine;
  const pad=n=>String(n).padStart(3,'0');

  function numbers(count,previous) {
    const valid=n=>Number.isSafeInteger(n)&&n>0&&n<1_000_000_000;
    const ids=previous?.ids;
    if(Array.isArray(ids)&&ids.length===count&&Array.from(ids).every((v,i)=>valid(v)&&(!i||v>ids[i-1]))){
      const min=(ids[ids.length-1]||0)+1;
      return {ids:ids.slice(),next:valid(previous.next)&&previous.next>=min?previous.next:min};
    }
    return {ids:Array.from({length:count},(_,i)=>i+1),next:count+1};
  }
  function append(series) {
    return {ids:series.ids.concat(series.next),next:series.next+1};
  }
  function remove(series,index) {
    return {ids:series.ids.filter((_,i)=>i!==index),next:series.next};
  }
  // Only numbers and an explicit invalid marker can pass through numeric fields.
  // An invalid charge or declared total must never become an optional blank.
  function numeric(raw){
    if(raw==null||String(raw).trim()==='')return '';
    const n=engine.parseNumber(raw);
    return Number.isFinite(n)?n:'?';
  }
  const key=s=>String(s).normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\p{Default_Ignorable_Code_Point}\u0640]/gu,'')
    .replace(/[^\p{L}\p{N}]/gu,'');
  function project(source,series,loc,localize=s=>s,earlierNames=[]) {
    if(series.ids.length!==source.bids.length)throw Error('Invalid numbering');
    const label=(id,fallback)=>{
      const s=loc.m(id);
      return s.length<=100 && key(s)?s:fallback;
    };
    const supplier=label(273,'Company'), line=label(72,'Item');
    // Keep useful item labels. Replace the entire label if it contains a known
    // name, even across spacing, diacritics or separators. Never copy notes.
    const names=[...new Set([...earlierNames,...source.bids.map(b=>b.name)].flatMap(name=>[name,localize(name)]))];
    const tokens=names.map(key).filter(Boolean);
    const matches=s=>{const k=key(s);return tokens.some(v=>k.includes(v))||names.some(n=>n&&s.includes(n))};
    const used=new Set();
    const items=source.items.map((it,j)=>{
      let name=localize(it.name);
      if(!key(name)||name.length>160||matches(name)||matches(it.name)||used.has(key(name))){
        name=line+' '+pad(j+1);
        while(used.has(key(name)))name+='x';
      }
      used.add(key(name));
      return {name,qty:numeric(it.qty)};
    });
    return {
      title:label(9,'Bid comparison'),ref:'',currency:source.currency,
      maxDays:numeric(source.maxDays),minWarranty:numeric(source.minWarranty),budget:numeric(source.budget),
      items,bids:source.bids.map((b,i)=>({
        name:supplier+' '+pad(series.ids[i]),
        days:numeric(b.days),warranty:numeric(b.warranty),
        compliant:b.compliant==='yes'?'yes':b.compliant==='no'?'no':'pending',
        prices:b.prices.map(numeric),extra:numeric(b.extra),declared:numeric(b.declared)
      }))
    };
  }
  const api=Object.freeze({numbers,append,remove,pad,project});
  root.TenderPrivacy=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
