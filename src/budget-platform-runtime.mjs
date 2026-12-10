import {createSpeechSession} from './voice-commands.mjs';
import {desktopLayout} from './desktop-layout.mjs';
import {answerChart} from './lib.mjs';
import {budgetDocumentMarkup,localBudgetDocumentSearch,splitBudgetQuestion} from './budget-documents.mjs';

const total = 'Доходы всего';
const key = value => String(value).toLowerCase().replaceAll('ё', 'е')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const aliases = new Map(Object.entries({
  чувашия: 'чувашская', 'кемеровская кузбасс': 'кемеровская',
  'чувашская чувашия': 'чувашская', 'саха якутия': 'саха', якутия: 'саха',
  'северная осетия алания': 'северная осетия', алания: 'северная осетия',
  'ханты мансийский югра': 'ханты мансийский', югра: 'ханты мансийский'
}));
function regionKey(name) {
  const cleaned = key(name).split(' ').filter(word => ![
    'г', 'город', 'республика', 'край', 'область', 'автономный', 'автономная', 'округ'
  ].includes(word)).join(' ');
  return aliases.get(cleaned) ?? cleaned;
}
const headings = {
  region: ['region', 'name', 'регион', 'территория', 'субъект рф', 'субъект'],
  year: ['year', 'год'],
  category: ['category', 'income_type', 'вид дохода', 'вид доходов', 'показатель'],
  value: ['value', 'amount', 'сумма', 'значение', 'поступления'],
  unit: ['unit', 'единица', 'единица измерения', 'ед изм'],
  months: ['months', 'period_months', 'месяцев', 'число месяцев', 'месяцев с начала года'],
  source: ['source', 'источник', 'ссылка на источник'],
  budget: ['budget', 'вид бюджета'],
  code: ['code', 'код дохода', 'кбк'],
  parent_code: ['parent_code', 'код родительской статьи']
};
const units = new Map(Object.entries({
  rub: 1, '₽': 1, 'руб': 1, 'рублей': 1, 'тыс руб': 1e3, 'тыс ₽': 1e3,
  'млн руб': 1e6, 'млн ₽': 1e6, 'млрд руб': 1e9, 'млрд ₽': 1e9
}).map(([unit, scale]) => [unit.replaceAll('₽', ' руб').trim().replace(/\s+/g, ' '), scale]));
const totalKeys = new Set(['доходы всего', 'всего доходов', 'итого доходов', 'доходы бюджета', 'общие доходы']);

function parseDelimited(text, separator) {
  text = text.replace(/^\uFEFF/, '');
  const header = text.split(/\r?\n/).find(line => line.trim()) || '';
  const delimiter = separator || [';', '\t', ','].find(mark => header.includes(mark)) || ',';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && char === delimiter) {
      row.push(cell); cell = '';
    } else if (!quoted && /[\r\n]/.test(char)) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  if (quoted) throw new Error('В CSV есть незакрытое поле в кавычках.');
  if (row.length || cell) rows.push([...row, cell]);
  return rows.filter(cells => cells.some(value => String(value).trim()));
}

function objectsFromSheet(rows) {
  const columns = Object.fromEntries(Object.entries(headings).map(([field, names]) =>
    [field, (rows[0] ?? []).findIndex(value => names.map(key).includes(key(value)))]));
  if (['region', 'year', 'category', 'value'].some(field => columns[field] < 0)) {
    throw new Error('В первой строке нужны колонки «Регион», «Год», «Вид дохода», «Сумма».');
  }
  return rows.slice(1).filter(row => row.some(cell => String(cell ?? '').trim())).map(row =>
    Object.fromEntries(Object.entries(columns).filter(([, i]) => i >= 0)
      .map(([field, i]) => [field, row[i]])));
}

function makeBudget(input, categoryId) {
  if (!Array.isArray(input) || !input.length) throw new Error('В файле нет строк с данными.');
  if (input.length > 200000) throw new Error('В одном файле может быть до 200 000 строк.');
  const regions = new Map(), categories = new Map(), periods = new Map(), sources = new Set();
  const values = new Map();
  let observed = 0;
  for (const [index, row] of input.entries()) {
    if (!row || typeof row !== 'object') throw new Error(`Строка ${index + 1} должна содержать запись.`);
    const region = String(row.region ?? '').trim(), category = String(row.category ?? '').trim();
    const year = Number(row.year), months = Number(String(row.months ?? '').trim() || 12);
    const id = regionKey(region), kind = categoryId ? categoryId(row) : totalKeys.has(key(category)) ? key(total) : key(category);
    const unit = key(String(row.unit || 'руб').replaceAll('₽', ' руб'));
    const scale = units.get(unit);
    if (!id || !kind || !Number.isInteger(year) || year < 1900 || year > 2200 ||
      !Number.isInteger(months) || months < 1 || months > 12 || !scale) {
      throw new Error(`Запись ${index + 1}. Проверьте регион, год, вид дохода, число месяцев и единицу суммы.`);
    }
    const raw = String(row.value ?? '').trim().replace(/[\s\u00a0\u202f]/g, '').replace(',', '.').replace('−', '-');
    const absent = /^(?:[-–—]|н\/д|нетданных)?$/i.test(raw);
    const number = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(raw) ? Number(raw) : NaN;
    const value = absent ? null : number * scale;
    if (value !== null && !Number.isFinite(value)) throw new Error(`Запись ${index + 1}. Некорректная сумма.`);
    if (periods.has(year) && periods.get(year) !== months) {
      throw new Error(`Для ${year} года указано разное число месяцев. Оставьте один период на год.`);
    }
    periods.set(year, months);
    if (!regions.has(id)) regions.set(id, region);
    if (!categories.has(kind)) categories.set(kind, totalKeys.has(key(category)) ? total : category);
    const record = [id, year, kind].join('|');
    if (values.has(record)) throw new Error(`Повтор записи: ${region} / ${year} / ${category}. Проверьте уровень бюджета и дубли.`);
    values.set(record, value);
    if (value !== null) observed++;
    if (row.source) sources.add(String(row.source).trim());
  }
  if (!observed) throw new Error('В файле нет числовых значений.');
  return {regions, categories, periods, sources, observed, values,
    years: [...periods.keys()].sort((a, b) => a - b),
    get: (id, year, kind) => values.get([id, year, kind].join('|')) ?? null};
}

const measures = {
  amount: ['Поступления', 'млрд ₽'],
  share: ['Доля в доходах территории', '%'],
  delta: ['Изменение к базовому году', 'млрд ₽'],
  growth: ['Прирост к базовому году', '%']
};
const comparable = (data, year, base) => data.periods.has(year) &&
  data.periods.has(base) && data.periods.get(year) === data.periods.get(base);
function measure(data, region, year, category, metric = 'amount', base) {
  const value = data.get(region, year, category);
  if (value === null) return null;
  if (metric === 'amount') return value / 1e9;
  if (metric === 'share') {
    const denominator = data.get(region, year, key(total));
    return denominator > 0 ? (value / denominator) * 100 : null;
  }
  if (!comparable(data, year, base)) return null;
  const previous = data.get(region, base, category);
  if (previous === null) return null;
  return metric === 'delta' ? (value - previous) / 1e9 :
    previous > 0 ? ((value - previous) / previous) * 100 : null;
}
const ranked = (data, year, category, metric, base) => [...(data.rankRegions || data.regions.keys())]
  .map(id => ({id, value: measure(data, id, year, category, metric, base)}))
  .filter(row => row.value !== null).sort((a, b) => b.value - a.value ||
    data.regions.get(a.id).localeCompare(data.regions.get(b.id), 'ru'));


const format = value => value === null ? 'Нет данных' : value !== 0 && Math.abs(value) < .001 ?
  (value < 0 ? '−' : '') + '< 0,001' : new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 3}).format(value);
const period = (data, year) => data.periods.get(year) === 12 ? String(year) :
  `${year} · ${data.periods.get(year)} мес. с начала года`;
const stem = word => word.length > 4 ? word.slice(0, Math.max(4, word.length - 3)) : word;
const stems = value => key(value).split(' ').map(stem).join(' ');
function named(question, entries) {
  const strict = ' ' + key(question) + ' ', loose = ' ' + stems(question) + ' ';
  const matches = [...entries].map(([id, label]) => ({id, label, normalized: key(label)}))
    .filter(({normalized}) => normalized && (strict.includes(' ' + normalized + ' ') ||
      loose.includes(' ' + stems(normalized) + ' ')));
  return matches.filter(item => !matches.some(other => other !== item &&
    (' ' + other.normalized + ' ').includes(' ' + item.normalized + ' ') && other.normalized !== item.normalized));
}
function requestedRegions(question, data) {
  const aliases = [...data.regions.keys()].filter(id => id.length >= 4).map(id => [id, id]);
  const common = [['саха', 'Якутия'], ['ханты мансийский', 'Югра'], ['санкт петербург', 'Петербург'],
    ['москва', 'столица'], ['татарстан', 'Татарстан'], ['татарстан','Татарстана'],
    ['башкортостан','Башкортостана'],
    ['приморский','Приморского края'], ['пермский','Пермского края'], ['чувашская', 'Чувашия']];
  const districtShortcuts = ['цфо','сзфо','юфо','скфо','пфо','урфо','сфо','дфо'];
  const districtNames = ['центральный','северо западный','южный','северо кавказский','приволжский','уральский','сибирский','дальневосточный'];
  districtNames.forEach((name,index)=>common.push([`${name} федеральный`,districtShortcuts[index]]));
  const spoken = key(question).replace(/(?<![\p{L}\p{N}])(?:санкт )?петербург(?:а|е|у|ом)?(?![\p{L}\p{N}])/gu, 'санкт петербург');
  return [...new Set(named(spoken, [...data.regions, ...aliases, ...common.filter(([id]) => data.regions.has(id))])
    .map(item => item.id))];
}

const incomeAliases = [
  [['безвозмездные поступления','безвозмездных поступлений'],['01000020000000000000000']],
  [['налоги специальных налоговых режимов','налогов специальных налоговых режимов','специальные налоговые режимы','спецрежимы'],['01000010500000000000000']],
  [['ндфл'],['01000010102000010000110']],
  [['ндпи'],['01000010701000010000110']],
  [['ндс'],['01000010301000010000110','01000010401000010000110']],
  [['акцизы'],['01000010302000010000110','01000010402000010000110']],
  [['усн','упрощенка','упрощенная система налогообложения'],['01000010501000000000110']],
  [['усн доходы','усн с объектом доходы'],['01000010501010010000110']],
  [['усн доходы минус расходы','усн доходы за вычетом расходов'],['01000010501020010000110']],
  [['аусн','автоматизированная упрощенная система налогообложения'],['01000010507000010000110']],
  [['псн','патентная система','патентная система налогообложения'],['01000010504000020000110']],
  [['есхн','сельхозналог'],['01000010503000010000110']],
  [['енвд'],['01000010502000020000110']],
  [['нпд','налог для самозанятых'],['01000010506000010000110']],
  [['транспортный налог','транспортному налогу','транспортного налога','транспортный','транспортному'],['01000010604000020000110']],
  [['земельный налог','земельному налогу','земельного налога','земельный','земельному'],['01000010606000000000110']],
  [['налог на прибыль'],['01000010101000000000110']],
  [['налог на имущество физических лиц','налога на имущество физических лиц'],['01000010601000000000110']],
  [['налог на имущество'],['01000010601000000000110','01000010602000020000110']],
  [['срп','соглашения о разделе продукции'],['01000010101020010000110','01000010702000010000110','01000010903060010000110','01000011405000010000440']]
].flatMap(([names,ids])=>names.map(name=>[ids,name]));

const incomeNames = new WeakMap();
function resolveIncomeNames(question,data,view) {
  const categories = data.categories;
  const codes = [...new Set(question.match(/\b\d{23}\b/g)||[])];
  if (codes.length) {
    const unknown = codes.find(id=>!categories.has(id));
    if (unknown) return {error:{text:`Код дохода ${unknown} не найден в наборе.`}};
    // A code also disambiguates a quoted article name and its internal dates.
    return {selected:codes, context:question.replace(/«[^»]+»|"[^"]+"/g,match=>
      codes.some(id=>key(categories.get(id))===key(match))?' ':match)};
  }
  let index = incomeNames.get(categories);
  if (!index) {
    index = new Map();
    for (const [id,label] of categories) {
      const name = key(label);
      if (!index.has(name)) index.set(name,[]);
      index.get(name).push(id);
    }
    incomeNames.set(categories,index);
  }
  const quotes = [...question.matchAll(/«([^»]+)»|"([^"]+)"/g)].map(match=>key(match[1]??match[2]));
  const exact = quotes.filter(label=>index.has(label));
  const categoryMatches = exact.length ? exact.map(normalized=>({normalized})) : named(question,categories);
  const aliasMatches = named(question,incomeAliases);
  const isAncestor = (parent,id) => {
    for (let cursor=data.categoryMeta?.get(id)?.parent;cursor;cursor=data.categoryMeta.get(cursor)?.parent) {
      if (cursor===parent) return true;
    }
    return false;
  };
  const selected = new Set();
  for (const {normalized} of categoryMatches) {
    const ids = index.get(normalized);
    if (!exact.length && aliasMatches.some(match=>match.id.length===1 && categories.has(match.id[0]) &&
      match.normalized.length>normalized.length && (' '+stems(match.normalized)+' ').includes(' '+stems(normalized)+' '))) continue;
    const roots = ids.filter(id=>!ids.some(other=>isAncestor(other,id)));
    if (roots.length>1 && !ids.includes(view.category)) return {error:{
      text:'У этого названия несколько кодов. Укажите код в вопросе или выберите показатель в фильтре.',lines:roots
    }};
    selected.add(roots.length===1 ? roots[0] : view.category);
  }
  for (const match of aliasMatches) {
    const ids = match.id.filter(id=>categories.has(id));
    if ([...selected].some(id=>ids.includes(id)||ids.some(parent=>isAncestor(parent,id)))) continue;
    if (selected.size && categoryMatches.some(({normalized})=>
      (' '+stems(normalized)+' ').includes(' '+stems(match.label)+' '))) continue;
    ids.forEach(id=>selected.add(id));
  }
  let context = ' '+key(question)+' ';
  for (const name of [...new Set([...categoryMatches.map(item=>item.normalized),...exact])].sort((a,b)=>b.length-a.length)) {
    context = context.replaceAll(' '+name+' ',' ');
  }
  return {selected:[...selected],context};
}

function sampleQuestions(data, view) {
  const year = view.year, base = view.base || data.years.findLast(item => item < year);
  const kinds = [...data.categories.keys()];
  const ndfl = kinds.find(id => ['ндфл','налог на доходы физических лиц'].includes(key(data.categories.get(id))));
  const profit = kinds.find(id => key(data.categories.get(id)) === 'налог на прибыль организаций');
  const ids = [...new Set([...view.regions, ...(data.rankRegions || data.regions.keys())])];
  const [first, second = first] = ids.map(id => data.regions.get(id));
  const q = value => `«${value}»`;
  const usable = id => id && id !== key(total) && ids.some(region => data.get(region,year,id) !== null);
  const primary = [view.category,ndfl,...kinds].find(usable) ?? kinds[0];
  const secondary = [view.other,profit,...kinds].find(id => id !== primary && usable(id)) ?? primary;
  const label = id => {
    const name = data.categories.get(id);
    return /^\d{23}$/.test(id) ? `${q(name)} (код ${id})` : q(name);
  };
  const category = label(primary), other = label(secondary);
  const amountKind = label(data.categories.has(key(total)) ? key(total) : kinds[0]);
  return [
    `На каких территориях больше всего поступлений по виду ${amountKind} в ${year} году?`,
    `На каких территориях меньше всего поступлений по виду ${amountKind} в ${year} году?`,
    `Покажи топ-5 территорий по виду ${category} в ${year} году.`,
    `Сколько поступило по виду ${category} в регионе ${q(first)} в ${year} году?`,
    `Сравни ${q(first)} и ${q(second)} по виду ${category} в ${year} году.`,
    `Какова разница между ${q(first)} и ${q(second)} по виду ${category} в ${year} году?`,
    `Какова доля вида ${category} в доходах региона ${q(first)} в ${year} году?`,
    `Где самая высокая доля вида ${category} в ${year} году?`,
    `Покажи динамику вида ${category} для ${q(first)} и ${q(second)} по годам.`,
    `Сравни динамику видов ${category} и ${other} для ${q(first)} и ${q(second)} по годам.`,
    base ? `Где был наибольший прирост по виду ${category} между ${base} и ${year} годами?` :
      `Какие годы доступны по виду ${category}?`,
    base ? `На каких территориях сильнее всего снизились поступления по виду ${category} между ${base} и ${year} годами?` :
      `Есть ли пропуски по виду ${category} в ${year} году?`,
    `Какова тенденция поступлений по виду ${category} для ${q(first)} и ${q(second)} по годам?`,
    `Сравни структуру налогов в ${q(first)} и ${q(second)} в ${year} году.`,
    `Как менялась структура налогов по годам в ${q(first)} и ${q(second)}?`,
    `Какие виды доходов доступны?`
  ];
}

function normalizeBudgetQuestion(question) {
  return question
    .replace(/(?<![\p{L}])двадцать\s+(перв|втор|трет|четверт|пят|шест|седьм|восьм|девят)(?:ом|ем|ым|им|ый|ий|ого|его)(?=\s+год)/giu,
      (_, ordinal) => String(2021+['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят'].indexOf(ordinal.toLowerCase())))
    .replace(/(?<![\p{L}\p{N}])н[ .-]+д[ .-]+ф[ .-]+л(?![\p{L}\p{N}])/giu, 'НДФЛ')
    .replace(/(?<![\p{L}\p{N}])(?:с|между|за)\s+(\d{2})(?:-го)?\s*(?:по|до|и|[–—-])\s*(\d{2})(?!\d)/giu,
      (_, first, last) => `с 20${first} по 20${last}`)
    .replace(/\b(\d{2})(?:[-‑](?:м|ом|го|й))?(?=\s+(?:г(?:\.|$)|год(?:у|а|ом|ы|ами|ах|ов)?(?![\p{L}])))/giu, '20$1')
    .replace(/((?:^|\s)(?:в|за|к|с|по|до)\s+)(\d{2})(?![\d%]|[.,]\d)/giu, (_, prefix, year) => prefix + '20' + year);
}


const answerCell = (value, suffix = '') => value === null ? 'Нет данных' : format(value) + (suffix ? ' ' + suffix : '');
const signedAnswer = (value, suffix = '') => (value > 0 ? '+' : '') + answerCell(value,suffix);
const sentence = line => line.endsWith('.') ? line : line+'.';

const answerNumber = (value, signed = false) => ({value, text:signed ? signedAnswer(value) : answerCell(value)});
const answerTable = (headers, rows, title) => ({headers,rows,title});
function answerExtremes(rows, label, suffix) {
  const valid = rows.filter(row=>Number.isFinite(row.value)).toSorted((a,b)=>b.value-a.value);
  if (!valid.length) return 'Нет сопоставимых значений для вывода.';
  const first = valid[0], last = valid.at(-1);
  if (first.value===last.value) return (valid.length===1 ? label(first)+': ' : 'Значения совпадают: ') + answerCell(first.value,suffix)+'.';

  return sentence('Максимум — '+label(first)+': '+signedAnswer(first.value,suffix))+
    ' '+sentence('Минимум — '+label(last)+': '+signedAnswer(last.value,suffix));
}
function growthReference(data, ids, kinds, year, base) {
  if (!data.territoryMeta || !comparable(data,year,base) || year<=base) return {};
  const aggregates = new Map([...data.territoryMeta].filter(([,meta])=>meta.level==='district')
    .map(([id,meta])=>[meta.district,id]));
  const country = [...data.territoryMeta].find(([,meta])=>meta.level==='country')?.[0];
  const districts = [...new Set(ids.map(id=>{
    const meta = data.territoryMeta.get(id);
    return meta?.level==='district' ? id : aggregates.get(meta?.district);
  }).filter(Boolean))];
  const items = [...(country?[country]:[]),...districts];
  return {reference:answerTable(['Территория','Вид дохода','Темп, %'],items.flatMap(id=>kinds.map(kind=>
    [data.regions.get(id),data.categories.get(kind),answerNumber(measure(data,id,year,kind,'growth',base))])),
  'Справочные темпы · '+base+' → '+year),
  referenceNote:'Темп по России и округу рассчитан по итоговым строкам отчёта. Это изменение совокупных поступлений. Для территорий без привязки округ не выводится.'};
}
function budgetTrend(data, ids, kinds, years, title = 'Динамика поступлений') {
  const base = years[0], year = years.at(-1);
  const canCompare = years.length>1 && comparable(data,year,base);
  const rows = ids.flatMap(id=>kinds.map(kind=>{
    const amounts = years.map(y=>measure(data,id,y,kind));
    return {id,kind,amounts,delta:canCompare?measure(data,id,year,kind,'delta',base):null,
      growth:canCompare?measure(data,id,year,kind,'growth',base):null};
  }));
  const label = row=>data.regions.get(row.id)+' · '+data.categories.get(row.kind);
  const direction = value=>value>0?'рост':value<0?'снижение':'без изменений';
  const lines = rows.length<=2 ? rows.map(row=>label(row)+': '+(row.delta===null?
    'изменение не рассчитано' : direction(row.delta)+' · '+signedAnswer(row.delta,'млрд ₽')+' · '+
    (row.growth===null?'темп недоступен при неположительной базе':signedAnswer(row.growth,'%')))+'.') : [];
  return {text:title, periodLabel:years.map(year=>period(data,year)).join(' → '),
    chart:rows.length===1 && years.length>=3 && years.every(y=>comparable(data,y,base)) ? {
      kind:'line',title:label(rows[0])+' · млрд ₽',
      points:years.map((y,i)=>({label:period(data,y),value:rows[0].amounts[i]}))
    } : undefined,
    table:answerTable(
    ['Территория','Вид дохода',...years.map(y=>period(data,y)+', млрд ₽'),
      ...(years.length>1?['Изменение, млрд ₽','Изменение, %','Итог']:[])],
    rows.map(row=>[data.regions.get(row.id),data.categories.get(row.kind),...row.amounts.map(value=>answerNumber(value)),
      ...(years.length>1?[answerNumber(row.delta,true),answerNumber(row.growth,true),row.delta===null?'Нет сравнения':direction(row.delta)]:[])])),
    conclusion:years.length<2?'Для вывода о динамике укажите два года или диапазон.':
      lines.length?lines.join(' '):'Изменение в млрд ₽. '+answerExtremes(rows.map(row=>({...row,value:row.delta})),label,'млрд ₽')+
        (rows.some(row=>row.growth!==null)?' Изменение в процентах. '+answerExtremes(rows.map(row=>({...row,value:row.growth})),label,'%'):''),
    note:years.length>1 && !canCompare?'Начальный и конечный периоды охватывают разное число месяцев.':
      rows.some(row=>row.delta!==null && row.growth===null)?'Темп рассчитывается при положительной базе.':'',
    ...growthReference(data,ids,kinds,year,base)};
}
function simpleBudgetRows(data, rows, metric, year, base) {
  const unit = measures[metric][1];
  const ids = [...new Set(rows.map(row=>row.id))];
  const kinds = [...new Set(rows.map(row=>row.category))];

  const multipleYears = new Set(rows.map(row=>row.year)).size>1;
  const label = row=>[data.regions.get(row.id),kinds.length>1?data.categories.get(row.category):'',
    multipleYears?period(data,row.year):''].filter(Boolean).join(' · ');
  return {
    ...(ids.length>2 || kinds.length>2 ? {
      table:answerTable(['Территория','Вид дохода','Период',measures[metric][0]+', '+unit],
        rows.map(row=>[data.regions.get(row.id),data.categories.get(row.category),period(data,row.year),answerNumber(row.value)])),
      conclusion:answerExtremes(rows,label,unit)
    } : {lines:rows.map(row=>label(row)+' — '+answerCell(row.value,unit)),
      ...(rows.length===1 && unit==='млрд ₽' ? {amount:{label:label(rows[0]),value:rows[0].value}} : {})}),
    ...(['growth','delta'].includes(metric)?growthReference(data,ids,kinds,year,base):{})
  };
}


function requestedScope(query, data, territories, fallback) {
  const districts = /(?:^| )(?:федеральн\S* )?округ(?:ам|ах|и|ов|а)(?: |$)/.test(query);
  const named = territories.filter(id=>!districts || /итог|суммарно/.test(query) ||
    data.territoryMeta?.get(id)?.level!=='district_total');
  if (named.length) return named;
  const level = districts ? 'district' :
    /(?:^| )по (?:регионам|субъектам)(?: |$)/.test(query) || /топ \d+ регион|рейтинг регион/.test(query) ? 'subject' :
    /(?:^| )(?:по (?:рф|россии|стране)|в (?:рф|россии|стране)|в целом)(?: |$)/.test(query) ? 'country' : '';
  return level && data.territoryMeta ? [...data.regions.keys()].filter(id=>data.territoryMeta.get(id)?.level===level) : fallback;
}

const childrenByDataset = new WeakMap();
function incomeChildren(dataset, category) {
  if (!childrenByDataset.has(dataset)) {
    const groups = new Map();
    for (const id of dataset.categories.keys()) {
      const parent = dataset.categoryMeta?.get(id)?.parent;
      if (!groups.has(parent)) groups.set(parent,[]);
      groups.get(parent).push(id);
    }
    for (const children of groups.values()) children.sort((a,b)=>a.localeCompare(b,'ru'));
    childrenByDataset.set(dataset,groups);
  }
  return childrenByDataset.get(dataset).get(category) || [];
}

function budgetSourceGroups(data, kind) {
  const children = incomeChildren(data, kind);
  if (kind !== key(total)) return children;
  const expand = id => {
    const groups = incomeChildren(data, id);
    return groups.length ? groups : [id];
  };
  return children.flatMap(expand).flatMap(id=>id==='01000010100000000000000' ? expand(id) : [id]);
}

function answerBudgetReview(query, data, view, explicitYears, selected, territories) {
  const subjectQuestion = /субъект|регион/.test(query);
  const review = /динамик/.test(query) && /структур/.test(query) && /общероссий|по россии/.test(query);
  const contribution = /вклад|повлия/.test(query) && /измен|динамик|сложил\S* прирост/.test(query);
  const importance = /источник/.test(query) && /наибольш.*значен|крупнейш|основн.*источник/.test(query) && !contribution;
  const shareRank = (subjectQuestion || territories.length>1) && /дол/.test(query) && /существен|наибольш|сильнее/.test(query) && /измен/.test(query);
  const absoluteRank = subjectQuestion && /абсолют/.test(query) && /наибольш|наименьш|лидир/.test(query);
  const growthRank = subjectQuestion && /лидир|лидер/.test(query) && /темп|рост/.test(query) && /сниж|паден/.test(query);
  const overall = /консолидированн.*бюджет/.test(query) && /измен|динамик|как менял/.test(query);
  const structure = /(?:изменилась|изменение) (?:структур|роль)/.test(query) && (!selected.length || /роль/.test(query));
  if (!(review || contribution || importance || shareRank || absoluteRank || growthRank || overall || structure)) return null;

  const totalId = key(total);
  const year = explicitYears.length ? Math.max(...explicitYears) : view.year;
  const wholeRange = /рассматриваем|за (?:весь|все) период/.test(query);
  const base = explicitYears.length>1 ? Math.min(...explicitYears) :
    explicitYears.length ? year-1 : wholeRange ? data.years[0] : view.base ?? year-1;
  const years = data.years.filter(value=>value>=base && value<=year);
  const level = id=>data.territoryMeta?.get(id)?.level;
  const subjects = [...data.regions.keys()].filter(id=>level(id)==='subject');
  const [country] = [...data.regions.keys()].filter(id=>level(id)==='country');
  const ids = territories.length ? territories :
    /отдельн.*субъект|выбранн.*субъект/.test(query) ? view.regions.filter(id=>level(id)==='subject') : [country].filter(Boolean);
  const label = id=>data.regions.get(id);
  const article = id=>data.categories.get(id);
  const kinds = selected.length ? selected : [totalId];
  const window = base+'–'+year;
  const small = (value,signed=false)=>answerNumber(value,signed);
  const title = text=>text+' · '+window;
  const available = comparable(data,year,base) && year>base;
  const count = (eligible,scope)=>'Сопоставимых: '+eligible+' из '+scope+'.';

  if (importance) {
    if (!ids.length) return {text:'Назовите субъекты или выберите территории для сравнения.'};
    const rows = ids.flatMap(id=>kinds.flatMap(kind=>{
      const children = budgetSourceGroups(data,kind);
      return (children.length?children:[kind]).map(group=>({id,group,amount:measure(data,id,year,group),
        share:measure(data,id,year,group,'share')})).filter(row=>row.amount!==null)
        .sort((a,b)=>b.amount-a.amount).slice(0,5);
    }));
    return {text:'Крупнейшие источники доходов · '+period(data,year),
      table:answerTable(['Территория','Источник','Поступления, млрд ₽','Доля во всех доходах, %'],
        rows.map(row=>[label(row.id),article(row.group),small(row.amount),small(row.share)])),
      conclusion:rows.length?'Охват — '+ids.map(label).join(', ')+'.':'Доступных строк за этот период нет.',
      note:'Показано до пяти крупнейших источников на территорию и запрошенную группу. Использованы строки разных ветвей иерархии без двойного счёта.'};
  }

  if (!available) return {text:'Для сравнения '+base+' и '+year+' годов нужны два разных периода с одинаковым числом месяцев.'};
  if (review || structure) {
    if (review && !territories.length && ids.length!==1) return {
      text:'Назовите субъект или выберите одну территорию для сравнения с итогом по РФ.',
      note:'Расчёт использует форму 0503317. Для документального объяснения нужны материалы, относящиеся к той же территории, периоду и статье.'};
    if (review && !country) return {text:'В наборе нет итоговой строки РФ для сравнения.'};
    const scope = review ? [...new Set([...ids,country])] : ids;
    const groups = selected.length ? selected : incomeChildren(data,totalId);
    const rows = scope.flatMap(id=>groups.map(group=>{
      const shares = years.map(y=>measure(data,id,y,group,'share'));
      const before = shares[0], after = shares.at(-1);
      return {id,group,shares,delta:before===null||after===null?null:after-before};
    }));
    const localRows = review ? rows.filter(row=>row.id!==country) : rows;
    const strongest = localRows.filter(row=>row.delta!==null)
      .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0];
    const trend = budgetTrend(data,scope,kinds,years);
    const comparison = review ? scope.filter(id=>id!==country).flatMap(id=>kinds.map(kind=>{
      const own = measure(data,id,year,kind,'growth',base), national = measure(data,country,year,kind,'growth',base);
      return label(id)+' · '+article(kind)+' · разница темпов: '+(own===null||national===null?'нет сопоставимых данных':signedAnswer(own-national,'п. п.'));
    })) : [];
    if (review) {
      const nationalRows = new Map(rows.filter(row=>row.id===country).map(row=>[row.group,row]));
      for (const id of scope.filter(id=>id!==country)) {
        const gaps = localRows.filter(row=>row.id===id).flatMap(row=>{
          const own = row.shares.at(-1), national = nationalRows.get(row.group)?.shares.at(-1);
          return own==null || national==null ? [] : [{group:row.group,value:own-national}];
        }).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
        const [gap] = gaps;
        if (gap) comparison.push(sentence(label(id)+' · наибольшая разница долей с РФ в '+year+' году — '+
          article(gap.group)+' · '+signedAnswer(gap.value,'п. п.')));
      }
    }
    const showAmounts = !review && selected.length>0 && /сумм/.test(query);
    return {text:title(review?'Сравнение с итогом по РФ':'Структура доходов'),
      table:answerTable(['Территория','Вид дохода',...years.flatMap(y=>[
        ...(showAmounts?[period(data,y)+', млрд ₽']:[]),period(data,y)+', %']),'Изменение, п. п.'],
        rows.map(row=>[label(row.id),article(row.group),...row.shares.flatMap((value,i)=>[
          ...(showAmounts?[small(measure(data,row.id,years[i],row.group))]:[]),small(value)]),small(row.delta,true)])),
      conclusion:strongest ? sentence('Наибольшее изменение доли — '+label(strongest.id)+' · '+article(strongest.group)+' · '+signedAnswer(strongest.delta,'п. п.')) : 'Нет сопоставимых долей.',
      lines:comparison,
      ...(review?{reference:{...trend.table,title:'Динамика поступлений'},referenceNote:'В предоставленных бюджетных выгрузках подтверждены значения и различия. Отдельных документов, подтверждающих причины этих различий, в бюджетном наборе нет.'}:{}),
      note:'Доля рассчитана от «Доходы всего» той же территории за каждый год. Источник — строки формы 0503317.'};
  }

  if (contribution) {
    if (!ids.length) return {text:'Назовите субъекты или выберите территории для сравнения.'};
    const groups = selected.length ? selected : budgetSourceGroups(data,totalId);
    const rows = ids.flatMap(id=>groups.map(group=>({id,group,delta:measure(data,id,year,group,'delta',base)}))
      .filter(row=>row.delta!==null).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)));
    const totals = ids.map(id=>({id,delta:measure(data,id,year,totalId,'delta',base)}));
    const [largest] = rows;
    return {text:title('Вклад источников в изменение доходов'),
      lines:totals.map(row=>label(row.id)+' · изменение всех доходов: '+(row.delta===null?'нет данных':signedAnswer(row.delta,'млрд ₽'))),
      table:answerTable(['Территория','Источник',base+', млрд ₽',year+', млрд ₽','Вклад, млрд ₽'],
        rows.map(row=>[label(row.id),article(row.group),small(measure(data,row.id,base,row.group)),
          small(measure(data,row.id,year,row.group)),small(row.delta,true)])),
      conclusion:largest?'Наибольший вклад по модулю — '+label(largest.id)+' · '+article(largest.group)+' · '+signedAnswer(largest.delta,'млрд ₽')+'.':'Нет сопоставимых строк.',
      note:count(rows.length,ids.length*groups.length)+' Вклад — разность поступлений по статье. Подстатьи и их итоги показываются отдельно при явном выборе и не складываются. Расчёт показывает вклад в сумму доходов.'};
  }

  if (shareRank || absoluteRank || growthRank) {
    const scope = territories.length ? territories : subjects;
    const rows = scope.flatMap(id=>kinds.map(group=>{
      const before = measure(data,id,base,group,shareRank?'share':'amount');
      const after = measure(data,id,year,group,shareRank?'share':'amount');
      return {id,group,before,after,delta:before===null||after===null?null:after-before,
        growth:shareRank?null:measure(data,id,year,group,'growth',base)};
    })).filter(row=>row.delta!==null);
    const display = kinds.flatMap(group=>{
      const applicable = rows.filter(row=>row.group===group);
      if (shareRank) return applicable.toSorted((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,10);
      if (growthRank) return [...applicable.filter(row=>row.growth>0).sort((a,b)=>b.growth-a.growth).slice(0,5),
        ...applicable.filter(row=>row.delta<0).sort((a,b)=>a.delta-b.delta)];
      const positives = applicable.filter(row=>row.delta>0).sort((a,b)=>b.delta-a.delta);
      return [...new Set([positives[0],positives.at(-1)])].filter(Boolean);
    });
    const suffix = shareRank?'%':'млрд ₽';
    return {text:title(shareRank?'Наибольшие изменения доли по субъектам':growthRank?'Лидеры роста и субъекты со снижением':'Наибольший и наименьший абсолютный прирост'),
      table:answerTable(['Субъект','Вид дохода',base+', '+suffix,year+', '+suffix,
        'Изменение, '+(shareRank?'п. п.':'млрд ₽'),...(growthRank?['Темп прироста, %','Группа']:[])],
        display.map(row=>[label(row.id),article(row.group),small(row.before),small(row.after),small(row.delta,true),
          ...(growthRank?[small(row.growth,true),row.delta<0?'Снижение':'Лидер роста']:[])])),
      conclusion:growthRank?'Снижений в сопоставимых рядах: '+rows.filter(row=>row.delta<0).length+'.':
        display.length?sentence('Первый результат — '+label(display[0].id)+' · '+signedAnswer(display[0].delta,shareRank?'п. п.':'млрд ₽')):'Подходящих значений нет.',
      note:count(rows.length,scope.length*kinds.length)+(absoluteRank?' Минимум рассчитан среди положительных приростов.':'')};
  }

  if (overall && ids.length) {
    const result = budgetTrend(data,ids,kinds,years,title('Динамика доходов'));
    if (/темп к предыдущему году/.test(query)) {
      result.reference=answerTable(['Территория','Вид дохода','Период','Темп роста, %','Прирост, %'],
        ids.flatMap(id=>kinds.flatMap(kind=>years.slice(1).map(y=>{
          const growth=measure(data,id,y,kind,'growth',y-1);
          return [label(id),article(kind),period(data,y),small(growth===null?null:100+growth),small(growth,true)];
        }))),'Темп к предыдущему году');
      result.referenceNote='Темп роста равен 100 % плюс прирост к предыдущему году.';
    }
    return result;
  }
  return null;
}

function answerBudgetAnalysis(query, data, view, explicitYears, selected, territories) {
  const sourcesQuestion = /за счет|источник\S* обеспеч|вклад\S* .*прирост/.test(query) &&
    /рост|вырос|прирост|увелич|сниж|паден|измен/.test(query);
  const deviations = /(?:отлича|отклон|выше|ниже|опереж|отста)\S* .*общероссий|общероссий\S* .*?(?:отлича|отклон|сравн)/.test(query);
  const extremes = /(?:в каких|какие) (?:регионах|регионы|округах|округа|территориях|территории)|(?:^| )где(?: |$)/.test(query) &&
    /больше всего|сильнее всего|наибольш|наименьш/.test(query) && /вырос|упал|снизил/.test(query);
  const shareChanges = !sourcesQuestion && /структур/.test(query) && /измен|менял|доля|значим/.test(query) &&
    /доход|бюджет/.test(query) && !/сравни структуру налогов/.test(query);

  const growthQuestion = !/дол[яиюей]/.test(query) &&
    /как (?:изменил|вырос|снизил)\S*|на сколько (?:процент\S* )?(?:изменил|вырос|снизил)\S*|темп\S* (?:рост|снижен|прирост)/.test(query) &&
    !/топ|рейтинг|наибольш|наименьш/.test(query);
  if (!sourcesQuestion && !deviations && !extremes && !shareChanges && !growthQuestion) return null;

  const year = explicitYears.length>1 ? Math.max(...explicitYears) : explicitYears[0] ?? view.year;
  const previous = explicitYears.length>1 ? Math.min(...explicitYears) :
    explicitYears.length ? year-1 : view.base ?? year-1;
  if (!data.periods.has(previous)) return {text:`За ${previous} год данных нет. Укажите два доступных года.`};
  if (previous>=year || !comparable(data,year,previous)) return {text:'Для сравнения выберите два разных года с одинаковым числом месяцев.'};

  const levels = level => [...data.regions.keys()].filter(id=>data.territoryMeta?.get(id)?.level===level);
  const [country] = levels('country');
  const districts = levels('district');
  const subjects = levels('subject');
  const byDistrict = /(?:^| )(?:федеральн\S* )?округ(?:ам|ах|и|ов|а)(?: |$)/.test(query);
  const bySubject = /(?:^| )по (?:регионам|субъектам|территориям)(?: |$)/.test(query);
  const regionScope = /(?:^| )(?:в (?:регионе|субъекте|территории|округе)|по (?:региону|субъекту|округу))(?: |$)/.test(query);
  const countryScope = /(?:^| )(?:по (?:рф|россии|стране)|в (?:рф|россии|стране)|общероссийск\S*|в целом)(?: |$)/.test(query);
  const defaultScope = byDistrict ? districts : bySubject ? subjects : regionScope ? view.regions.slice(0,1) :
    country ? [country] : view.regions;
  const named = territories.filter(id=>!byDistrict || /итог|суммарно/.test(query) ||
    data.territoryMeta?.get(id)?.level!=='district_total');
  const ids = [...new Set(named.length ? named : defaultScope)];
  const kind = selected[0] || ((countryScope || deviations || extremes || /доход\S* (?:бюджет|регион|субъект)/.test(query)) &&
    data.categories.has(key(total)) ? key(total) : view.category);
  const category = data.categories.get(kind);
  const name = id => data.regions.get(id);
  const pct = id => measure(data,id,year,kind,'growth',previous);
  const amount = (id,y,categoryId=kind) => data.get(id,y,categoryId);
  const direction = value => value>0?'выросли':value<0?'снизились':'не изменились';
  const unit = (value,suffix) => `${format(value)} ${suffix}`;
  const signed = (value,suffix) => `${value>0?'+':''}${unit(value,suffix)}`;
  const rub = value => unit(value/1e9,'млрд ₽');
  const title = `${category} · ${previous}–${year}`;

  if (deviations || extremes) {
    const scope = named.length ? named : byDistrict ? districts : subjects.length ? subjects : [...data.regions.keys()];
    const rows = scope.map(id=>({id,value:pct(id)})).filter(row=>row.value!==null);
    if (!rows.length) return {text:`${title}. Нет территорий с сопоставимыми значениями.`};
    const coverage = `Сопоставимых территорий: ${rows.length} из ${scope.length}.`;
    if (deviations) {
      const national = country ? pct(country) : null;
      if (national===null) return {text:`${title}. В отчёте нет сопоставимого итога по Российской Федерации.`};
      const threshold = 5;
      const outliers = rows.map(row=>({...row,gap:row.value-national})).filter(row=>Math.abs(row.gap)>=threshold)
        .sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap));
      return {text:`${title}. Темп по России: ${signed(national,'%')}. Отклонение от ${threshold} п. п.: ${outliers.length} территорий.`,

        table:answerTable(['Территория','Темп, %','Отклонение, п. п.'],outliers.slice(0,12).map(({id,value,gap})=>
          [name(id),answerNumber(value,true),answerNumber(gap,true)])),
        conclusion:outliers.length?'Наибольшее отклонение — '+name(outliers[0].id)+': '+signed(outliers[0].gap,'п. п.')+
          ' '+answerExtremes(outliers,row=>name(row.id),'%'):'Ни одна территория не достигла порога.',
        note:coverage+' '+(outliers.length>12?'Показаны 12 наибольших отклонений.':''),
        ...growthReference(data,outliers.slice(0,12).map(row=>row.id),[kind],year,previous)};
    }
    const down = /упал|снизил/.test(query), up = /вырос/.test(query);
    const ranks = [];
    if (!down || up) ranks.push(...rows.filter(row=>row.value>0).sort((a,b)=>b.value-a.value).slice(0,5));
    if (down) ranks.push(...rows.filter(row=>row.value<0).sort((a,b)=>a.value-b.value).slice(0,5));

    return {text:title,
      ...(ranks.length>2 ? {table:answerTable(['Территория','Темп, %'],ranks.map(({id,value})=>[name(id),answerNumber(value,true)]))} :
        {lines:ranks.map(({id,value})=>name(id)+' — '+direction(value)+' на '+unit(Math.abs(value),'%'))}),
      conclusion:ranks.length?answerExtremes(ranks,row=>name(row.id),'%'):'Территорий с таким направлением изменения нет.',
      note:coverage,...growthReference(data,ranks.map(row=>row.id),[kind],year,previous)};
  }
  if (!ids.length) return {text:'Назовите регион или федеральный округ либо выберите территорию на витрине.'};
  if (!sourcesQuestion && !shareChanges) {
    return budgetTrend(data,ids,selected.length?selected:[kind],[previous,year],title);
  }

  const sources = budgetSourceGroups(data,kind);
  if (!sources.length) return {text:`Для статьи «${category}» в наборе нет разбивки по источникам.`};

  const notes = [];
  const rows = ids.flatMap(id=>{
    const first = amount(id,previous), last = amount(id,year);
    if (first===null || last===null || (shareChanges && (first<=0 || last<=0))) {
      notes.push(name(id)+' — нет сопоставимой базы для расчёта.');
      return [];
    }
    const items = sources.flatMap(source=>{
      const before=amount(id,previous,source), after=amount(id,year,source);
      if (before===null || after===null) return [];
      const start = shareChanges ? 100*before/first : before/1e9;
      const end = shareChanges ? 100*after/last : after/1e9;
      return [{id,source,start,end,value:shareChanges ? end-start : (after-before)/1e9}];
    });
    const missing = sources.length-items.length;
    notes.push(name(id)+(sourcesQuestion?' · чистое изменение '+signed((last-first)/1e9,'млрд ₽'):'')+
      (missing?' · источников с пропуском: '+missing:'')+'.');
    return items.toSorted((a,b)=>Math.abs(b.value)-Math.abs(a.value));
  });
  const absoluteUnit = shareChanges?'%':'млрд ₽';
  const differenceUnit = shareChanges?'п. п.':'млрд ₽';
  const label = row=>name(row.id)+' · '+data.categories.get(row.source);
  const gains = rows.filter(row=>row.value>0.000001).toSorted((a,b)=>b.value-a.value);
  const losses = rows.filter(row=>row.value<-0.000001).toSorted((a,b)=>a.value-b.value);
  const conclusions = [
    gains.length?(shareChanges?'Больше всего выросла доля — ':'Наибольший положительный вклад — ')+label(gains[0])+': '+sentence(signed(gains[0].value,differenceUnit)):'',
    losses.length?(shareChanges?'Больше всего снизилась доля — ':'Наибольший отрицательный вклад — ')+label(losses[0])+': '+sentence(signed(losses[0].value,differenceUnit)):''
  ].filter(Boolean);
  return {text:(shareChanges?'Изменение структуры':'Вклад источников в изменение доходов')+' · '+title,
    table:answerTable(['Территория','Источник',previous+', '+absoluteUnit,year+', '+absoluteUnit,
      (shareChanges?'Изменение доли, ':'Вклад, ')+differenceUnit],
      rows.map(row=>[name(row.id),data.categories.get(row.source),answerNumber(row.start),answerNumber(row.end),answerNumber(row.value,true)])),
    conclusion:conclusions.join(' ') || (rows.length?'Существенных изменений среди сопоставимых источников нет.':'Нет сопоставимых значений по источникам.'),
    note:notes.join(' ')+' '+(shareChanges?'Доли рассчитаны от статьи «'+category+'» за каждый год.':
      'Вклад — разность поступлений по статье за два года. Родительские и дочерние статьи не сложены.')};

}

const rises = /вырос|рост|увелич|поднял/;
const falls = /упал|сниз|паден|сократ|уменьш/;
const shareQuestion = /дол[яиюей]|структур/;

function answerBudgetRank(query, data, view, years, category, territories) {
  if (!/какое место|на каком месте|место .* в рейтинге|позици.*занима|ранг/.test(query)) return null;
  const [id] = territories;
  if (!id) return {text:'Назовите территорию, для которой нужно определить место в рейтинге.'};
  const level = data.territoryMeta?.get(id)?.level;
  if (level && !['subject','district','other'].includes(level)) return {text:'Выберите отдельный субъект РФ или федеральный округ.'};
  const scope = [...data.regions.keys()].filter(region=>!level ||
    (level==='district'?data.territoryMeta.get(region)?.level==='district':
      ['subject','other'].includes(data.territoryMeta.get(region)?.level)));
  const year = years.at(-1) ?? view.year;
  const metric = shareQuestion.test(query) ? 'share' : 'amount';
  const rows = ranked({...data,rankRegions:scope},year,category,metric);
  let place = 0;
  const places = rows.map((row,index)=>{
    if (!index || row.value!==rows[index-1].value) place=index+1;
    return place;
  });
  const index = rows.findIndex(row=>row.id===id);
  if (index<0) return {text:`${data.regions.get(id)} · ${period(data,year)}. Нет значения для определения места.`};
  const above = places.findLastIndex(position=>position<places[index]);
  const below = places.findIndex(position=>position>places[index]);
  const indexes = [...new Set([0,above,index,below])].filter(i=>i>=0).sort((a,b)=>a-b);
  return {
    text:`${data.regions.get(id)} · ${places[index]}-е место из ${rows.length} · ${data.categories.get(category)} · ${period(data,year)}`,
    chart:{kind:'bars',title:measures[metric].join(', '),points:indexes.map(i=>({
      label:data.regions.get(rows[i].id),value:rows[i].value,text:answerCell(rows[i].value,measures[metric][1])
    }))},
    table:answerTable(['Место','Территория',`${measures[metric][0]}, ${measures[metric][1]}`],
      indexes.map(i=>[answerNumber(places[i]),data.regions.get(rows[i].id)+(i===index?' (запрошенная)':''),answerNumber(rows[i].value)])),
    note:`Рейтинг по убыванию среди территорий одного уровня. Одинаковым значениям присвоено одно место. Без значения: ${scope.length-rows.length}.`
  };
}

function answerBudgetChanges(query,data,view,years,selected,territories) {
  const count = /скольких|сколько (?:регион|субъект|территор|(?:федеральн\S* )?округ)|количество (?:регион|субъект|территор|округ)/.test(query);
  const shares = shareQuestion.test(query);
  const tax = /налог/.test(query);
  const nationwide = /(?:в|по) (?:всей )?(?:росси[ия]|рф|стран[еы])|общероссий|в целом/.test(query);
  const taxShares = !count && shares && tax && nationwide && !territories.some(id=>data.territoryMeta?.get(id)?.level!=='country') &&
    (rises.test(query) || falls.test(query) || /измен|менял/.test(query));
  if (!taxShares && !(count && (rises.test(query)||falls.test(query)||/измен|менял|остал/.test(query)))) return null;
  const year = years.length>1 ? Math.max(...years) : years[0] ?? view.year;
  const base = years.length>1 ? Math.min(...years) : (years.length ? year-1 : view.base ?? year-1);
  if (year<=base || !comparable(data,year,base)) return {text:`Для сравнения ${base} и ${year} годов нужны данные за два разных периода одинаковой длины.`};
  const districts = /округ/.test(query);
  const level = taxShares?'country':districts?'district':'subject';
  const scope = [...data.regions.keys()].filter(id=>data.territoryMeta?.get(id)?.level===level);
  if (!scope.length) return {text:'В наборе нет территорий требуемого уровня.'};
  const allIncome = key(total);
  const taxGroups = ['01','03','04','05','06','07','08','09'].flatMap(group=>{
    const id = `0100001${group}00000000000000`;
    const children = [...data.categoryMeta.values()].filter(item=>item.parent===id).map(item=>item.id);
    return children.length ? children : [id];
  });
  const groups = selected.length ? selected : shares ?
    (tax ? taxGroups : [...data.categories.keys()].filter(id=>data.categoryMeta?.get(id)?.parent===allIncome))
      .filter(id=>data.categories.has(id)) : [allIncome];
  if (!groups.length) return {text:'Для расчёта структуры в наборе нет сопоставимых групп доходов.'};
  const scale = shares ? 'share' : 'amount';
  const epsilon = 1e-8;
  const rising = rises.test(query), falling = falls.test(query);
  const deltaUnit = shares?'п. п.':'млрд ₽';
  const unit = shares?'%':'млрд ₽';
  const matches = value => rising===falling ? (/без измен|не измен|остал/.test(query)?Math.abs(value)<=epsilon:Math.abs(value)>epsilon) :
    rising ? value>epsilon : value < -epsilon;
  let comparableCount = 0;
  const rows = scope.flatMap(id=>{
    const changes = groups.flatMap(group=>{
      const before = measure(data,id,base,group,scale), after = measure(data,id,year,group,scale);
      return before===null || after===null ? [] : [{id,group,before,after,delta:after-before}];
    });
    if (changes.length) comparableCount += taxShares?changes.length:1;
    const significant = changes.filter(row=>matches(row.delta)).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
    return taxShares?significant:significant.slice(0,1);
  }).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const coverage = taxShares?groups.length:scope.length;
  const window = `${period(data,base)} → ${period(data,year)}`;
  const direction = rising===falling ? (/без измен|не измен|остал/.test(query)?'без изменений':'с изменением') : rising?'с ростом':'со снижением';
  const title = taxShares?`Россия · доли налогов в общих доходах · ${window}`:
    `${districts?'Федеральных округов':'Субъектов РФ'} ${direction}: ${rows.length} из ${comparableCount} сопоставимых · ${window}`;
  const leading = rows[0];
  return {
    text:title,
    conclusion: taxShares && leading ? sentence(`${data.categories.get(leading.group)} · ${signedAnswer(leading.delta,deltaUnit)}`) :
      !leading ? (comparableCount?'Подходящих изменений нет.':'Нет сопоставимых значений.') : '',
    table:answerTable([taxShares?'Налоговая группа':'Территория','Вид дохода',`${base}, ${unit}`,`${year}, ${unit}`,`Изменение, ${deltaUnit}`],
      rows.slice(0,10).map(row=>[taxShares?data.categories.get(row.group):data.regions.get(row.id),
        taxShares?'Доля в доходах всего':data.categories.get(row.group),answerNumber(row.before),answerNumber(row.after),answerNumber(row.delta,true)])),
    note:`Без сопоставимых данных: ${coverage-comparableCount}. Показано до 10 наибольших по модулю изменений.`+
      (shares?' Доли рассчитаны от строки «Доходы всего» каждого периода.':'')+
      (shares&&!taxShares?' Для территории показана одна статья с наибольшим подходящим изменением.':'')+
      (taxShares?' Использована итоговая строка по РФ.':'')
  };
}

function districtTaxExtremes(data, year, taxes, scope, percent) {
  const groups = new Map();
  for (const [id,label] of data.regions) {
    const meta = data.territoryMeta.get(id);
    if (meta?.level!=='subject' || !meta.district || (scope.length && !scope.includes(meta.district))) continue;
    if (!groups.has(meta.district)) groups.set(meta.district,[]);
    groups.get(meta.district).push({id,label});
  }
  const labels = new Map([...data.territoryMeta.values()].filter(item=>item.level==='district').map(item=>[item.district,item.name]));
  const rows = taxes.flatMap(tax=>[...groups].flatMap(([district,members])=>{
    const values = members.map(({id,label})=>({label,value:measure(data,id,year,tax)})).filter(item=>Number.isFinite(item.value));
    if (values.length<2) return [];
    const mean = values.reduce((sum,{value})=>sum+value,0)/values.length;
    if (percent && mean<=0) return [];
    const ranked = values.map(item=>({...item,difference:item.value-mean})).toSorted((a,b)=>Math.abs(b.difference)-Math.abs(a.difference));
    const meanAbsoluteDeviation = ranked.reduce((sum,item)=>sum+Math.abs(item.difference),0)/ranked.length;
    const largest = Math.abs(ranked[0].difference);
    return ranked.filter(item=>Math.abs(Math.abs(item.difference)-largest)<1e-10).map(item=>({...item,tax:data.categories.get(tax),
      district:labels.get(district)||district,mean,meanAbsoluteDeviation,relative:mean>0?item.difference/mean*100:null,count:values.length,total:members.length}));
  })).toSorted((a,b)=>Math.abs(percent?b.relative:b.difference)-Math.abs(percent?a.relative:a.difference));
  const note = 'Сравниваются субъекты каждого округа за один год и по одному коду доходов на строку. Среднее поступлений включает сам регион. Среднее отклонение по округу — среднее модулей отклонений всех субъектов с данными. Отклонение региона сохраняет знак. Агрегаты исключены, пропуски не заменяются нулями. Крупнейшее отклонение определяется по модулю.';
  if (!rows.length) return {text:'Недостаточно сопоставимых значений по выбранным налогам и округам.',note};
  const title = `Наибольшие отклонения от средних поступлений по округам, ${year}`;
  const displayed = rows.slice(0,40);
  return {text:title,periodLabel:String(year),note:rows.length>40 ? note+' Показаны первые 40 строк.' : note,
    conclusion:`Наибольшее отклонение — ${rows[0].label} (${rows[0].tax}): ${signedAnswer(percent?rows[0].relative:rows[0].difference,percent?'%':'млрд ₽')}.`,
    table:answerTable(['Федеральный округ','Налог','Регион','Средние поступления по округу, млрд ₽','Поступления региона, млрд ₽','Отклонение региона, млрд ₽','Среднее абсолютное отклонение по округу, млрд ₽','Отклонение региона, %','Субъектов с данными'],
      displayed.map(row=>[row.district,row.tax,row.label,answerNumber(row.mean),answerNumber(row.value),answerNumber(row.difference,true),answerNumber(row.meanAbsoluteDeviation),answerNumber(row.relative,true),`${row.count} из ${row.total}`]),title),
    chart:{kind:'bars',title:percent?'Отклонения от средних по округам, %':'Отклонения от средних по округам, млрд ₽',
      points:displayed.slice(0,8).map(row=>({label:taxes.length>1?`${row.label} · ${row.tax}`:row.label,
        value:percent?row.relative:row.difference,text:signedAnswer(percent?row.relative:row.difference)}))}};
}

function crossDistrictComparison(query,data,year,tax) {
  const parts=query.split(/\sот\s+средн\S*/u);
  if (parts.length!==2 || !/отлича|отклонен|разниц/.test(query) || !/округ/.test(parts[1])) return null;
  const districts=[...data.territoryMeta.values()].filter(item=>item.level==='district');
  const findDistrict=part=>districts.find(item=>{
    const words=item.district.split(' ').slice(0,-1).map(word=>word.slice(0,Math.min(5,word.length)));
    return words.length && words.every(word=>part.split(' ').some(token=>token.startsWith(word)));
  });
  const target=findDistrict(parts[0]), reference=findDistrict(parts[1]);
  if (!target || !reference || target.district===reference.district) return null;
  function observations(district) {
    return [...data.regions].flatMap(([id,label])=>{
      const meta=data.territoryMeta.get(id), value=measure(data,id,year,tax);
      return meta?.level==='subject' && meta.district===district.district && Number.isFinite(value) ? [{label,value}] : [];
    });
  }
  const baseline=observations(reference), current=observations(target);
  if (!baseline.length || !current.length) return {text:'Недостаточно данных по субъектам двух округов.',districtReference:true};
  const mean=baseline.reduce((sum,row)=>sum+row.value,0)/baseline.length;
  const rows=current.map(row=>({...row,delta:row.value-mean})).toSorted((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const title=`${data.categories.get(tax)}, ${year}: ${target.name}. Округ сравнения — ${reference.name}`;
  return {text:title,districtReference:true,
    conclusion:`Наибольшее отклонение — ${rows[0].label}: ${signedAnswer(rows[0].delta,'млрд ₽')}.`,
    note:`Среднее рассчитано по ${baseline.length} субъектам округа сравнения, значения есть у ${current.length} субъектов выбранного округа. Агрегаты исключены, пропуски не заменены нулями.`,
    table:answerTable(['Регион','Поступления, млрд ₽','Среднее округа сравнения, млрд ₽','Отклонение, млрд ₽'],
      rows.map(row=>[row.label,answerNumber(row.value),answerNumber(mean),answerNumber(row.delta,true)]),title),
    chart:{kind:'bars',title:'Отклонение от среднего округа сравнения, млрд ₽',points:rows.slice(0,10).map(row=>({label:row.label,value:row.delta,text:signedAnswer(row.delta)}))}};
}

const taxFamilies = [1,3,4,5,6,7].map(number=>'01000010'+number+'0'.repeat(14));

function compareDistrictTaxes(query,data,year,selected) {
  if (!/налог/.test(query) || !/разниц|отклонен|отлича/.test(query) || /средн/.test(query)) return null;
  const territories=requestedRegions(query,data);
  if (territories.length!==2 || territories.some(id=>data.territoryMeta.get(id)?.level!=='district')) return null;
  const taxes=selected.length ? selected : taxFamilies.flatMap(id=>incomeChildren(data,id));
  const [left,right]=territories;
  const [leftName,rightName]=territories.map(id=>data.regions.get(id));
  const rows=taxes.flatMap(id=>{
    const a=measure(data,left,year,id),b=measure(data,right,year,id);
    return Number.isFinite(a)&&Number.isFinite(b)?[{label:data.categories.get(id),a,b,delta:a-b}]:[];
  }).toSorted((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,10);
  if (!rows.length) return {text:'Нет сопоставимых налоговых строк по этим округам.',districtReference:true};
  const title=`Налоговые поступления: ${leftName} и ${rightName}, ${year}`;
  return {text:title,districtReference:true,
    conclusion:`Наибольшая разница — ${rows[0].label}: ${signedAnswer(rows[0].delta,'млрд ₽')}.`,
    note:`Разница рассчитана как «${leftName}» минус «${rightName}». Использованы итоговые строки формы по округам. Пропуски исключены. Строки отсортированы по модулю разницы.`,
    table:answerTable(['Налог',`${leftName}, млрд ₽`,`${rightName}, млрд ₽`,'Разница, млрд ₽'],
      rows.map(row=>[row.label,answerNumber(row.a),answerNumber(row.b),answerNumber(row.delta,true)]),title),
    chart:{kind:'bars',title:'Разница между округами, млрд ₽',points:rows.slice(0,8).map(row=>({label:row.label,value:row.delta,text:signedAnswer(row.delta)}))}};
}

function taxDistrictComparison(query, data, view, years, selected) {
  if (years.length<=1) {
    const totals=compareDistrictTaxes(query,data,years[0]??view.year,selected);
    if (totals) return totals;
  }
  if ((!selected.length && !/налог/.test(query)) || !/средн/.test(query) || !/округ/.test(query)) return null;
  const targets = requestedRegions(query,data);
  const subject = targets.filter(id=>data.territoryMeta.get(id)?.level==='subject');
  if (years.length>1) return null;
  const cross = selected.length===1 && crossDistrictComparison(query,data,years[0]??view.year,selected[0]);
  if (cross) return cross;
  if (!subject.length && /регион|субъект/.test(query) && /отклонен|разниц|отлича/.test(query)) {
    const scope = targets.map(id=>data.territoryMeta.get(id)).filter(item=>item?.level==='district').map(item=>item.district);
    return districtTaxExtremes(data,years[0]??view.year,selected.length ? selected : [view.category],scope,/процент|относительн/.test(query));
  }
  if (subject.length!==1) return null;
  const [id] = subject;
  const meta = data.territoryMeta.get(id);
  if (!meta.district) return null;
  const district = [...data.territoryMeta.values()].find(item=>item.level==='district' && item.district===meta.district)?.name || meta.district;
  const peers = [...data.regions.keys()].filter(territory=>{
    const item = data.territoryMeta.get(territory);
    return item?.level==='subject' && item.district===meta.district;
  });
  const period = years[0] ?? view.year;
  const taxes = selected.length ? selected : taxFamilies.flatMap(family=>incomeChildren(data,family));
  const percent = /процент|относительн/.test(query);
  const rows = taxes.flatMap(tax=>{
    const amount = measure(data,id,period,tax);
    const values = peers.map(peer=>measure(data,peer,period,tax)).filter(Number.isFinite);
    if (!Number.isFinite(amount) || values.length<2) return [];
    const mean = values.reduce((sum,value)=>sum+value,0)/values.length;
    const difference = amount-mean;
    return [{label:data.categories.get(tax),amount,mean,difference,percent:mean>0 ? difference/mean*100 : null,count:values.length}];
  });
  const metric = percent ? 'percent' : 'difference';
  const top = rows.filter(row=>Number.isFinite(row[metric])).toSorted((a,b)=>Math.abs(b[metric])-Math.abs(a[metric])).slice(0,10);
  const note = 'Среднее арифметическое по субъектам округа, включая выбранный регион. Агрегат округа исключён. Пропуски не заменены нулями. По умолчанию сортировка по модулю отклонения в млрд ₽.';
  if (!top.length) return {text:'В этом виде бюджета нет сопоставимых строк для сравнения со средним по округу.',note};
  const title = `${meta.name} и среднее по субъектам округа: ${district}, ${period}`;
  return {text:title,periodLabel:String(period),note,
    conclusion:`Наибольшее отклонение — ${top[0].label}: ${signedAnswer(top[0][metric],percent?'%':'млрд ₽')}.`,
    table:answerTable(['Налог','Поступления, млрд ₽','Среднее, млрд ₽','Разница, млрд ₽','Отклонение, %','Субъектов с данными'],
      top.map(row=>[row.label,answerNumber(row.amount),answerNumber(row.mean),answerNumber(row.difference,true),answerNumber(row.percent,true),answerNumber(row.count)]),title),
    chart:{kind:'bars',title:percent?'Отклонение от среднего, %':'Отклонение от среднего, млрд ₽',
      points:top.slice(0,6).map(row=>({label:row.label,value:row[metric],text:signedAnswer(row[metric])}))}};
}

function answerBudget(question, data, view) {
  question = normalizeBudgetQuestion(question);
  let query = key(question);
  const unit = metric => measures[metric][1];
  const unavailable = text => ({text});
  if (/какие виды|виды доходов доступны/.test(query)) {
    const ids = [...data.categories.keys()];
    const list = data.categoryMeta ? ids.filter(id => id === key(total) || data.categoryMeta.get(id)?.parent === key(total)) : ids;
    return {text: `В наборе доступно ${ids.length} видов доходов.`,
      lines: list.slice(0,20).map(id => data.categories.get(id)),
      note: list.length < ids.length || ids.length > 20 ? 'Полный перечень с кодами и вложенными статьями доступен в фильтре «Вид дохода».' : ''};
  }
  const resolution = resolveIncomeNames(question,data,view);
  if (resolution.error) return resolution.error;
  const {selected,context: questionContext} = resolution;
  if (!selected.length && /использовани\S* имущества/.test(query)) {
    return unavailable('Уточните статью доходов от использования имущества по названию или коду в фильтре «Вид дохода».');
  }
  const explicitYears = [...new Set((key(questionContext).match(/\b(?:19|20|21|22)\d{2}\b/g) || []).map(Number))];
  const invalid = explicitYears.find(year => !data.periods.has(year));
  if (invalid) return unavailable(`За ${invalid} год данных нет. Доступны ${data.years.join(', ')}.`);
  const comparison = taxDistrictComparison(query,data,view,explicitYears,selected);
  if (comparison) return comparison;
  if (!selected.length && (named(question,incomeAliases).length ||
      /(?:^| )(?:акциз\S*|налог на\S*|налога на)(?: |$)/.test(query))) {
    return unavailable('Такой вид доходов не найден. Посмотрите список «Какие виды доходов доступны?».');
  }
  if (!selected.length && /всего доходов|все доходы|по всем доходам|общие доходы|доходы всего|доходов бюджета/.test(query)) {
    if (!data.categories.has(key(total))) return unavailable('В наборе отсутствует строка «Доходы всего».');
    selected.push(key(total));
  }
  if (!selected.length && /(?:по виду|видов|вид дохода)\s*[«"]/i.test(question)) {
    return unavailable('Вид дохода не найден. Укажите название из списка показателей.');
  }
  query = key(questionContext);
  const quotedRegions = [...question.matchAll(/(?:регионе|регион|территории|территория)\s*(?:«([^»]+)»|"([^"]+)")/gi)]
    .map(match => match[1] ?? match[2]);
  const unknownRegion = quotedRegions.find(name => !requestedRegions(name, data).length);
  if (unknownRegion) return unavailable(`Территория «${unknownRegion}» не найдена в наборе.`);
  const trending = /динамик|по годам|тенденц|тренд|как менял/.test(query) && !/топ|рейтинг|наибольш|наименьш/.test(query);
  const structure = /структур|состав налог/.test(query);
  const kinds = selected.length ? selected :
    [view.category, !structure && (trending || /сравн.*видов/.test(query)) ? view.other : ''].filter(Boolean);
  const [kind] = kinds;
  const territories = requestedRegions(questionContext, data);
  if(territories.length>1 && explicitYears.length===2 && /как расположат|ранжиру/.test(query) && /изменен|прирост/.test(query)){
    const years=explicitYears.toSorted((a,b)=>a-b);
    const result=budgetTrend(data,territories,kinds,years,'Изменение доходов выбранных территорий');
    const column=2+years.length;
    result.table.rows.sort((a,b)=>(b[column].value??-Infinity)-(a[column].value??-Infinity));
    return result;
  }
  const extended = (selected.length>1 && /какое место|на каком месте|место .* в рейтинге|позици.*занима|ранг/.test(query) ?
    {text:'В запросе несколько статей отчёта. Для места в рейтинге уточните одну статью по названию или коду.',lines:selected.map(id=>data.categories.get(id)+' · '+id)} :
    answerBudgetRank(query,data,view,explicitYears,kind,territories)) ||
    answerBudgetChanges(query,data,view,explicitYears,selected,territories);
  if (extended) return extended;
  const review = answerBudgetReview(query,data,view,explicitYears,selected,territories);
  if (review) return review;
  const analysis = answerBudgetAnalysis(query,data,view,explicitYears,selected,territories);
  if (analysis) return analysis;
  const year = explicitYears.at(-1) ?? view.year;
  if (/какие годы/.test(query)) {
    const years = data.years.filter(y => [...data.regions.keys()].some(id => data.get(id, y, kind) !== null));
    return {text: data.categories.get(kind), lines: years.map(y => period(data, y))};
  }
  if (/пропуск|отсутств|без данных/.test(query)) {

    const scope = requestedScope(query,data,territories,[...(data.rankRegions || data.regions.keys())]);
    const ids = scope.filter(id => data.get(id, year, kind) === null);
    return {text: `${data.categories.get(kind)} · ${period(data, year)}. Без значений ${ids.length} из ${scope.length} территорий среза.`,

      ...(ids.length>2 ? {
        table:answerTable(['Территория без данных'],ids.map(id=>[data.regions.get(id)])),
        conclusion:'Отсутствуют значения по '+ids.length+' из '+scope.length+' территорий.'
      } : {lines:ids.map(id=>data.regions.get(id))})};
  }
  const timeSeries = explicitYears.length >= 2 ? data.years.filter(y => y >= Math.min(...explicitYears) && y <= Math.max(...explicitYears)) :
    explicitYears.length ? explicitYears : data.years;
  if (structure) {
    const ids = requestedScope(query,data,territories,view.regions);
    if (!ids.length) return unavailable('Выберите территории или назовите их в вопросе.');
    const taxes = !selected.length && /структур\S* налог(?:ов|овых поступлен\S*)|состав налогов/.test(query);
    const taxGroups = new Set(['01','03','04','05','06','07','08','09'].map(group=>`0100001${group}00000000000000`));
    const groups = [...data.categories.keys()].filter(id => taxes ? taxGroups.has(id) : data.categoryMeta?.get(id)?.parent === kind);
    if (!groups.length) return unavailable(taxes ? 'В этом наборе нет групп налоговых поступлений.' :
      `Для статьи «${data.categories.get(kind)}» нет подстатей в наборе.`);
    const years = trending || explicitYears.length > 1 ? timeSeries : [year];

    const denominators = ids.map(id=>years.map(y=>{
      if (!taxes) return data.get(id,y,kind);
      const amounts = groups.map(group=>data.get(id,y,group)).filter(value=>value!==null);
      return amounts.length ? amounts.reduce((sum,value)=>sum+value,0) : null;
    }));
    const rows = groups.flatMap(group=>ids.map((id,i)=>{
      const shares = years.map((y,j)=>{
        const value = data.get(id,y,group), denominator = denominators[i][j];
        return value!==null && denominator>0 ? 100*value/denominator : null;
      });
      const first=shares[0], last=shares.at(-1);
      const value=years.length>1 && first!==null && last!==null && comparable(data,years[0],years.at(-1)) ? last-first : null;
      return {id,group,shares,value};
    }));
    const label=row=>data.regions.get(row.id)+' · '+data.categories.get(row.group);
    const multi = groups.length>2 || ids.length>2 || years.length>1;
    const sharesNote=taxes?'Доли рассчитаны от суммы доступных значений показанных налоговых групп.':
      'Доли рассчитаны от выбранной статьи по данным отчёта.';
    return {text:taxes?'Структура налоговых поступлений по территориям.':'Структура статьи «'+data.categories.get(kind)+'».',
      ...(multi?{
        table:answerTable(['Территория','Вид дохода',...years.map(y=>period(data,y)+', %'),
          ...(years.length>1?['Изменение, п. п.']:[])],
          rows.map(row=>[data.regions.get(row.id),data.categories.get(row.group),...row.shares.map(value=>answerNumber(value)),
            ...(years.length>1?[answerNumber(row.value,true)]:[])])),
        conclusion:years.length>1 ? answerExtremes(rows,label,'п. п.') :
          answerExtremes(rows.map(row=>({...row,value:row.shares[0]})),label,'%')
      }:{lines:rows.map(row=>label(row)+' — '+answerCell(row.shares[0],'%'))}),
      note:sharesNote+(years.length>1 && !comparable(data,years[0],years.at(-1))?
        ' Изменение долей доступно для периодов одинаковой длины.':'')};
  }

  if (trending) {
    const ids = requestedScope(query,data,territories,view.regions);
    if (!ids.length) return unavailable('Выберите территорию или назовите её в вопросе.');

    const years = timeSeries.length===1 && data.periods.has(year-1) ? [year-1,year] : timeSeries;
    return budgetTrend(data,ids,kinds,years);
  }
  const change = /прирост|выраст|вырос|сниз|сократи|падени|изменил|изменение|темп\S* рост/.test(query);
  const metric = /дол[яиюей]/.test(query) ? 'share' : change ?
    (/абсолют|млрд|рубл/.test(query) ? 'delta' : 'growth') : 'amount';
  const target = change && explicitYears.length > 1 ? Math.max(...explicitYears) : year;
  const base = change && explicitYears.length > 1 ? Math.min(...explicitYears) : change && explicitYears.length ? target-1 : view.base;
  if (change && (!base || base === target)) return unavailable('Укажите два разных года для расчёта изменения.');

  if (change && !data.periods.has(base)) return unavailable('За '+base+' год данных нет. Укажите два доступных года.');
  if (change && !comparable(data, target, base)) {
    return unavailable(`Изменение недоступно для периодов разной длины. ${period(data, base)} и ${period(data, target)}.`);
  }
  if (metric === 'share' && !data.categories.has(key(total))) {
    return unavailable('Для доли нужны строки «Доходы всего» по выбранным территориям и годам.');
  }
  const context = `${data.categories.get(kind)} · ${period(data, target)}${change ? ` к ${base}` : ''} · ${measures[metric][0]}`;
  const lower = /меньше|наименьш|низк|миним|сниз|сниж|сократи|падени/.test(query);
  if (/больше всего|меньше всего|наибольш|наименьш|самая|самый|сильнее всего|топ|лидер|миним|максим|рейтинг|где/.test(query) &&
    !/сколько (поступило|получил)/.test(query)) {

    const count = Math.min(20,Math.max(1,Number(query.match(/топ (\d+)/)?.[1] || 5)));
    const endpoints = /больше (?:или |и )(?:всего и )?меньше всего|больше всего.*меньше всего/.test(query);
    const full = [], shown = [];
    for (const category of kinds) {

      const scope = requestedScope(query,data,territories,[...(data.rankRegions || data.regions.keys())]);
      let rows = ranked({...data,rankRegions:scope},target,category,metric,base);
      if (/сниз|сниж|сократи|падени/.test(query)) rows = rows.filter(row=>row.value<0);
      if (/выраст|вырос|прирост/.test(query)) rows = rows.filter(row=>row.value>0);
      full.push(...rows.map(row=>({...row,category,year:target})));
      const limited = endpoints ? [...new Set([rows[0],rows.at(-1)])].filter(Boolean) :
        (lower?rows.toReversed():rows).slice(0,count);
      shown.push(...limited.map(row=>({...row,category,year:target})));
    }
    const result = simpleBudgetRows(data,shown,metric,target,base);
    const extremes = answerExtremes(full,row=>data.regions.get(row.id)+(kinds.length>1?' · '+data.categories.get(row.category):''),unit(metric));
    return {text:kinds.length>1?measures[metric][0]+' · '+period(data,target)+(change?' к '+base:''):context,...result,
      conclusion:endpoints || result.table ? extremes : '',
      note:(full.length?'Подходящих значений: '+full.length+'.':'Подходящих значений нет.')+
        (kinds.length>1?' Статьи отчёта показаны отдельно. Общая сумма по ним не рассчитана.':'')};
  }
  if (/сравн|разниц|отрыв|сколько|поступлен|дол[яиюей]|изменил|прирост|темп|сниж/.test(query)) {
    const ids = requestedScope(query,data,territories,view.regions);
    if (!ids.length) return unavailable('Выберите территорию или укажите её в вопросе.');

    const years = !change && explicitYears.length > 1 ? explicitYears.toSorted((a,b)=>a-b) : [target];
    if (metric==='amount' && years.length>1 && (ids.length>2 || kinds.length>2)) {
      return budgetTrend(data,ids,kinds,years,'Сравнение поступлений по годам');
    }
    const rows = ids.flatMap(id => kinds.flatMap(category => years.map(year =>
      ({id, category, year, value: measure(data, id, year, category, metric, base)}))));

    const differentPeriods = new Set(years.map(year=>data.periods.get(year))).size>1;
    const difference = rows.length===2 && !differentPeriods && rows.every(row=>row.value!==null) ?
      'Разрыв: '+answerCell(Math.abs(rows[0].value-rows[1].value),metric==='amount' || metric==='delta'?'млрд ₽':'п. п.')+'.' : '';
    return {text:years.length===1 && kinds.length===1 ? context : measures[metric][0]+(change?' · '+base+' → '+target:''),
      ...simpleBudgetRows(data,rows,metric,target,base),
      note:differentPeriods?'Периоды различаются по числу месяцев.':difference};
  }
  return unavailable('Попробуйте спросить о рейтинге, доле, сравнении, динамике, структуре или пропусках. Названия из фильтров помогают точнее определить срез.');
}


const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);

function openBudgetStorage() {
  return new Promise(resolve => {
    try {
      const request = window.indexedDB.open('atre-income-periods', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('budgets');
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}


function packBudget(income,index,extension) {
  const values = new Map(), regions = new Map(), categories = new Map();
  const periods = new Map();
  for (const [territory,year,item,value] of income.budgets[index][1]) {
    const name = income.territories[territory].name, region = regionKey(name);
    const {id,label} = income.categories[item];
    regions.set(region,name); categories.set(id,incomeTitle(label)); periods.set(year,12);
    const record = [region,year,id].join('|');
    if (values.has(record)) throw Error('Повтор кода дохода: ' + record);
    values.set(record,value);
  }
  const territoryMeta = new Map(income.territories.map(meta=>[regionKey(meta.name),meta]));
  const categoryMeta = new Map(income.categories.map(meta=>[meta.id,meta]));
  const metadata = new Map([...categoryMeta, ...(extension?.metadata || [])]);
  for (const [year, months] of extension?.periods || []) periods.set(year,months);
  for (const record of extension?.values.keys() || []) {
    const [region,,id] = record.split('|');
    regions.set(region,territoryMeta.get(region).name);
    categories.set(id,incomeTitle(metadata.get(id).label));
  }
  return {regions,categories,periods,years:[...periods.keys()].sort((a,b)=>a-b),categoryMeta:metadata,territoryMeta,sources:new Set([
    'Форма 0503317 · ' + income.checks.map(item=>`${item.year} (${item.source})`).join(', ') +
    ' · Атрибуция Федеральному казначейству требует подтверждения по паспорту загрузки.',
    ...(extension?.sources || [])
  ]),get:(region,year,id)=>{
    const record = [region,year,id].join('|');
    return (extension?.values.has(record) ? extension.values.get(record) : values.get(record)) ?? null;
  }};
}

function incomeTitle(label) {
  if (label !== label.toLocaleUpperCase('ru')) return label;
  const acronyms = /\b[A-Z]{2,}\b|(?<![А-ЯЁ])(?:НДФЛ|НДПИ|НДС|УСН|ПСН|ЕСХН|ЕНВД|РФ|ОСАГО)(?![А-ЯЁ])/g;
  const lowered = label.toLocaleLowerCase('ru');
  const capitals = new Set([...label.matchAll(acronyms)].flatMap(match =>
    Array.from({length:match[0].length},(_,i)=>match.index+i)));
  return [...lowered].map((char,i)=>i===0 || capitals.has(i) ? char.toLocaleUpperCase('ru') : char).join('');
}

function table(headers, rows, headerCells) {
  return `<table><thead><tr>${headerCells ?? headers.map(name => `<th scope="col">${escape(name)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => '<tr>' + row.map((cell, i) => `<td class="${i ? 'number' : ''}">${escape(cell)}</td>`).join('') + '</tr>').join('')}</tbody></table>`;
}

function answerTableContent({headers,rows}, sort) {
  const numeric = headers.map((_,column)=>rows.some(row=>row[column]?.value !== undefined));
  const sorted = sort ? rows.toSorted((a,b)=>{
    const first = a[sort.column]?.value ?? null, second = b[sort.column]?.value ?? null;
    if (first===null || second===null) return Number(first===null)-Number(second===null);
    return sort.ascending ? first-second : second-first;
  }) : rows;
  const headerCells = headers.map((label,column)=>{
    if (rows.length<2 || !numeric[column]) return '<th scope="col">'+escape(label)+'</th>';
    const active = sort?.column===column;
    const ascending = active && sort.ascending;
    const next = active && !ascending ? 'по возрастанию' : 'по убыванию';
    return '<th scope="col"'+(active?' aria-sort="'+(ascending?'ascending':'descending')+'"':'')+'>'+
      '<button type="button" class="slice-sort" data-answer-column="'+column+'" aria-label="'+
      escape(label+'. Сортировать '+next)+'">'+escape(label)+
      '<span class="slice-sort-icons" aria-hidden="true"><span'+(ascending?' class="active"':'')+'>↑</span><span'+
      (active&&!ascending?' class="active"':'')+'>↓</span></span></button></th>';
  }).join('');
  return table(headers,sorted.map(row=>row.map(cell=>cell?.text ?? cell)),headerCells);
}

function renderAnswerTable(model) {
  const {title} = model;
  return '<div class="table-scroll answer-table" tabindex="0" role="region" aria-label="'+
    escape(title || 'Результаты запроса')+'">'+(title?'<h3>'+escape(title)+'</h3>':'')+answerTableContent(model)+'</div>';
}

function bindAnswerTableSort(container, model) {
  let sort;
  container.addEventListener('click', event=>{
    const button = event.target.closest('[data-answer-column]');
    if (!button) return;
    const column = Number(button.dataset.answerColumn);
    sort = {column,ascending:sort?.column===column && !sort.ascending};
    const updated = answerTableContent(model, sort);
    container.querySelector('table').outerHTML = updated;
    container.querySelector('[data-answer-column="'+column+'"]').focus({preventScroll:true});
  });
}
export function budgetAnswerMarkup(result, conclusionFirst = true) {
  const periodLabel = result.periodLabel ? '<span class="answer-period">'+escape(result.periodLabel)+' · </span>' : '';
  const conclusion = result.conclusion ? '<p class="answer-conclusion"><strong>Вывод.</strong> '+periodLabel+escape(result.conclusion)+'</p>' : '';
  const heading = '<p class="answer-heading"><strong>'+escape(result.text)+'</strong></p>';
  const {amount} = result;
  const value = amount?.value;
  const scaled = Number.isFinite(value) && value!==0 && Math.abs(value)<1 ?
    Math.abs(value)<.001 ? [value*1e9,'₽'] : [value*1000,'млн ₽'] :
    Number.isFinite(value) && Math.abs(value)>=1000 ? [value/1000,'трлн ₽'] : null;
  const lines = scaled ? [amount.label+' — '+(scaled[1]==='трлн ₽' ?
    new Intl.NumberFormat('ru-RU',{maximumFractionDigits:6}).format(scaled[0])+' '+scaled[1] :
    answerCell(scaled[0],scaled[1]))] : result.lines;
  return (conclusionFirst && conclusion ? conclusion+heading : heading)+
    (lines?.length===1?'<p>'+escape(lines[0])+'</p>':
      lines?.length?'<ul>'+lines.map(line=>'<li>'+escape(line)+'</li>').join('')+'</ul>':'')+
    (result.chart?answerChart(result.chart):'')+
    (result.table?.rows.length?renderAnswerTable(result.table):'')+
    (result.note?'<p class="muted">'+escape(result.note)+'</p>':'')+
    (result.reference?.rows.length?'<details><summary>Справочное сравнение</summary>'+renderAnswerTable(result.reference)+
      '<p class="muted">'+escape(result.referenceNote)+'</p></details>':'')+
    (conclusionFirst?'':conclusion);
}

export function bindBudgetAnswerTables(root, result) {
  const tables = [result.table,result.reference].filter(model=>model?.rows.length);
  root.querySelectorAll('.answer-table').forEach((container,index)=>bindAnswerTableSort(container,tables[index]));
}

export async function answerPackedBudget(income, question, params) {
  const preferred = income.budgets.findIndex(([label])=>label==='консолидированный бюджет субъекта Российской Федерации');
  const index = Math.max(0,preferred);
  const storage = await openBudgetStorage();
  const extension = storage && await new Promise(resolve=>{
    const request = storage.transaction('budgets','readonly').objectStore('budgets').get(index);
    request.onsuccess = ()=>resolve(request.result);
    request.onerror = ()=>resolve(null);
  }).finally(()=>storage.close());
  return createPackedBudgetAnswer(income,index,params,extension)(question);
}

export function createPackedBudgetAnswer(income,index=0,params=new URLSearchParams(),extension) {
  const data = packBudget(income,index,extension);
  const year = data.years.includes(Number(params.get('period'))) ? Number(params.get('period')) : data.years.at(-1);
  const requestedCategory = key(params.get('budget-category')||'');
  const category = [...data.categories].find(([id,label])=>
    id===requestedCategory || key(label)===requestedCategory ||
    (requestedCategory==='ндфл' && key(label)==='налог на доходы физических лиц'))?.[0] || key(total);
  const query = key(params.get('filter')||'');
  const level = params.get('budget-level') || 'subject';
  const names = [...data.regions].filter(([,label])=>key(label).includes(query)).map(([id])=>id);
  data.rankRegions = names.filter(id=>{
    const actual = data.territoryMeta.get(id)?.level;
    return actual===level || (level==='subject' && actual==='other');
  });
  const regions = query && names.length===1 ? names : ['москва','санкт петербург'].filter(id=>data.regions.has(id));
  const requestedBase = Number(params.get('budget-base'));
  const base = data.years.includes(requestedBase) && requestedBase<year ? requestedBase : data.years.findLast(item=>item<year);
  return question=>{
    const result = answerBudget(question,data,{year,category,regions,base,metric:'amount',other:''});
    return {...result,sources:[...data.sources]};
  };
}

export function createBudgetResearch(income) {
  const defaultIndex = Math.max(0,income.budgets.findIndex(([label])=>label==='консолидированный бюджет субъекта Российской Федерации'));
  const cache = new Map();
  return (question,context) => {
    const index = context['budget-kind'] ? income.budgets.findIndex(([label])=>label===context['budget-kind']) : defaultIndex;
    if (index<0) return {notice:'Для выбранного вида бюджета нет подтверждённых данных.'};
    if (!cache.has(index)) cache.set(index,packBudget(income,index));
    const data = cache.get(index);
    const kind = income.budgets[index][0];
    if (context.period && !data.years.includes(Number(context.period))) return {kind,availableYears:data.years,
      notice:'За выбранный период в проверенном бюджетном снимке данных нет.'};
    const query = normalizeBudgetQuestion(question);
    const year = data.years.includes(Number(context.period)) ? Number(context.period) : data.years.at(-1);
    const category = [...data.categories].find(([id,label])=>id===context['budget-category'] || key(label)===key(context['budget-category']||''))?.[0] || key(total);
    const resolution = resolveIncomeNames(query,data,{category});
    const kinds = (resolution.selected?.length ? resolution.selected : [category]).slice(0,8);
    const explicit = requestedRegions(query,data);
    const filter = key(context.filter||'');
    const level = context['budget-level'] || 'subject';
    const candidates = [...data.regions].filter(([id,label])=>{
      const actual = data.territoryMeta.get(id)?.level;
      return (!filter || key(label).includes(filter)) && (actual===level || (level==='subject' && actual==='other'));
    }).map(([id])=>id);
    const selected = (context.regions||'').split(',').filter(id=>data.regions.has(id));
    const breadth = /рейтинг|ранж|максим|миним|регион|субъект|все территор|округ/.test(key(query));
    const districts = explicit.filter(id=>data.territoryMeta.get(id)?.level==='district');
    const compareDistrictSubjects = districts.length && /регион|субъект|средн|выделя/.test(key(query));
    const districtMembers = districts.map(id=>({id,members:[...data.regions.keys()].filter(member=>{
      const meta = data.territoryMeta.get(member);
      return meta?.level==='subject' && meta.district===data.territoryMeta.get(id).district;
    })}));
    const ids = compareDistrictSubjects ? [...new Set([...explicit,...districtMembers.flatMap(d=>d.members)])] :
      explicit.length ? explicit : breadth || !selected.length ? candidates : selected;
    const years = data.years;
    const base = Number(context['budget-base']) || years.findLast(item=>item<year);
    const view = {year,category,regions:explicit.length ? explicit : selected,base,metric:'amount',other:''};
    const calculation = answerBudget(query,{...data,rankRegions:candidates},view);
    const rows = ids.slice(0, Math.min(100,Math.floor(230 / (kinds.length * years.length)))).map(id=>[
      data.regions.get(id), ...kinds.flatMap(kind=>years.map(period=>measure(data,id,period,kind)))
    ]);
    const districtBenchmarks = compareDistrictSubjects ? districtMembers.map(({id,members})=>({district:data.regions.get(id),
      method:'Среднее арифметическое по субъектам с данными, без агрегата округа и без подстановки нулей',
      comparisons:kinds.flatMap(kind=>years.map(period=>{
        const values = members.map(member=>measure(data,member,period,kind)).filter(Number.isFinite);
        return {indicator:data.categories.get(kind),period,count:values.length,
          mean:values.length ? values.reduce((sum,value)=>sum+value,0)/values.length : null};
      }))})) : undefined;
    return {kind,period:year,base,years,unit:'млрд ₽',territoriesIncluded:rows.length,territoriesInScope:ids.length,
      columns:['Территория',...kinds.flatMap(id=>years.map(period=>`${data.categories.get(id)} (${id}) · ${period}`))],
      rows,districtBenchmarks,calculation:compareDistrictSubjects && !calculation.districtReference ? undefined : {text:calculation.text,conclusion:calculation.conclusion,lines:calculation.lines?.slice(0,16),
        note:calculation.note,amount:calculation.amount,chart:calculation.chart,table:calculation.table && {...calculation.table,rows:calculation.table.rows.slice(0,16)}},
      provenance:[...data.sources]};
  };
}

// Budget controls, analysis and atlas from the verified local showcase, mounted in a scoped panel.
export function initializeBudgetPanel(host, scope, payload, params, signal) {
let ready=Promise.resolve();
const decoder = new TextDecoder();
function zipEntries(buffer) {
  const view = new DataView(buffer);
  let end = view.byteLength - 22;
  const start = Math.max(0, end - 65535);
  while (end >= start && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < start) throw new Error('Не удалось открыть книгу XLSX.');
  const count = view.getUint16(end + 10, true), entries = new Map();
  let offset = view.getUint32(end + 16, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('Некорректный архив XLSX.');
    const length = view.getUint16(offset + 28, true);
    const name = decoder.decode(new Uint8Array(buffer, offset + 46, length));
    entries.set(name, {method: view.getUint16(offset + 10, true),
      compressed: view.getUint32(offset + 20, true), size: view.getUint32(offset + 24, true),
      position: view.getUint32(offset + 42, true)});
    offset += 46 + length + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  return async name => {
    const item = entries.get(name);
    if (!item) return null;
    if (item.size > 60 * 1024 ** 2) throw new Error('Лист XLSX слишком велик. Выгрузите нужные строки в CSV.');
    const {position, compressed, method} = item;
    if (view.getUint32(position, true) !== 0x04034b50) throw new Error('Некорректный архив XLSX.');
    const begin = position + 30 + view.getUint16(position + 26, true) + view.getUint16(position + 28, true);
    const bytes = new Uint8Array(buffer, begin, compressed);
    if (method === 0) return decoder.decode(bytes);
    if (method !== 8 || typeof DecompressionStream === 'undefined') {
      throw new Error('Этот формат сжатия книги недоступен. Сохраните лист в CSV.');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader(), chunks = [];
    let size = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > item.size) {
        await reader.cancel();
        throw new Error('Некорректный размер файла внутри книги XLSX.');
      }
      chunks.push(value);
    }
    return new Blob(chunks).text();
  };
}
const xmlItems = (root, tag) => [...root.getElementsByTagNameNS('*', tag)];
function xml(text) {
  if (!text) return null;
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (xmlItems(doc, 'parsererror').length) throw new Error('Не удалось прочитать XML книги XLSX.');
  return doc;
}
const xlsxText = root => xmlItems(root, 't').map(node => node.textContent).join('');
async function readWorkbook(buffer) {
  const read = zipEntries(buffer);
  const [book, rels, strings] = (await Promise.all([
    read('xl/workbook.xml'), read('xl/_rels/workbook.xml.rels'), read('xl/sharedStrings.xml')
  ])).map(xml);
  if (!book || !rels) throw new Error('В книге XLSX не найдены листы.');
  const shared = strings ? xmlItems(strings, 'si').map(xlsxText) : [];
  const targets = new Map(xmlItems(rels, 'Relationship').map(node =>
    [node.getAttribute('Id'), node.getAttribute('Target')]));
  for (const sheet of xmlItems(book, 'sheet')) {
    const id = [...sheet.attributes].find(attr => attr.localName === 'id')?.value;
    const target = targets.get(id);
    if (!target) continue;
    const doc = xml(await read(new URL(target, 'https://xlsx.local/xl/workbook.xml').pathname.slice(1)));
    if (!doc) continue;
    const rows = xmlItems(doc, 'row').map(node => {
      const values = [];
      for (const cell of xmlItems(node, 'c')) {
        const letters = cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const column = letters ? [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1 : values.length;
        const raw = xmlItems(cell, 'v')[0]?.textContent ?? '';
        const type = cell.getAttribute('t');
        values[column] = type === 's' ? shared[Number(raw)] : type === 'inlineStr' ? xlsxText(cell) : raw;
      }
      return values;
    }).filter(row => row.some(cell => String(cell ?? '').trim()));
    let records;
    try { records = objectsFromSheet(rows); } catch { continue; }
    if (records.length) return records;
  }
  throw new Error('В XLSX нет заполненного листа с колонками «Регион», «Год», «Вид дохода», «Сумма».');
}

async function importBudget(file) {
  if (file.size > 25 * 1024 ** 2) throw new Error('Размер файла превышает 25 МБ.');
  if (/\.xlsx$/i.test(file.name)) return readWorkbook(await file.arrayBuffer());
  if (/\.json$/i.test(file.name)) {
    const parsed = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
    return Array.isArray(parsed) ? parsed : parsed.rows;
  }
  const bytes = await file.arrayBuffer();
  let text;
  try { text = new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
  catch { text = new TextDecoder('windows-1251').decode(bytes); }
  return objectsFromSheet(parseDelimited(text));
}

const $ = id => scope.getElementById(id);
const panelMain = scope.querySelector('main');
const loadBox = scope.querySelector('.load-box');
loadBox.hidden = !host.staffImport;
panelMain.classList.toggle('staff-budget-import', host.staffImport);
scope.querySelector('.import-help').hidden = !host.staffImport;
desktopLayout(panelMain, signal, ({insert,move}) => {
  const budgetView = $('budget-view');
  const extras = insert(budgetView,'<details class="budget-extra"><summary>Дополнительные фильтры</summary></details>', $('compare'));
  for (const selector of ['.catalog-controls','.budget-row-filter','.dataset-line','#income-tools']) {
    move(scope.querySelector(selector),extras);
  }
  if (host.staffImport) move(scope.querySelector('.import-help'),loadBox);
  move($('kpis'),budgetView,extras);
  const incomeFilter = $('income-detail').parentElement;
  move($('income-query'),incomeFilter);
  const toolbar = insert(budgetView,'<div class="budget-map-toolbar"></div>',$('atlas-home'));
  move(scope.querySelector('.version-switch'),toolbar);
  move(scope.querySelector('.budget-panel-links'),toolbar);
  insert(toolbar,`<button type="button" class="budget-map-toggle">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 7 6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13m6-10v13"/></svg>
  </button>`,toolbar.firstChild);
  const toggle = toolbar.querySelector('.budget-map-toggle');
  toggle.onclick = () => scope.querySelector('[data-version-choice][aria-pressed="false"]').click();
  labelMapToggle();
  const tools = $('compare').querySelector('.compare-tools');
  move($('selection'),$('compare'),tools);
  move($('extra-series'),tools);
  const sortControls = [
    {select:$('rank-sort'), parent:scope.querySelector('.ranking .section-top')},
    {select:$('test-atlas-sort'), parent:scope.querySelector('#atlas-test .atlas-filter-group')}
  ];
  for (const control of sortControls) {
    control.button = insert(control.parent,`<button class="rank-sort-toggle" type="button">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h8M5 9h6m-6 4h4m-4 4h2"/><path class="rank-sort-arrow" d="M17 5v14m-4-4 4 4 4-4"/></svg>
    </button>`,control.parent.querySelector('#test-atlas-list'));
    const refresh = () => {
      const {select,button} = control;
      const ascending = select.value==='asc';
      button.dataset.direction = select.value;
      button.title = ascending ?
        'Сейчас по возрастанию. Переключить на убывание' :
        'Сейчас по убыванию. Переключить на возрастание';
      button.setAttribute('aria-label',button.title);
    };
    control.refresh = refresh;
    refresh();
    control.button.onclick = () => {
      const next = control.select.value==='asc'?'desc':'asc';
      for (const item of sortControls) {
        item.select.value = next;
        item.refresh();
        item.select.dispatchEvent(new Event('change'));
      }
    };
  }
});
function labelMapToggle() {
  const toggle = scope.querySelector('.budget-map-toggle');
  if (!toggle) return;
  const next = scope.querySelector('[data-version-choice][aria-pressed="false"]').textContent;
  toggle.title = 'Вариант визуализации: '+next;
  toggle.setAttribute('aria-label',toggle.title);
}
const option = (value, text) => `<option value="${escape(value)}">${escape(text)}</option>`;
const {geometry, districts, points, income, countries} = payload;
const positive = ['#d9e8e5', '#b0cfcf', '#77adb6', '#3c8294', '#145976'];
const negative = ['#f4ded0', '#edbba2', '#d79576', '#bc704f', '#924732'];
const missing = '#e4e6e4', neutral = '#eff4f2';
const seriesColors = ['#145976', '#bd623b', '#48806d', '#685487', '#a57e26', '#557d9c'];
let data, view, fileName, importVersion = 0, scale = 1, nextOptions = [];
let incomeActive = false;
let tableSort = null;
const budgetTitle = 'Доходы бюджетов субъектов РФ';
const budgetAdditions = new Map();
const builtInBudgetYears = (income?.budgets || []).map(([,rows])=>new Set(rows.map(row=>row[1])));
const territoryMeta = new Map((income?.territories || []).map(meta=>[regionKey(meta.name),meta]));
const categoryMeta = new Map((income?.categories || []).map(meta=>[meta.id,meta]));

function canonicalIncomeCode(raw) {
  const code = String(raw ?? '').trim().replace(/\s/g, '');
  return code === categoryMeta.get(key(total))?.code.replaceAll(' ', '') ? key(total) : code;
}

function prepareBudgetExtension(rows, file, selectedBudget) {
  if (!income || !Array.isArray(rows) || !rows.length) return null;
  const budgetName = row => key(row?.budget ?? '');
  const explicit = rows.some(budgetName);
  const knownCode = rows.some(row => categoryMeta.has(canonicalIncomeCode(row?.code)));
  if (!explicit && !knownCode && selectedBudget === null && income.budgets.length !== 1) return null;
  const index = explicit ? income.budgets.findIndex(([label]) => rows.every(row => !budgetName(row) || budgetName(row) === key(label))) :
    selectedBudget ?? (income.budgets.length === 1 ? 0 : -1);
  if (index < 0) throw new Error('В файле должен быть указан один вид бюджета из списка витрины.');

  const labels = new Map();
  for (const meta of [...categoryMeta.values(), ...(budgetAdditions.get(index)?.metadata.values() || [])]) {
    const name = key(meta.label);
    labels.set(name, labels.has(name) ? '' : meta.id);
  }
  labels.set('ндфл', labels.get('налог на доходы физических лиц'));
  const resolve = row => canonicalIncomeCode(row?.code) ||
    (totalKeys.has(key(row?.category)) ? key(total) : labels.get(key(row?.category)));
  if (!explicit && !knownCode && !rows.every(row => territoryMeta.has(regionKey(row?.region)) && resolve(row))) return null;

  const metadata = new Map();
  for (const row of rows) {
    if (!territoryMeta.has(regionKey(row?.region))) throw new Error(`Территория «${row?.region ?? ''}» отсутствует в бюджетном наборе.`);
    const id = resolve(row);
    if (!id || (id !== key(total) && !/^\d{23}$/.test(id))) {
      throw new Error(`Укажите точное название или 23-значный код для статьи «${row?.category ?? ''}».`);
    }
    const known = categoryMeta.get(id);
    if (known && row.category && key(row.category)!==key(known.label) &&
      labels.get(key(row.category))!==id && !(id===key(total) && totalKeys.has(key(row.category)))) {
      throw new Error(`Название статьи «${row.category}» не соответствует коду ${row.code}.`);
    }
    if (!categoryMeta.has(id)) {
      const previous = metadata.get(id) || budgetAdditions.get(index)?.metadata.get(id);
      const parent = canonicalIncomeCode(row?.parent_code) || previous?.parent || key(total);
      const label = String(row?.category ?? '').trim() || previous?.label;
      if (!label || (previous && (key(previous.label) !== key(label) || previous.parent !== parent))) {
        throw new Error(`Проверьте название и родительскую статью для кода ${id}.`);
      }
      metadata.set(id, {id, label, parent, code:id});
    }
  }
  const getMeta = id => metadata.get(id) || budgetAdditions.get(index)?.metadata.get(id) || categoryMeta.get(id);
  for (const id of metadata.keys()) {
    const seen = new Set([id]);
    for (let parent = getMeta(id).parent; parent; parent = getMeta(parent).parent) {
      if (!getMeta(parent) || seen.has(parent)) throw new Error(`Некорректный код родительской статьи для ${id}.`);
      seen.add(parent);
    }
  }
  const {values,periods,sources} = makeBudget(rows, resolve);
  if (!sources.size) sources.add(file);
  for (const year of periods.keys()) {
    if (builtInBudgetYears[index].has(year)) throw new Error(`Данные за ${year} год уже встроены в набор.`);
  }
  return {index, values, periods, sources, metadata};
}

function mergeBudgetExtension(previous, addition) {
  const periods = new Map(previous?.periods), values = new Map(previous?.values);
  const metadata = new Map(previous?.metadata);
  for (const [year, months] of addition.periods) {
    if (periods.has(year) && periods.get(year) !== months) throw new Error(`Для ${year} года уже загружен период другой длины.`);
    periods.set(year, months);
  }
  for (const [id, info] of addition.metadata) {
    const old = metadata.get(id);
    if (old && (key(old.label) !== key(info.label) || old.parent !== info.parent)) {
      throw new Error(`Код ${id} уже загружен с другим названием или родительской статьёй.`);
    }
    metadata.set(id, info);
  }
  for (const [id, value] of addition.values) {
    if (value === null && values.has(id)) continue;
    if (values.get(id) != null && values.get(id) !== value) {
      const [region,year,kind] = id.split('|');
      throw new Error(`Уже загружено другое значение: ${territoryMeta.get(region).name}, ${year}, ${kind}.`);
    }
    values.set(id, value);
  }
  return {periods,values,metadata,sources:new Set([...(previous?.sources || []),...addition.sources])};
}

let budgetStorage;
function saveBudgetExtension(addition) {
  const {index} = addition;
  if (!budgetStorage) return Promise.resolve(mergeBudgetExtension(budgetAdditions.get(index), addition));
  return new Promise((resolve, reject) => {
    const tx = budgetStorage.transaction('budgets','readwrite');
    const store = tx.objectStore('budgets');
    const request = store.get(index);
    let merged, failure;
    request.onsuccess = () => {
      try {
        merged = mergeBudgetExtension(request.result, addition);
        store.put(merged,index);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(merged);
    tx.onabort = () => reject(failure || new Error('Браузер не смог сохранить загруженный период.'));
  });
}

function updateBudgetTitle() {
  if (!income) return;
  const years = builtInBudgetYears.flatMap((builtIn,index)=>
    [...builtIn, ...(budgetAdditions.get(index)?.periods.keys() || [])]);
  const start = Math.min(...years), end = Math.max(...years);
  $('dataset-picker').querySelector('[value="income"]').textContent = mapLabel(`${budgetTitle} · ${start === end ? start : start+'–'+end}`);
}

const packedBudget = index=>packBudget(income,index,budgetAdditions.get(index));
function activeRegions() {
  if (!incomeActive) return [...data.regions.keys()];
  const level = $('territory-level').value;
  return [...data.regions.keys()].filter(id=>{
    const query=key($('budget-region-query').value);
    if (query && !key(data.regions.get(id)).includes(query)) return false;
    const actual = territoryMeta.get(id)?.level;
    return actual === level || (level === 'subject' && actual === 'other');
  });
}
function displayCategory(id) {
  const meta = incomeActive && data.categoryMeta.get(id);
  return meta?.code && id !== key(total) ? `${data.categories.get(id)} · ${meta.code}` : data.categories.get(id);
}
function pathToCategory(id) {
  const path = [];
  while (id && data.categoryMeta.has(id)) {
    const meta = data.categoryMeta.get(id);
    path.unshift(meta);
    id = meta.parent;
  }
  return path;
}
function fillCategories(query = '') {
  if (!incomeActive) {
    $('category').innerHTML = [...data.categories].map(([id,label])=>option(id,label)).join('');
    $('category').value = view.category;
    return;
  }
  $('income-query').placeholder = data.categories.get(view.category) || '';
  $('income-path').textContent = pathToCategory(view.category).map(meta=>incomeTitle(meta.label)).join(' › ');
  renderIncomePicker('income',view.category,query);
}
const secondIncomePlaceholder = 'Один вид дохода';
function renderIncomePicker(prefix, selected, query = '') {
  const picker = $(prefix+'-detail');
  picker.querySelector('summary').textContent = data.categories.get(selected) || secondIncomePlaceholder;
  if (!picker.open) return;
  const tree = $(prefix+'-tree'), second = prefix === 'other';
  const categories = [...data.categories.keys()];
  const children = new Map();
  for (const id of categories) {
    const parent = data.categoryMeta.get(id)?.parent;
    const root = data.categories.has(parent) ? parent : '';
    if (!children.has(root)) children.set(root,[]);
    children.get(root).push(id);
  }
  const pick = (id,label) => `<button type="button" data-income-id="${escape(id)}"
    aria-pressed="${selected===id}" ${second && id===view.category?'disabled':''}>${escape(label)}</button>`;
  const row = (id,depth,search = false) => {
    const branch = !search && children.has(id);
    return `<div class="income-option" style="--depth:${Math.max(0,depth)}">
      ${branch ? `<button type="button" data-expand="${escape(id)}" aria-expanded="false" aria-label="Подстатьи: ${escape(data.categories.get(id))}">+</button>` : ''}
      ${pick(id,search ? displayCategory(id) : data.categories.get(id))}
    </div>${branch ? '<div class="income-branch" hidden></div>' : ''}`;
  };
  const depthOf = id => pathToCategory(id).length - 1;
  const expand = toggle => {
    const branch = toggle.parentElement.nextElementSibling;
    if (!branch.childElementCount) branch.innerHTML = children.get(toggle.dataset.expand)
      .map(id=>row(id,depthOf(id))).join('');
    branch.hidden = !branch.hidden;
    toggle.textContent = branch.hidden ? '+' : '−';
    toggle.setAttribute('aria-expanded',String(!branch.hidden));
  };
  const matches = query ? categories.filter(id=>key(displayCategory(id)).includes(query)) : [];
  tree.innerHTML = (second ? `<div class="income-option">${pick('',secondIncomePlaceholder)}</div>` : '') +
    (query ? matches.map(id=>row(id,depthOf(id),true)).join('') || '<p class="muted">Статьи не найдены.</p>' :
      (children.get('') || []).map(id=>row(id,0)).join(''));
  if (!query) {
    const open = new Set([...pathToCategory(selected).slice(0,-1).map(meta=>meta.id)]);
    for (const code of ['01000010102000010000110','01000010101000000000110']) {
      if (data.categories.has(code)) pathToCategory(code).slice(0,-1).forEach(meta=>open.add(meta.id));
    }
    for (const id of open) {
      const toggle = [...tree.querySelectorAll('[data-expand]')].find(node=>node.dataset.expand===id);
      if (toggle) expand(toggle);
    }
  }
  tree.onclick = event => {
    const toggle = event.target.closest('[data-expand]');
    if (toggle) return expand(toggle);
    const selection = event.target.closest('[data-income-id]');
    if (!selection || selection.disabled) return;
    if (second) view.other=selection.dataset.incomeId;
    else {
      view.category=selection.dataset.incomeId;
      if (panelMain.classList.contains('desktop-layout')) $('income-query').value='';
      if (view.other===view.category) view.other='';
    }
    picker.open=false;
    draw();
    picker.querySelector('summary').focus();
  };
}

function csv(name, rows) {
  const quote = value => {
    const raw = typeof value === 'number' ? String(value).replace('.', ',') : String(value ?? '');
    const safe = typeof value === 'string' && /^[\s\uFEFF]*[=+\-@]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const text = rows.map(row => row.map(quote).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function load(rows, label, packed, initialYear) {
  const next = packed || makeBudget(rows);
  incomeActive = Boolean(packed);
  fileName = label;
  tableSort = null;
  data = next;
  const category = data.categories.has(key(total)) ? key(total) : [...data.categories.keys()][0];
  const year = initialYear ?? data.years.at(-1);
  const candidates = ['москва', 'санкт петербург', 'татарстан'].filter(id => data.regions.has(id));
  const regions = (candidates.length >= 2 ? candidates : [...data.regions.keys()]).slice(0, 2);
  view = {category, year, base: data.years.findLast(item=>item < year), metric: 'amount', regions, other: ''};
  scale = 1;
  nextOptions = [...data.regions].sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  $('reset').hidden = !fileName;
  $('income-tools').hidden = !incomeActive;
  $('income-detail').hidden = !incomeActive;
  $('category').hidden = incomeActive;
  $('other-category').hidden = incomeActive;
  $('other-detail').hidden = !incomeActive;
  $('other-detail').open = false;
  $('extra-series').open = false;
  $('map-level').hidden = !incomeActive;
  $('income-detail').open = false;
  $('income-query').value = '';
  $('table-query').value = '';
  $('question').value = '';
  draw();
}

const needsBase = metric => metric === 'delta' || metric === 'growth';
function syncBaseControl() {
  $('base-control').hidden = view.metric === 'structure' || !(needsBase(view.metric) || needsBase(view.secondMetric));
}
function filterControls() {
  $('year').innerHTML = data.years.toReversed().map(year => option(year, period(data, year))).join('');
  $('year').value = view.year;
  fillCategories(key($('income-query').value));
  $('metric').innerHTML = Object.entries(measures).map(([id, [name]]) => option(id, name)).join('') +
    (incomeActive ? option('structure','Структура') : '');
  $('metric').value = view.metric;
  syncBaseControl();
  $('base').innerHTML = option('', 'Выберите год') + data.years.filter(year => year < view.year)
    .toReversed().map(year => option(year, period(data, year))).join('');
  $('base').value = view.base || '';
  $('base').disabled = data.years.every(year => year >= view.year);
}
function kpi(label, value, caption) {
  return `<div class="kpi"><small>${escape(label)}</small><strong>${escape(value)}</strong><span>${escape(caption)}</span></div>`;
}
function renderMap(byRegion) {
  const {regions} = view;
  const values = [...byRegion.values()];
  const magnitudes = values.filter(value => value !== 0).map(Math.abs).sort((a, b) => a - b);
  const minimum = magnitudes[0];
  const cuts = [...new Set([1, 2, 3, 4].map(i =>
    magnitudes[Math.ceil(magnitudes.length * i / 5) - 1]).filter(value => value > minimum))];
  const colors = palette => Array.from({length: cuts.length + 1}, (_, index) =>
    palette[Math.round(index * 4 / (cuts.length || 1))]);
  const up = colors(positive), down = colors(negative);
  const fill = value => {
    if (value == null) return missing;
    if (value === 0) return neutral;
    const index = cuts.filter(cut => Math.abs(value) >= cut).length;
    return (value < 0 ? down : up)[index];
  };
  const mode = incomeActive ? $('territory-level').value : 'subject';
  const outlines = new Set(geometry.map(shape=>regionKey(shape.name)));
  const shapes = mode === 'district' ? districts :
    [...geometry,...points.filter(shape=>!outlines.has(regionKey(shape.name)))];
  const entries = shapes.map(shape => {
    const id = shape.id || regionKey(shape.name);
    return {shape, id, name: data.regions.get(id), value: byRegion.get(id)};
  });
  const mapped = new Set(entries.map(item=>item.id));
  const [description, unit] = measures[view.metric==='structure'?'amount':view.metric];
  $('map').innerHTML = `<svg viewBox="0 0 880 400" role="group" aria-label="${mode==='district'?'Карта федеральных округов':'Карта регионов России'}">
    ${entries.map(({shape, id, name, value}) => {
      const caption = `${name || shape.name} — ${value == null ? 'нет данных' : format(value) + ' ' + unit}`;
      const action = name ? `role="button" tabindex="0" data-region="${escape(id)}" aria-pressed="${regions.includes(id)}" aria-label="${escape(caption)}"` : '';
      return shape.point ? `<circle cx="${shape.point[0]}" cy="${shape.point[1]}" r="4.5" fill="${fill(value)}" ${action}><title>${escape(caption)}</title></circle>` :
        `<path d="${shape.path}" ${shape.outline?'class="district-fill"':''} fill="${fill(value)}" ${action}><title>${escape(caption)}</title></path>`;
    }).join('')}${entries.filter(({shape})=>shape.outline).map(({shape,id})=>
      `<path class="district-outline" d="${shape.outline}" data-selected="${regions.includes(id)}"/>`
    ).join('')}</svg>` + (incomeActive ? `<div class="map-shortcuts">${activeRegions().filter(id=>
      !mapped.has(id) || mode==='district' || points.some(shape=>regionKey(shape.name)===id)).map(id=>
      `<button type="button" class="region-chip" data-region="${escape(id)}" aria-pressed="${regions.includes(id)}">${escape(data.regions.get(id))}</button>`).join('')}</div>` : '');
  const n = new Set(entries.filter(({value}) => value != null).map(item=>item.id)).size;
  $('map-sub').textContent = `${description} · ${period(data, view.year)} · ${n} территорий с данными на карте`;
  const hasPositive = values.some(value => value > 0), hasNegative = values.some(value => value < 0);
  const bound = value => new Intl.NumberFormat('ru-RU', {maximumSignificantDigits: 5}).format(value);
  const bands = up.map((color, index) => {
    const start = index ? bound(cuts[index - 1]) : '0';
    const label = cuts[index] !== undefined ? `${start} – <${bound(cuts[index])}` : `≥ ${start}`;
    const swatches = [hasPositive ? color : '', hasNegative ? down[index] : ''].filter(Boolean);
    return `<span>${swatches.map(fill => `<i style="background:${fill}"></i>`).join('')}${escape(label)}</span>`;
  }).join('');
  $('legend').innerHTML = `${magnitudes.length ? `<span>Диапазоны по модулю, ${unit}</span>${bands}` : ''}
    ${hasNegative ? `<span><i style="background:${down.at(-1)}"></i> Отрицательные</span>` : ''}
    <span><i style="background:${neutral}"></i> 0</span>
    <span><i style="background:${missing}"></i> Нет данных</span>`;
  mapZoom();
}

function mapZoom() {
  const svg = $('map').querySelector('svg');
  const active = svg.querySelector('[aria-pressed="true"]');
  const box = active?.getBBox();
  const width = 880 / scale, height = 400 / scale;
  const left = Math.min(880 - width, Math.max(0, (box ? box.x + box.width / 2 : 440) - width / 2));
  const top = Math.min(400 - height, Math.max(0, (box ? box.y + box.height / 2 : 200) - height / 2));
  svg.setAttribute('viewBox', `${left} ${top} ${width} ${height}`);
}

function slice() {
  const {year, category, metric, base} = view;
  return ranked(data, year, category, metric==='structure'?'amount':metric, base);
}
function renderRanking(rows) {
  const [label, unit] = measures[view.metric==='structure'?'amount':view.metric];
  $('rank-sub').textContent = `${data.categories.get(view.category)} · ${unit}`;
  const query = key($('rank-query').value);
  const scope = activeRegions();
  const values = new Map(rows.map(row=>[row.id,row.value]));
  const matches = query ? scope.filter(id=>key(data.regions.get(id)).includes(query))
    .map(id=>({id,value:values.get(id)??null})) : rows;
  const sorted = sortTerritoryRanking(matches,$('rank-sort').value);
  const focused = scope.includes(view.focusedRegion) ? view.focusedRegion : view.regions.find(id=>scope.includes(id));
  $('rank-detail').innerHTML = focused ? `<strong>${escape(data.regions.get(focused))}</strong><span>${escape(
    values.has(focused) ? format(values.get(focused))+' '+unit : 'Нет данных'
  )}</span>${view.metric==='structure'?structureSidebar(focused):''}` : '';
  $('rank-detail').hidden = !focused;
  $('ranks').innerHTML = sorted.length ? (query ? sorted : sorted.slice(0,8)).map(({id, value}, i) =>
    `<button type="button" class="rank-row" data-region="${escape(id)}" aria-pressed="${view.regions.includes(id)}">
      <span>${i + 1}</span><span>${escape(data.regions.get(id))}</span><strong>${escape(format(value))}</strong></button>`).join('') :
    '<p class="muted">'+(query?'Территория не найдена.':'Нет значений для этого среза.')+'</p>';
  const lead = rows[0];
  $('kpis').innerHTML = [
    kpi('Охват среза', `${rows.length} / ${activeRegions().length}`, 'территорий со значением'),
    kpi('Наибольшее значение', lead ? `${format(lead.value)} ${unit}` : '—', lead ? data.regions.get(lead.id) : label),
    kpi('Период', view.year, data.periods.get(view.year) === 12 ? 'январь–декабрь' : `${data.periods.get(view.year)} мес. с начала года`)
  ].join('');
}

function comparisonDefinitions() {
  const {category,metric,other,secondMetric} = view;
  const definitions = [[category,metric]];
  if ((other && other !== category) || (secondMetric && secondMetric !== metric)) {
    definitions.push([other || category, secondMetric || metric]);
  }
  return definitions;
}

function renderComparison() {
  const {regions, category, other, metric, base, secondMetric} = view;
  const second = secondMetric === metric ? '' : secondMetric;
  const hasSecond = Boolean(other || second);
  $('extra-series').querySelector('summary').textContent = hasSecond ? 'Настроить второй показатель' : 'Добавить показатель';
  $('remove-series').hidden = !hasSecond;
  $('other-metric').innerHTML = option('',other ? 'Как у основного ряда' : 'Выберите показатель') +
    Object.entries(measures).filter(([id])=>id!==metric)
      .map(([id,[label]])=>option(id,label)).join('');
  $('other-metric').value = second || '';
  $('selection').innerHTML = regions.map(id => `<button class="region-chip" type="button" data-remove="${escape(id)}"
    aria-label="Убрать ${escape(data.regions.get(id))}">${escape(data.regions.get(id))} ×</button>`).join('');
  $('regions').innerHTML = option('', 'Выберите территорию') +
    nextOptions.filter(([id]) => !regions.includes(id)).map(([id, name]) => option(id, name)).join('');
  $('regions').disabled = regions.length >= 3 || regions.length === data.regions.size;
  const structure = metric === 'structure';
  $('extra-series').hidden = structure;
  $('structure-controls').hidden = !structure;
  $('compare-heading').textContent = structure ? 'Структура доходов' : 'Сравнение территорий';
  $('compare-description').textContent = structure ? `${data.categories.get(category)} · ${period(data,view.year)}` :
    'Динамика выбранных показателей по годам для трёх территорий и двух видов доходов.';
  if (structure) {
    renderStructure(regions,category);
    return;
  }
  if (incomeActive) renderIncomePicker('other',other);
  else {
    $('other-category').innerHTML = option('',secondIncomePlaceholder) + [...data.categories]
      .filter(([id]) => id !== category).map(([id, name]) => option(id, name)).join('');
    $('other-category').value = other;
  }
  const years = data.years;
  const hasDifferentPeriods = new Set(data.periods.values()).size > 1;
  const definitions = comparisonDefinitions();
  const hasBase = definitions.some(([,id])=>id==='delta'||id==='growth');
  const series = regions.flatMap(id => definitions.map(([kind,indicator]) => {
    const [label,unit] = measures[indicator];
    return {name:`${data.regions.get(id)} · ${data.categories.get(kind)} · ${label}`,
      unit, points:years.map(year=>measure(data,id,year,kind,indicator,base))};
  }));
  $('compare-status').textContent = [
    hasBase ? base ? `Для каждого года изменение рассчитано к ${base} году.` : 'Выберите базовый год для изменения и прироста.' : '',
    hasDifferentPeriods ? 'Звёздочкой отмечены неполные годы. Периоды разной длины не соединяются линией.' : '',
    regions.length>1 ? 'Для каждого показателя шкала одинакова во всех карточках.' : ''
  ].filter(Boolean).join(' ');
  const observed = series.flatMap(item => item.points).filter(value => value !== null);
  if (!observed.length) {
    $('trend').innerHTML = '<p class="muted">Выберите территории с данными для сравнения.</p>';
    $('comparison-details').hidden = true;
    return;
  }
  renderTerritoryCards(regions,definitions,series,years);
  $('comparison-details').hidden = false;
  $('comparison-table').innerHTML = table(['Период', ...series.map(({name,unit}) => name + ', ' + unit)],
    years.map((year, i) => [period(data, year), ...series.map(({points}) => format(points[i]))]));
}

function renderTerritoryCards(regions,definitions,series,years) {
  const first=years[0], last=years.at(-1), current=years.indexOf(view.year);
  const x=year=>first===last?174:49+(year-first)*250/(last-first);
  const step=Math.max(1,Math.ceil((last-first)/4));
  const ticks=years.filter(year=>year===first || year===last ||
    (year-first)%step===0 && last-year>=step);
  const scales=definitions.map((_,index)=>{
    const points=series.filter((_,i)=>i%definitions.length===index).flatMap(item=>item.points).filter(value=>value!==null);
    const low=Math.min(0,...points), high=Math.max(0,...points);
    return {ticks:low===high?[0]:[low,(low+high)/2,high],y:value=>86-(value-low)*70/(high-low||1)};
  });
  const cards=regions.map((id,index)=>{
    const territory=data.regions.get(id), color=seriesColors[index];
    const graphs=definitions.map(([kind,indicator],column)=>{
      const {points,unit}=series[index*definitions.length+column];
      const [label]=measures[indicator], category=data.categories.get(kind);
      const {y,ticks:levels}=scales[column], value=points[current];
      const plot=points.map((point,i)=>{
        if (point===null) return '';
        const year=years[i], previous=points[i-1];
        const connected=i && previous!==null && year-years[i-1]===1 && comparable(data,year,years[i-1]);
        const tooltip=escape(period(data,year)+' · '+format(point)+' '+unit);
        return (connected?'<path d="M'+x(years[i-1])+','+y(previous)+'L'+x(year)+','+y(point)+'" fill="none" stroke="'+color+'" stroke-width="2.4"/>':'')+
          '<circle tabindex="0" data-point="'+tooltip+'" aria-label="'+tooltip+'" cx="'+x(year)+'" cy="'+y(point)+'" r="'+(i===current?5:3.3)+'" fill="'+color+'"/>';
      }).join('');
      return '<div class="territory-indicator"><h4>'+escape(label)+'</h4><p class="muted">'+escape(category)+'</p>'+
        '<div class="territory-value"><strong>'+escape(format(value))+'</strong>'+
        (value===null?'':' <span>'+escape(unit)+'</span>')+' <small>'+escape(period(data,view.year))+'</small></div>'+
        (plot ? '<div class="mini-chart"><svg viewBox="0 0 320 112" role="group" aria-label="'+escape(territory+' · '+label+', '+unit)+'">'+
          levels.map(t=>'<path d="M49,'+y(t)+'H299" stroke="#dfe7e6"/><text x="44" y="'+(y(t)+4)+'" text-anchor="end">'+escape(format(t))+'</text>').join('')+
          '<path d="M'+x(view.year)+',14V86" stroke="#8aa6ad" stroke-dasharray="3 3"/>'+
          ticks.map(year=>'<text x="'+x(year)+'" y="105" text-anchor="middle">'+year+(data.periods.get(year)<12?'*':'')+'</text>').join('')+plot+'</svg><span class="point-tooltip" aria-hidden="true" hidden></span></div>' :
          '<p class="muted">Нет данных для графика.</p>')+'</div>';
    }).join('');
    return '<article class="territory-card" style="--territory-color:'+color+'"><h3>'+escape(territory)+'</h3>'+graphs+'</article>';
  });
  $('trend').innerHTML='<div class="territory-cards">'+cards.join('')+'</div>';
}

for (const event of ['pointerover','focusin','pointerout','focusout']) {
  $('trend').addEventListener(event,({target,type})=>{
    const marker=target.closest('[data-point]');
    if (!marker) return;
    const chart=marker.closest('.mini-chart'), tip=chart.querySelector('.point-tooltip');
    tip.hidden=type==='pointerout' || type==='focusout';
    if (tip.hidden) return;
    const bounds=chart.getBoundingClientRect(), point=marker.getBoundingClientRect();
    tip.textContent=marker.dataset.point;
    const center=point.left+point.width/2-bounds.left;
    tip.style.left=Math.max(0,Math.min(center-tip.offsetWidth/2,bounds.width-tip.offsetWidth))+'px';
    tip.style.top=point.top-bounds.top+'px';
  });
}

const structureColors = [
  '#176688','#d07642','#3d826c','#7859a2','#ad7f22','#388995','#913e60','#536786',
  '#4694c3','#2c725f','#a05734','#5c76a8','#8e6e3d','#ab6086','#567244','#786c9f',
  '#a94e57','#508b8a','#c19640','#5a5a85','#709a51','#955c79','#4f7786','#b07252'
];
const structureOrders = [
  ['desc','↓','По убыванию'],
  ['asc','↑','По возрастанию'],
  ['code','≡','По порядку кодов']
];



function structureRows(region, category) {
  const basis = view.structureBasis === 'total' ? key(total) : category;
  const denominator = data.get(region,view.year,basis);
  const items = incomeChildren(data,category).map((id,index)=>{
    const value = data.get(region,view.year,id);
    return {id,value,share:value!==null && denominator>0 ? 100*value/denominator : null,
      color:structureColors[index%structureColors.length], hasChildren:incomeChildren(data,id).length>0};
  });
  const order = view.structureOrder || 'desc';
  return order === 'code' ? items : sortTerritoryRanking(items,order);
}

function structureOrderControl() {
  const index = structureOrders.findIndex(([id])=>id===(view.structureOrder || 'desc'));
  const [,icon,current] = structureOrders[index];
  const [next,,label] = structureOrders[(index+1)%structureOrders.length];
  return `<button class="structure-sort" type="button" data-structure-order="${next}"
    title="${current}. Переключить: ${label.toLowerCase()}" aria-label="Сортировка структуры: ${current.toLowerCase()}. Переключить: ${label.toLowerCase()}">${icon}</button>`;
}

function structureList(items, pie = false) {
  return `<ul class="structure-items${pie?' structure-pie-key':''}">${items.map(({id,value,share,color,hasChildren})=>{
    const label = escape(data.categories.get(id));
    return `<li>${pie?`<i style="background:${color}" aria-hidden="true"></i>`:''}
      <div>${hasChildren?`<button class="structure-link" type="button" data-structure-open="${escape(id)}">${label} <span aria-hidden="true">›</span></button>`:`<span>${label}</span>`}
      <div class="structure-figures"><strong>${escape(format(value===null?null:value/1e9))}${value===null?'':' млрд ₽'}</strong>
      ${share===null?'':`<span class="muted">${escape(format(share))} %</span>`}</div>
      ${!pie && share>=0 && share<=100 && share!==null?`<meter min="0" max="100" value="${share}" aria-label="Доля дохода"></meter>`:''}</div></li>`;
  }).join('')}</ul>`;
}

function structurePie(items) {
  const known = items.filter(item=>item.share!==null);
  const positive = known.filter(item=>item.share>0);
  const sum = positive.reduce((total,item)=>total+item.share,0);
  if (!sum) return '<p class="muted">Для круга нужны положительные доли.</p>';
  const normalize = sum>100.01;
  const outside = Math.max(0,100-sum);
  const point = value => [100+94*Math.sin(2*Math.PI*value),100-94*Math.cos(2*Math.PI*value)].join(',');
  let cursor = 0;
  const segments = [...positive,{share:outside,color:'#dae4e6',label:'Остальная доля'}].filter(item=>item.share>0.000001);
  return `<svg class="structure-pie" viewBox="0 0 200 200" role="group" aria-label="Круговая диаграмма структуры доходов">${segments.map(item=>{
    const start = cursor, end = cursor += item.share/Math.max(100,sum);
    const title = `${item.label || data.categories.get(item.id)} · ${format(item.share)} %`;
    const geometry = end-start>0.999999 ? '<circle cx="100" cy="100" r="94"' :
      `<path d="M100,100 L${point(start)} A94,94 0 ${end-start>.5?1:0},1 ${point(end)} Z"`;
    return `${geometry} fill="${item.color}"${item.hasChildren?` role="button" tabindex="0" data-structure-open="${escape(item.id)}" aria-label="${escape(title)}"`:''}><title>${escape(title)}</title>${geometry.startsWith('<circle')?'</circle>':'</path>'}`;
  }).join('')}</svg>
  ${normalize?'<p class="muted">Размеры секторов рассчитаны от суммы положительных поступлений: их доли от выбранной базы в сумме превышают 100 %. В списке и подсказках — доли от выбранной базы.</p>':''}
  ${outside>.01?'<p class="muted">Серый сектор — остальная доля выбранной базы.</p>':''}
  ${known.some(item=>item.share<0) || known.length<items.length?'<p class="muted">Отрицательные и отсутствующие значения показаны в списке.</p>':''}`;
}

function structureSidebar(region) {
  if (view.metric!=='structure') return '';
  const items = structureRows(region,view.category);
  return `<div class="structure-sidebar"><div class="structure-header"><strong>Структура доходов</strong>${structureOrderControl()}</div>
    ${items.length?structureList(items):'<p class="muted">У статьи нет подстатей.</p>'}</div>`;
}

function renderStructure(regions,category) {
  $('comparison-details').hidden=true;
  const path = pathToCategory(category);
  const pie = view.structureFormat === 'pie';
  $('structure-controls').innerHTML = `<div class="structure-buttons" role="group" aria-label="Вид структуры">
    <button type="button" data-structure-format="list" aria-pressed="${!pie}">Список</button>
    <button type="button" data-structure-format="pie" aria-pressed="${pie}">Круговая диаграмма</button></div>
    <label>Доля от<select id="structure-basis">
      <option value="group"${view.structureBasis!=='total'?' selected':''}>Выбранной группы доходов</option>
      <option value="total"${view.structureBasis==='total'?' selected':''}>Всех доходов территории</option>
    </select></label>${structureOrderControl()}
    <nav class="structure-path" aria-label="Уровень структуры">${path.map(({id},index)=>index===path.length-1?
      `<strong>${escape(data.categories.get(id))}</strong>`:
      `<button class="link" type="button" data-structure-open="${escape(id)}">${escape(data.categories.get(id))}</button><span aria-hidden="true">›</span>`).join('')}</nav>`;
  const children=incomeChildren(data,category);
  $('compare-status').textContent=children.length && regions.length ?
    'Выберите сегмент или название группы, чтобы открыть её подстатьи.' : '';
  if (!children.length || !regions.length) {
    $('trend').textContent=children.length?'Выберите территорию на карте или добавьте её к сравнению.':'У выбранной статьи нет подстатей в наборе.';
    return;
  }
  $('trend').innerHTML=`<div class="territory-cards">${regions.map((id,index)=>{
    const amount=data.get(id,view.year,category);
    const items=structureRows(id,category);
    return `<article class="territory-card" style="--territory-color:${seriesColors[index]}">
      <h3>${escape(data.regions.get(id))}</h3>
      <div class="territory-value"><strong>${escape(format(amount===null?null:amount/1e9))}</strong>${amount===null?'':' млрд ₽'}</div>
      ${pie?structurePie(items):''}${structureList(items,pie)}</article>`;
  }).join('')}</div>`;
}

$('budget-view').addEventListener('click', event=>{
  const action = event.target.closest('[data-structure-open],[data-structure-format],[data-structure-order]');
  if (!action || view.metric!=='structure') return;
  const {structureOpen,structureFormat,structureOrder} = action.dataset;
  if (structureOpen && data.categories.has(structureOpen)) {
    view.category=structureOpen;
    if (view.other===structureOpen) view.other='';
    $('income-query').value='';
  }
  if (structureFormat) view.structureFormat=structureFormat;
  if (structureOrder) view.structureOrder=structureOrder;
  draw();
  const selector = structureOrder?'[data-structure-order]':structureFormat?`[data-structure-format="${structureFormat}"]`:'.structure-path button:last-of-type';
  $('structure-controls').querySelector(selector)?.focus({preventScroll:true});
});
$('budget-view').addEventListener('change', event=>{
  if (event.target.id!=='structure-basis') return;
  view.structureBasis=event.target.value;
  draw();
  $('structure-basis').focus({preventScroll:true});
});
$('trend').addEventListener('keydown', event=>{
  if (!event.target.matches('svg [data-structure-open]') || !['Enter',' '].includes(event.key)) return;
  event.preventDefault();
  event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
});

$('other-metric').onchange = () => {
  view.secondMetric = $('other-metric').value;
  syncBaseControl();
  renderComparison();
  renderTable();
};
$('remove-series').onclick = () => {
  view.other = '';
  view.secondMetric = '';
  syncBaseControl();
  $('extra-series').open = false;
  renderComparison();
  renderTable();
  $('extra-series').querySelector('summary').focus();
};

function sliceColumns() {
  const definitions = view.metric==='structure'?[[view.category,'amount']]:comparisonDefinitions();
  return definitions.map(([category,metric])=>({
    category,metric,id:category+'|'+metric,name:data.categories.get(category),label:measures[metric][0],unit:measures[metric][1]
  }));
}
function tableRows(columns) {
  const query = key($('table-query').value);
  const allowed = new Set(activeRegions());
  const rows = nextOptions.filter(([id,name])=>allowed.has(id) && key(name).includes(query))
    .map(([id,name])=>[name, ...columns.map(({category,metric})=>measure(data,id,view.year,category,metric,view.base))]);
  const index = columns.findIndex(column=>column.id === tableSort?.id) + 1;
  if (!index) return rows;
  return rows.sort((a,b)=>{
    const first = a[index], second = b[index];
    if (first === null) return second === null ? 0 : 1;
    if (second === null) return -1;
    return tableSort.direction === 'asc' ? first-second : second-first;
  });
}
function renderTable() {
  const columns = sliceColumns();
  if (!columns.some(column=>column.id === tableSort?.id)) tableSort = null;
  const headers = '<th scope="col">Территория</th>' + columns.map(({id,name,label,unit})=>{
    const direction = tableSort?.id === id ? tableSort.direction : null;
    const next = direction === 'desc' ? 'по возрастанию' : 'по убыванию';
    return `<th scope="col" data-sort ${direction ? `aria-sort="${direction === 'asc' ? 'ascending' : 'descending'}"` : ''}>
      <button type="button" class="slice-sort" data-sort-column="${escape(id)}"
        aria-label="${escape(`${name}, ${label}. Сортировать ${next}`)}">
        <span>${escape(label)}, ${escape(unit)}<small>${escape(name)}</small></span>
        <span class="slice-sort-icons" aria-hidden="true"><span class="${direction==='asc'?'active':''}">↑</span><span class="${direction==='desc'?'active':''}">↓</span></span>
      </button></th>`;
  }).join('');
  $('table').innerHTML = table([],tableRows(columns).map(([name,...values])=>[name,...values.map(format)]),headers);
}

function renderAssistant() {
  $('answer').hidden = true;
  const comparison = ['delta','growth'].includes(view.metric) && view.base ? ' · база '+period(data,view.base) : '';
  $('budget-question-context').textContent = 'Текущий срез · '+period(data,view.year)+' · '+
    data.categories.get(view.category)+' · '+(measures[view.metric]?.[0] || 'Структура')+comparison;
}
function renderSource() {
  const source = [...data.sources].filter(Boolean);
  const provenance = source.map(item => /^https?:\/\/[^\s]+$/i.test(item) ?
    `<a href="${escape(item)}" target="_blank" rel="noopener noreferrer">${escape(item)}</a>` : escape(item));
  $('source').innerHTML = provenance.length ? 'Источник данных · ' + provenance.join(' · ') :
    'Источник данных · ' + escape(fileName) + ' · источник в файле не указан.';
}
function draw() {
  data.rankRegions = activeRegions();
  filterControls();
  $('dataset').innerHTML = `<strong>${fileName ? escape(fileName) : budgetTitle + ' · форма 0503317'}</strong>
    <span>${data.regions.size} территорий · ${data.years.length} периода · ${data.categories.size} вида дохода</span>`;
  const rows = slice();
  renderMap(new Map(rows.map(({id, value}) => [id, value])));
  if (host.unifiedMap && !host.side) {
    const mode=incomeActive ? $('territory-level').value : 'subject';
    const [description,unit]=measures[view.metric==='structure'?'amount':view.metric];
    const districtNames=new Map([...data.territoryMeta.values()].filter(meta=>meta.level==='district').map(meta=>[meta.district,meta.name]));
    const assignments=[...data.territoryMeta.values()].filter(meta=>meta.level==='subject'&&meta.district).map(meta=>({name:meta.name,district:districtNames.get(meta.district)})).filter(item=>item.district);
    host.dispatchEvent(new CustomEvent('atre-map-data',{bubbles:true,composed:true,detail:{kind:mode==='subject'?'regions':'districts',rows:rows.map(({id,value})=>({name:data.regions.get(id),value})),assignments,unit,label:description+' · '+period(data,view.year)+(mode==='district'?' · федеральные округа':'')}}));
  }
  if (['delta', 'growth'].includes(view.metric) && !comparable(data, view.year, view.base)) {
    $('map-sub').textContent = view.base ? 'Периоды разной длины. Для расчёта нужен сопоставимый базовый год.' :
      'Выберите более ранний базовый год для расчёта изменения.';
  }
  if (view.metric === 'share' && !data.categories.has(key(total))) {
    $('map-sub').textContent = 'Для расчёта доли нужны строки «Доходы всего».';
  }
  renderRanking(rows);
  renderComparison();
  renderTable();
  renderAssistant();
  renderSource();
}
function setRegion(id, remove = false) {
  if (!id || !data.regions.has(id)) return;
  if (!remove) view.focusedRegion=id;
  if (!remove && view.metric==='structure' && view.regions.includes(id)) {
    draw();
    return;
  }
  if (remove || view.regions.includes(id)) view.regions = view.regions.filter(region => region !== id);
  else if (view.regions.length < 3) view.regions.push(id);
  else {
    renderRanking(slice());
    $('map-sub').textContent = 'Выбраны три территории. Уберите одну в блоке сравнения.';
    $('compare-status').textContent = 'Выбраны три территории. Уберите одну, чтобы добавить новую.';
    return;
  }
  draw();
}
if (host.unifiedMap) host.addEventListener('atre-map-level',event=>{
  const select=$('territory-level');const level=event.detail?.level;
  if(!['subject','district'].includes(level))return;
  select.value=level;select.dispatchEvent(new Event('change',{bubbles:true}));
},{signal});
if (host.unifiedMap) host.addEventListener('atre-map-select',event=>{
  const name=event.detail?.name;if(!name)return;const id=regionKey(name);
  if(!data.regions.has(id)){view.focusedRegion='';view.regions=[];draw();$('rank-detail').textContent=name+' · нет данных в бюджетном наборе';return;}
  view.focusedRegion=id;view.regions=[id];draw();
},{signal});
for (const id of ['year', 'category', 'metric', 'base', 'other-category']) {
  $(id).addEventListener('change', event => {
    const value = event.target.value;
    if (id === 'year') {
      view.year = Number(value);
      if (!view.base || view.base >= view.year) view.base = data.years.findLast(year => year < view.year);
    } else if (id === 'base') view.base = Number(value) || undefined;
    else if (id === 'other-category') view.other = value;
    else view[id] = value;
    if (view.category === view.other) view.other = '';
    draw();
  });
}
for (const id of ['map', 'ranks']) {
  $(id).addEventListener('click', event => {
    const control = event.target.closest('[data-region]');
    if (!control) return;
    const region = control.dataset.region;
    setRegion(region);
    [...$(id).querySelectorAll('[data-region]')].find(node => node.dataset.region === region)?.focus({preventScroll: true});
  });
}
$('map').addEventListener('keydown', event => {
  if (!event.target.matches('svg [data-region]') || !['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  event.target.dispatchEvent(new MouseEvent('click', {bubbles: true}));
});
scope.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
  scale = {in: Math.min(4, scale * 1.5), out: Math.max(1, scale / 1.5), reset: 1}[button.dataset.zoom];
  mapZoom();
}));
$('map').addEventListener('wheel',event=>{
  if (!panelMain.classList.contains('desktop-layout') || event.ctrlKey || !event.deltaY) return;
  const next = Math.max(1,Math.min(4,scale*(event.deltaY<0?1.2:1/1.2)));
  if (next===scale) return;
  event.preventDefault();
  scale=next;
  mapZoom();
},{passive:false});
$('selection').addEventListener('click', event => setRegion(event.target.dataset.remove, true));
$('regions').addEventListener('change', event => setRegion(event.target.value));
$('rank-query').addEventListener('input', () => renderRanking(slice()));
$('rank-sort').addEventListener('change', () => renderRanking(slice()));
$('table-query').addEventListener('input', renderTable);
$('table').addEventListener('click', event => {
  const column = event.target.closest('[data-sort-column]');
  if (!column) return;
  const id = column.dataset.sortColumn;
  tableSort = {id,direction:tableSort?.id === id && tableSort.direction === 'desc' ? 'asc' : 'desc'};
  renderTable();
  [...$('table').querySelectorAll('[data-sort-column]')].find(button=>button.dataset.sortColumn === id)?.focus({preventScroll:true});
});
$('export').addEventListener('click', () => {
  const columns = sliceColumns();
  csv('budget-slice.csv', [
    ['Территория', 'Год', 'Месяцев с начала года', 'Вид дохода', 'Код дохода', 'Вид бюджета', 'Показатель', 'Базовый год', 'Значение', 'Единица'],
    ...tableRows(columns).flatMap(([name,...values])=>columns.map(({category,metric,name:categoryName,label,unit},index)=>
      [name,view.year,data.periods.get(view.year),categoryName,data.categoryMeta?.get(category)?.code,
        incomeActive ? income.budgets[Number($('budget-picker').value)][0] : '',label,
        needsBase(metric) ? view.base : '',values[index],unit]))
  ]);
});
$('template').addEventListener('click', () => csv('budget-import-example.csv', [
  ['Регион', 'Год', 'Вид дохода', 'Сумма', 'Единица', 'Месяцев', 'Источник', 'Вид бюджета', 'Код дохода', 'Код родительской статьи']
]));
$('file').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!host.staffImport || !file) return;
  const request = ++importVersion;
  const selectedBudget = $('dataset-picker').value === 'income' ? Number($('budget-picker').value) : null;
  $('catalog-status').textContent = 'Проверяем совместимость файла «' + file.name + '»…';
  try {
    const rows = await importBudget(file);
    if (signal.aborted || request !== importVersion) return;
    const addition = prepareBudgetExtension(rows, file.name, selectedBudget);
    if (!addition) throw new Error('Файл несовместим с выбранным бюджетным набором. Проверьте территории, названия статей и коды.');
    if (!budgetStorage) throw new Error('Браузер не предоставил хранилище для добавления периодов.');
    const merged = await saveBudgetExtension(addition);
    if (signal.aborted || request !== importVersion) return;
    budgetAdditions.set(addition.index, merged);
    updateBudgetTitle();
    $('dataset-picker').value = 'income';
    $('budget-picker').value = String(addition.index);
    switchDataset(Math.max(...addition.periods.keys()));
    $('catalog-status').textContent = 'К бюджетному набору подключены периоды: '+[...addition.periods.keys()].sort().join(', ')+'.';
  } catch (error) {
    if (!signal.aborted && request === importVersion) $('catalog-status').textContent = error.message+' Активный набор сохранён.';
  } finally {
    if (request === importVersion) event.target.value = '';
  }
});
scope.querySelector('label[for="file"]').addEventListener('keydown', event => {
  if (!['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  $('file').click();
});
$('reset').addEventListener('click', () => {
  importVersion++;
  $('file').value = '';
  $('dataset-picker').value = 'income';
  switchDataset();
});


let questionRevision = 0;
$('ask').addEventListener('submit', async event => {
  event.preventDefault();
  if ($('ask').querySelector('[type=submit]').disabled) return;
  const revision = ++questionRevision;
  const question = $('question').value.trim();
  const {calculation,documents} = localBudgetDocumentSearch() ? splitBudgetQuestion(question,true) : {calculation:question};
  const result = calculation && answerBudget(calculation, data, view);
  const calculationHtml = result ? budgetAnswerMarkup(result,panelMain.classList.contains('desktop-layout')) : '';
  $('answer').innerHTML = calculationHtml;
  if (result) bindBudgetAnswerTables($('answer'),result);
  $('answer').hidden = false;
  if (documents) {
    $('answer').insertAdjacentHTML('beforeend','<section data-budget-document-answer><p>Ищем в локальном бюджетном архиве…</p></section>');
    const section = $('answer').querySelector('[data-budget-document-answer]');
    const html = await budgetDocumentMarkup(documents,signal);
    if (revision===questionRevision && !signal?.aborted) section.innerHTML = html;
  }
});
const voiceButton = $('question-voice');
const voiceStatus = $('question-voice-status');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let listening = false;
const voiceState = (active,message) => {
  listening=active;
  voiceButton.setAttribute('aria-pressed',String(active));
  voiceStatus.textContent=message;
};
const questionSpeech = Recognition && window.isSecureContext ? createSpeechSession(Recognition,event=>{
  if (event.state==='starting' || event.state==='listening') {
    voiceState(true,event.state==='starting'?'Включаю микрофон…':'Слушаю…');
    if (event.text) $('question').value=event.text;
  } else if (event.state==='ready') {
    voiceState(false,'Вопрос распознан.');
    $('question').value=normalizeBudgetQuestion(event.text);
    $('ask').requestSubmit();
  } else voiceState(false,event.message);
}) : null;
voiceButton.onclick = () => {
  if (!questionSpeech) return voiceState(false,'Голосовой ввод недоступен в этом браузере. Введите вопрос текстом.');
  if (listening) {
    questionSpeech.stop();
    voiceState(false,'Микрофон выключен.');
  } else questionSpeech.start();
};
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden || !listening) return;
  questionSpeech.stop();
  voiceState(false,'Микрофон выключен.');
},{signal});
$('income-query').oninput = () => {
  $('income-detail').open = true;
  fillCategories(key($('income-query').value));
};
$('income-query').addEventListener('focus',()=>{
  if (!panelMain.classList.contains('desktop-layout')) return;
  $('income-detail').open = true;
});
$('income-query').addEventListener('keydown',event=>{
  if (!panelMain.classList.contains('desktop-layout')) return;
  const picker = $('income-detail');
  if (event.key==='Escape' && picker.open) {
    event.preventDefault();
    picker.open = false;
    event.target.value = '';
  }
  if (event.key==='ArrowDown' || (event.key==='Enter' && picker.open)) {
    event.preventDefault();
    if (!picker.open) {
      picker.open = true;
      fillCategories(key(event.target.value));
    }
    const first = $('income-tree').querySelector('[data-income-id]:not(:disabled)');
    if (event.key==='ArrowDown') first?.focus();
    else if (event.target.value.trim()) first?.click();
  }
});
$('income-detail').ontoggle = () => {
  const picker = $('income-detail'), input = $('income-query');
  input.setAttribute('aria-expanded',String(picker.open));
  if (picker.open && incomeActive) fillCategories(key(input.value));
  else if (panelMain.classList.contains('desktop-layout')) input.value = '';
};
$('other-detail').ontoggle = () => {
  if (incomeActive && $('other-detail').open) renderIncomePicker('other',view.other);
};
for (const id of ['income-detail','other-detail']) {
  const picker = $(id);
  scope.addEventListener('click',event=>{
    if (!picker.contains(event.target) && event.target!==$('income-query')) picker.open=false;
  });
  picker.addEventListener('keydown',event=>{
    if (event.key!=='Escape' || !picker.open) return;
    picker.open=false;
    picker.querySelector('summary').focus();
  });
}
$('territory-level').onchange = () => { view.regions = []; draw(); };
const mapLabel = title => '🗺 ' + title;
$('dataset-picker').innerHTML = (income ? option('income',mapLabel(budgetTitle)) : '') +
  option('import','Пользовательский файл');
$('budget-picker').innerHTML = (income?.budgets || []).map(([label],i)=>option(i,label)).join('');
if (income) {
  const preferred = income.budgets.findIndex(([label])=>label === 'консолидированный бюджет субъекта Российской Федерации');
  $('budget-picker').value = String(Math.max(0,preferred));
}
function showPane(budget) {
  $('budget-view').hidden = !budget;
  $('budget-label').hidden = !budget || !incomeActive;
  $('catalog-status').textContent = '';
}

function switchDataset(eventOrYear) {
  $('territory-level').value = 'subject';
  load(null,'',packedBudget(Number($('budget-picker').value)),Number.isInteger(eventOrYear)?eventOrYear:undefined);
  showPane(true);
}
$('budget-picker').onchange = switchDataset;
updateBudgetTitle();
switchDataset();
if (income) {
  const picker = $('dataset-picker');
  picker.disabled = $('file').disabled = true;
  ready = openBudgetStorage().then(async storage => {
    if (!host.isConnected) {storage?.close();return;}
    budgetStorage = storage;
    if (!storage) return;
    const tx = storage.transaction('budgets','readonly');
    await Promise.all(income.budgets.map((_, index) => new Promise(resolve => {
      const request = tx.objectStore('budgets').get(index);
      request.onsuccess = () => {
        if (request.result) budgetAdditions.set(index,request.result);
        resolve();
      };
      request.onerror = () => resolve();
    })));
    if (host.isConnected && budgetAdditions.size) {
      updateBudgetTitle();
      switchDataset();
    }
  }).finally(() => { picker.disabled = false; $('file').disabled = !host.staffImport; });
}

function sortTerritoryRanking(rows,direction) {
  const sign=direction==='asc'?1:-1;
  return [...rows].sort((a,b)=>{
    if (a.value===null) return b.value===null?0:1;
    if (b.value===null) return -1;
    return sign*(a.value-b.value);
  });
}

const testAtlas = (() => {
  const root=$('atlas-test'), svg=$('test-atlas-svg');
  const geo=window.d3;
  const state={enabled:false,mode:'map',scope:'budget',rotation:[-90,-58],zoom:1,selection:'',country:'RUS'};
  let drag=null, frame=0, suppressClick=0;
  let geography;
  const metricInfo=()=>measures[view.metric==='structure'?'amount':view.metric];
  const emptyColor='#617484', zeroColor='#edf3f4';
  const positiveColors=['#a9e9f5','#48bddb','#3389c6','#475acb','#6631a9'];
  const negativeColors=['#ffdfb7','#ffad64','#ef714d','#cc3b47','#991d3c'];
  function scaleFor(rows) {
    function bandsFor(sign,palette) {
      const values=[...new Set(rows.map(row=>row.value).filter(value=>value!==null && sign*value>0)
        .map(value=>sign*value))].sort((a,b)=>a-b);
      const count=Math.min(5,values.length);
      return Array.from({length:count},(_,i)=>({
        sign,
        bound:values[Math.ceil((i+1)*values.length/count)-1],
        color:palette[count===1?2:Math.round(i*4/(count-1))]
      }));
    }
    const plus=bandsFor(1,positiveColors), minus=bandsFor(-1,negativeColors);
    return {fill(value){
      if (value===null) return emptyColor;
      if (value===0) return zeroColor;
      return (value>0?plus:minus).find(band=>Math.abs(value)<=band.bound).color;
    },bands:[plus,minus]};
  }
  function renderAtlasLegend(rows,subtitle,unit) {
    const scale=scaleFor(rows), swatch=(color,label)=>'<span><i style="background:'+color+'"></i>'+escape(label)+'</span>';
    const legend=scale.bands.flatMap((bands,index)=>bands.map((band,i)=>{
      const previous=i?format(bands[i-1].bound):'0';
      const bound=format(band.bound);
      return swatch(band.color,index?'−'+bound+' ≤ x < '+(i?'−':'')+previous:previous+' < x ≤ '+bound);
    }));
    if (rows.some(row=>row.value===0)) legend.push(swatch(zeroColor,'Ноль'));
    legend.push(swatch(emptyColor,'Нет однозначных данных'));
    $('test-atlas-legend').innerHTML='<span>'+escape(subtitle+(unit?' · '+unit:''))+
      '</span><div class="atlas-color-key">'+legend.join('')+'</div>';
  }
  const outlines=new Map();
  const title = (element,text) => {
    const label=document.createElementNS('http://www.w3.org/2000/svg','title');
    label.textContent=text;
    element.append(label);
  };
  function svgNode(tag,attributes) {
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [name,value] of Object.entries(attributes)) node.setAttribute(name,value);
    return node;
  }
  const selectedLevel=()=>$('territory-level').value;
  function regionalShapes() {
    return selectedLevel()==='district' ? districts :
      [...geometry,...points.filter(point=>!geometry.some(shape=>regionKey(shape.name)===regionKey(point.name)))];
  }
  const shapeId=shape=>shape.id||regionKey(shape.name);
  function budgetGeography() {
    if (geography) return geography;
    // Calibrate the original azimuthal projection using the two embedded coordinate anchors.
    const inverse=geo.geoAzimuthalEquidistant().rotate([-100,-60]).scale(1).translate([0,0]);
    const anchors=[[63.32,45.62],[39.97,43.41]].map((coordinate,index)=>({
      projected:inverse(coordinate), svg:points[index].point
    }));
    const unit=anchors[0].projected.map((value,index)=>value-anchors[1].projected[index]);
    const offset=anchors[0].svg.map((value,index)=>value-anchors[1].svg[index]);
    const scale=unit.reduce((sum,value,index)=>sum+value*offset[index],0)/unit.reduce((sum,value)=>sum+value*value,0);
    inverse.scale(scale).translate(unit.map((_,i)=>anchors.reduce((sum,a)=>sum+a.svg[i]-a.projected[i]*scale,0)/anchors.length));
    const pair=coordinate=>coordinate.split(',').map(Number);
    const rings=path=>[...path.matchAll(/M([^Z]+)Z/g)].map(match=>{
      const coordinates=match[1].split('L').map(pair), retained=[coordinates[0]];
      for (const point of coordinates.slice(1)) {
        const previous=retained.at(-1);
        if (Math.hypot(point[0]-previous[0],point[1]-previous[1])>=.8) retained.push(point);
      }
      if (retained.length<3) return null;
      return [...retained,retained[0]].map(inverse.invert);
    }).filter(Boolean);
    const features=new Map();
    for (const shape of [...geometry,...points,...districts]) {
      const feature=shape.point?{type:'Point',coordinates:inverse.invert(shape.point)}:
        {type:'GeometryCollection',geometries:rings(shape.path).map(ring=>{
          const polygon={type:'Polygon',coordinates:[ring]};
          if (geo.geoArea(polygon)>2*Math.PI) ring.reverse();
          return polygon;
        })};
      features.set(shape,feature);
      if (shape.outline) {
        const adjacency=new Map();
        const segments=[...shape.outline.matchAll(/M([^L]+)L([^M]+)/g)].map((match,index)=>{
          const endpoints=[match[1],match[2]];
          for (const vertex of endpoints) {
            if (!adjacency.has(vertex)) adjacency.set(vertex,[]);
            adjacency.get(vertex).push(index);
          }
          return endpoints;
        });
        const used=new Set(), lines=[];
        const walk=(vertex,index)=>{
          const line=[vertex];
          while (!used.has(index)) {
            used.add(index);
            const [a,b]=segments[index];
            vertex=vertex===a?b:a;
            line.push(vertex);
            const links=adjacency.get(vertex);
            if (links.length!==2) break;
            index=links.find(candidate=>!used.has(candidate))??index;
          }
          return line.map(point=>inverse.invert(pair(point)));
        };
        for (const [vertex,links] of adjacency) {
          if (links.length!==2) for (const index of links) if (!used.has(index)) lines.push(walk(vertex,index));
        }
        segments.forEach(([vertex],index)=>{if (!used.has(index)) lines.push(walk(vertex,index));});
        outlines.set(shape,{type:'MultiLineString',coordinates:lines});
      }
    }
    geography=features;
    return features;
  }
  function choose(id) {
    state.selection=id;
    if (!view.regions.includes(id) && view.regions.length<3) setRegion(id);
    paint();
    [...svg.querySelectorAll('[data-test-region]')].find(node=>node.dataset.testRegion===id)?.focus({preventScroll:true});
  }
  function rowsForAtlas() {
    const ids=activeRegions(), values=new Map(slice().map(({id,value})=>[id,value]));
    return ids.map(id=>({id,name:data.regions.get(id),value:values.get(id)??null}));
  }
  function renderList(rows) {
    const query=key($('test-atlas-query').value);
    const [,unit]=metricInfo();
    $('test-atlas-list').innerHTML=sortTerritoryRanking(rows.filter(row=>key(row.name).includes(query)),$('test-atlas-sort').value).map((row,index)=>
      '<button type="button" data-test-row="'+escape(row.id)+'" aria-pressed="'+(row.id===state.selection)+'"><span class="atlas-rank-name"><small aria-hidden="true">'+(index+1)+'</small>'+
      escape(row.name)+'</span><span>'+escape(row.value===null?'—':format(row.value)+' '+unit)+'</span></button>'
    ).join('')||'<p class="atlas-empty">Территория не найдена.</p>';
  }
  function detail(rows) {
    const row=rows.find(item=>item.id===state.selection) || rows.find(item=>view.regions.includes(item.id));
    const [metric,unit]=metricInfo();
    $('test-atlas-detail').innerHTML=row?
      '<h3>'+escape(row.name)+'</h3><p>'+escape(data.categories.get(view.category))+'</p><div class="atlas-metric-readout"><div><span>'+
      escape(metric+' · '+period(data,view.year))+'</span><strong>'+
      escape(row.value===null?'Нет данных':format(row.value)+' '+unit)+'</strong></div></div>'+(view.metric==='structure'?structureSidebar(row.id):'') :
      '<p>Выберите территорию на карте или в списке.</p>';
  }
  function draw() {
    frame=0;
    if (root.hidden) return;
    const rows=rowsForAtlas(), lookup=new Map(rows.map(row=>[row.id,row]));
    const width=880,height=440, scale=scaleFor(rows);
    const world=state.scope==='world', globe=state.mode==='globe';
    const zoom=Math.max(1,state.zoom);
    const size=width/zoom, tall=height/zoom;
    svg.setAttribute('viewBox',[(width-size)/2,(height-tall)/2,size,tall].join(' '));
    svg.dataset.mode=state.mode;
    svg.setAttribute('aria-label',globe?'Глобус':world?'Карта мира':'Карта бюджетных территорий');
    const nodes=document.createDocumentFragment(), borders=document.createDocumentFragment();
    let projectPath;
    if (world || globe) {
      const projection=globe?geo.geoOrthographic().rotate(state.rotation).clipAngle(90):geo.geoEqualEarth().rotate([-40,0]);
      projection.fitExtent([[16,20],[width-16,height-20]],{type:'Sphere'});
      projectPath=geo.geoPath(projection).digits(1);
      nodes.append(svgNode('path',{class:'atlas-sphere',d:projectPath({type:'Sphere'})}),
        svgNode('path',{class:'atlas-graticule',d:projectPath(geo.geoGraticule10())}));
      for (const feature of countries) {
        const path=projectPath(feature);
        if (!path) continue;
        const id=feature.properties.id;
        const selected=id===state.country?' is-selected':'';
        const node=svgNode('path',{d:path,class:'atlas-country is-known'+selected,'data-test-country':id});
        const label=feature.properties.name_long || feature.properties.name;
        title(node,label);
        nodes.append(node);
      }
    }
    if (!world) {
      for (const shape of regionalShapes()) {
        const id=shapeId(shape), row=lookup.get(id);
        if (!row) continue;
        const fill=scale.fill(row.value);
        const active=state.selection===id || view.regions.includes(id);
        const attr={fill,tabindex:0,role:'button','aria-pressed':active,'data-test-region':id,
          class:'atlas-budget-shape'+(shape.outline?' atlas-district-fill':'')};
        const node=globe?svgNode('path',{...attr,d:projectPath(budgetGeography().get(shape))||''}):
          shape.point?svgNode('circle',{...attr,cx:shape.point[0],cy:shape.point[1]+20,r:4.5}):
            svgNode('path',{...attr,d:shape.path,transform:'translate(0,20)'});
        if (globe && !node.getAttribute('d')) continue;
        const [,unit]=metricInfo();
        const label=row.name+' · '+(row.value===null?'Нет данных':format(row.value)+' '+unit);
        node.setAttribute('aria-label',label);
        title(node,label);
        nodes.append(node);
        if (shape.outline) borders.append(svgNode('path',{class:'atlas-district-outline',
          d:globe?projectPath(outlines.get(shape))||'':shape.outline,
          transform:globe?'':'translate(0,20)'}));
      }
    }
    svg.replaceChildren(nodes,borders);
    $('test-atlas-caption').textContent=world?'Обзор стран · Natural Earth':
      (globe?'Вращайте глобус перетаскиванием. ':'')+(selectedLevel()==='district'?'Федеральные округа':'Регионы');
  }
  function schedule() {if (!frame) frame=requestAnimationFrame(draw);}
  function paint() {
    root.hidden=!state.enabled || $('budget-view').hidden;
    if (root.hidden) return;
    const rows=rowsForAtlas();
    $('test-atlas-map-title').textContent='Территории и бюджетные показатели';
    $('atlas-level-control').hidden=!incomeActive || state.scope==='world';
    $('test-atlas-level').value=selectedLevel();
    $('test-atlas-level').disabled=!incomeActive;
    renderAtlasLegend(rows,data.categories.get(view.category)+' · '+period(data,view.year),metricInfo()[1]);
    for (const button of root.querySelectorAll('[data-test-mode]')) button.setAttribute('aria-pressed',String(button.dataset.testMode===state.mode));
    root.querySelector('[data-test-action="world"]').textContent=state.scope==='world'?'Данные России':'Весь мир';
    renderList(rows);
    detail(rows);
    schedule();
  }
  for (const button of scope.querySelectorAll('[data-version-choice]')) button.onclick=()=>{
    state.enabled=button.dataset.versionChoice==='atlas';
    scope.querySelector('main').dataset.showcaseVersion=button.dataset.versionChoice;
    for (const choice of scope.querySelectorAll('[data-version-choice]')) choice.setAttribute('aria-pressed',String(choice===button));
    labelMapToggle();
    paint();
  };
  for (const button of root.querySelectorAll('[data-test-mode]')) button.onclick=()=>{
    state.mode=button.dataset.testMode;
    state.zoom=1; paint();
  };
  for (const button of root.querySelectorAll('[data-test-action]')) button.onclick=()=>{
    const action=button.dataset.testAction;
    if (action==='world') {
      state.scope=state.scope==='world'?'budget':'world';
      state.rotation=state.scope==='world'?[-15,-20]:[-90,-58];
      state.zoom=1;
    } else if (action==='reset') Object.assign(state,{scope:'budget',zoom:1,rotation:[-90,-58],country:'RUS'});
    else state.zoom=Math.max(1,Math.min(4,state.zoom*(action==='in'?1.25:.8)));
    paint();
  };
  $('test-atlas-level').onchange=()=>{
    state.selection=''; state.scope='budget';
    $('territory-level').value=$('test-atlas-level').value;
    $('territory-level').dispatchEvent(new Event('change'));
  };
  $('test-atlas-sort').onchange=()=>renderList(rowsForAtlas());
  svg.addEventListener('wheel',event=>{
    if (!panelMain.classList.contains('desktop-layout') || event.ctrlKey || !event.deltaY) return;
    const next = Math.max(1,Math.min(4,state.zoom*(event.deltaY<0?1.2:1/1.2)));
    if (next===state.zoom) return;
    event.preventDefault();
    state.zoom=next;
    schedule();
  },{passive:false});
  $('test-atlas-query').oninput=()=>renderList(rowsForAtlas());
  $('test-atlas-list').onclick=event=>{
    const button=event.target.closest('[data-test-row]');
    if (button) choose(button.dataset.testRow);
  };
  $('test-atlas-table').onclick=event=>{event.preventDefault();$('table-panel').open=true;$('table-panel').scrollIntoView();};
  svg.addEventListener('click',event=>{
    if (performance.now()<suppressClick) return;
    const shape=event.target.closest('[data-test-region]');
    if (shape) choose(shape.dataset.testRegion);
    else if (event.target.dataset.testCountry) {
      state.country=event.target.dataset.testCountry;
      if (state.country==='RUS') state.scope='budget';
      paint();
    }
  });
  svg.addEventListener('keydown',event=>{
    if (!event.target.dataset.testRegion || !['Enter',' '].includes(event.key)) return;
    event.preventDefault();
    choose(event.target.dataset.testRegion);
  });
  svg.addEventListener('pointerdown',event=>{
    if (state.mode!=='globe' || event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,rotation:state.rotation,moved:false};
  });
  svg.addEventListener('pointermove',event=>{
    if (!drag||drag.id!==event.pointerId) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    if (!drag.moved) svg.setPointerCapture(event.pointerId);
    drag.moved=true;
    state.rotation=[drag.rotation[0]+dx*.45,Math.max(-89,Math.min(89,drag.rotation[1]-dy*.45))];
    schedule();
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) svg.addEventListener(event,()=>{
    if (drag?.moved) suppressClick=performance.now()+250;
    drag=null;
  });
  const observer=new MutationObserver(()=>{if (state.enabled) paint();});
  observer.observe($('map'),{childList:true});
  observer.observe($('budget-view'),{attributes:true,attributeFilter:['hidden']});
  observer.observe($('compare-heading'),{childList:true});
  return {paint};
})();



  function saveSettings() {
    if (!host.isConnected || !location.hash.startsWith('#/geoanalytics?')) return;
    const url = new URL(location.href);
    const params = new URLSearchParams(url.hash.split('?')[1]);
    const prefix = host.side ? 'beside-' : '';
    if (params.get(prefix+'dataset')!=='regional-budgets' && (!host.side || params.get('beside')!=='regional-budgets')) return;
    const settings = {
      period:view.year, columns:view.metric, filter:$('budget-region-query').value,
      'budget-category':view.category, 'budget-level':$('territory-level').value,
      'budget-base':view.base || '',
      'budget-map':scope.querySelector('[data-version-choice="atlas"]').getAttribute('aria-pressed')==='true' ?
        (scope.querySelector('[data-test-mode="globe"]').getAttribute('aria-pressed')==='true'?'globe':'atlas'):'current'
    };
    for (const [key,value] of Object.entries(settings)) {
      if (value) params.set(prefix+key,value);else params.delete(prefix+key);
    }
    url.hash='/geoanalytics?'+params;
    history.replaceState(null,'',url);
  }
  const applyRoute = () => {
    if (!host.isConnected) return;
    const setControl = (id,value) => {
      const field=$(id);
      if (value && [...field.options].some(option=>option.value===String(value))) {
        field.value=String(value);
        field.dispatchEvent(new Event('change'));
      }
    };

    setControl('year',params.get('period'));
    if (params.get('period') && $('year').value!==params.get('period')) {
      $('catalog-status').textContent='За '+params.get('period')+' год данных нет. Доступны '+data.years.join(', ')+'.';
    }
    setControl('metric',params.get('columns'));
    setControl('territory-level',params.get('budget-level'));
    setControl('base',params.get('budget-base'));
    if (params.get('budget-category')) {
      const requested=key(params.get('budget-category'));
      const candidates=[...data.categories].filter(([id,name])=>key(id)===requested || key(name)===requested ||
        (requested==='ндфл' && key(name)==='налог на доходы физических лиц'));
      if (candidates.length===1) view.category=candidates[0][0];
      else $('catalog-status').textContent=candidates.length?'Уточните статью по её коду.':'Вид дохода не найден.';
    }
    const query=params.get('filter') || '';
    $('budget-region-query').value=query;
    if (query) {
      const matches=[...data.regions].filter(([id,name])=>key(name).includes(key(query)) || key(id)===key(query));
      if (matches.length===1) view.regions=[matches[0][0]];
    }
    draw();
    const mode=params.get('budget-map');
    if (mode==='atlas' || mode==='globe') scope.querySelector('[data-version-choice="atlas"]').click();
    if (mode==='globe') scope.querySelector('[data-test-mode="globe"]').click();

    if (params.get('view')==='table') {
      $('table-panel').open=true;
      $('table-panel').scrollIntoView({block:'start'});
    } else if (params.get('view')==='chart') {
      $('compare').scrollIntoView({block:'start'});
    }
    const question=params.get('budget-question');

    if (question) {
      $('question').value=question.slice(0,600);
      $('ask').requestSubmit();
      $('assistant').scrollIntoView({block:'start'});
      const url = new URL(location.href);
      const fields = new URLSearchParams(url.hash.split('?')[1]);
      fields.delete(host.side?'beside-budget-question':'budget-question');
      url.hash='/geoanalytics?'+fields;
      history.replaceState(null,'',url);
    }
    scope.addEventListener('change',saveSettings);
    scope.addEventListener('input',event=>{if(event.target.id==='budget-region-query') saveSettings();});
    scope.addEventListener('click',event=>{
      if(event.target.closest('[data-version-choice],[data-test-mode],[data-income-id],[data-structure-open]')) saveSettings();
    });
  };

  $('budget-region-query').addEventListener('input',draw);
  scope.addEventListener('click',event=>{
    const anchor=event.target.closest('a[href^="#"]');
    const destination=anchor && $(anchor.getAttribute('href').slice(1));
    if (!destination) return;
    event.preventDefault();
    if(destination.tagName==='DETAILS') destination.open=true;
    destination.scrollIntoView({block:'start'});
  });
  scope.querySelectorAll('[data-budget-jump]').forEach(button=>button.onclick=()=>{
    const target=$(button.dataset.budgetJump);
    if (target.tagName==='DETAILS') target.open=true;
    target.scrollIntoView({block:'start'});
    if (button.dataset.budgetJump==='assistant' && panelMain.classList.contains('desktop-layout')) {
      $('question').focus({preventScroll:true});
    }
  });
  signal.addEventListener('abort',()=>{questionSpeech?.stop();budgetStorage?.close();},{once:true});
  return ready.then(applyRoute);
}
