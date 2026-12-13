/* Offline reader for a small, plain XLSX price grid. Never evaluates workbook content. */
(function (root) {
  'use strict';
  const MB = 1024 * 1024;
  const decode = bytes => new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  function requireValid(condition) {
    if (!condition) throw new Error('Unsupported or invalid Excel price matrix.');
  }

  const crcTable = Uint32Array.from({length:256}, (_, n) => {
    for (let b = 0; b < 8; b++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });
  async function inflate(bytes, size) {
    const output = new Uint8Array(size);
    // Feed small chunks so a lying size field cannot cause one enormous
    // expansion before the first output-length check.
    let consumed = 0;
    const input = new ReadableStream({pull(controller) {
      if (consumed >= bytes.length) return controller.close();
      controller.enqueue(bytes.subarray(consumed,consumed+2048));
      consumed += 2048;
    }}).pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    let offset = 0;
    try {
      while (true) {
        const {value, done} = await input.read();
        if (done) break;
        requireValid(offset + value.length <= size);
        output.set(value, offset);
        offset += value.length;
      }
    } finally {
      await input.cancel().catch(() => {});
    }
    requireValid(offset === size);
    return output;
  }

  // Read the directory before inflating. Only accept conventional, single-volume
  // XLSX parts. No paths are ever resolved on disk or fetched over the network.
  async function unpack(bytes) {
    requireValid(bytes instanceof Uint8Array && bytes.length >= 22 && bytes.length <= 8 * MB);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = i => dv.getUint16(i, true), u32 = i => dv.getUint32(i, true);
    const end = bytes.length - 22;
    requireValid(u32(end) === 0x06054b50 && !u32(end+4) && !u16(end+20));
    let cursor = u32(end+16), expanded = 0;
    const count = u16(end+10), start = cursor, parts = new Map(), spans = [];
    requireValid(count && count <= 96 && count === u16(end+8) && start + u32(end+12) === end);
    for (let i = 0; i < count; i++) {
      const pos = cursor;
      requireValid(pos+46 <= end && u32(pos) === 0x02014b50 && !u16(pos+34));
      const flags = u16(pos+8), method = u16(pos+10), crc = u32(pos+16);
      const packed = u32(pos+20), size = u32(pos+24), len = u16(pos+28), local = u32(pos+42);
      cursor += 46 + len + u16(pos+30) + u16(pos+32);
      expanded += size;
      requireValid(cursor <= end && len <= 200 && size <= 4 * MB && expanded <= 16 * MB);
      requireValid(!(flags & ~0x080e) && (method === 8 || (method === 0 && packed === size)));
      const path = decode(bytes.subarray(pos+46, pos+46+len));
      requireValid(/^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/(?:app|core|custom)\.xml|xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|theme\/theme\d+\.xml|worksheets\/sheet\d+\.xml)|(?:_rels|docProps|xl(?:\/(?:worksheets|theme|_rels))?)\/)$/.test(path));
      requireValid(!parts.has(path) && local+30 <= start && u32(local) === 0x04034b50);
      requireValid(u16(local+6) === flags && u16(local+8) === method && u16(local+26) === len);
      requireValid(decode(bytes.subarray(local+30,local+30+len)) === path);
      const data = local+30+len+u16(local+28);
      let next = data + packed, meta = local+14;
      if (flags & 8) {
        meta = next + (u32(next) === 0x08074b50 ? 4 : 0);
        next = meta+12;
      }
      requireValid(next <= start && u32(meta) === crc && u32(meta+4) === packed && u32(meta+8) === size);
      spans.push([local,next]);
      parts.set(path, {data,packed,size,method,crc});
    }
    requireValid(cursor === end);
    let offset = 0;
    for (const [left,right] of spans.sort((a,b) => a[0]-b[0])) {
      requireValid(left === offset);
      offset = right;
    }
    requireValid(offset === start);
    for (const [path,part] of parts) {
      const packed = bytes.subarray(part.data, part.data+part.packed);
      const raw = part.method ? await inflate(packed, part.size) : packed;
      let sum = 0xffffffff;
      for (const b of raw) sum = crcTable[(sum ^ b) & 255] ^ (sum >>> 8);
      requireValid((~sum >>> 0) === part.crc);
      const xml = decode(raw);
      requireValid(path.endsWith('/') ? !xml : xml && !/<!|[\0-\x08\x0b\x0c\x0e-\x1f]/.test(xml));
      parts.set(path, xml);
    }
    return parts;
  }

  // A deliberately small XML subset shared by Node and browsers. Only ordinary
  // elements, attributes, raw text and known/numeric entities are accepted.
  function unescapeXML(s) {
    return s.replace(/&(?:amp;|lt;|gt;|quot;|apos;|#(?:x[\da-fA-F]+|\d+);)?/g, token => {
      requireValid(token !== '&');
      if (token[1] !== '#') return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[token.slice(1,-1)];
      const n = Number(token.slice(2,-1).replace(/^x/,'0x'));
      requireValid((n >= 32 || [9,10,13].includes(n)) && !(n >= 0xd800 && n <= 0xdfff));
      return String.fromCodePoint(n);
    });
  }
  function documentPart(xml, type) {
    requireValid(typeof xml === 'string');
    const root = {children:[], text:''}, stack = [root];
    let at = xml.match(/^\s*<\?xml\s+[^<>?]*\?>/)?.[0].length || 0, count = 0;
    const start = /<(\/?)([a-zA-Z_][\w:.-]*)/y;
    const attribute = /\s+([a-zA-Z_][\w:.-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;
    const end = /\s*(\/?)>/y;
    while (at < xml.length) {
      const parent = stack[stack.length - 1];
      if (xml[at] !== '<') {
        const stop = xml.indexOf('<', at);
        const raw = xml.slice(at, stop < 0 ? xml.length : stop);
        requireValid(!raw.includes(']]>'));
        parent.text += unescapeXML(raw);
        at += raw.length;
        continue;
      }
      start.lastIndex = at;
      const tag = start.exec(xml);
      requireValid(tag);
      at = start.lastIndex;
      const attrs = Object.create(null);
      if (!tag[1]) {
        let n = 0;
        attribute.lastIndex = at;
        let match;
        while ((match = attribute.exec(xml))) {
          requireValid(++n <= 96 && !Object.hasOwn(attrs,match[1]) && !/(^|:)href$/.test(match[1]));
          attrs[match[1]] = unescapeXML(match[2] ?? match[3]);
          at = attribute.lastIndex;
        }
      }
      end.lastIndex = at;
      const close = end.exec(xml);
      requireValid(close);
      at = end.lastIndex;
      if (tag[1]) {
        requireValid(!close[1] && parent.qname === tag[2]);
        // Only static print-title ranges such as 'قالب'!$1:$1,'قالب'!$A:$B.
        if (parent.name === 'definedName') {
          requireValid(!parent.children.length &&
            /^(?:(?:'(?:[^'\[\]]|'')+'|[\p{L}\p{N}_.]+)!\$(?:\d+:\$\d+|[A-Z]+:\$[A-Z]+),?){1,2}$/u.test(parent.text));
        }
        stack.pop();
      } else {
        requireValid(++count <= 65000 && stack.length <= 48);
        const name = tag[2].split(':').pop();
        requireValid(!/^(?:f|formula|formula1|formula2|hyperlink|externalReference|mergeCell|AlternateContent)$/.test(name));
        if (name === 'definedName') requireValid(type === 'workbook' && parent.name === 'definedNames' &&
          !close[1] && attrs.name === '_xlnm.Print_Titles');
        const node = {qname:tag[2], name, attrs, children:[], text:''};
        parent.children.push(node);
        if (!close[1]) stack.push(node);
      }
    }
    requireValid(stack.length === 1 && !root.text.trim() && root.children.length === 1 && root.children[0].name === type);
    // Check namespace bindings where supported, after size/depth and DTD checks.
    if (typeof DOMParser !== 'undefined') {
      const d = new DOMParser().parseFromString(xml, 'application/xml');
      requireValid(d.documentElement?.localName === type && !d.getElementsByTagName('parsererror').length);
    }
    return root.children[0];
  }

  const children = (el,key) => el.children.filter(n => n.name === key);
  function single(el,key) {
    const nodes = children(el,key);
    requireValid(nodes.length === 1);
    return nodes[0];
  }
  const off = x => x == null || x === '0' || x === 'false';
  function integer(s) {
    requireValid(typeof s === 'string' && /^\d{1,8}$/.test(s));
    return Number(s);
  }
  function relationships(parts, path, base) {
    const map = new Map();
    for (const node of documentPart(parts.get(path),'Relationships').children) {
      const {Id,Target,Type,TargetMode} = node.attrs;
      requireValid(node.name === 'Relationship' && Id && Target && Type && !map.has(Id) &&
        (!TargetMode || TargetMode === 'Internal'));
      const dest = Target.startsWith('/') ? Target.slice(1) : base+Target;
      requireValid(parts.has(dest) && !dest.endsWith('/'));
      map.set(Id,{dest, type:Type.split('/').pop()});
    }
    return map;
  }
  function richText(node) {
    const runs = children(node,'r'), direct = children(node,'t');
    requireValid(!node.text.trim() && (runs.length ? !direct.length : direct.length <= 1));
    requireValid(node.children.every(c => ['r','t','rPh','phoneticPr'].includes(c.name)));
    const values = runs.length ? runs.map(run => single(run,'t')) : direct;
    requireValid(values.every(t => !t.children.length));
    const text = values.map(t => t.text).join('').replace(/_x([0-9A-Fa-f]{4})_/g, (_,code) => {
      requireValid(code.toUpperCase() === '005F');
      return '_';
    });
    requireValid(text.length <= 32767);
    return text;
  }
  function formats(xml) {
    const document = documentPart(xml,'styleSheet'), custom = new Map();
    for (const group of children(document,'numFmts')) {
      for (const entry of children(group,'numFmt')) {
        const id = integer(entry.attrs.numFmtId);
        requireValid(id >= 164 && !custom.has(id));
        custom.set(id,entry.attrs.formatCode);
      }
    }
    return children(single(document,'cellXfs'),'xf').map(n => {
      const id = integer(n.attrs.numFmtId ?? '0');
      return custom.get(id) === '#,##0.00;[Red](#,##0.00);0.00' ? 4 : id;
    });
  }
  function readCell(c, strings, styles) {
    const {t='n',s='0'} = c.attrs;
    const fmt = styles[integer(s)];
    requireValid(fmt != null && !c.text.trim() && ['n','s','inlineStr'].includes(t));
    if (!c.children.length) return '';
    requireValid(fmt < 164);
    requireValid(c.children.length === 1);
    if (t === 'inlineStr') return richText(single(c,'is'));
    const v = single(c,'v');
    requireValid(!v.children.length);
    if (t === 's') {
      const id = integer(v.text);
      requireValid(id < strings.length);
      return strings[id];
    }
    if (!v.text) return '';
    // Never silently reinterpret date serials, percentages or hidden/custom formats.
    requireValid([0,1,2,3,4,5,6,7,8,11,37,38,39,40,41,42,43,44,48,49].includes(fmt));
    requireValid(v.text.length <= 64 && /^-?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(v.text) && Number.isFinite(+v.text));
    return v.text;
  }
  function sheetGrid(xml, strings, styles) {
    const sheet = documentPart(xml,'worksheet');
    for (const group of children(sheet,'sheetViews')) {
      for (const view of children(group,'sheetView')) requireValid(!off(view.attrs.showZeros ?? '1'));
    }
    for (const fmt of children(sheet,'sheetFormatPr')) {
      requireValid(off(fmt.attrs.zeroHeight) && +(fmt.attrs.defaultRowHeight ?? 1) > 0);
    }
    for (const cols of children(sheet,'cols')) {
      for (const col of children(cols,'col')) requireValid(off(col.attrs.hidden) && +(col.attrs.width ?? 1) > 0);
    }
    const data = single(sheet,'sheetData'), cells = [];
    let row = 0, height = 0, width = 0, bytes = 0;
    requireValid(!data.text.trim());
    for (const r of data.children) {
      requireValid(r.name === 'row' && !r.text.trim() && off(r.attrs.hidden) && +(r.attrs.ht ?? 1) > 0);
      const id = integer(r.attrs.r);
      requireValid(id > row && id <= 101);
      row = id;
      let last = 0;
      for (const cell of r.children) {
        const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(cell.attrs.r);
        requireValid(cell.name === 'c' && match && +match[2] === row);
        let col = 0;
        for (const letter of match[1]) col = col*26 + letter.charCodeAt(0)-64;
        requireValid(col > last && col <= 102);
        last = col;
        const value = readCell(cell,strings,styles);
        if (value === '') continue;
        bytes += value.length;
        requireValid(bytes <= 4*MB);
        height = row;
        width = Math.max(width,col);
        (cells[row-1] ??= [])[col-1] = value;
      }
    }
    return Array.from({length:height},(_,r) => Array.from({length:width},(_,c) => cells[r]?.[c] ?? ''));
  }
  async function read(bytes) {
    const parts = await unpack(bytes);
    const types = documentPart(parts.get('[Content_Types].xml'),'Types');
    const main = children(types,'Override').filter(n => n.attrs.PartName === '/xl/workbook.xml');
    requireValid(main.length === 1 && main[0].attrs.ContentType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml');
    const rootRels = relationships(parts,'_rels/.rels','');
    const books = [...rootRels.values()].filter(r => r.type === 'officeDocument');
    requireValid(books.length === 1 && books[0].dest === 'xl/workbook.xml');
    const rels = relationships(parts,'xl/_rels/workbook.xml.rels','xl/');
    const workbook = documentPart(parts.get('xl/workbook.xml'),'workbook');
    for (const group of children(workbook,'bookViews')) {
      for (const view of children(group,'workbookView')) requireValid((view.attrs.visibility ?? 'visible') === 'visible');
    }
    const sheets = single(workbook,'sheets').children;
    const files = new Set([...parts.keys()].filter(s => /^xl\/worksheets\/sheet\d+\.xml$/.test(s)));
    requireValid(files.size && files.size === sheets.length);
    const strings = parts.has('xl/sharedStrings.xml')
      ? children(documentPart(parts.get('xl/sharedStrings.xml'),'sst'),'si').map(richText) : [];
    const styles = parts.has('xl/styles.xml') ? formats(parts.get('xl/styles.xml')) : [0];
    let first;
    for (const node of sheets) {
      requireValid(node.name === 'sheet' && (node.attrs.state ?? 'visible') === 'visible');
      const rel = rels.get(node.attrs['r:id']);
      requireValid(rel?.type === 'worksheet' && files.delete(rel.dest));
      const matrix = sheetGrid(parts.get(rel.dest), strings, styles);
      if (first) requireValid(!matrix.length);
      else first = matrix;
    }
    requireValid(first?.length);
    return first;
  }
  const api = Object.freeze({read});
  root.TenderExcel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
