import {createReadStream} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {createInterface} from 'node:readline';
import {join} from 'node:path';
import {parseDelimited, regionKey, key, total} from '../src/budget-showcase-model.mjs';

export async function readShowcaseIncome(root) {
  const territories = [], categories = [], sets = new Map(), checks = [];
  const territoryIndex = new Map(), categoryIndex = new Map();
  for (const year of [2023, 2024, 2025]) {
    const folder = join(root, String(year));
    const passport = JSON.parse(await readFile(join(folder,'income_passport.json'),'utf8'));
    const lines = createInterface({input:createReadStream(join(folder,'income_ready.csv'),{encoding:'utf8'}),crlfDelay:Infinity});
    let header, count = 0, missing = 0, pending = '', open = false;
    for await (const line of lines) {
      if (!header) { header = parseDelimited(line)[0]; continue; }
      if (!pending && !line.trim()) continue;
      pending += (pending ? '\n' : '') + line;
      if ((line.match(/"/g)?.length || 0) % 2) open = !open;
      if (open) continue;
      const fields = parseDelimited(pending, ',')[0];
      pending = '';
      if (fields.length !== header.length) throw Error(`CSV ${year}: строка ${count + 2}`);
      const [date,,region,level,district,budget,code,label,amount,unit] = fields;
      if (date !== `${year + 1}-01-01` || key(unit) !== 'руб' || (amount && !Number.isFinite(Number(amount)))) {
        throw Error(`CSV ${year}: дата, сумма или единица в строке ${count + 2}`);
      }
      const regionId = regionKey(region);
      if (!territoryIndex.has(regionId)) {
        territoryIndex.set(regionId, territories.length);
        territories.push({name:region,level,district:regionKey(district)});
      }
      const id = /доходы бюджета\s*[-–—]\s*итого/i.test(label) ? key(total) : code.trim() || key(label);
      if (!categoryIndex.has(id)) {
        categoryIndex.set(id,categories.length);
        categories.push({id,label:id === key(total) ? total : label,code});
      }
      if (!sets.has(budget)) sets.set(budget,[]);
      sets.get(budget).push([territoryIndex.get(regionId), year, categoryIndex.get(id), amount === '' ? null : Number(amount)]);
      if (amount === '') missing++;
      count++;
    }
    if (pending || count !== passport.rows) throw Error(`CSV ${year}: ${count} строк из ${passport.rows} по паспорту`);
    checks.push({year,count,missing,source:passport.source_file});
  }
  return {territories,categories,budgets:[...sets],checks};
}

export function incomeTree(categories) {
  const root = key(total);
  const byCode = new Map(categories.map(({id,code})=>[code.trim(),id]));
  const fallback = categories.some(item=>item.id===root) ? root : '';
  return categories.map(({id,label,code}) => {
    const value = code.trim();
    const parent = id === root ? '' : fallback;
    if (!/^\d{23}$/.test(value)) return {id,label,code,parent};
    // The income element at positions 15–16 is separate from the revenue article.
    const admin = value.slice(0,6), article = value.slice(6,14);
    const element = value.slice(14,16), program = value.slice(16,20), group = value.slice(20);
    const candidates = [];
    if (program !== '0000') candidates.push(admin+article+element+'0000'+group);
    if (element !== '00') candidates.push(admin+article+'000000'+group);
    candidates.push(admin+article+'000000000');
    // Try the next broader subarticle, article, subgroup, and group in that order.
    for (const length of [7,5,3,1]) {
      const broader = article.slice(0,length).padEnd(8,'0');
      if (broader===article) continue;
      for (const [scope,kind] of [[element,group],['00',group],['00','000']]) {
        candidates.push(admin+broader+scope+'0000'+kind);
      }
    }
    return {id,label,code,parent:candidates.map(candidate=>byCode.get(candidate))
      .find(ancestor=>ancestor && ancestor!==id) || parent};
  });
}
