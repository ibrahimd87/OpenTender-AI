'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {write} = require('../src/workbook');

// Independently walk the directory, local headers and stored data of the OOXML package.
function unzip(bytes) {
  assert.ok(bytes instanceof Uint8Array);
  const zip = Buffer.from(bytes), end = zip.length-22;
  assert.equal(zip.readUInt32LE(end),0x06054b50);
  const count = zip.readUInt16LE(end+10);
  let p = zip.readUInt32LE(end+16);
  const files = {};
  for (let i=0;i<count;i++) {
    assert.equal(zip.readUInt32LE(p),0x02014b50);
    assert.equal(zip.readUInt16LE(p+10),0);
    const offset = zip.readUInt32LE(p+42), size = zip.readUInt32LE(p+24), len = zip.readUInt16LE(p+28);
    assert.equal(zip.readUInt32LE(offset),0x04034b50);
    const name = zip.toString('utf8',p+46,p+46+len);
    assert.equal(name,zip.toString('utf8',offset+30,offset+30+len));
    const contents = zip.subarray(offset+30+len,offset+30+len+size);
    let crc = -1;
    for (const byte of contents) {
      crc ^= byte;
      for (let bit=0;bit<8;bit++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
    }
    assert.equal(zip.readUInt32LE(p+16),~crc>>>0);
    assert.equal(zip.readUInt32LE(offset+14),~crc>>>0);
    files[name] = contents.toString('utf8');
    p += 46+len;
  }
  assert.equal(p,end);
  return files;
}

test('XLSX preserves literal supplier names, numbers, RTL display and the review header',()=>{
  const sheet = {name:'توريد/معدات',title:'محضر <تقييم>',subtitle:'A & B',headers:['الاسم','الكمية','السعر','التعليق'],
    rows:[['=SUM(A1:A3)',4,129300.75,'أفق & مدار'],['+10',null,0,'@text'],['001',3,482.2,'<b>closed</b>']],
    money:[2],highlight:[0],widths:[30,15,18,50]};
  const files = unzip(write({rtl:true,sheets:[sheet]}));
  const page = files['xl/worksheets/sheet1.xml'];
  assert.match(files['[Content_Types].xml'],/spreadsheetml\.sheet\.main\+xml/);
  assert.match(files['xl/workbook.xml'],/توريد معدات/);
  assert.match(files['xl/styles.xml'],/#,##0\.00/);
  assert.match(page,/rightToLeft="1"/);
  assert.match(page,/topLeftCell="B4"/);
  assert.match(page,/orientation="landscape"/);
  assert.match(page,/autoFilter ref="A3:D6"/);
  assert.match(page,/محضر &lt;تقييم&gt;/);
  assert.match(page,/أفق &amp; مدار/);
  assert.match(page,/&lt;b&gt;closed&lt;\/b&gt;/);
  assert.match(page,/t="inlineStr"><is><t xml:space="preserve">=SUM\(A1:A3\)/);
  assert.doesNotMatch(page,/<f[ >]|<hyperlink/);
  assert.match(page,/r="C4" s="12" t="n"><v>129300\.75/);
  assert.match(page,/r="C5" s="9" t="n"><v>0</);
  assert.match(page,/>001<\/t>/);
});
test('an import template begins at A1, freezes C2 and preserves columns past Z',()=>{
  const headers = Array.from({length:102},(_,i)=>'Header '+i);
  const files = unzip(write({sheets:[{template:true,name:'Sample',headers,rows:[headers]}]}));
  const page = files['xl/worksheets/sheet1.xml'];
  assert.match(page,/topLeftCell="C2"/);
  assert.match(page,/dimension ref="A1:CX2"/);
  assert.match(page,/r="A1" s="3" t="inlineStr".*?Header 0</);
  assert.match(page,/r="CX2".*?Header 101</);
  assert.doesNotMatch(page,/mergeCells|autoFilter/);
});
test('XLSX keeps sheet names unique, including after Unicode truncation, and rejects data loss',()=>{
  const long = 'X'.repeat(30)+'🎉';
  const names = [long,long.toLowerCase(),'***','History',"O'Neil"];
  const files = unzip(write({sheets:names.map(name=>({name,headers:['A','B']}))}));
  const workbook = files['xl/workbook.xml'];
  const result = [...workbook.matchAll(/<sheet name="(.*?)" sheetId=/g)].map(m=>m[1].toUpperCase());
  assert.equal(new Set(result).size,names.length);
  assert.equal(result[0],'X'.repeat(30));
  assert.ok(!result.includes('HISTORY'));
  assert.doesNotMatch(workbook,/\uFFFD/);
  assert.match(workbook,/O&amp;|O&apos;&apos;Neil/);
  for(const row of [[1,2],[NaN],[Infinity],['a'.repeat(32768)]]) {
    assert.throws(()=>write({sheets:[{name:'A',headers:['A'],rows:[row]}]}));
  }
});
