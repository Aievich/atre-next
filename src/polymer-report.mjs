import {renderVisualPage} from './report-visuals.mjs';
import {readingSections,enhanceReading} from './report-reading.mjs';
import {esc as e,fmt} from './lib.mjs';

export function polymerBalanceScenario(row, demandChange) {
  const consumption = row.consumption * (1 + demandChange / 100);
  return {
    consumption,
    balance: Number((row.production - consumption).toFixed(9)),
    equilibrium: (row.production / row.consumption - 1) * 100
  };
}

function balanceMarkup(dataset) {
  return `<section id="polymer-balance" class="polymer-balance" aria-labelledby="polymer-balance-title">
    <h2 id="polymer-balance-title">Когда производство сравняется со спросом?</h2>
    <p>Измените потребление и посмотрите, когда профицит сменится дефицитом. Производство фиксировано на уровне 2024 года.</p>
    <div class="polymer-balance-controls">
      <label>Полимер
        <select id="polymer-balance-product">${dataset.rows.filter(row => row.name !== 'Всего')
          .map(row => `<option value="${e(row.name)}">${e(row.name)}</option>`).join('')}</select>
      </label>
      <label>Изменение потребления <strong id="polymer-balance-change">0%</strong>
        <input id="polymer-balance-demand" type="range" min="-50" max="60" step="1" value="0">
      </label>
    </div>
    <div class="polymer-balance-chart" aria-label="Производство и потребление, млн тонн">
      <div><span>Производство</span><div class="polymer-balance-track" aria-hidden="true"><i id="polymer-production-bar"></i></div><strong id="polymer-production-value"></strong></div>
      <div><span>Потребление</span><div class="polymer-balance-track" aria-hidden="true"><i id="polymer-demand-bar"></i></div><strong id="polymer-demand-value"></strong></div>
    </div>
    <p class="polymer-balance-live" id="polymer-balance-live" role="status"></p>
    <div class="actions">
      <button type="button" class="button dark" id="polymer-balance-toggle" aria-controls="polymer-balance-result" aria-expanded="false">Сравнить с исходным</button>
      <button type="button" class="button secondary" id="polymer-balance-reset">Сбросить потребление</button>
    </div>
    <div id="polymer-balance-result" class="polymer-balance-result" hidden>
      <dl>
        <div><dt>Баланс в докладе</dt><dd id="polymer-balance-source"></dd></div>
        <div><dt>Баланс в сценарии</dt><dd id="polymer-balance-value"></dd></div>
        <div><dt>Изменение спроса для равновесия</dt><dd id="polymer-balance-threshold"></dd></div>
      </dl>
      <p id="polymer-balance-rounding" hidden>В докладе опубликовано другое значение баланса. Сценарий рассчитан как разность производства и потребления из таблицы.</p>
    </div>
    <p class="caption">Условный расчёт на базе 2024 года. ${link(dataset.sourceHref,'Таблица 9, с. 30 PDF ↗','source')}</p>
  </section>`;
}

function enhanceBalance(container, dataset) {
  const field = id => container.querySelector('#polymer-' + id);
  const product = field('balance-product');
  const demand = field('balance-demand');
  const result = field('balance-result');
  const toggle = field('balance-toggle');
  const signed = (value, decimals = 3) => (value > 0 ? '+' : '') + fmt(value, decimals);
  const tonnes = value => fmt(value, 3) + ' млн т';
  const balance = value => signed(value) + ' млн т';

  function update() {
    const row = dataset.rows.find(item => item.name === product.value);
    const change = demand.valueAsNumber;
    const scenario = polymerBalanceScenario(row, change);
    const max = Math.max(row.production, row.consumption * (1 + Number(demand.max) / 100));
    field('balance-change').textContent = signed(change, 0) + '%';
    demand.setAttribute('aria-valuetext', signed(change, 0) + '%');
    field('production-bar').style.width = row.production / max * 100 + '%';
    field('demand-bar').style.width = scenario.consumption / max * 100 + '%';
    field('production-value').textContent = tonnes(row.production);
    field('demand-value').textContent = tonnes(scenario.consumption);

    const status = scenario.balance > 0 ? 'Профицит' : scenario.balance < 0 ? 'Дефицит' : 'Равновесие';
    field('balance-live').textContent = status + ' · ' + tonnes(Math.abs(scenario.balance));
    field('balance-source').textContent = balance(row.balance);
    field('balance-value').textContent = balance(scenario.balance);
    field('balance-threshold').textContent = '≈ ' + signed(scenario.equilibrium, 1) + '%';
    field('balance-rounding').hidden = row.balance === polymerBalanceScenario(row, 0).balance;
  }

  product.addEventListener('change', update);
  demand.addEventListener('input', update);
  field('balance-reset').addEventListener('click', () => {
    demand.value = demand.defaultValue;
    update();
  });
  toggle.addEventListener('click', () => {
    result.hidden = !result.hidden;
    toggle.setAttribute('aria-expanded', String(!result.hidden));
    toggle.textContent = result.hidden ? 'Сравнить с исходным' : 'Скрыть сравнение';
  });
  update();
}
const pdf='/materials/polimery-2026/polimery-2026.pdf';
export async function loadPolymer(C){const data=await fetch('/materials/polimery-2026/digital.json').then(r=>{if(!r.ok)throw Error('Не удалось загрузить цифровой доклад');return r.json();});Object.assign(C.materials.find(m=>m.id==='polimery-2026'),data.material);data.visuals=await fetch('/materials/polimery-2026/visuals/index.json').then(r=>{if(!r.ok)throw Error('Не удалось загрузить рисунки доклада');return r.json();});return data;}
const link=(href,label,cl='')=>`<a href="${e(href)}" class="${cl}" ${href.includes('.pdf')?'target="_blank" rel="noopener"':''}>${label}</a>`;
function renderPages(section,P) {
  return section.pages.map(p=>`<article class="polymer-page" data-polymer-page="${p.page}"><div class="polymer-page-head"><h3>Страница ${p.page}</h3>${link(p.sourceHref,'Открыть в PDF ↗','source')}</div><div class="polymer-source-text">${renderVisualPage(p,P.visuals)}</div><details class="polymer-original"><summary>Рисунки, таблицы и вёрстка оригинальной страницы ${p.page}</summary><a href="${p.image}" target="_blank" rel="noopener"><img src="${p.image}" loading="lazy" alt="Оригинальная страница ${p.page} доклада о полимерах; графики и таблицы сохранены в исходном виде"></a><p class="caption">Оригинальное представление. Нажмите на изображение для увеличения.</p></details></article>`).join('');
}

export function renderPolymerReport(C,P,main,all,renderSummary){const m=C.materials.find(m=>m.id==='polimery-2026'),ds=all.filter(d=>d.materialId===m.id),sections=readingSections(P.sections),balanceDataset=ds.find(d=>d.id==='polymer-russia-balance');main.innerHTML=`<div class="container polymer-report"><a class="breadcrumb" href="#/studies">← Исследования</a><header class="polymer-hero"><p class="eyebrow">ИНТЕРАКТИВНЫЙ ДОКЛАД · ИЮЛЬ 2026</p><h1>${e(m.title)}</h1><p class="lead">${e(m.summary)}</p><div class="actions"><button class="button dark" data-polymer-section="polymer-summary">Читать доклад ↓</button>${balanceDataset?'<button class="button secondary" data-polymer-section="polymer-balance">Смоделировать баланс ↓</button>':''}${link(pdf,'Оригинальный PDF · 44 страницы ↗','button secondary')}${link('#/geoanalytics?view=table&dataset=polymers-countries-2024','Наборы данных ↗','button secondary')}${link('#/geoanalytics?dataset=polymers-countries-2024&columns=production','Сравнить страны ↗','button secondary')}</div><div class="polymer-kpis">${m.keyMetrics.map(k=>`<article><small>${k.valueStatus==='forecast'?'Прогнозный диапазон':k.valueStatus==='estimate'?'Оценка':'Опубликованный факт'} · ${e(k.period)}</small><strong>${e(k.value)}</strong><p>${e(k.label)}</p>${link(k.sourceHref,'PDF, с. '+k.sourcePage+' ↗','source')}</article>`).join('')}</div><button class="citation-button" data-cite="polimery-2026|material">Скопировать цитирование материала</button></header><div class="polymer-toolbar"><label>Поиск внутри доклада<input id="polymer-search" type="search" placeholder="Тема, термин или число"></label><p id="polymer-search-status" role="status">Полный текст · 44 страницы · 16 разделов</p><label class="reading-size-label">Размер текста<select id="polymer-text-size"><option value="normal">Обычный</option><option value="large">Крупный</option></select></label>${link('#/assistant?material=polimery-2026','Спросить по докладу ↗','button secondary')}</div><div class="polymer-reader"><nav class="polymer-toc" aria-label="Содержание доклада"><p class="eyebrow">СОДЕРЖАНИЕ</p><button data-polymer-section="polymer-lab">Данные: исследовать самостоятельно</button>${sections.map(s=>`<button data-polymer-section="polymer-${s.id}"><span>${e(s.title)}</span><small>${s.from===s.to?s.from:s.from+'–'+s.to}</small></button>`).join('')}</nav><div class="polymer-body">${balanceDataset?balanceMarkup(balanceDataset):''}<details id="polymer-lab" class="polymer-lab"><summary><span>Данные и интерактивные графики</span><small>Показатели, фильтры и CSV ↗</small></summary><div class="polymer-lab-content"><p class="eyebrow">ИНТЕРАКТИВНЫЕ ДАННЫЕ</p><h2>От показателя — к основанию.</h2><p>Выберите набор и показатель. Сценарии, фактические ряды и справочные материалы сохраняют собственные периоды и ограничения.</p><div class="polymer-selectors"><label>Набор<select id="polymer-dataset">${ds.map(d=>`<option value="${e(d.id)}">${e(d.title)}</option>`).join('')}</select></label><label>Показатель<select id="polymer-metric"></select></label><label>Объекты<input id="polymer-filter" placeholder="Страна, продукт, год"></label></div><div id="polymer-visual"></div></div></details><details class="polymer-method-note note"><summary>Как читать цифровую версию: источники и ограничения</summary><div><p>Сведения сохранены на дату доклада. В PDF две таблицы с номером 9: баланс на с.30 и налоговые механизмы на с.35. Баланс с.30 содержит арифметические расхождения; опубликованные числа не пересчитаны. Разные методики, периоды и продуктовые мощности не складываются.</p><p>Все рисунки и таблицы показаны оригинальными фрагментами PDF. Под ними доступна текстовая расшифровка; справочные CSV не выдают за восстановленную числовую модель.</p></div></details>${sections.map(s=>`<${['front','abbreviations','credits'].includes(s.id)?'details':'section'} id="polymer-${s.id}" class="polymer-chapter ${['front','abbreviations','credits'].includes(s.id)?'polymer-ancillary':''}">${['front','abbreviations','credits'].includes(s.id)?'<summary>'+e(s.title)+'</summary>':''}<div class="polymer-chapter-content"><p class="eyebrow">PDF · СТРАНИЦЫ ${s.from===s.to?s.from:s.from+'–'+s.to}</p><h2>${e(s.title)}</h2>${s.id==='summary'&&renderSummary?renderSummary(s.pages,renderPages(s,P)):renderPages(s,P)}</div></${['front','abbreviations','credits'].includes(s.id)?'details':'section'}>`).join('')}</div></div></div>`;
if(balanceDataset)enhanceBalance(main,balanceDataset);
const select=main.querySelector('#polymer-dataset'),metric=main.querySelector('#polymer-metric');select.value='polymers-countries-2024';
function draw(reset=false){const d=ds.find(d=>d.id===select.value),cols=d.columns.filter(c=>c.type==='number'&&c.name!=='year');if(reset){metric.innerHTML=cols.map(c=>`<option value="${c.name}">${e(c.label)}</option>`).join('');metric.disabled=!cols.length;}const col=cols.find(c=>c.name===metric.value)||cols[0],q=main.querySelector('#polymer-filter').value.toLocaleLowerCase('ru'),rows=d.rows.filter(r=>!q||Object.values(r).join(' ').toLocaleLowerCase('ru').includes(q)),label=d.columns.find(c=>c.type!=='number'),max=col?Math.max(1,...rows.map(r=>Math.abs(r[col.name]||0))):1;main.querySelector('#polymer-visual').innerHTML=`<p class="caption">${e(d.coverage)} · ${rows.length} объектов</p>${col?`<h3>${e(col.label)} <small>${e(col.unit||'')}</small></h3><div class="polymer-bars">${rows.map(r=>`<div><span>${e(r[label.name])}${r.period&&label.name!=='period'?' · '+e(r.period):''}</span><i style="--bar:${Math.abs(r[col.name]||0)/max*100}%" class="${r[col.name]<0?'negative':''}"></i><strong>${typeof r[col.name]==='number'?fmt(r[col.name],col.decimals??2):'н/д'}</strong></div>`).join('')}</div>`:'<p>Справочная транскрипция; числовые показатели не выделены.</p>'}<div class="note">${d.limitations.map(x=>`<p>${e(x)}</p>`).join('')}</div><details><summary>Табличное представление и CSV</summary><div class="table-scroll"><table><thead><tr>${d.columns.map(c=>`<th>${e(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${d.columns.map(c=>`<td>${e(typeof r[c.name]==='number'?fmt(r[c.name],c.decimals??2):r[c.name]??'н/д')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${(d.csvPath||d.id==='polymers-countries-2024')?link(d.csvPath||'/materials/polimery-2026/polymers-countries-2024.csv','Скачать исходный CSV ↓','button secondary'):''}</details><div class="actions">${link('#/geoanalytics?view=table&dataset='+d.id+'&columns='+(col?.name||'')+'&filter='+encodeURIComponent(main.querySelector('#polymer-filter').value),'Открыть на аналитической платформе ↗','button secondary')}${link(d.sourceHref,'Проверить источник ↗','source')}</div>`;}
select.onchange=()=>{main.querySelector('#polymer-filter').value='';draw(true);};metric.onchange=()=>draw();main.querySelector('#polymer-filter').oninput=()=>draw();draw(true);
main.querySelectorAll('[data-polymer-section]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.polymerSection)?.scrollIntoView({behavior:'smooth'}));main.querySelector('#polymer-search').oninput=ev=>{const q=ev.target.value.trim().toLocaleLowerCase('ru').replaceAll(',','.');const summary=main.querySelector('.polymer-summary-original');if(summary){summary.open=Boolean(q);main.querySelector('.polymer-summary-brief').hidden=Boolean(q);}let count=0;main.querySelectorAll('.polymer-page').forEach(p=>{const match=!q||p.querySelector('.polymer-source-text').textContent.toLocaleLowerCase('ru').replaceAll(',','.').includes(q);p.hidden=!match;if(match)count++;});main.querySelectorAll('.polymer-chapter').forEach(s=>s.hidden=![...s.querySelectorAll('.polymer-page')].some(p=>!p.hidden));main.querySelector('#polymer-search-status').textContent=q?'Страниц с совпадениями: '+count:'Полный текст · 44 страницы · 16 разделов';};enhanceReading(main);}
