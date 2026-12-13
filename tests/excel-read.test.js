'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {deflateRawSync} = require('node:zlib');
const {read} = require('../src/excel-read.js');

// Tiny in-memory workbook fixtures, covering stored and deflated ZIP members.
function archive(parts, store = false) {
  const local = [], central = [];
  let at = 0;
  for (const [path, text] of Object.entries(parts)) {
    const name = Buffer.from(path), raw = Buffer.from(text), compressed = store ? raw : deflateRawSync(raw);
    let sum = -1;
    for (const b of raw) {
      sum ^= b;
      for (let i=0; i<8; i++) sum = (sum>>>1) ^ (sum & 1 ? 0xedb88320 : 0);
    }
    const h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);
    h.writeUInt16LE(20,4);
    h.writeUInt16LE(store ? 0 : 8,8);
    h.writeUInt32LE(~sum>>>0,14);
    h.writeUInt32LE(compressed.length,18);
    h.writeUInt32LE(raw.length,22);
    h.writeUInt16LE(name.length,26);
    local.push(h,name,compressed);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20,4);
    h.copy(c,6,4);
    c.writeUInt32LE(at,42);
    central.push(c,name);
    at += h.length + name.length + compressed.length;
  }
  const end = Buffer.alloc(22), directory = Buffer.concat(central);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(central.length/2,8);
  end.writeUInt16LE(central.length/2,10);
  end.writeUInt32LE(directory.length,12);
  end.writeUInt32LE(at,16);
  return Buffer.concat([...local,directory,end]);
}
const sheet = 'xl/worksheets/sheet1.xml', workbook = 'xl/workbook.xml';
const sheetXML = rows => '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows+'</sheetData></worksheet>';
const grid = '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>'+
  '<row r="3"><c r="A3" t="inlineStr"><is><t>&#x633; &amp; ٢</t></is></c><c r="C3"><v>123.50</v></c><c r="D3"/></row><row r="4"/>';
function fixture(rows = grid) {
  return {
    '[Content_Types].xml':'<Types><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>',
    '_rels/.rels':'<Relationships><Relationship Id="rId1" Type="officeDocument" Target="/xl/workbook.xml"/></Relationships>',
    [workbook]:'<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet r:id="s1"/><sheet r:id="s2"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="s1" Type="worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="s2" Type="worksheet" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="st" Type="sharedStrings" Target="sharedStrings.xml"/></Relationships>',
    'xl/sharedStrings.xml':'<sst><si><t>البند</t></si><si><r><t>Ven</t></r><r><t>dor</t></r></si></sst>',
    [sheet]:sheetXML(rows),
    'xl/worksheets/sheet2.xml':sheetXML('')
  };
}

test('XLSX preserves raw text, Unicode, shared strings and interior blank rows and columns', async () => {
  assert.equal(globalThis.TenderExcel.read,read);
  for (const store of [false,true]) {
    const data = archive(fixture(),store);
    assert.deepEqual(await read(data), [['البند','','Vendor'],['','',''],['س & ٢','','123.50']]);
  }
  const bounded = await read(archive(fixture('<row r="101"><c r="CX101"><v>0</v></c></row>')));
  assert.equal(bounded.length,101);
  assert.equal(bounded[0].length,102);
  assert.equal(bounded[100][101],'0');
  assert.equal(bounded[0][0],'');
});

test('XLSX rejects invalid, ambiguous and non-literal cells without partial results',async () => {
  for (const row of [
    '', '<row r="1"><c r="A1"><f>2+2</f><v>4</v></c></row>',
    '<row r="1"><c r="A1" t="e"><v>#DIV/0!</v></c></row>',
    '<row r="1"><c r="A1" t="s"><v>2</v></c></row>',
    '<row r="1"><c r="A1"><v>NaN</v></c></row>',
    '<row r="1"><c r="A1"><v>4</v></c><c r="A1"><v>5</v></c></row>',
    '<row r="1"><c r="A2"><v>4</v></c></row>',
    '<row r="1"><c r="CY1"><v>4</v></c></row>',
    '<row r="102"><c r="A102"><v>4</v></c></row>',
    '<row r="1" hidden="1"><c r="A1"><v>4</v></c></row>', grid+'<x>'
  ]) await assert.rejects(read(archive(fixture(row),true)),Error);
});

test('XLSX rejects DTD, hidden data, external relationships, misleading number formats and macros',async () => {
  const data = fixture();
  for (const patch of [
    {'xl/worksheets/sheet2.xml':sheetXML(grid)},
    {[workbook]:data[workbook].replace('r:id="s2"','state="veryHidden" r:id="s2"')},
    {[sheet]:data[sheet].replace('<sheetData>','<cols><col hidden="true"/></cols><sheetData>')},
    {[sheet]:'<!DOCTYPE x [<!ENTITY e "x">]>'+data[sheet]},
    {'xl/_rels/workbook.xml.rels':data['xl/_rels/workbook.xml.rels'].replace('Id="s1"','TargetMode="External" Id="s1"')},
    {'xl/styles.xml':'<styleSheet><cellXfs><xf numFmtId="14"/></cellXfs></styleSheet>'},
    {'xl/vbaProject.bin':'bad'}, {'../xl/sheet.xml':'bad'}
  ]) await assert.rejects(read(archive({...data,...patch},true)),Error);
});

test('XLSX rejects damaged, encrypted, mislabeled and oversized archives',async () => {
  const badCRC = archive(fixture(),true);
  badCRC[64] ^= 1;
  const encrypted = archive(fixture());
  encrypted[6] |= 1;
  for (const bytes of [badCRC, encrypted, Buffer.from('not a workbook'), Buffer.alloc(8388609),
    archive(fixture()).subarray(0,-1), archive({'xl/workbook.xml':'<x/>'}),
    archive({...fixture(),'xl/theme/theme1.xml':' '.repeat(4194305)})]) {
    await assert.rejects(read(bytes),Error);
  }
});

test('OpenTender Excel templates round-trip with static print titles and numeric money cells', async () => {
  const {write} = require('../src/workbook');
  const data = write({sheets:[{
    name:'قالب', headers:['item','qty','A'], rows:[['a',12,3.5]], money:[2], template:true
  }]});
  assert.deepEqual(await read(data), [['item','qty','A'],['a','12','3.5']]);
  const more = write({rtl:true,sheets:[{name:"A's grid",headers:['البند','الكمية','١','٢'],
    rows:[['_x0001_',15,16.01,42]], money:[2,3], template:true}]});
  assert.deepEqual(await read(more), [['البند','الكمية','١','٢'],['_x0001_','15','16.01','42']]);
});
