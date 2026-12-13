// Assemble the offline, dependency-free web app. No network calls.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const csv = require('./src/csv.js');
const engine = require('./src/engine.js');
const sample = require('./examples/sample.json');
engine.evaluate(sample);
const read = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const packs = require('./src/catalog.js');
const code = [read('engine.js'),read('csv.js'),read('i18n.js'),read('language-picker.js'),
  read('excel-read.js'),read('workbook.js'),read('review.js'),read('privacy.js'),read('vault.js'),
  'const LANG_PACKS = '+JSON.stringify(packs)+';','const DEMO = '+JSON.stringify(sample)+';',read('app.js')].join('\n;\n');
const license = fs.readFileSync(path.join(__dirname, 'LICENSE'), 'utf8').trim();
const app = read('template.html')
  .replace('<!--LICENSE-->', () => '<!--\n'+license+'\n-->')
  .replace('/*STYLE*/', () => read('style.css'))
  .replace('/*SCRIPTS*/', () => code.replace(/<\\?\/script/ig, '<\\/script'));
fs.writeFileSync(path.join(__dirname,'index.html'),app);
fs.writeFileSync(path.join(__dirname,'examples','sample.csv'),csv.stringify(sample));
console.log('Built index.html and examples/sample.csv with',Object.keys(packs).length,'locales');
