// Offline OOXML writer for comparison snapshots. No macros, links or formula cells.
(function (root) {
  'use strict';

  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006';
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const clean = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '\uFFFD');
  const esc = value => clean(value).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');

  function sheetNames(sheets) {
    const seen = new Set(['HISTORY']);  // reserved worksheet name
    return sheets.map((sheet, idx) => {
      const base = clean(sheet.name).replace(/[\\/?*:[\]\t\r\n]/g,' ').replace(/^['\s]+|['\s]+$/g,'') || 'Sheet '+(idx+1);
      let name, n = 1;
      do {
        const suffix = n === 1 ? '' : ' (' + n + ')';
        name = base.slice(0,31-suffix.length).replace(/[\uD800-\uDBFF]$/,'').replace(/['\s]+$/,'') + suffix;
        n++;
      } while (seen.has(name.toUpperCase()));
      seen.add(name.toUpperCase());
      return name;
    });
  }

  // Stored ZIP entries keep the file portable and synchronous, even offline.
  const table = Uint32Array.from({length:256}, (_,n) => {
    for (let i=0;i<8;i++) n = (n>>>1) ^ ((n&1) ? 0xedb88320 : 0);
    return n;
  });
  function zip(entries) {
    const enc = new TextEncoder(), files = [], directory = [];
    let offset = 0, size = 0;
    function header(n,sig) {
      const buf = new Uint8Array(n), view = new DataView(buf.buffer);
      const u16 = (i,v) => view.setUint16(i,v,true);
      const u32 = (i,v) => view.setUint32(i,v,true);
      u32(0,sig);
      return {buf,u16,u32};
    }
    for (const [name,content] of entries) {
      const filename = enc.encode(name), data = enc.encode(content);
      let crc = -1;
      for (let i=0;i<data.length;i++) crc = table[(crc^data[i])&255] ^ (crc>>>8);
      const local = header(30,0x04034b50), central = header(46,0x02014b50);
      local.u16(4,20);
      local.u16(6,0x0800);
      local.u16(12,33); // DOS date 1980-01-01
      local.u32(14,~crc);
      local.u32(18,data.length);
      local.u32(22,data.length);
      local.u16(26,filename.length);
      central.u16(4,20);
      central.buf.set(local.buf.subarray(4),6);
      central.u32(42,offset);
      files.push(local.buf,filename,data);
      directory.push(central.buf,filename);
      offset += local.buf.length + filename.length + data.length;
      size += central.buf.length + filename.length;
    }
    if (offset+size >= 0xffffffff) throw new RangeError('Workbook too large.');
    const end = header(22,0x06054b50);
    end.u16(8,entries.length);
    end.u16(10,entries.length);
    end.u32(12,size);
    end.u32(16,offset);
    const result = new Uint8Array(offset+size+22);
    let at = 0;
    for (const chunk of [...files,...directory,end.buf]) {
      result.set(chunk,at);
      at += chunk.length;
    }
    return result;
  }

  function styles(rtl) {
    const fonts = [[11,'18393B'],[16,'FFFFFF',true],[11,'115648'],[11,'FFFFFF',true],[11,'075648',true]];
    const fills = ['183F42','E5F5EF','006D5D','FFFFFF','F2F8F7','D6F2E7'];
    const definitions = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    function xf(font,fill,format=0) {
      const align = format ? 'right' : rtl ? 'right' : 'left';
      definitions.push('<xf numFmtId="'+format+'" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" '+
        'applyFont="1" applyFill="1" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="'+align+
        '" vertical="center" indent="1" '+(format?'shrinkToFit="1" readingOrder="1"':'wrapText="1"')+'/></xf>');
    }
    xf(1,2); xf(2,3); xf(3,4);
    // Alternating paper rows and highlighted bids each have text, quantity and money styles.
    for (const fill of [5,6,7]) for (const format of [0,1,164]) xf(fill === 7 ? 4 : 0,fill,format);
    return xml+'<styleSheet xmlns="'+main+'">'+
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;[Red](#,##0.00);0.00"/></numFmts>'+
      '<fonts count="'+fonts.length+'">'+fonts.map(([size,rgb,bold]) =>
        '<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="FF'+rgb+'"/><name val="Calibri"/></font>').join('')+'</fonts>'+
      '<fills count="'+(fills.length+2)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
      fills.map(rgb=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+rgb+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+
      '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
      '<cellXfs count="'+definitions.length+'">'+definitions.join('')+'</cellXfs>'+
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }

  function column(index) {
    let result = '';
    for (let i=index+1;i>0;i=Math.floor((i-1)/26)) result = String.fromCharCode(65+(i-1)%26)+result;
    return result;
  }
  function cell(ref,style,value) {
    const start = '<c r="'+ref+'" s="'+style+'"';
    if (value == null || value === '') return start+'/>';
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new TypeError('Invalid number at '+ref);
      return start+' t="n"><v>'+value+'</v></c>';
    }
    if (typeof value !== 'string' || value.length > 32767) throw new RangeError('Invalid text at '+ref);
    // Escape Excel's special hexadecimal sequences, keeping user text literal.
    const text = esc(value).replace(/_x(?=[a-fA-F0-9]{4}_)/g,'_x005F_x').replace(/\r/g,'&#13;');
    return start+' t="inlineStr"><is><t xml:space="preserve">'+text+'</t></is></c>';
  }
  function lines(value,width) {
    if (typeof value !== 'string') return 1;
    const fit = Math.max(4, Math.floor((width-3)*0.90));
    return value.split(/\r?\n/).reduce((sum,part) => {
      const units = part.replace(/[\u2E80-\uA4CF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/g,'xx').length;
      return sum + Math.max(1,Math.ceil(units/fit));
    },0);
  }
  function worksheet(sheet,rtl) {
    const {headers,rows=[],widths=[],money=[],highlight=[]} = sheet;
    if (!Array.isArray(headers) || !headers.length || headers.length>16384 || rows.length>1048573)
      throw new RangeError('Invalid worksheet dimensions.');
    const template = sheet.template === true, head = template ? 1 : 3, freeze = template ? 2 : 1;
    const cols = Array.from(headers,(_,i)=>column(i)), last = cols[cols.length-1], bottom = rows.length+head;
    const pivot = column(freeze)+(head+1);
    const currency = new Set(money), marks = new Set(highlight);
    const sizes = cols.map((_,i)=>Math.max(currency.has(i)?21:10,Math.min(120,Number(widths[i]) || (i?22:30))));
    const full = sizes.reduce((a,b)=>a+b,0);
    const startRow = (n,h) => '<row r="'+n+'" ht="'+Math.min(405,h)+'" customHeight="1">';
    function banner(n,text) {
      const height = n===1 ? 18+25*lines(text,full*0.65) : 12+18*lines(text,full);
      return startRow(n,height)+cols.map((c,i)=>cell(c+n,n,i===0?text:null)).join('')+'</row>';
    }
    const parts = [xml+'<worksheet xmlns="'+main+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'+
      '<dimension ref="A1:'+last+bottom+'"/><sheetViews><sheetView workbookViewId="0" showGridLines="0" rightToLeft="'+(rtl?1:0)+'">'+
      '<pane xSplit="'+freeze+'" ySplit="'+head+'" topLeftCell="'+pivot+'" activePane="bottomRight" state="frozen"/>'+
      '<selection pane="topRight" activeCell="'+column(freeze)+'1" sqref="'+column(freeze)+'1"/><selection pane="bottomLeft" activeCell="A'+(head+1)+'" sqref="A'+(head+1)+'"/>'+
      '<selection pane="bottomRight" activeCell="'+pivot+'" sqref="'+pivot+'"/></sheetView></sheetViews>'+
      '<sheetFormatPr defaultRowHeight="20"/><cols>'+sizes.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols>'+
      '<sheetData>'+(template?'':banner(1,sheet.title||sheet.name||'OpenTender AI')+banner(2,sheet.subtitle||'OpenTender AI'))+
      startRow(head,16+18*Math.max(...headers.map((v,i)=>lines(v,sizes[i]-3))))+
      headers.map((value,i)=>cell(cols[i]+head,3,value)).join('')+'</row>'];
    rows.forEach((row,i) => {
      if (!Array.isArray(row) || row.length>cols.length) throw new RangeError('Unexpected data in row '+(i+head+1));
      const base = marks.has(i)?10:(i%2?7:4);
      let h=1, body='';
      for (let j=0;j<cols.length;j++) {
        const v = row[j], numeric = typeof v==='number';
        const style = base + (numeric ? currency.has(j)?2:Number.isInteger(v)?1:0 : 0);
        body += cell(cols[j]+(i+head+1),style,v);
        h = Math.max(h,lines(v,sizes[j]));
      }
      parts.push(startRow(i+head+1,11+17*h)+body+'</row>');
    });
    const merges = !template && cols.length>1 ? '<mergeCells count="2"><mergeCell ref="A1:'+last+'1"/><mergeCell ref="A2:'+last+'2"/></mergeCells>' : '';
    parts.push('</sheetData>'+(template?'':'<autoFilter ref="A3:'+last+bottom+'"/>')+merges+
      '<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.55" header="0.2" footer="0.25"/>'+
      '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>'+
      '<headerFooter><oddFooter>&amp;LOpenTender AI&amp;R&amp;P / &amp;N</oddFooter></headerFooter></worksheet>');
    return parts.join('');
  }

  function relationships(entries) {
    return xml+'<Relationships xmlns="'+pkg+'/relationships">'+entries.map(([type,target],i)=>
      '<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
  }
  function write({sheets,rtl=false}) {
    if (!Array.isArray(sheets) || !sheets.length || sheets.length>255) throw new RangeError('Use 1 to 255 sheets.');
    const names = sheetNames(sheets);
    const paths = sheets.map((_,i)=>'worksheets/sheet'+(i+1)+'.xml');
    const types = xml+'<Types xmlns="'+pkg+'/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+
      '<Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/>'+
      '<Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/>'+
      paths.map(p=>'<Override PartName="/xl/'+p+'" ContentType="'+mime+'worksheet+xml"/>').join('')+'</Types>';
    const book = xml+'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+
      names.map((v,i)=>'<sheet name="'+esc(v)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+
      '</sheets><definedNames>'+names.map((v,i)=>{
        const scope = "'"+esc(v.replace(/'/g,"''"))+"'!";
        return '<definedName name="_xlnm.Print_Titles" localSheetId="'+i+'">'+scope+(sheets[i].template?'$1:$1,'+scope+'$A:$B':'$1:$3,'+scope+'$A:$A')+'</definedName>';
      }).join('')+'</definedNames></workbook>';
    return zip([['[Content_Types].xml',types],['_rels/.rels',relationships([['officeDocument','xl/workbook.xml']])],
      ['xl/workbook.xml',book],['xl/_rels/workbook.xml.rels',relationships([...paths.map(p=>['worksheet',p]),['styles','styles.xml']])],
      ['xl/styles.xml',styles(rtl)],...sheets.map((sheet,i)=>['xl/'+paths[i],worksheet(sheet,rtl)])]);
  }
  root.TenderBook = Object.freeze({write});
  if (typeof module==='object' && module.exports) module.exports = root.TenderBook;
})(globalThis);
