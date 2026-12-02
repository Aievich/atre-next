import {comparable, key, measure, measures, ranked, total} from './budget-showcase-model.mjs';

export const format = value => value === null ? 'Нет данных' : value !== 0 && Math.abs(value) < .001 ?
  (value < 0 ? '−' : '') + '< 0,001' : new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 3}).format(value);
export const period = (data, year) => data.periods.get(year) === 12 ? String(year) :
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
    ['москва', 'столица'], ['татарстан', 'Татарстан'], ['чувашская', 'Чувашия']];
  return [...new Set(named(question, [...data.regions, ...aliases, ...common.filter(([id]) => data.regions.has(id))])
    .map(item => item.id))];
}

export function sampleQuestions(data, view) {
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
    `Какие виды доходов доступны?`
  ];
}

export function answerBudget(question, data, view) {
  const query = key(question), unit = metric => measures[metric][1];
  const unavailable = text => ({text});
  if (/какие виды|виды доходов доступны/.test(query)) {
    const ids = [...data.categories.keys()];
    const list = data.categoryMeta ? ids.filter(id => id === key(total) || data.categoryMeta.get(id)?.parent === key(total)) : ids;
    return {text: `В наборе доступно ${ids.length} видов доходов.`,
      lines: list.slice(0,20).map(id => data.categories.get(id)),
      note: list.length < ids.length || ids.length > 20 ? 'Полный перечень с кодами и вложенными статьями доступен в фильтре «Вид дохода».' : ''};
  }
  const explicitYears = [...new Set((query.match(/\b(?:19|20|21|22)\d{2}\b/g) || []).map(Number))];
  const invalid = explicitYears.find(year => !data.periods.has(year));
  if (invalid) return unavailable(`За ${invalid} год данных нет. Доступны ${data.years.join(', ')}.`);
  const codes = query.match(/\b\d{23}\b/g) || [];
  const unknownCode = codes.find(code => !data.categories.has(code));
  if (unknownCode) return unavailable(`Код дохода ${unknownCode} не найден в наборе.`);
  const quotes = [...question.matchAll(/«([^»]+)»|"([^"]+)"/g)].map(match => key(match[1] ?? match[2]));
  const entries = [...data.categories];
  const exact = entries.filter(([, label]) => quotes.includes(key(label)));
  const matches = exact.length ? exact.map(([id,label]) => ({id,label,normalized:key(label)})) : named(question, data.categories);
  const ambiguous = matches.find(item =>
    matches.some(other => other.id !== item.id && other.normalized === item.normalized));
  if (!codes.length && ambiguous) {
    if (matches.some(item => item.id === view.category && item.normalized === ambiguous.normalized)) {
      matches.splice(0,matches.length,...matches.filter(item =>
        item.normalized !== ambiguous.normalized || item.id === view.category));
    } else return {text: 'У этого названия несколько кодов. Укажите код в вопросе или выберите показатель в фильтре.',
      lines: matches.filter(item => item.normalized === ambiguous.normalized).map(item => item.id)};
  }
  const selected = [...new Set(codes.length ? codes : matches.map(item => item.id))];
  for (const [short,full] of [['ндфл','налог на доходы физических лиц'],['ндпи','налог на добычу полезных ископаемых'],['ндс','налог на добавленную стоимость']]) {
    if (codes.length || !query.split(' ').includes(short)) continue;
    const found = entries.filter(([, label]) => [short,full].includes(key(label)));
    if (found.length === 1 && !selected.includes(found[0][0])) selected.push(found[0][0]);
  }
  if (!selected.length && /(?:^| )(?:ндфл|ндпи|ндс|акциз\S*|налог на\S*|налога на)(?: |$)/.test(query)) {
    return unavailable('Такой вид доходов не найден. Посмотрите список «Какие виды доходов доступны?».');
  }
  if (!selected.length && /всего доходов|общие доходы|доходы всего|доходов бюджета/.test(query)) {
    if (!data.categories.has(key(total))) return unavailable('В наборе отсутствует строка «Доходы всего».');
    selected.push(key(total));
  }
  if (!selected.length && /(?:по виду|видов|вид дохода)\s*[«"]/i.test(question)) {
    return unavailable('Вид дохода не найден. Укажите название из списка показателей.');
  }
  const quotedRegions = [...question.matchAll(/(?:регионе|регион|территории|территория)\s*(?:«([^»]+)»|"([^"]+)")/gi)]
    .map(match => match[1] ?? match[2]);
  const unknownRegion = quotedRegions.find(name => !requestedRegions(name, data).length);
  if (unknownRegion) return unavailable(`Территория «${unknownRegion}» не найдена в наборе.`);
  const kinds = selected.length ? selected :
    [view.category, /динамик|сравни.*видов/.test(query) ? view.other : ''].filter(Boolean);
  const [kind] = kinds;
  const territories = requestedRegions(question, data);
  const year = explicitYears.at(-1) ?? view.year;
  const names = ids => ids.map(id => data.regions.get(id));
  const valueLabel = (value, metric) => value === null ? 'нет данных' : `${format(value)} ${unit(metric)}`;
  if (/какие годы/.test(query)) {
    const years = data.years.filter(y => [...data.regions.keys()].some(id => data.get(id, y, kind) !== null));
    return {text: data.categories.get(kind), lines: years.map(y => period(data, y))};
  }
  if (/пропуск|отсутств|без данных/.test(query)) {
    const scope = territories.length ? territories : [...(data.rankRegions || data.regions.keys())];
    const ids = scope.filter(id => data.get(id, year, kind) === null);
    return {text: `${data.categories.get(kind)} · ${period(data, year)}. Без значений ${ids.length} из ${scope.length} территорий среза.`,
      lines: names(ids.slice(0, 12))};
  }
  if (/динамик|по годам/.test(query)) {
    const ids = territories.length ? territories : view.regions;
    if (!ids.length) return unavailable('Выберите территорию для динамики.');
    const years = explicitYears.length >= 2 ? data.years.filter(y => y >= Math.min(...explicitYears) && y <= Math.max(...explicitYears)) :
      explicitYears.length ? explicitYears : data.years;
    return {text: 'Динамика поступлений по доступным годам.',
      lines: ids.flatMap(id => kinds.map(category => `${data.regions.get(id)} · ${data.categories.get(category)} — ` +
        years.map(y => `${period(data, y)}: ${valueLabel(measure(data, id, y, category), 'amount')}`).join(' · '))),
      note: new Set(years.map(y => data.periods.get(y))).size > 1 ? 'Периоды различаются по числу месяцев.' : ''};
  }
  const change = /прирост|выраст|вырос|сниз|сократи|падени|изменил|изменение/.test(query);
  const metric = /дол[яиюей]/.test(query) ? 'share' : change ?
    (/абсолют|млрд|рубл/.test(query) ? 'delta' : 'growth') : 'amount';
  const target = change && explicitYears.length > 1 ? Math.max(...explicitYears) : year;
  const base = change && explicitYears.length > 1 ? Math.min(...explicitYears) : view.base;
  if (change && (!base || base === target)) return unavailable('Укажите два разных года для расчёта изменения.');
  if (change && !comparable(data, target, base)) {
    return unavailable(`Изменение недоступно для периодов разной длины. ${period(data, base)} и ${period(data, target)}.`);
  }
  if (metric === 'share' && !data.categories.has(key(total))) {
    return unavailable('Для доли нужны строки «Доходы всего» по выбранным территориям и годам.');
  }
  const context = `${data.categories.get(kind)} · ${period(data, target)}${change ? ` к ${base}` : ''} · ${measures[metric][0]}`;
  const lower = /меньше|наименьш|низк|миним|сниз|сократи|падени/.test(query);
  if (/больше всего|меньше всего|наибольш|наименьш|самая|самый|сильнее всего|топ|лидер|миним|максим|рейтинг|где/.test(query) &&
    !/сколько (поступило|получил)/.test(query)) {
    let rows = ranked(data, target, kind, metric, base);
    if (territories.length) rows = rows.filter(row => territories.includes(row.id));
    if (/больше (?:или |и )(?:всего и )?меньше всего|больше всего.*меньше всего/.test(query)) {
      const endpoints = [['Максимум', rows[0]], ['Минимум', rows.at(-1)]];
      return {text: context, lines: endpoints.filter(([, row]) => row).map(([label, {id, value}]) =>
        `${label} — ${data.regions.get(id)}: ${valueLabel(value, metric)}`),
      note: rows.length ? '' : 'Подходящих значений нет.'};
    }
    if (lower) rows.reverse();
    if (/сниз|сократи|падени/.test(query)) rows = rows.filter(row => row.value < 0);
    if (/выраст|вырос|прирост/.test(query)) rows = rows.filter(row => row.value > 0);
    const count = Math.min(20, Math.max(1, Number(query.match(/топ (\d+)/)?.[1] || 5)));
    return {text: context, lines: rows.slice(0, count).map(({id, value}) => `${data.regions.get(id)} — ${valueLabel(value, metric)}`),
      note: rows.length ? `Территорий с подходящими значениями: ${rows.length}.` : 'Подходящих значений нет.'};
  }
  if (/сравни|разниц|отрыв|сколько|поступлен|дол[яиюей]|изменил/.test(query)) {
    const ids = territories.length ? territories : view.regions;
    if (!ids.length) return unavailable('Выберите территорию или укажите её в вопросе.');
    const years = !change && explicitYears.length > 1 ? explicitYears : [target];
    const rows = ids.flatMap(id => kinds.flatMap(category => years.map(year =>
      ({id, category, year, value: measure(data, id, year, category, metric, base)}))));
    const lines = rows.map(({id, category, year, value}) => [
      data.regions.get(id), kinds.length > 1 ? data.categories.get(category) : '',
      years.length > 1 ? period(data, year) : ''
    ].filter(Boolean).join(' · ') + ' — ' + valueLabel(value, metric));
    const differentPeriods = new Set(years.map(year => data.periods.get(year))).size > 1;
    const difference = rows.length === 2 && !differentPeriods && rows.every(row => row.value !== null) ?
      `Разрыв: ${format(Math.abs(rows[0].value - rows[1].value))} ${metric === 'amount' || metric === 'delta' ? 'млрд ₽' : 'п. п.'}.` : '';
    return {text: years.length === 1 && kinds.length === 1 ? context : measures[metric][0], lines,
      note: differentPeriods ? 'Периоды различаются по числу месяцев.' : difference};
  }
  return unavailable('Попробуйте спросить о рейтинге, доле, сравнении, динамике или пропусках. Названия из фильтров помогают точнее определить срез.');
}
