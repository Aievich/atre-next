import {key, regionKey, makeBudget, measures, total, comparable, measure, ranked} from './budget-showcase-model.mjs';
import {importBudget} from './budget-showcase-import.mjs';
import {answerBudget, format, period} from './budget-showcase-assistant.mjs';

const $ = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
const option = (value, text) => `<option value="${escape(value)}">${escape(text)}</option>`;
const {geometry, districts, points, world, siteSets, income} = JSON.parse($('budget-data').textContent);
const positive = ['#d9e8e5', '#b0cfcf', '#77adb6', '#3c8294', '#145976'];
const negative = ['#f4ded0', '#edbba2', '#d79576', '#bc704f', '#924732'];
const missing = '#e4e6e4', neutral = '#eff4f2';
const seriesColors = ['#145976', '#bd623b', '#48806d', '#685487', '#a57e26', '#557d9c'];
let data, view, fileName, importVersion = 0, scale = 1, nextOptions = [];
let incomeActive = false;
const territoryMeta = new Map((income?.territories || []).map(meta=>[regionKey(meta.name),meta]));
const categoryMeta = new Map((income?.categories || []).map(meta=>[meta.id,meta]));
const catalog = new Map(siteSets.map(dataset=>[dataset.id,dataset]));

function packedBudget(index) {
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
  return {regions,categories,periods,years:[...periods.keys()].sort(),categoryMeta,sources:new Set([
    'Форма 0503317 · ' + income.checks.map(item=>`${item.year} (${item.source})`).join(', ') +
    ' · Атрибуция Федеральному казначейству требует подтверждения по паспорту загрузки.'
  ]),get:(region,year,id)=>values.get([region,year,id].join('|')) ?? null};
}
function activeRegions() {
  if (!incomeActive) return [...data.regions.keys()];
  const level = $('territory-level').value;
  return [...data.regions.keys()].filter(id=>{
    const actual = territoryMeta.get(id)?.level;
    return actual === level || (level === 'subject' && actual === 'other');
  });
}
function incomeTitle(label) {
  if (label !== label.toLocaleUpperCase('ru')) return label;
  const acronyms = /\b[A-Z]{2,}\b|(?<![А-ЯЁ])(?:НДФЛ|НДПИ|НДС|УСН|ПСН|ЕСХН|ЕНВД|РФ|ОСАГО)(?![А-ЯЁ])/g;
  const lowered = label.toLocaleLowerCase('ru');
  const capitals = new Set([...label.matchAll(acronyms)].flatMap(match =>
    Array.from({length:match[0].length},(_,i)=>match.index+i)));
  return [...lowered].map((char,i)=>i===0 || capitals.has(i) ? char.toLocaleUpperCase('ru') : char).join('');
}
function displayCategory(id) {
  const meta = incomeActive && categoryMeta.get(id);
  return meta?.code && id !== key(total) ? `${data.categories.get(id)} · ${meta.code}` : data.categories.get(id);
}
function pathToCategory(id) {
  const path = [];
  while (id && categoryMeta.has(id)) {
    const meta = categoryMeta.get(id);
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
    const parent = categoryMeta.get(id)?.parent;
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

function load(rows, label, packed) {
  const next = packed || makeBudget(rows);
  incomeActive = Boolean(packed);
  fileName = label;
  data = next;
  const category = data.categories.has(key(total)) ? key(total) : [...data.categories.keys()][0];
  const year = data.years.at(-1);
  const candidates = ['москва', 'санкт петербург', 'татарстан'].filter(id => data.regions.has(id));
  const regions = (candidates.length >= 2 ? candidates : [...data.regions.keys()]).slice(0, 2);
  view = {category, year, base: data.years.at(-2), metric: 'amount', regions, other: ''};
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
  const [description, unit] = measures[view.metric];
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
  return ranked(data, year, category, metric, base);
}
function renderRanking(rows) {
  const [label, unit] = measures[view.metric];
  $('rank-sub').textContent = `${data.categories.get(view.category)} · ${unit}`;
  const sorted = $('rank-sort').value === 'asc' ? rows.toReversed() : rows;
  $('ranks').innerHTML = sorted.length ? sorted.slice(0, 8).map(({id, value}, i) =>
    `<button type="button" class="rank-row" data-region="${escape(id)}" aria-pressed="${view.regions.includes(id)}">
      <span>${i + 1}</span><span>${escape(data.regions.get(id))}</span><strong>${escape(format(value))}</strong></button>`).join('') :
    '<p class="muted">Нет значений для этого среза.</p>';
  const lead = rows[0];
  $('kpis').innerHTML = [
    kpi('Охват среза', `${rows.length} / ${activeRegions().length}`, 'территорий со значением'),
    kpi('Наибольшее значение', lead ? `${format(lead.value)} ${unit}` : '—', lead ? data.regions.get(lead.id) : label),
    kpi('Период', view.year, data.periods.get(view.year) === 12 ? 'январь–декабрь' : `${data.periods.get(view.year)} мес. с начала года`)
  ].join('');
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
  $('regions').innerHTML = option('', 'Выберите регион') +
    nextOptions.filter(([id]) => !regions.includes(id)).map(([id, name]) => option(id, name)).join('');
  $('regions').disabled = regions.length >= 3 || regions.length === data.regions.size;
  const structure = metric === 'structure';
  $('extra-series').hidden = structure;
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
  const definitions = [[category,metric]];
  if ((other && other!==category) || (secondMetric && secondMetric!==metric)) {
    definitions.push([other || category,secondMetric || metric]);
  }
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

function renderStructure(regions,category) {
  const children=[...data.categories.keys()].filter(id=>categoryMeta.get(id)?.parent===category);
  $('comparison-details').hidden=true;
  $('compare-status').textContent=children.length && regions.length ?
    'Показаны подстатьи следующего уровня. Доля рассчитана от выбранной статьи по данным отчёта.' : '';
  if (!children.length || !regions.length) {
    $('trend').textContent=children.length ? 'Выберите территорию, чтобы увидеть структуру доходов.' : 'У выбранной статьи нет подстатей в наборе.';
    return;
  }
  const year=view.year;
  $('trend').innerHTML=`<div class="territory-cards">${regions.map((id,index)=>{
    const parent=data.get(id,year,category);
    return `<article class="territory-card" style="--territory-color:${seriesColors[index]}">
      <h3>${escape(data.regions.get(id))}</h3>
      <div class="territory-value"><strong>${escape(format(parent===null?null:parent/1e9))}</strong>${parent===null?'':' млрд ₽'}</div>
      <ul class="structure-items">${children.map(kind=>{
        const value=data.get(id,year,kind);
        const share=value!==null && parent>0?100*value/parent:null;
        return `<li><span>${escape(data.categories.get(kind))}</span>
          <strong>${escape(format(value===null?null:value/1e9))}${value===null?'':' млрд ₽'}</strong>
          ${share===null?'':`<span class="muted">${escape(format(share))} %</span>${share>=0 && share<=100?`<meter min="0" max="100" value="${share}" aria-label="Доля от выбранной статьи"></meter>`:''}`}</li>`;
      }).join('')}</ul></article>`;
  }).join('')}</div>`;
}

$('other-metric').onchange = () => {
  view.secondMetric = $('other-metric').value;
  syncBaseControl();
  renderComparison();
};
$('remove-series').onclick = () => {
  view.other = '';
  view.secondMetric = '';
  syncBaseControl();
  $('extra-series').open = false;
  renderComparison();
  $('extra-series').querySelector('summary').focus();
};

function table(headers, rows) {
  return `<table><thead><tr>${headers.map(name => `<th scope="col">${escape(name)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => '<tr>' + row.map((cell, i) => `<td class="${i ? 'number' : ''}">${escape(cell)}</td>`).join('') + '</tr>').join('')}</tbody></table>`;
}
function tableRows() {
  const values = new Map(slice().map(({id, value}) => [id, value]));
  const query = key($('table-query').value);
  const allowed = new Set(activeRegions());
  return nextOptions.filter(([id, name]) => allowed.has(id) && key(name).includes(query))
    .map(([id, name]) => [name, values.get(id) ?? null]);
}
function renderTable() {
  $('table').innerHTML = table(['Территория', measures[view.metric].join(', ')],
    tableRows().map(([name, value]) => [name, format(value)]));
}

function renderAssistant() {
  $('answer').hidden = true;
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
  $('dataset').innerHTML = `<strong>${fileName ? escape(fileName) : 'Бюджетные доходы · форма 0503317'}</strong>
    <span>${data.regions.size} территорий · ${data.years.length} периода · ${data.categories.size} вида дохода</span>`;
  const structure=view.metric==='structure';
  for (const id of ['kpis','budget-map-grid','table-panel']) $(id).hidden=structure;
  if (structure) {
    renderComparison();
    renderAssistant();
    renderSource();
    return;
  }
  const rows = slice();
  renderMap(new Map(rows.map(({id, value}) => [id, value])));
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
  if (remove || view.regions.includes(id)) view.regions = view.regions.filter(region => region !== id);
  else if (view.regions.length < 3) view.regions.push(id);
  else {
    $('map-sub').textContent = 'Выбраны три территории. Уберите одну в блоке сравнения.';
    $('compare-status').textContent = 'Выбраны три территории. Уберите одну, чтобы добавить новую.';
    return;
  }
  draw();
}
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
document.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
  scale = {in: Math.min(4, scale * 1.5), out: Math.max(1, scale / 1.5), reset: 1}[button.dataset.zoom];
  mapZoom();
}));
$('selection').addEventListener('click', event => setRegion(event.target.dataset.remove, true));
$('regions').addEventListener('change', event => setRegion(event.target.value));
$('rank-sort').addEventListener('change', () => renderRanking(slice()));
$('table-query').addEventListener('input', renderTable);
$('export').addEventListener('click', () => csv('budget-slice.csv', [
  ['Территория', 'Год', 'Месяцев с начала года', 'Вид дохода', 'Код дохода', 'Вид бюджета', 'Показатель', 'Базовый год', 'Значение', 'Единица'],
  ...tableRows().map(([name, value]) => [name, view.year, data.periods.get(view.year),
    data.categories.get(view.category), incomeActive ? categoryMeta.get(view.category)?.code : '',
    incomeActive ? income.budgets[Number($('budget-picker').value)][0] : '', measures[view.metric][0],
    ['growth', 'delta'].includes(view.metric) ? view.base : '', value, measures[view.metric][1]])
]));
$('template').addEventListener('click', () => csv('budget-import-example.csv', [
  ['Регион', 'Год', 'Вид дохода', 'Сумма', 'Единица', 'Месяцев', 'Источник'],
  ...(income ? income.budgets[0][1].filter(([territory,,category])=>
    ['москва','санкт петербург'].includes(regionKey(income.territories[territory].name)) &&
    income.categories[category].id === key(total)).map(([territory,year,,value])=>
    [income.territories[territory].name,year,total,value,'руб.',12,'Форма 0503317']) : [])
]));
$('file').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  const request = ++importVersion;
  $('dataset').textContent = 'Читаем ' + file.name + '…';
  try {
    const rows = await importBudget(file);
    if (request === importVersion) {
      load(rows, file.name);
      $('dataset-picker').value = 'import';
      showPane(true);
    }
  } catch (error) {
    if (request !== importVersion) return;
    if (!data || $('budget-view').hidden) {
      $('catalog-status').textContent = error.message;
      return;
    }
    draw();
    $('dataset').insertAdjacentHTML('beforeend', `<div class="error">${escape(error.message)} Активный набор сохранён.</div>`);
  } finally {
    if (request === importVersion) event.target.value = '';
  }
});
document.querySelector('label[for="file"]').addEventListener('keydown', event => {
  if (!['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  $('file').click();
});
$('reset').addEventListener('click', () => {
  importVersion++;
  $('file').value = '';
  $('dataset-picker').value = income ? 'income' : catalog.keys().next().value;
  switchDataset();
});
$('ask').addEventListener('submit', event => {
  event.preventDefault();
  const result = answerBudget($('question').value, data, view);
  $('answer').innerHTML = `<strong>${escape(result.text)}</strong>${result.lines?.length ?
    `<ul>${result.lines.map(line => `<li>${escape(line)}</li>`).join('')}</ul>` : ''}
    ${result.note ? `<p class="muted">${escape(result.note)}</p>` : ''}`;
  $('answer').hidden = false;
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
    $('question').value=event.text;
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
});
$('income-query').oninput = () => {
  $('income-detail').open = true;
  fillCategories(key($('income-query').value));
};
$('income-detail').ontoggle = () => {
  if (incomeActive && $('income-detail').open) fillCategories(key($('income-query').value));
};
$('other-detail').ontoggle = () => {
  if (incomeActive && $('other-detail').open) renderIncomePicker('other',view.other);
};
for (const id of ['income-detail','other-detail']) {
  const picker = $(id);
  document.addEventListener('click',event=>{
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
$('dataset-picker').innerHTML = (income ? option('income',mapLabel('Бюджетные доходы · 2023–2025')) : '') +
  siteSets.map(dataset=>option(dataset.id,dataset.rows.some(row=>world.some(shape=>shape.code && shape.code===row.geoCode)) ?
    mapLabel(dataset.title) : dataset.title)).join('') +
  option('import','Пользовательский файл');
$('budget-picker').innerHTML = (income?.budgets || []).map(([label],i)=>option(i,label)).join('');
if (income) {
  const preferred = income.budgets.findIndex(([label])=>label === 'консолидированный бюджет субъекта Российской Федерации');
  $('budget-picker').value = String(Math.max(0,preferred));
}
function showPane(budget) {
  $('budget-view').hidden = !budget;
  $('site-view').hidden = budget;
  $('budget-label').hidden = !budget || !incomeActive;
  $('catalog-status').textContent = '';
  $('nav-compare').href = budget ? '#compare' : '#site-comparison';
  $('nav-assistant').href = budget ? '#assistant' : '#site-assistant';
}
function switchDataset() {
  const id = $('dataset-picker').value;
  if (id === 'import') {
    $('file').click();
    $('dataset-picker').value = data && !$('budget-view').hidden ? (incomeActive ? 'income' : 'import') :
      $('site-view').dataset.current || catalog.keys().next().value;
  } else if (id === 'income') {
    $('territory-level').value = 'subject';
    load(null,'',packedBudget(Number($('budget-picker').value)));
    showPane(true);
  } else {
    showPane(false);
    $('site-view').dataset.current = id;
    openCatalogDataset(catalog.get(id));
  }
}
$('dataset-picker').onchange = switchDataset;
$('budget-picker').onchange = switchDataset;
switchDataset();
