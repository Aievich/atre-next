
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {incomeTree,readShowcaseIncome} from './showcase-income.mjs';
import {regionKey} from '../src/budget-showcase-model.mjs';

const [folder, showcase = '.local/assistant-update/dataset-showcase.html'] = process.argv.slice(2);
if (!folder) throw Error('Укажите папку с income_ready.csv и паспортами за 2023–2025 годы.');
const html = await readFile(showcase, 'utf8');
const embedded = html.match(/<script type="application\/json" id="budget-data">([\s\S]*?)<\/script>/)?.[1];
if (!embedded) throw Error('В исходной витрине нет геометрии бюджетных карт.');
const {geometry, districts, points, income:previous} = JSON.parse(embedded);
if (!geometry?.length || !districts?.length || !points?.length || !previous?.categories) {
  throw Error('Для подготовки нужна версия витрины с обеими картами.');
}

const income = await readShowcaseIncome(resolve(folder));
const knownParents = new Map(previous.categories.map(item=>[item.id,item.parent]));
const ids = new Set(income.categories.map(item=>item.id));
income.categories = incomeTree(income.categories).map(item=>{
  const parent = knownParents.get(item.id);
  return parent && ids.has(parent) ? {...item,parent} : item;
});
const geography = JSON.parse(await readFile('public/geo/countries-display.json','utf8'));
const countries = geography.features.filter(item=>item.properties.code && item.properties.code!=='ATA')
  .map(item=>({...item,properties:{id:item.properties.code,name:item.properties.name}}));
const data = JSON.stringify({geometry,districts,points,countries,income});
const manifest = {
  years:income.checks.map(item=>item.year),
  sources:income.checks.map(item=>item.source),
  districts:districts.length,
  regions:income.territories.filter(item=>item.level==='subject').length,
  sha256:createHash('sha256').update(data).digest('hex')
};
// Do not let a remapped territory or a changed source silently alter the original series.
const before = new Map(previous.budgets.flatMap(([label,rows])=>rows.map(([t,y,c,v])=>
  [[label,regionKey(previous.territories[t].name),y,previous.categories[c].id].join('|'),v])));
let verified=0;
for (const [label,rows] of income.budgets) for (const [t,y,c,value] of rows) {
  const id=[label,regionKey(income.territories[t].name),y,income.categories[c].id].join('|');
  if (!before.has(id) || before.get(id)!==value) throw Error('Суммы загруженных файлов расходятся с витриной: '+id);
  before.delete(id); verified++;
}
if (before.size) throw Error('Загруженные файлы не покрывают '+before.size+' строк текущей витрины.');
await mkdir('.local',{recursive:true});
await writeFile('.local/budget-platform-data.json.tmp',data);
await rename('.local/budget-platform-data.json.tmp','.local/budget-platform-data.json');
await writeFile('.local/budget-platform-manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({verified,...manifest}));
