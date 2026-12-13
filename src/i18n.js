// Shared display layer for the browser and the offline CLI. No bid logic lives here.
(function (root) {
  'use strict';
  const len = 300;
  const marks = text => (text.match(/\{\d+\}/g) || []).sort().join(' ');
  function validate(messages, reference) {
    if (!Array.isArray(messages) || messages.length !== len) throw new Error('Invalid language file.');
    return Array.from(messages, (s, i) => {
      if (typeof s !== 'string' || !s.trim() || s.length > 1400 ||
        /[<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s) ||
        (reference && marks(s) !== marks(reference[i]))) throw new Error('Invalid language file.');
      // These are visible labels, never HTML. Disallow entity syntax and normalize quotes in labels.
      if (/&(?:#|[a-z0-9]+;)/i.test(s)) throw new Error('Invalid language file.');
      return s.trim().replaceAll('"', '”');
    });
  }
  function parse(text,ref) {
    const lines=text.trim().split(/\r?\n/);
    const entries = lines.flatMap((line,i)=>{
      if (!line.startsWith(String(i*10).padStart(3,'0')+' ') || line.split('|').length!==10)
        throw Error('Invalid row '+(i+1));
      return line.slice(4).split('|');
    });
    return validate(entries,ref);
  }
  function canonical(code) {
    if (typeof code !== 'string' || !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code) || code.length>35)
      throw Error('Invalid language file.');
    return new Intl.Locale(code).baseName;
  }
  function direction(tag) {
    const locale=new Intl.Locale(tag);
    const script=locale.maximize().script;
    if (script) return /^(Arab|Hebr|Syrc|Thaa|Nkoo|Adlm|Rohg|Samr|Mand|Mend|Yezi|Armi|Avst|Phnx|Phli|Prti|Sogd|Sogo|Narb|Sarb|Palm|Nbat|Lydi|Khar|Chrs|Hatr|Hung|Ougr|Gara)$/.test(script)?'rtl':'ltr';
    return /^(ar|azb|dv|fa|he|ks|ku-Arab|ps|sd|ur|ug|yi)$/.test(tag)?'rtl':'ltr';
  }
  function label(tag, language=tag) {
    try { return new Intl.DisplayNames([language],{type:'language'}).of(tag)||tag; }
    catch {return tag;}
  }
  function match(tag,catalog) {
    try {
      const code=canonical(tag), loc=new Intl.Locale(code);
      const candidates=[code,loc.language+'-'+loc.maximize().script,loc.language];
      for (const candidate of candidates) if (Object.hasOwn(catalog,candidate)) return candidate;
    } catch {}
    return null;
  }
  function fmt(s,params){
    return s.replace(/\{(\d+)\}/g,(_,i)=>String(params[i]??''));
  }
  const issueIndex={
    late_delivery:180,short_warranty:181,over_budget:182,total_mismatch:183,
    invalid_price:186,invalid_extra:187,invalid_declared:188,line_limit:189,
    missing_name:190,duplicate_name:191,invalid_days:192,invalid_warranty:193,
    pending:194,extra_prices:195,total_limit:196,noncompliant:6
  };
  const errorPatterns=[
    [/Enter a tender title/,197],[/supported currency|Use SAR/,198],[/delivery limit|minimum warranty/,223],
    [/valid budget/,199],[/between 1 and 100 items/,200],[/at most 100 bids|100 suppliers/,122],
    [/name for item/,201],[/duplicate name/,202],[/whole quantity for item/,203],
    [/supplier already exists/i,191],[/Each bid row|supplier name\.$/,190],
    [/UTF-8/,210],[/CSV is too large/,206],[/quoted field|near a quote/,211],
    [/Invalid columns/,212],[/10,000 data/,213],[/Expected 15 fields|Too many columns/,214],
    [/Conflicting tender/,215],[/Missing item name/,216],[/Duplicate item/,217],
    [/Item quantity/,218],[/Duplicate supplier and item/,219],[/Conflicting supplier/,220],
    [/Use yes, no or pending/,222]
  ];
  function create(locale,catalog) {
    const messages=catalog[locale], en=catalog.en;
    const base=locale==='ar'?'ar-EG-u-nu-latn':locale==='en'?'en-GB':locale;
    const format=new Intl.NumberFormat(base,{maximumFractionDigits:3});
    const percent=new Intl.NumberFormat(base,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1});
    const plain=new Intl.NumberFormat(base,{useGrouping:false,maximumFractionDigits:2});
    const display=x=>Number.isFinite(x)?format.format(x).replace(/\p{Cf}/gu,''):'—';
    const index=new Map(en.map((str,i)=>[str,i]));
    const translate=(ar,english)=>{
      if(locale==='ar')return ar;
      if(locale==='en')return english;
      const id=index.get(english.trim());
      return id===undefined?english:messages[id]+(english.endsWith(' ')?' ':'');
    };
    function issue(i,localize=s=>s){
      if(locale==='ar')return i.ar;
      const id=i.code==='price_outlier'?(i.high?184:185):issueIndex[i.code];
      if(id==null) return i.en;
      if(locale==='en' && i.itemIndex==null) return i.en;
      return fmt(messages[id],(i.args||[]).map(v=>typeof v==='number'?display(v):localize(v)));
    }
    function problem(err){
      if(err[locale] && (locale==='ar'||locale==='en'))return err[locale];
      const english=err.en||err.message||'';
      const line=/^Line (\d+) — /.exec(english);
      const source=english.replace(/^Line \d+ — /,'');
      const id=index.get(source)??errorPatterns.find(([re])=>re.test(source))?.[1]??99;
      const arg=source.match(/\d+/)?.[0]||'';
      return (line?fmt(messages[209],[line[1]])+' · ':'')+fmt(messages[id],[arg]);
    }
    // The UI may display commas, local group marks and native digits.
    // Persist ungrouped decimal values so changing language never reinterprets a bid.
    const parts=format.formatToParts(12345.6);
    const decimal=parts.find(p=>p.type==='decimal')?.value||'.';
    const group=parts.find(p=>p.type==='group')?.value||'';
    function ascii(v){
      return String(v??'').trim().normalize('NFKC').replace(/\p{Cf}/gu,'').replace(/\p{Nd}/gu,digit=>{
        let n=digit.codePointAt(0),first=n;
        while (first>0 && /\p{Nd}/u.test(String.fromCodePoint(first-1))) first--;
        return String((n-first)%10);
      }).replaceAll('٫','.').replaceAll('٬',',');
    }
    function canonicalNumber(v){
      const s=ascii(v);
      if(!s)return s;
      // Accept ungrouped input with either a locale decimal mark or a dot.
      if(/^\d*(?:\.\d{1,2})?$/.test(s))return s;
      if(decimal===',' && /^\d*,\d{1,2}$/.test(s))return s.replace(',','.');
      const div=group.normalize('NFKC').replaceAll('٬',',');
      if(div && s.includes(div)){
        const [int,frac,...extra]=s.split(decimal==='٫'?'.':decimal);
        const integer=int.split(div).join('');
        const expected=ascii(format.format(Number(integer)));
        if(!extra.length && /^\d+$/.test(integer) && expected===int && (frac==null||/^\d{1,2}$/.test(frac)))
          return integer+(frac==null?'':'.'+frac);
      }
      // In a comma-decimal locale 1,000 is never silently treated as 1,000 units.
      if(decimal===',' && s.includes(','))return s.replaceAll(',','.');
      return s;
    }
    return {locale,base,dir:direction(locale),messages,translate,display,issue,problem,canonicalNumber,
      plain:x=>plain.format(x),percent:x=>percent.format(x),m:(id,...args)=>fmt(messages[id],args)};
  }
  const api={parse,validate,canonical,direction,label,match,create,marks};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.TenderI18n=api;
})(globalThis);
