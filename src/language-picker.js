// UI-only language packs. This module has no access to bids, imports or project state.
function languageController({catalog,dialog,btn,ic,esc,open,download,apply,current}) {
  const I=TenderI18n;
  const originals=new Set(Object.keys(catalog));
  const key='opentender.lang.v1';
  const names=new Map();
  // Some browsers have limited ICU locale data and otherwise show an English name.
  const nativeNames={af:'Afrikaans',az:'Azərbaycanca',bn:'বাংলা',bs:'Bosanski',ckb:'کوردیی ناوەندی',da:'Dansk',
    el:'Ελληνικά',et:'Eesti',fa:'فارسی',fil:'Filipino',ha:'Hausa',he:'עברית',hi:'हिन्दी',hr:'Hrvatski',
    id:'Bahasa Indonesia',is:'Íslenska',kk:'Қазақ тілі',km:'ខ្មែរ',lt:'Lietuvių',lv:'Latviešu',mn:'Монгол',
    mr:'मराठी',ms:'Bahasa Melayu',nb:'Norsk bokmål',pa:'ਪੰਜਾਬੀ',ps:'پښتو',sk:'Slovenčina',sl:'Slovenščina',
    so:'Soomaali',sq:'Shqip',sr:'Српски',sw:'Kiswahili',ta:'தமிழ்',ur:'اردو',uz:'O‘zbekcha',zu:'isiZulu',
    'zh-Hans':'简体中文','zh-Hant':'繁體中文'};
  const languageName=(code,inLang=code)=>{
    if(code===inLang&&Object.hasOwn(nativeNames,code))return nativeNames[code];
    const cacheKey=code+'|'+inLang;
    if(!names.has(cacheKey)) names.set(cacheKey,I.label(code,inLang));
    return names.get(cacheKey);
  };
  const initial=()=>{
    try {
      const requested=new URLSearchParams(location.search).get('lang');
      return I.match(requested || localStorage.getItem(key),catalog) || 'ar';
    }catch{return 'ar'}
  };
  function choose(code) {
    if(!Object.hasOwn(catalog,code)) return;
    try { if(originals.has(code)) localStorage.setItem(key,code) }catch{}
    try {
      const url=new URL(location.href);
      if(url.searchParams.has('lang') && originals.has(code)) {
        url.searchParams.set('lang',code);history.replaceState(null,'',url.href);
      }
    }catch{}
    dialog.close();
    apply(code);
  }
  const $=sel=>document.querySelector(sel);
  const normalize=x=>x.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('_','-').trim();
  const known='aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu fil ckb yue zh-Hans zh-Hant sr-Latn'.split(' ');
  let task;
  function stop(){task?.abort();task=null}
  dialog.addEventListener('close',stop);
  function menu() {
    stop();
    const {m,locale}=current();
    const codes=Object.keys(catalog);
    const first=[locale,'ar','en'];
    const choices=[...new Set([...first,...codes.sort((a,b)=>languageName(a,locale).localeCompare(languageName(b,locale),locale))])];
    const list=choices.map(tag=>({tag, own:languageName(tag), label:languageName(tag,locale),
      search:normalize([tag,languageName(tag),languageName(tag,locale),languageName(tag,'en'),languageName(tag,'ar'),
        ({'zh-Hans':'zh cn chinese simplified mandarin 中文 简体中文','zh-Hant':'zh tw chinese traditional 中文 繁體中文','nb':'no norsk norwegian','fil':'tl tagalog','pt':'pt-BR português','fa':'فارسی فارسي الفارسية farsi'})[tag]||''].join(' '))}));
    open(ic('globe',22)+' '+esc(m(8))+' <small class="counter">'+codes.length+'</small>',
      '<div class="language-search"><input id="langSearch" type="search" dir="auto" aria-label="'+esc(m(14))+'" autocomplete="off" placeholder="'+esc(m(227))+'"></div>'+
      '<div class="languages" id="languageChoices"></div>',
      btn('otherLanguages','plus',m(170),'plain')+
      (originals.has(locale)?'':btn('saveLang','save',m(28),'plain'))+btn('close',null,m(98)), 'lang-dialog');
    const search=$('#langSearch'),out=$('#languageChoices');
    function draw(){
      const q=normalize(search.value);
      const found=list.filter(row=>q.split(/\s+/u).every(chunk=>row.search.includes(chunk)));
      if(q)found.sort((a,b)=>Number(normalize(b.tag)===q)-Number(normalize(a.tag)===q));
      out.innerHTML=found.map(({tag,own,label})=>'<button class="language-row '+(tag===locale?'selected':'')+'" data-action="setLang:'+tag+'" type="button" aria-pressed="'+(tag===locale)+'">'+
       '<span><bdi lang="'+tag+'">'+esc(own)+'</bdi><small>'+esc(label===own?tag.toUpperCase():label)+'</small></span>'+(tag===locale?ic('ok',19):'')+'</button>').join('')||'<div class="empty">'+esc(m(228))+'</div>';
      $('.lang-dialog .dialogbody').scrollTop=0;
    }
    search.oninput=draw;
    search.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing)out.querySelector('button')?.click()};
    draw();
  }
  function others() {
    stop();
    const {m,locale}=current();
    const codes=known.filter(code=>!Object.hasOwn(catalog,code) && code!=='zh');
    const native=!!globalThis.Translator?.create;
    open(m(170),
      '<label>'+m(8)+'<select id="otherLanguage">'+codes.map(code=>[code,languageName(code,locale)]).sort((a,b)=>a[1].localeCompare(b[1],locale)).map(([code,name])=>'<option value="'+code+'">'+esc(name)+' ('+code+')</option>').join('')+'</select></label>'+
      '<input id="otherTag" aria-label="BCP 47" placeholder="BCP 47 · cy, yue, sr-Latn…" dir="ltr" maxlength="35">'+
      (native?'<div class="translate-row">'+btn('localTranslate','globe',m(225)+' · AI','primary')+'<small>English → '+m(8)+'</small></div>':'')+
      '<div id="langProgress" role="status"></div><div class="pack-tools">'+
      btn('template','save',m(226),'plain')+btn('readPack','upload',m(225)+' · JSON','plain')+'</div>'+
      '<input hidden type="file" id="packFile" accept=".json,application/json">',
      btn('lang',null,m(229))+btn('close',null,m(98)), 'lang-extra');
    function reflectTarget(){
      if(!native)return;
      const label=$('.translate-row small');
      try{ label.textContent='English → '+languageName(target()); }
      catch { label.textContent='BCP 47' }
    }
    $('#otherLanguage').onchange=()=>{$('#otherTag').value='';reflectTarget()};
    $('#otherTag').oninput=reflectTarget;
    reflectTarget();
    $('#packFile').onchange=async ev=>{
      const file=ev.target.files[0];if(!file)return;
      ev.target.value='';
      try{
        if(file.size>1024*1024)throw Error();
        const obj=JSON.parse(await file.text());
        if(!dialog.open||!$('#packFile'))return;
        if(obj.format!=='OpenTender/1')throw Error();
        const tag=I.canonical(obj.locale);
        // Retain earlier custom translations, with English for the newly added strings.
        if(Array.isArray(obj.messages)&&[240,270,280].includes(obj.messages.length)) obj.messages.push(...catalog.en.slice(obj.messages.length));
        if(JSON.stringify(obj.messages)===JSON.stringify(catalog.en))throw Error();
        if(originals.has(tag))throw Error();
        catalog[tag]=I.validate(obj.messages,catalog.en);
        choose(tag);
      }catch{warn(m(224))}
    };
  }
  function warn(msg){
    const err=$('#modal .error');
    if(err){err.hidden=false;err.textContent=msg}
  }
  function target(){
    const tag=I.canonical($('#otherTag').value.trim()||$('#otherLanguage').value);
    if(originals.has(tag))throw Error();
    return tag;
  }
  function pack(tag,messages) {
    const data={format:'OpenTender/1',locale:tag,messages};
    download('OpenTender-'+tag+'.json',JSON.stringify(data,null,2),'application/json');
  }
  // Translate interface labels only, via a browser's built-in on-device model.
  // Never send names, bid data or amounts. Abort instead of mixing partial results.
  async function localTranslate() {
    stop();
    const {m}=current(), controller=task=new AbortController();
    const status=$('#langProgress'), signal=controller.signal;
    let machine;
    const submit=$('[data-action="localTranslate"]');
    try {
      const tag=target();
      const options={sourceLanguage:'en',targetLanguage:tag};
      submit.disabled=true;
      $('#modal .error').hidden=true;
      status.textContent='English → '+languageName(tag)+' …';
      machine=await globalThis.Translator.create({...options,signal,monitor(monitor){
        monitor.addEventListener('downloadprogress',e=>{status.textContent=Math.round(100*e.loaded)+'%'});
      }});
      const values=[];
      for(const source of catalog.en){
        if(signal.aborted)return;
        const translated=await machine.translate(source,{signal});
        values.push(translated.replace(/\{\s*([01])\s*\}/g,'{$1}'));
        status.textContent=values.length+' / '+catalog.en.length;
      }
      if(signal.aborted)return;
      if(values.every((value,i)=>value===catalog.en[i]))throw Error();
      catalog[tag]=I.validate(values,catalog.en);
      choose(tag);
    } catch {
      if(!signal.aborted)warn(m(228)+' '+m(225)+' · JSON');
    } finally {machine?.destroy?.();submit.disabled=false;status.textContent=''}
  }
  function handle(action,arg) {
    try {
      switch(action) {
        case 'lang':menu();return true;
        case 'setLang':choose(arg);return true;
        case 'otherLanguages':others();return true;
        case 'readPack':$('#packFile').click();return true;
        case 'template':pack(target(),catalog.en);return true;
        case 'localTranslate':localTranslate();return true;
        case 'saveLang':pack(current().locale,current().messages);return true;
      }
    }catch{warn(current().m(224));return true}
    return false;
  }
  function button(){
    const {m,locale}=current();
    return btn('lang','globe','<bdi>'+esc(languageName(locale))+'</bdi>','plain lang-trigger','aria-haspopup="dialog" aria-label="'+esc(m(8)+' · '+languageName(locale))+'"');
  }
  return {initial,button,handle};
}
