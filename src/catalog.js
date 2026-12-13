// Node loader for the versioned offline language files.
const fs = require('node:fs');
const path = require('node:path');
const i18n = require('./i18n.js');
const dir = path.join(__dirname, '..', 'locales');
const load = (file,ref) => {
  try {return i18n.parse(fs.readFileSync(path.join(dir,file),'utf8'),ref)}
  catch (error) {throw Error(file+' — '+error.message)}
};
const catalog = {en:load('en.txt')};
for (const file of fs.readdirSync(dir).sort()) {
  if(file==='en.txt' || !file.endsWith('.txt')) continue;
  const code=i18n.canonical(file.slice(0,-4));
  if (file!==code+'.txt' || Object.hasOwn(catalog,code)) throw Error('Invalid locale '+file);
  catalog[code]=load(file,catalog.en);
}
module.exports=catalog;
