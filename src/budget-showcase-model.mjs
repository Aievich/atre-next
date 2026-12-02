export const total = 'Доходы всего';
export const key = value => String(value).toLowerCase().replaceAll('ё', 'е')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const aliases = new Map(Object.entries({
  чувашия: 'чувашская', 'кемеровская кузбасс': 'кемеровская',
  'чувашская чувашия': 'чувашская', 'саха якутия': 'саха', якутия: 'саха',
  'северная осетия алания': 'северная осетия', алания: 'северная осетия',
  'ханты мансийский югра': 'ханты мансийский', югра: 'ханты мансийский'
}));
export function regionKey(name) {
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
  source: ['source', 'источник', 'ссылка на источник']
};
const units = new Map(Object.entries({
  rub: 1, '₽': 1, 'руб': 1, 'рублей': 1, 'тыс руб': 1e3, 'тыс ₽': 1e3,
  'млн руб': 1e6, 'млн ₽': 1e6, 'млрд руб': 1e9, 'млрд ₽': 1e9
}).map(([unit, scale]) => [unit.replaceAll('₽', ' руб').trim().replace(/\s+/g, ' '), scale]));
const totalKeys = new Set(['доходы всего', 'всего доходов', 'итого доходов', 'доходы бюджета', 'общие доходы']);

export function parseDelimited(text, separator) {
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

export function objectsFromSheet(rows) {
  const columns = Object.fromEntries(Object.entries(headings).map(([field, names]) =>
    [field, (rows[0] ?? []).findIndex(value => names.map(key).includes(key(value)))]));
  if (['region', 'year', 'category', 'value'].some(field => columns[field] < 0)) {
    throw new Error('В первой строке нужны колонки «Регион», «Год», «Вид дохода», «Сумма».');
  }
  return rows.slice(1).filter(row => row.some(cell => String(cell ?? '').trim())).map(row =>
    Object.fromEntries(Object.entries(columns).filter(([, i]) => i >= 0)
      .map(([field, i]) => [field, row[i]])));
}

export function makeBudget(input) {
  if (!Array.isArray(input) || !input.length) throw new Error('В файле нет строк с данными.');
  if (input.length > 200000) throw new Error('В одном файле может быть до 200 000 строк.');
  const regions = new Map(), categories = new Map(), periods = new Map(), sources = new Set();
  const values = new Map();
  let observed = 0;
  for (const [index, row] of input.entries()) {
    if (!row || typeof row !== 'object') throw new Error(`Строка ${index + 1} должна содержать запись.`);
    const region = String(row.region ?? '').trim(), category = String(row.category ?? '').trim();
    const year = Number(row.year), months = Number(String(row.months ?? '').trim() || 12);
    const id = regionKey(region), kind = totalKeys.has(key(category)) ? key(total) : key(category);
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
  return {regions, categories, periods, sources, observed,
    years: [...periods.keys()].sort((a, b) => a - b),
    get: (id, year, kind) => values.get([id, year, kind].join('|')) ?? null};
}

export const measures = {
  amount: ['Поступления', 'млрд ₽'],
  share: ['Доля в доходах территории', '%'],
  delta: ['Изменение к базовому году', 'млрд ₽'],
  growth: ['Прирост к базовому году', '%']
};
export const comparable = (data, year, base) => data.periods.has(year) &&
  data.periods.has(base) && data.periods.get(year) === data.periods.get(base);
export function measure(data, region, year, category, metric = 'amount', base) {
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
export const ranked = (data, year, category, metric, base) => [...(data.rankRegions || data.regions.keys())]
  .map(id => ({id, value: measure(data, id, year, category, metric, base)}))
  .filter(row => row.value !== null).sort((a, b) => b.value - a.value ||
    data.regions.get(a.id).localeCompare(data.regions.get(b.id), 'ru'));
