/* Password-protected originals. The numbered part is deliberately readable.
 * Its content is authenticated with the original when the password is supplied.
 * v1 fixes all algorithms and work factors. No file-controlled crypto parameters.
 */
(function(root) {
  'use strict';
  const FORMAT='OpenTender-locked/1', ITERATIONS=600000;
  const MAX=8*1024*1024;
  const cryptoAPI=()=>root.crypto;
  const available=()=>!!(cryptoAPI()?.subtle?.deriveKey && cryptoAPI().getRandomValues &&
    typeof TextEncoder==='function' && typeof TextDecoder==='function' &&
    typeof btoa==='function' && typeof atob==='function');
  function check(ok){if(!ok)throw new Error('Invalid encrypted file.');}
  function passwordOK(s){
    return typeof s==='string' && s.length<=1024 && !/[\uD800-\uDFFF]/u.test(s)
      && Array.from(s.normalize('NFC').trim()).length>=15;
  }
  const utf8=s=>new TextEncoder().encode(s);
  function encode(data) {
    const bytes=new Uint8Array(data);
    let str='';
    for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(str);
  }
  function decode(s,min,max){
    check(typeof s==='string' && s.length<=4*Math.ceil(max/3) && s.length%4===0 &&
      !/[^A-Za-z0-9+/=]/.test(s));
    const raw=atob(s);
    check(raw.length>=min && raw.length<=max && btoa(raw)===s);
    return Uint8Array.from(raw,c=>c.charCodeAt(0));
  }
  function fields(o,list){
    check(o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).length===list.length &&
      list.every(k=>Object.hasOwn(o,k)));
  }
  const header=['format','kdf','iterations','algorithm','salt','iv','visible','ciphertext'];
  const publicKeys=['ids','demo','modified','currency','maxDays','minWarranty','budget','items','bids'];
  const bidKeys=['days','warranty','compliant','declared','extra','prices'];
  function validateVisible(v){
    fields(v,publicKeys);
    check(Array.isArray(v.items)&&v.items.length>0&&v.items.length<=100&&
      Array.isArray(v.bids)&&v.bids.length<=100&&Array.isArray(v.ids)&&v.ids.length===v.bids.length);
    check(typeof v.demo==='boolean'&&typeof v.modified==='boolean'&&
      ['SAR','USD','EUR','AED'].includes(v.currency));
    const number=n=>(typeof n==='number'&&Number.isFinite(n)&&n>=0)||n===''||n==='?';
    check([v.maxDays,v.minWarranty,v.budget].every(number));
    check(v.ids.every((n,i)=>Number.isSafeInteger(n)&&n>0&&n<1000000000&&(!i||n>v.ids[i-1])));
    for(const item of v.items){
      fields(item,['name','qty']);
      check(typeof item.name==='string'&&item.name.length<=160&&item.name.trim()&&
        !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(item.name)&&number(item.qty));
    }
    for(const b of v.bids){
      fields(b,bidKeys);
      check(['yes','no','pending'].includes(b.compliant)&&[b.days,b.warranty,b.extra,b.declared].every(number));
      check(Array.isArray(b.prices)&&b.prices.length===v.items.length&&b.prices.every(number));
    }
  }
  function validate(file){
    fields(file,header);
    check(file.format===FORMAT && file.algorithm==='AES-256-GCM' && file.kdf==='PBKDF2-SHA256' &&
      file.iterations===ITERATIONS);
    validateVisible(file.visible);
    decode(file.salt,16,16);decode(file.iv,12,12);decode(file.ciphertext,17,MAX);
    return file;
  }
  // Construct from the privacy projection, never by spreading a raw bid or project.
  function visible(p,ids,demo,modified){
    const data={ids:[...ids],demo,modified,currency:p.currency,maxDays:p.maxDays,
      minWarranty:p.minWarranty,budget:p.budget,
      items:p.items.map(it=>({name:it.name,qty:it.qty})),
      bids:p.bids.map(b=>({days:b.days,warranty:b.warranty,compliant:b.compliant,
        declared:b.declared,extra:b.extra,prices:[...b.prices]}))};
    validateVisible(data);
    return data;
  }
  function presentation(v,loc){
    validateVisible(v);
    const prefix=loc.m(273).length<=100?loc.m(273):'Company';
    return {title:loc.m(9).length<=160?loc.m(9):'Bid comparison',ref:'',currency:v.currency,
      maxDays:v.maxDays,minWarranty:v.minWarranty,budget:v.budget,
      items:v.items.map(it=>({...it})),bids:v.bids.map((b,i)=>({...b,prices:[...b.prices],
        name:prefix+' '+String(v.ids[i]).padStart(3,'0')}))};
  }
  // Fixed field ordering survives JSON whitespace and key-order changes.
  function params(file){
    const v=file.visible;
    const publicValues=[v.ids,v.demo,v.modified,v.currency,v.maxDays,v.minWarranty,v.budget,
      v.items.map(i=>[i.name,i.qty]),v.bids.map(b=>bidKeys.map(k=>b[k]))];
    const aad=[file.format,file.kdf,file.iterations,file.algorithm,file.salt,file.iv,publicValues];
    return {name:'AES-GCM',tagLength:128,iv:decode(file.iv,12,12),additionalData:utf8(JSON.stringify(aad))};
  }
  async function derive(password,file,usage){
    check(available()&&passwordOK(password));
    const subtle=cryptoAPI().subtle;
    const bytes=utf8(password.normalize('NFC'));
    try{
      const material=await subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey']);
      return await subtle.deriveKey({name:'PBKDF2',salt:decode(file.salt,16,16),iterations:ITERATIONS,
        hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,[usage]);
    }finally{bytes.fill(0)}
  }
  async function seal(password,view,original){
    check(available()&&passwordOK(password));validateVisible(view);
    const random=n=>encode(cryptoAPI().getRandomValues(new Uint8Array(n)));
    const file={format:FORMAT,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,algorithm:'AES-256-GCM',
      salt:random(16),iv:random(12),visible:view};
    const alg=params(file),bytes=utf8(JSON.stringify(original));
    try {
      check(bytes.length<MAX);
      const key=await derive(password,file,'encrypt');
      file.ciphertext=encode(await cryptoAPI().subtle.encrypt(alg,key,bytes));
      check(utf8(JSON.stringify(file)).length<=MAX);
      return file;
    }finally{bytes.fill(0)}
  }
  async function open(password,file){
    validate(file);
    const alg=params(file),ct=decode(file.ciphertext,17,MAX);
    const key=await derive(password,file,'decrypt');
    const plain=new Uint8Array(await cryptoAPI().subtle.decrypt(alg,key,ct));
    try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain))}
    finally{plain.fill(0)}
  }
  const api=Object.freeze({FORMAT,available,passwordOK,visible,presentation,validate,seal,open});
  root.TenderVault=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
