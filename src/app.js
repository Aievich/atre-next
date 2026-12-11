import {digitalReports} from './digital-report.mjs';
import {installVoiceControl,voiceButton} from './voice-control.mjs';
import {createVoiceContentRoutes} from './voice-commands.mjs';
import {loadPolymer} from './polymer-report.mjs';
import {renderInteractivePolymer} from './polymer-interactive.mjs';
import {datasets,atlasLayers,clientPage,enhanceHome,stopHero,otherAtlas,layerPicker,flipBack,datasetInsight,sliceState} from './annotations.mjs';
import {renderHome,renderHomeSwitch,renderConsultingHome,bindHeroShowcase,renderOverview,renderComparison,parseAtlasState,allMetricsCsv,citationText} from './experience.mjs';
import {esc as e,norm,search,fmt,signed,metrics,csvRows,buildSearchIndex,answerChart,assistantRoute} from './lib.mjs';
import {renderTags,filterPublications,enhancePageCarousels,renderNews,renderNewsArticle,carouselIconButton,carouselClock} from './publications.mjs';
import {matchesTaxonomy,sectors,taxonomyFields,bindTaxonomy} from './taxonomy.mjs';
import {mediaPage,aboutPage,teamPage,partnersPage,consultingRequestPage} from './agency-pages.mjs';
import {agencyProjects,projectHref,projectsPage,projectPage,directionsPage,expertisePage,researchPractices} from './agency-expertise.mjs';
import {renderRegionalBudgets} from './regional-budgets.mjs';
import {geoanalyticsPage,geoRoute,workspaceParams,geoDatasetSearchEntries,geoVoiceLayers} from './geoanalytics.mjs';
import {budgetImportAvailable,detectBudgetPlatform,loadBudgetPlatformData,localBudgetMetadata,mountBudgetIncome} from './budget-platform.mjs';
import {budgetDocumentMarkup,budgetDocumentQuestion,localBudgetDocumentSearch,splitBudgetQuestion} from './budget-documents.mjs';
import {desktopLayout} from './desktop-layout.mjs';
import {renderClientEditorial} from './client-editorial.mjs';
import {mountExpertiseGlobe} from './expertise-globe.mjs';
import {renderAdaptiveHome,bindAdaptiveHome} from './adaptive-home.mjs';
const $=s=>document.querySelector(s), main=$('#main');
const C=await fetch('/data/source-corpus.json').then(r=>r.json());
const news=await fetch('/data/news.json').then(r=>r.json());
const expertise=await fetch('/data/agency-expertise.json').then(r=>r.json());
const projects=agencyProjects(C,expertise);
const G=await fetch('/geo/countries-display.json').then(r=>r.json());
const polymerDigital=await loadPolymer(C);
const materials=C.materials, territories=C.atlas.territories;
let chat=[],country='0',datasetOrder={},view='map',metric=0,selected=new Set(territories.map(x=>x.id));
let currentAtlasState,assistantMaterial='',returnAtlas='',assistantScope='';
const safeReturn=v=>/^\/(?:atlas|geoanalytics)(?:\?|$)/.test(v||'')?v:'';
const saved=()=>{try{return JSON.parse(localStorage.getItem('atre-saved')||'[]')}catch{return []}};
const typeName=m=>m.type==='monitoring'?'Мониторинг':m.format==='digital'?'Цифровой доклад':'Доклад · PDF';
const date=v=>v?new Date(v).toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):'';
const href=m=>'#/study/'+m.id;
const a=(url,label,cl='')=>`<a class="${cl}" href="${e(url)}" ${/^https?:/.test(url)||/\.pdf/.test(url)?'target="_blank" rel="noopener noreferrer"':''}>${label}</a>`;
const btn=(label,action,cl='button')=>`<button class="${cl}" data-action="${action}">${label}</button>`;
const source=(url,label='Открыть источник ↗')=>url?a(url,e(label),'source'):'';
const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>';
await detectBudgetPlatform();
const tableData = datasets(C);
const voiceLaunch=installVoiceControl(createVoiceContentRoutes(materials,news.items,{
  topics:C.topics,layers:()=>geoVoiceLayers(C,atlasLayers),sectors,practices:expertise.practices,budget:localBudgetMetadata()
}));
let stopPageCarousels = () => {};
let previousAtlasView = '';
function shell(route){$('#header').innerHTML=`<div class="mast"><a href="#/" aria-label="АТРЭ, главная"><img src="/brand/logo-full-dark.svg" alt="АТРЭ" class="logo"></a><nav aria-label="Основные разделы">${[['news','Новости'],['topics','Консалтинг'],['studies','Исследования'],['geoanalytics','Аналитическая платформа'],['about','Об АТРЭ'],['media','Для СМИ']].map(([id,label])=>a('#/'+id,label,route===id?'active':'')).join('')}</nav><div class="utilities">${voiceLaunch}${a('#/client','Клиентам','client-link')}${a('#/search',icon+'<span>Поиск</span>','search-link')}${a('#/assistant','Спросить АТРЭ <span>↗</span>','assistant-link')}${a('#/employee','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/></svg>','employee-icon')}</div></div>`;$('.employee-icon').setAttribute('aria-label','Сотрудникам: демонстрационный кабинет');$('.employee-icon').title='Сотрудникам';$('#footer').innerHTML=`<div class="footer-top"><img src="/brand/logo-full-light.svg" alt="АТРЭ"><p>От аналитического вопроса<br>к проверяемому решению.</p>${a('#/assistant','Спросить АТРЭ ↗')}</div><div class="footer-social" role="group" aria-label="АТРЭ в соцсетях"><strong>АТРЭ в соцсетях</strong>${a('https://t.me/agencytde','Telegram','social-link')}</div><div class="footer-bottom"><span>© АТРЭ, 2026 · Открытые исследования и данные</span><div>${a('#/sources','Источники и границы данных')}${a('#/employee','Сотрудникам ↗')}</div></div>`;}
function heading(kicker,title,desc='',tools=''){return `<div class="page-heading"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1>${desc?`<p class="lead">${desc}</p>`:''}</div>${tools}</div>`}
function cards(ms,tagFilters){return `<div class="material-grid">${ms.map(m=>`<article class="material-card flip-card"><div class="flip-inner"><div class="card-front"><div class="card-art ${e(m.shelf||'')}">${m.coverHref?`<img src="${e(m.coverHref)}" alt="Обложка ${e(m.shortTitle)}">`:`<div class="cover-type">АТРЭ<span>${e(m.shortTitle||'Исследование')}</span><small>${e(date(m.date))}</small></div>`}<span class="format">${typeName(m)}</span></div><div class="card-body"><small>${e(date(m.date))} <span>·</span> ${e(typeName(m))}</small><h3>${a(href(m),e(m.title))}</h3><p>${e(m.summary||'Материал АТРЭ. Откройте оригинальный материал и доступные данные.')}</p>${renderTags(m,tagFilters)}<div class="card-bottom">${a(href(m),'Изучить материал <span>↗</span>')}${btn(saved().some(s=>s.id===m.id)?'✓':'＋','save:'+m.id,'save-button')}</div></div></div>${flipBack(m,C)}</div><button class="flip-toggle" aria-expanded="false" aria-label="Ключевые цифры: ${e(m.shortTitle||m.title)}">Цифры доклада ↻</button></article>`).join('')}</div>`}
function kpis(m){return `<div class="kpi-grid">${(m.keyMetrics||[]).map(k=>`<div class="kpi"><strong>${e(k.value)}</strong><p>${e(k.label)}</p><small>${e(k.period)} · ${e(k.source||'АТРЭ')}</small>${k.sourceHref?source(k.sourceHref,'Источник ↗'):''}</div>`).join('')}</div>`}
function home(params){
  const section = params.get('section');
  if(params.get('view')==='adaptive' && section!=='actual') {
    document.title='АТРЭ · Главная «Баланс»';
    main.innerHTML=renderHomeSwitch(false,true)+renderAdaptiveHome(C);
    bindAdaptiveHome(main,desktopSession.signal,C);
    return;
  }
  const consulting = params.get('view')!=='research' && section!=='actual';
  const switchFocused = document.activeElement?.closest('.home-switch');
  metric=0;
  if (consulting) {
    document.title = 'Консалтинг АТРЭ · Главная';
    main.innerHTML = renderHomeSwitch(true)+renderConsultingHome(expertise.practices,materials,news,projects);
    mountExpertiseGlobe(main,expertise.practices,desktopSession.signal);
  } else {
    main.innerHTML=renderHomeSwitch(false)+renderHome({...C,projects},news,expertise.practices,searchableDatasets.length);
    bindHeroShowcase(main);
  }
  enhanceHome(C,G,drawMap);
  stopPageCarousels=enhancePageCarousels(main);
  if (switchFocused) main.querySelector('.home-switch [aria-current="page"]').focus({preventScroll:true});
  if (consulting && ['services','contact'].includes(section)) {
    const target = document.getElementById('consulting-'+section);
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
  }
  if(section==='actual'){
    $('#current-materials-title').focus({preventScroll:true});
    $('.current-materials').scrollIntoView({block:'start'});
  }
}
function studyList(params) {
  const tag = params.get('tag') || '';
  main.innerHTML = `<div class="container">
    ${heading('ИССЛЕДОВАНИЯ','Знание, с которым<br>можно работать.','Доклады, цифровые публикации и мониторинги — с источниками и доступными данными.')}
    ${materials[0]?`<section class="catalog-feature"><div class="catalog-feature-art" aria-hidden="true">${materials[0].coverHref?`<img src="${e(materials[0].coverHref)}" alt="" loading="lazy">`:''}</div><div class="catalog-feature-copy"><p class="eyebrow">ИССЛЕДОВАНИЕ АТРЭ</p><h2>${e(materials[0].title)}</h2><p>${e(materials[0].summary||materials[0].description||'Анализ тенденций и данных — с возможностью перейти к материалу и его источникам.')}</p>${a(href(materials[0]),'Открыть исследование ↗','catalog-feature-link')}</div></section>`:''}
    <p class="catalog-guide">Используйте фильтры по формату, практике, отрасли и дате. Кнопка «Цифры доклада» открывает показатели и источники.</p><div class="filterbar catalog-filterbar">
      <label>Поиск<input id="catalog-query" placeholder="Название или ключевое слово" aria-label="Фильтр исследований"></label>
      <label>Формат<select id="catalog-type">
        <option value="all">Все форматы</option><option value="digital">Цифровые доклады</option>
        <option value="pdf">PDF</option><option value="monitoring">Мониторинги</option>
      </select></label>
      <label>Практика<select id="catalog-practice"><option value="">Все практики</option>
        ${expertise.practices.filter(p=>materials.some(item=>researchPractices[item.id]?.includes(p.id))).map(p=>`<option value="${e(p.id)}">${e(p.title)}</option>`).join('')}
      </select></label>
      <label>Отрасль<select id="catalog-sector"><option value="">Все отрасли</option>
        ${sectors.filter(([id])=>materials.some(item=>matchesTaxonomy(C,item,{sector:id}))).map(([id,label])=>`<option value="${id}">${e(label)}</option>`).join('')}
      </select></label>
      <label>Дата публикации с<input id="catalog-from" type="date"></label>
      <label>Дата публикации по<input id="catalog-to" type="date"></label>
      <span id="catalog-count" role="status"></span>
    </div>
    ${tag ? `<p class="catalog-tag">Тег <strong>${e(tag)}</strong> ${a('#/studies','Сбросить тег','catalog-clear-tag')}</p>` : ''}
    <div id="catalog-results"></div>
  </div>`;
  const feature=main.querySelector('.catalog-feature');
  const featured=materials.filter(item=>item.coverHref);
  if(feature && featured.length>1){
    let active=0, paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const art=feature.querySelector('.catalog-feature-art'),copy=feature.querySelector('.catalog-feature-copy');
    copy.insertAdjacentHTML('afterbegin',`<div class="catalog-feature-controls carousel-controls">${carouselIconButton('pause','Приостановить смену исследований','data-feature-pause')}${carouselIconButton('previous','Предыдущее исследование','data-feature-prev')}${carouselIconButton('next','Следующее исследование','data-feature-next')}</div>`);
    const paint=()=>{const item=featured[active];art.innerHTML=`<img src="${e(item.coverHref)}" alt="" loading="lazy">`;copy.querySelector('h2').textContent=item.title;copy.querySelector('h2+p').textContent=item.summary||item.description||'Откройте исследование и его источники.';copy.querySelector('.catalog-feature-link').href=href(item);const label=paused?'Возобновить смену исследований':'Приостановить смену исследований';copy.querySelector('[data-feature-pause]').outerHTML=carouselIconButton(paused?'play':'pause',label,'data-feature-pause');copy.querySelector('[data-feature-pause]').onclick=toggle;};
    const clock=carouselClock(feature,feature,7000,()=>!paused,()=>{active=(active+1)%featured.length;paint();});
    const toggle=()=>{paused=!paused;const focused=document.activeElement===copy.querySelector('[data-feature-pause]');paint();if(focused)copy.querySelector('[data-feature-pause]').focus({preventScroll:true});clock.sync();};
    copy.querySelector('[data-feature-prev]').onclick=()=>{active=(active-1+featured.length)%featured.length;paint();clock.reset();};
    copy.querySelector('[data-feature-next]').onclick=()=>{active=(active+1)%featured.length;paint();clock.reset();};
    const observer=new MutationObserver(()=>{if(!feature.isConnected){clock.stop();observer.disconnect();}});observer.observe(main,{childList:true});
    paint();
  }
  const fields = {
    query: $('#catalog-query'), format: $('#catalog-type'), practice: $('#catalog-practice'),
    sector: $('#catalog-sector'), from: $('#catalog-from'), to: $('#catalog-to')
  };
  for (const [key,field] of Object.entries(fields)) {
    if (params.has(key)) field.value = params.get(key);
  }
  if (!fields.format.value) fields.format.value = 'all';
  function filter() {
    const clearTag = $('.catalog-clear-tag');
    if (clearTag) {
      const next = new URLSearchParams(params);
      next.delete('tag');
      clearTag.href = '#/studies'+(next.size?'?'+next:'');
    }
    const {from,to} = fields;
    const rows = filterPublications(materials.filter(item=>matchesTaxonomy(C,item,{sector:fields.sector.value}) && (!fields.practice.value || researchPractices[item.id]?.includes(fields.practice.value))), {
      tag, query: fields.query.value, format: fields.format.value,
      from: from.value, to: to.value
    });
    const invalidDates = from.value && to.value && from.value > to.value;
    $('#catalog-results').innerHTML = rows.length ? cards(rows,params) :
      `<div class="empty">${invalidDates ? 'Начальная дата должна быть раньше конечной или совпадать с ней.' :
        'По этим условиям материалов нет. Измените фильтры.'}</div>`;
    $('#catalog-count').textContent = 'Материалов: ' + rows.length;
  }
  Object.entries(fields).forEach(([key,field]) => field.addEventListener('input', () => {
    if (field.value && !(key === 'format' && field.value === 'all')) params.set(key,field.value);
    else params.delete(key);
    history.replaceState(null,'','#/studies'+(params.size?'?'+params:''));
    filter();
  }));
  filter();
}
function table(d){return `<div class="dataset"><div class="dataset-heading"><h3>${e(d.title||d.id)}</h3>${d.csvPath?a(d.csvPath,'CSV ↓','small-link'):''}</div><div class="table-scroll"><table><thead><tr>${(d.columns||[]).map(c=>`<th><button data-sort="${e(d.materialId+'|'+d.id+'|'+c.name)}">${e(c.label||c.name)} ${c.unit?`<small>${e(c.unit)}</small>`:''} ↕</button></th>`).join('')}</tr></thead><tbody>${(d.rows||[]).map(r=>`<tr>${d.columns.map(c=>`<td>${e(typeof r[c.name]==='number'?fmt(r[c.name],c.decimals??2):r[c.name]??'Нет данных')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="caption">${source(d.sourceHref,d.sourcePage?'Источник · PDF, с. '+d.sourcePage:'Источник ↗')}${(d.limitations||[]).map(e).join(' ')}</p></div>`}
function prose(text){return String(text||'').split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${e(p).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\[\^([^\]]+)\]/g,'<sup>$1</sup>')}</p>`).join('')}
function study(id){if(id==='polimery-2026'){const material=materials.find(item=>item.id===id);const section=new URLSearchParams(location.hash.split('?')[1]).get('section');renderInteractivePolymer(C,polymerDigital,main,datasets(C),section);main.querySelector('.polymer-hero .lead').insertAdjacentHTML('afterend',renderTags(material));return;}const params=new URLSearchParams(location.hash.split('?')[1]);const back=safeReturn(params.get('return'));const atlasUrl=back?'#'+back:'#/geoanalytics?dataset=territories&regions=siberia,northwest&compare=siberia,northwest';const m=materials.find(m=>m.id===id);if(!m)return notFound();if(digitalReports.has(id)){
  const dataset = datasets(C).find(item=>item.materialId===id);
  main.innerHTML = `<div class="container digital-report-actions">${renderTags(m)}<div class="actions">
    ${back?a('#'+back,'← К сравнению','button secondary'):''}
    ${id==='cod-2026'?a(atlasUrl,'Аналитическая платформа ↗','button secondary'):''}
    ${dataset?a('#/dataset/'+id,'Таблицы и CSV ↗','button secondary'):''}
    ${a('#/assistant?material='+id+(back?'&return='+encodeURIComponent(back):''),'Спросить по материалу ↗','button secondary')}
    ${btn(saved().some(item=>item.id===id)?'✓ В избранном':'＋ Сохранить','save:'+id,'button secondary')}
  </div></div><atre-digital-report data-report-id="${id}"></atre-digital-report>
  <section class="container digital-report-related"><h2>По этой теме</h2><div class="related-list">
    ${materials.filter(item=>item.id!==id&&item.topics.some(topic=>m.topics.includes(topic))).slice(0,4).map(item=>a(href(item),e(item.title)+' ↗')).join('')}
  </div></section>`;
  return;
}main.innerHTML=`<div class="container study">${a('#/studies','← Исследования','breadcrumb')}${back?a('#'+back,'← Вернуться к выбранному сравнению','back-context'):''}<div class="study-heading"><div><p class="eyebrow">${typeName(m)} · ${e(date(m.date))}</p><h1>${e(m.title)}</h1><p class="lead">${e(m.summary||'Откройте оригинальный материал и доступные сведения об исследовании.')}</p>${renderTags(m)}<div class="actions">${m.pdfHref?a(m.pdfHref,'Открыть PDF ↗','button dark'):''}${datasets(C).some(d=>d.materialId===m.id)?a('#/geoanalytics?view=table&dataset='+datasets(C).find(d=>d.materialId===m.id).id,'Данные исследования ↗','button secondary'):''}${btn(saved().some(s=>s.id===id)?'✓ В избранном':'＋ Сохранить','save:'+id,'button secondary')}</div></div>${m.coverHref?`<img class="study-cover" src="${e(m.coverHref)}" alt="Обложка доклада">`:''}</div><div class="material-citation"><button class="citation-button" data-cite="${m.id}|material">Скопировать цитирование материала</button></div>${m.format==='digital'?renderOverview(m,atlasUrl):kpis(m)}<div class="reader"><aside class="toc"><p class="eyebrow">СОДЕРЖАНИЕ</p>${(m.sections||[]).map(s=>`<button data-section="${e(s.id)}">${e(s.title)}</button>`).join('')}${m.id==='cod-2026'?a(atlasUrl,'Открыть аналитическую платформу ↗'):''}${a('#/assistant?material='+m.id+(back?'&return='+encodeURIComponent(back):'')+'&question='+encodeURIComponent('Источники '+m.title),'Спросить по материалу ↗')}<small>Источники и ограничения открыты всем читателям.</small></aside><article class="article">${!m.sections.length?`<div class="note"><strong>${m.type==='monitoring'?'Мониторинг по сохранённому выпуску':'Оригинальный доклад'}</strong><p>${m.type==='monitoring'?'Доступны данные России и Казахстана; Беларусь, Кыргызстан и Армения ожидают загрузки. Периоды отдельных показателей различаются.':'Полный текст доступен в PDF. Цифровую интерпретацию отсутствующих рядов мы не создаём.'}</p></div>`:''}${m.type==='monitoring'?monitoring(m):''}${m.sections.map(s=>`<section id="sec-${e(s.id)}"><p class="eyebrow">${e(typeName(m))}</p><h2>${e(s.title)}</h2>${prose(s.text)}${s.sourceHref?source(s.sourceHref,s.sourcePage?'Первоисточник · PDF, с. '+s.sourcePage:'Первоисточник ↗'):''}</section>`).join('')}${m.id==='cod-2026'?`<section class="note"><h3>Продолжить исследование территорий</h3><p>Сравните три прогнозных показателя с одной базой и проверьте исходную таблицу.</p>${a(atlasUrl,'Аналитическая платформа ↗','button dark')}</section>`:''}${m.datasets.map(table).join('')}<section><h2>Источники и границы</h2>${(m.sources||[]).map(s=>`<p>${e(s.text||s.title||s.name||'АТРЭ')}${s.url?source(s.url):''}</p>`).join('')}${(m.limitations||[]).map(x=>`<p class="caption">${e(typeof x==='string'?x:JSON.stringify(x))}</p>`).join('')}</section><section><h2>По этой теме</h2><div class="related-list">${materials.filter(x=>x.id!==m.id&&x.topics.some(t=>m.topics.includes(t))).slice(0,4).map(x=>a(href(x),e(x.title)+' ↗')).join('')}</div></section></article></div></div>`;const section=new URLSearchParams(location.hash.split('?')[1]).get('section');if(section)document.getElementById('sec-'+section)?.scrollIntoView()}
function monitoring(m){const slices=m.monitoring?.slices||[],slice=slices[Number(country)]||slices[0];return `<section><h2>География выпуска</h2><div class="note">Данные по 2 из 5 стран. Значения не обновляются в реальном времени; дата выпуска и период показателя могут различаться.</div><div class="country-tabs">${slices.map((s,i)=>`<button data-country="${i}" class="${Number(country)===i?'selected':''}" aria-pressed="${Number(country)===i}">${e(s.label)}${s.status==='pending'?'<small>Данные ожидаются</small>':''}</button>`).join('')}</div><div id="country-data"><h3>${e(slice.label)}</h3>${slice.status==='pending'?'<div class="empty">Данные ожидают загрузки. Отсутствие значений не означает нулевое значение показателя.</div>':`${slice.summary?`<p>${e(slice.summary)}</p>`:''}${kpis({keyMetrics:slice.keyFigures})}<div class="table-wrap"><table><thead><tr><th>Показатель</th><th>Значение</th><th>Период и охват</th><th>Источник</th></tr></thead><tbody>${(slice.indicators||[]).map(x=>`<tr><td>${e(x.name)}</td><td>${e(x.value||'Ожидается загрузка')}</td><td>${e(x.period)}<br><small>${e(x.scope)}</small></td><td>${e(x.source)}<details><summary>Происхождение</summary>${(x.provenance||[]).map(p=>`<p>${e(p.label)}: ${e(p.value)}</p>`).join('')}</details></td></tr>`).join('')}</tbody></table></div>${slice.id==='kz'?'<p class="caption">228,2% — индекс к декабрю 2020 года, а не прирост на 228,2%. Период показателя — август 2026 года.</p>':''}`}</div></section>`}
function atlas(params){if(otherAtlas(C,G,params,main))return;currentAtlasState=parseAtlasState(params,territories);metric=currentAtlasState.metric;view=currentAtlasState.view;selected=new Set(currentAtlasState.selected);const canonical=new URLSearchParams({metric:String(metric),view,regions:[...selected].join(','),compare:currentAtlasState.compared.join(',')});if(currentAtlasState.focus)canonical.set('focus',currentAtlasState.focus);for(const key of ['sector','topic','detail'])if(params.has(key))canonical.set(key,params.get(key));history.replaceState(null,'','#/atlas?'+canonical);main.innerHTML=`<div class="container atlas">${heading('АНАЛИТИЧЕСКАЯ ПЛАТФОРМА','Территория как<br>начало исследования.','ЦОД и энергетика · прогнозные изменения к 2031 году относительно базы 2025 года.')}<div class="atlas-controls">${layerPicker()}<label>Показатель<select id="metric">${metrics.map((m,i)=>`<option value="${i}" ${metric===i?'selected':''}>${m}</option>`).join('')}</select></label><div class="view-tabs atlas-view-switch" role="group" aria-label="Представление" data-selected="${view}" ${previousAtlasView?`data-previous="${previousAtlasView}"`: ''}>${[['map','Карта'],['rank','Рейтинг'],['table','Таблица']].map(([v,l])=>`<button data-view="${v}" aria-pressed="${v===view}">${l}</button>`).join('')}</div><div class="atlas-actions">${btn('CSV ↓','export')}${btn('Ссылка ↗','share','button secondary')}${btn('Сбросить','reset-atlas','text-button')}</div></div><div class="atlas-workspace"><aside class="atlas-side"><p class="eyebrow">ТЕРРИТОРИИ СРАВНЕНИЯ</p>${territories.map(r=>`<label class="region"><input type="checkbox" data-region="${r.id}" ${selected.has(r.id)?'checked':''}><span>${e(r.short)}</span><strong>${signed(r.values[metric])}</strong></label>`).join('')}<div class="note small"><strong>Как читать эти значения</strong><p>2025 — база прогноза, а не факт. Разность темпов разных показателей не даёт величину дефицита мощности.</p>${source(C.atlas.sourceHref,'Таблица 2 · PDF, с. 4 ↗')}</div>${a('#/study/cod-2026?return='+encodeURIComponent(location.hash.slice(1)),'Полный доклад ↗','text-link')}${a('#/assistant?material=cod-2026&return='+encodeURIComponent(location.hash.slice(1))+'&question='+encodeURIComponent('Сравни '+metrics[metric]+': '+currentAtlasState.compared.map(id=>territories.find(r=>r.id===id).short).join(' и ')),'Обсудить с помощником ↗','text-link')}</aside><div class="atlas-canvas"><div class="atlas-canvas-title"><div><p class="eyebrow">ПРОГНОЗ · 2025 → 2031</p><h2>${metrics[metric]}</h2></div><span class="tag">Изменение, %</span></div>${view==='map'?'<div id="atlas-map"></div><p class="map-disclaimer">Условные точки территорий сравнения. Не показывают расположение ЦОД или границы округов. Геометрия: Natural Earth.</p>':view==='rank'?bars([...territories].filter(r=>selected.has(r.id)).sort((a,b)=>b.values[metric]-a.values[metric])):atlasTable()}<div class="chart-footer"><span>Оценки АТРЭ · пять территорий исходного набора</span>${source(C.atlas.sourceHref,'Источник ↗')}</div></div>${renderComparison(C,currentAtlasState,location.hash.slice(1))}</div><section class="section compact"><div class="section-title"><h2>От сравнения — к основанию</h2>${a('#/geoanalytics?view=table&dataset=territories&columns='+['cons','peak','cap'][metric]+'&filter=','Открыть на аналитической платформе ↗')}${a('#/dataset/cod-2026','Паспорт набора ↗')}</div><div class="note">Для оценки конкретной площадки нужны абсолютные объёмы, режимы, перетоки, резервы и сетевые ограничения. Федеральные округа и объединённые энергосистемы имеют разные границы.</div></section></div>`;if(view==='map')drawMap('#atlas-map');document.querySelectorAll('[data-compare]').forEach(el=>el.addEventListener('change',()=>{const ids=new Set(currentAtlasState.compared);el.checked?ids.add(el.dataset.compare):ids.delete(el.dataset.compare);atlasNavigate({compare:[...ids].slice(0,3).join(',')})}));$('#atlas-layer').addEventListener('change',ev=>location.hash='/atlas?layer='+ev.target.value);$('#metric').addEventListener('change',()=>atlasNavigate({metric:$('#metric').value}));document.querySelectorAll('[data-region]').forEach(el=>el.addEventListener('change',()=>{el.checked?selected.add(el.dataset.region):selected.delete(el.dataset.region);atlasNavigate({regions:[...selected].join(',')})}))}
function atlasNavigate(change){const p=new URLSearchParams(location.hash.split('?')[1]);p.set('metric',String(metric));p.set('view',view);p.set('regions',[...selected].join(','));Object.entries(change).forEach(([k,v])=>p.set(k,String(v)));location.hash='/atlas?'+p}
function bars(rows){const max=Math.max(1,...rows.map(r=>Math.abs(r.values[metric])));return `<div class="bars">${rows.length?rows.map(r=>`<div class="bar-row"><span>${e(r.short)}</span><div class="bar-track"><div class="bar ${r.values[metric]<0?'negative':''}" style="width:${Math.abs(r.values[metric])/max*88}%"></div></div><strong>${signed(r.values[metric])}</strong></div>`).join(''):'<p class="empty">Выберите хотя бы одну территорию.</p>'}</div>`}

function atlasPage(params) {
  const allLayers = atlasLayers.map(([id,title]) => ({
    id,title,materialId:id==='cod'?'cod-2026':tableData.find(dataset=>dataset.id===id)?.materialId
  }));
  const scope = {sector:params.get('sector')};
  const layers = allLayers.filter(item=>matchesTaxonomy(C,item,scope));
  const selectedLayer = layers.find(item=>item.id===(params.get('layer')||'cod')) || layers[0];
  const controls = `<div class="taxonomy-controls">${taxonomyFields(C,params,allLayers)}</div>`;

  if (!selectedLayer) {
    main.innerHTML = `<div class="container atlas">${heading('АНАЛИТИЧЕСКАЯ ПЛАТФОРМА','Сравнение территорий')}${controls}<p class="empty">Нет слоёв по выбранной отрасли и направлению.</p></div>`;
  } else {
    if (selectedLayer.id!==(params.get('layer')||'cod')) {
      for (const key of [...params.keys()]) if (key!=='sector') params.delete(key);
      if (selectedLayer.id!=='cod') params.set('layer',selectedLayer.id);
      history.replaceState(null,'','#/atlas'+(params.size?'?'+params:''));
    }
    if (selectedLayer.id==='regional-budgets') renderRegionalBudgets(main,params,layerPicker);
    else atlas(params);
    const currentPicker = main.querySelector('#atlas-layer');
    const nextPicker = currentPicker.cloneNode(false);
    nextPicker.innerHTML = layers.map(item=>`<option value="${e(item.id)}"${item.id===selectedLayer.id?' selected':''}>${e(item.title)}</option>`).join('');
    currentPicker.replaceWith(nextPicker);
    nextPicker.onchange = () => {
      const next = new URLSearchParams({detail:'1'});
      if (params.has('sector')) next.set('sector',params.get('sector'));
      if (nextPicker.value!=='cod') next.set('layer',nextPicker.value);
      location.hash = '/atlas'+(next.size?'?'+next:'');
    };
    main.querySelector('.atlas-controls').insertAdjacentHTML('beforebegin',controls);
  }
  bindTaxonomy(main,'/atlas',new URLSearchParams(location.hash.split('?')[1]));
}
function atlasTable(){return `<div class="table-scroll"><table><thead><tr><th>Территория</th><th>${metrics[metric]}, %</th><th>Основание</th></tr></thead><tbody>${territories.filter(r=>selected.has(r.id)).map(r=>`<tr><td>${e(r.name)}</td><td><strong>${signed(r.values[metric])}</strong></td><td>${source(r.sourceHref,'PDF, с. 4 ↗')}</td></tr>`).join('')}</tbody></table></div>`}
function drawMap(target,hero=false){const el=$(target);if(!el||!window.d3)return;const d3=window.d3;const projection=d3.geoAzimuthalEquidistant().rotate([-95,-63]).scale(hero?345:380).translate([440,250]);const path=d3.geoPath(projection);const width=880,height=500;el.innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Карта территорий сравнения: ЦОД и энергетика"><defs><pattern id="dots${hero?'h':''}" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="currentColor" opacity=".13"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots${hero?'h':''})"/><path class="graticule" d="${path(d3.geoGraticule10())}"></path>${G.features.filter(f=>f.properties.code!=='ATA').map(f=>`<path class="country ${f.properties.code==='RUS'?'russia':''}" d="${path(f)||''}"></path>`).join('')}${territories.filter(r=>hero||selected.has(r.id)).map((r,i)=>{const p=projection(r.coordinates);return `<g class="map-point" tabindex="0" role="button" data-map-region="${r.id}" aria-label="${e(r.short)}: ${signed(r.values[metric])}"><circle class="halo" cx="${p[0]}" cy="${p[1]}" r="${hero?17:19}"/><circle cx="${p[0]}" cy="${p[1]}" r="${hero?6:8}"/><title>${e(r.name)}: ${signed(r.values[metric])}</title><text x="${p[0]+12}" y="${p[1]+(i===3?24:-12)}">${e(r.short)}</text>${!hero?`<text class="map-value" x="${p[0]+12}" y="${p[1]+(i===3?43:7)}">${signed(r.values[metric])}</text>`:''}</g>`}).join('')}</svg>`;el.querySelectorAll('[data-map-region]').forEach(g=>{const open=()=>{const r=territories.find(r=>r.id===g.dataset.mapRegion);if(!hero){atlasNavigate({focus:r.id});return}const dialog=$('#source-dialog');dialog.innerHTML=`<button class="dialog-close" data-action="close-dialog" aria-label="Закрыть">×</button><p class="eyebrow">ПРОГНОЗ · 2025 → 2031</p><h2>${e(r.name)}</h2><div class="profile-values">${metrics.map((m,i)=>`<div><span>${m}</span><strong>${signed(r.values[i])}</strong></div>`).join('')}</div><p>${e(r.note)}</p><p class="caption">Условная точка территории, не адрес ЦОД.</p>${source(r.sourceHref,'Источник · PDF, с. 4 ↗')}${a('#/geoanalytics?dataset=territories&regions='+r.id,'Сравнить на аналитической платформе ↗','button dark')}`;dialog.showModal()};g.addEventListener('click',open);g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();open()}})})}
function dataPage(id){const m=materials.find(m=>m.id===id);if(!m)return notFound();main.innerHTML=`<div class="container">${heading('ДАННЫЕ ИССЛЕДОВАНИЯ',e(m.shortTitle||m.title),'Проверяемые таблицы и их происхождение. Значения переносятся из исходного пакета АТРЭ.')}<div class="note"><strong>${e(m.title)}</strong><p>Источник: ${e(date(m.date))}. Версия публикационного пакета: 18 ноября 2026. Для каждого набора доступны исходные строки и ссылки на документы.</p>${a(href(m),'Открыть исследование ↗')}${id==='cod-2026'?a('#/geoanalytics?dataset=territories','Исследовать на аналитической платформе ↗'):''}</div>${m.datasets.map(table).join('')}${!m.datasets.length?'<div class="empty">Отдельный числовой набор для этого материала не опубликован. Доступен оригинальный PDF.</div>':''}</div>`}
const index=buildSearchIndex({...C,projects},news.items);
const searchableDatasets=geoDatasetSearchEntries(C);
const siteSearchIndex=[...index,...searchableDatasets];
function resultHref(m){return m.type==='dataset'?m.href:m.type==='news'?'#/news/'+encodeURIComponent(m.id):m.type==='project'?projectHref(m.id):m.page?m.sourceHref:m.sectionId?'#/study/'+m.materialId+'?section='+m.sectionId:href(m)}
function snippet(m,q){const text=m.body?[m.summary,...m.body].join(' '):m.summary||'',i=norm(text).indexOf(norm(q));return (i>80?'…':'')+text.slice(Math.max(0,i-75),Math.max(0,i-75)+310)+(text.length>310?'…':'')}
function searchPage(params) {
  const types=[['all','Все материалы'],['report','Доклады и PDF'],['monitoring','Мониторинги'],
    ['project','Проекты'],['news','Новости'],['dataset','Наборы данных']];
  main.innerHTML=`<div class="container search-page">
    ${heading('УМНЫЙ ПОИСК','Найдите факт.<br>Проверьте основание.','Новости, публикации, страницы PDF, проекты и наборы аналитической платформы. Поиск учитывает формы слов, сокращения и числовые значения.')}
    <form id="search-form" class="large-search">${icon}<input id="query" value="${e(params.get('q'))}" aria-label="Поиск по материалам" placeholder="Например, 316,5 или бюджеты регионов">${voiceButton('search','Голосовой поиск')}<button class="button dark">Найти ↗</button></form>
    <div class="filterbar"><select id="search-type" aria-label="Тип материала">${types.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select>
      <span>${materials.length} материалов · ${C.pdfPages.length} страниц PDF · ${searchableDatasets.length} наборов данных</span></div>
    <div id="search-results"></div></div>`;
  const query=$('#query'), filter=$('#search-type'), results=$('#search-results');
  filter.value=types.some(([id])=>id===params.get('type')) ? params.get('type') : 'all';
  function update() {
    const value=query.value.trim();
    const rows=search(siteSearchIndex,value,filter.value);
    results.innerHTML=value?`<p class="result-count">${rows.length?'Результатов: '+rows.length:'Совпадений не найдено'}</p>
      ${rows.map(m=>{
        const label=m.type==='dataset'?'НАБОР ДАННЫХ · АНАЛИТИЧЕСКАЯ ПЛАТФОРМА':m.page?'PDF · СТРАНИЦА '+m.page:m.type==='project'?'ПРОЕКТ':m.type==='news'?'НОВОСТЬ':typeName(m);
        return `<article class="search-result"><p class="eyebrow">${label} ${m.ocr?'· СОДЕРЖИТ OCR':''}</p>
          <h3>${a(resultHref(m),e(m.title+(m.page?' · с. '+m.page:'')))}</h3><p>${highlight(snippet(m,value),value)}</p>
          <small>${e(m.reason)} ${m.page?'· Проверяйте распознанные числа по оригиналу.':''}</small></article>`;
      }).join('')}${!rows.length?'<div class="empty">Попробуйте более короткую формулировку или снимите фильтр.</div>':''}`:
      `<div class="suggested"><p class="eyebrow">ПОПРОБУЙТЕ</p>${['316,5','ЦОД','Фитнес','Преемственность бизнеса','Лотус','Бюджеты регионов'].map(q=>btn(e(q),'search:'+encodeURIComponent(q),'chip')).join('')}</div>`;
  }
  function searchHash() {
    const state=new URLSearchParams({q:query.value});
    if (filter.value!=='all') state.set('type',filter.value);
    return '#/search?'+state;
  }
  query.addEventListener('input',update);
  filter.addEventListener('change',()=>{
    history.replaceState(null,'',searchHash());
    update();
  });
  $('#search-form').addEventListener('submit',event=>{
    event.preventDefault();
    location.hash=searchHash();
  });
  update();
}
function highlight(text,q){let s=e(text);if(q.trim().length>1){const pattern=e(q).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[,\.]/g,'[,.]');try{s=s.replace(new RegExp(pattern,'gi'),'<mark>$&</mark>')}catch{}}return s}
let teamQuestion = '';
function askAtre(params, legacyRequest, signal) {
  const team = legacyRequest || params.get('mode')==='team';
  const context = new URLSearchParams(params);
  context.delete('mode');
  context.delete('question');
  const address = values => '#/assistant'+(values.size?'?'+values:'');
  const teamParams = new URLSearchParams(context);
  teamParams.set('mode','team');
  if (legacyRequest) history.replaceState(null,'',address(teamParams));
  document.title = 'Спросить АТРЭ · АТРЭ';
  if (team) {
    consultingRequestPage(main,params,teamQuestion||params.get('question')||'');
    teamQuestion = '';
  } else assistant(params);
  main.firstElementChild.classList.add('ask-page');
  main.querySelector('.page-heading').insertAdjacentHTML('afterend',`<nav class="ask-modes" aria-label="Способ обращения">
    <span class="ask-mode"><a href="${e(address(context))}" aria-describedby="ask-data-tip"${team?'':' aria-current="page"'}>Помощник по данным</a>
      <span class="ask-mode-tip" id="ask-data-tip" role="tooltip">Поиск по материалам АТРЭ, сравнение показателей и ответы со ссылками на источники.</span></span>
    <span class="ask-mode"><a href="${e(address(teamParams))}" aria-describedby="ask-team-tip"${team?' aria-current="page"':''}>Написать команде</a>
      <span class="ask-mode-tip" id="ask-team-tip" role="tooltip">Форма для вопроса команде, заказа исследования или консультационной работы.</span></span>
  </nav>`);
  if (team) return;
  main.querySelector('.assistant-side').insertAdjacentHTML('beforeend','<button type="button" class="button secondary" data-forward-to-team>Продолжить с командой</button>');
  main.querySelector('[data-forward-to-team]').onclick = () => {
    const question = $('#assistant-question').value.trim() || chat.filter(message=>message.role==='user').at(-1)?.text;
    const chosen = params.get('dataset')==='regional-budgets' ? 'Доходы бюджетов субъектов РФ' :
      params.has('dataset') ? sliceState(C,params).d.title : materials.find(item=>item.id===assistantMaterial)?.title;
    const sourceRoute = params.has('dataset') ? '#/geoanalytics?'+context : '#/study/'+assistantMaterial;
    const reference = chosen ? 'Источник: '+chosen+' ('+new URL(sourceRoute,location.href).href+')' : '';
    teamQuestion = [question,reference].filter(Boolean).join('\n\n');
    location.hash = address(teamParams);
  };
  const page = main.querySelector('.container');
  desktopLayout(page,signal,({move,insert})=>{
    const chatPanel = $('.chat');
    const form = $('#assistant-form');
    const settings = insert(chatPanel,'<details class="assistant-settings"><summary>Настроить запрос</summary></details>',$('#messages'));
    move($('.assistant-context'),settings);
    move($('.assistant-side'),settings);
    move(form,chatPanel,settings);
    const datasetContext = $('.assistant-dataset-context');
    const material = materials.find(item=>item.id===assistantMaterial);
    if (datasetContext) move(datasetContext,chatPanel,form);
    else if (material) {
      const source = insert(chatPanel,'<p class="assistant-active-source"></p>',form);
      source.textContent = 'Источник · '+(material.shortTitle || material.title);
    }
    const examples = insert(chatPanel,'<div class="assistant-examples" role="group" aria-label="Примеры вопросов"></div>',settings);
    const questions = params.get('dataset')==='regional-budgets' ?
      ['Сколько поступило по НДФЛ в Москве за 2025 год?','Покажи динамику НДФЛ в Москве с 2023 по 2025 год.','Где больше всего поступлений?'] :
      datasetContext ? ['Обзор выбранного набора данных','Каков минимум в этом срезе?','Каков максимум в этом срезе?'] :
      material ? ['Какие источники использованы?','Какие показатели есть в материале?','Каковы ограничения данных?'] :
      ['Можно ли вычислить дефицит мощности ЦОД?',...(localBudgetMetadata()?['Сколько поступило по НДФЛ в Москве за 2025 год?']:[]),'Что известно об оценках фитнес-рынка?'];
    for (const question of questions) {
      const button = insert(examples,'<button type="button" class="chip"></button>');
      button.textContent = question;
      button.onclick = () => {
        const field = $('#assistant-question');
        field.value = question;
        field.focus();
      };
    }
  });
}
function assistant(params){const next=materials.some(m=>m.id===params.get('material'))?params.get('material'):'';const scope=new URLSearchParams(params);for(const field of ['question','budget-question','return'])scope.delete(field);scope.sort();if(scope.toString()!==assistantScope)chat=[];assistantScope=scope.toString();assistantMaterial=next;returnAtlas=safeReturn(params.get('return'));main.innerHTML=`<div class="container">${heading('','Спросить АТРЭ','Сравнения, расчёты и фрагменты источников из опубликованных материалов.')}<div class="assistant-context"><label for="assistant-scope">Искать в материале</label><select id="assistant-scope"><option value="">Весь опубликованный корпус</option>${materials.map(m=>`<option value="${m.id}" ${assistantMaterial===m.id?'selected':''}>${e(m.shortTitle||m.title)}</option>`).join('')}</select>${returnAtlas?a('#'+returnAtlas,'← К выбранному сравнению','back-context'):''}</div><div class="assistant-workspace"><aside class="assistant-side"><p class="eyebrow">РЕДАКТОР ЗАПРОСА</p><label for="query-template">Шаблон<select id="query-template"><option value="">Свободная форма</option><option value="Найди [показатель] за [период]. Покажи источник.">Найти показатель</option><option value="Сравни [объекты] по [показателю] за [период].">Сравнить объекты</option><option value="Покажи определение [показателя] и его ограничения.">Уточнить определение</option><option value="Сделай краткий обзор выбранного набора данных.">Обзор выбранного набора</option></select></label><p class="caption">Шаблон вставляется в поле. Замените текст в квадратных скобках и отредактируйте запрос перед отправкой.</p><div class="note small"><strong>Работа по подтверждённому корпусу</strong><p>Без внешней языковой модели. Помощник ищет фрагменты, сравнивает поддерживаемые показатели и показывает основание. Произвольные сведения не генерирует.</p></div>${a('#/sources','О корпусе и ограничениях ↗')}</aside><div class="chat"><div id="messages">${chat.length?chat.map(renderMessage).join(''):'<div class="chat-welcome"><span>✳</span><h2>От вопроса — к числу<br>и его источнику.</h2><p>Выберите шаблон слева или напишите свой вопрос. Если материала недостаточно, я укажу границы ответа.</p></div>'}</div><form id="assistant-form"><textarea id="assistant-question" aria-label="Ваш вопрос" placeholder="Напишите вопрос или отредактируйте шаблон" rows="3"></textarea>${voiceButton('assistant','Задать вопрос голосом')}<button class="button dark" aria-label="Отправить вопрос">↗</button></form><small class="chat-caption">Ответы опираются на сохранённые публикации. Проверяйте период и ограничения.</small></div></div></div>`;$('#query-template').addEventListener('change',ev=>{$('#assistant-question').value=ev.target.value;$('#assistant-question').focus()});if(params.get('dataset')==='regional-budgets' && localBudgetMetadata()){
  $('.assistant-context').insertAdjacentHTML('beforeend',`<div class="assistant-dataset-context"><strong>Доходы бюджетов субъектов РФ</strong><p><a href="#/geoanalytics?${e(params)}">Открыть набор ↗</a> · <a href="#/assistant">Весь корпус ↗</a></p></div>`);
}else if(params.has('dataset')){const ds=sliceState(C,params);$('.assistant-context').insertAdjacentHTML('beforeend','<div class="assistant-dataset-context"><strong>Выбранный набор: '+e(ds.d.title)+'</strong><p>Помощник может описать минимум и максимум выбранных показателей. Фильтр строк сохранён.</p><a href="#/geoanalytics?view=table&'+e(params.toString())+'">← На аналитическую платформу</a></div>');}$('#assistant-scope').addEventListener('change',()=>{const p=new URLSearchParams(location.hash.split('?')[1]);p.delete('question');p.delete('dataset');p.delete('columns');p.delete('filter');p.delete('beside');if($('#assistant-scope').value)p.set('material',$('#assistant-scope').value);if(returnAtlas)p.set('return',returnAtlas);location.hash='/assistant?'+p});$('#assistant-form').addEventListener('submit',ev=>{ev.preventDefault();answer($('#assistant-question').value)});bindChatAnswers();const q=params.get('question')||params.get('budget-question');if(q){const p=new URLSearchParams(params);p.delete('question');p.delete('budget-question');history.replaceState(null,'','#/assistant?'+p);answer(q)}}
function renderMessage(m){return `<div class="message ${m.role}">${m.role==='user'?`<p>${e(m.text)}</p>`:m.html}</div>`}
function bindChatAnswers() {
  Array.from($('#messages').children).forEach((element,index)=>chat[index]?.bind?.(element));
}
function appendAnswer(q,html,bind) {
  const messages = $('#messages');
  messages.querySelector('.chat-welcome')?.remove();
  const added = [{role:'user',text:q},{role:'assistant',html,bind}];
  chat.push(...added);
  messages.insertAdjacentHTML('beforeend',added.map(renderMessage).join(''));
  bind?.(messages.lastElementChild);
  $('#assistant-question').value='';
  $('#messages').lastElementChild?.scrollIntoView({block:'nearest',behavior:'smooth'});
}
async function answer(q) {
  if (!q.trim() || $('#assistant-form').querySelector('[type=submit],button[aria-label="Отправить вопрос"]').disabled) return;
  await answerRules(q);
}

async function answerRules(q){
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const dataset = params.get('dataset');
  const {calculation,documents} = localBudgetDocumentSearch() ? splitBudgetQuestion(q,dataset==='regional-budgets') : {calculation:q};
  const scope = calculation && assistantRoute(calculation,{dataset,material:assistantMaterial,budgetAvailable:Boolean(localBudgetMetadata())});
  if (documents && scope!=='budget') {
    const form = $('#assistant-form');
    const submit = form.querySelector('button[aria-label="Отправить вопрос"]');
    submit.disabled = true;
    try {
      const html = await budgetDocumentMarkup(documents,desktopSession.signal);
      if (form.isConnected) appendAnswer(q,html);
    } finally { submit.disabled = false; }
    return;
  }
  if(scope==='budget'){
    if(dataset!=='regional-budgets') for(const field of ['period','columns','filter','budget-category','budget-level','budget-base']) params.delete(field);
    const form = $('#assistant-form');
    const submit = form.querySelector('button[aria-label="Отправить вопрос"]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const [{income},engine] = await Promise.all([loadBudgetPlatformData(),import('./budget-platform-runtime.mjs')]);
      const [result, excerpts] = await Promise.all([engine.answerPackedBudget(income,calculation,params),
        documents ? budgetDocumentMarkup(documents,desktopSession.signal) : '']);
      if (!form.isConnected) return;
      params.set('dataset','regional-budgets');
      params.delete('budget-question');
      const sources = result.sources.map(value=>`<li>${e(value)}</li>`).join('');
      appendAnswer(q,`<div class="chat-budget-answer"><p class="caption">Rules · расчёт по доходам бюджета</p>${engine.budgetAnswerMarkup(result)}
        <h4>Источники</h4><ul>${sources}</ul><a class="source" href="#/geoanalytics?${e(params)}">Доходы бюджетов субъектов РФ ↗</a></div>${excerpts}`,
        root=>engine.bindBudgetAnswerTables(root,result));
    } catch {
      if (form.isConnected) appendAnswer(q,'<p>Бюджетные данные сейчас недоступны. Попробуйте ещё раз.</p>');
    } finally { submit.disabled=false; }
    return;
  }
  const query = norm(q);
  const energyAllowed = scope==='energy' || (!assistantMaterial && !dataset) || assistantMaterial==='cod-2026';
  const energyQuestion = /цод|энерг|мощност|нагрузк|электропотреблен|потреблен.*электр/.test(query);
  const metric = /мощност/.test(query)?2:/нагруз/.test(query)?1:0;
  const named = territories.filter(region=>({
    moscow:/москв/,siberia:/сибир/,fareast:/дальневост|дальн вост/,
    volga:/приволж|пфо/,northwest:/северо запад|сзфо/
  }[region.id]).test(query));
  const atlasSource = source(C.atlas.sourceHref,'Доклад о ЦОД · таблица 2, PDF, с. 4 ↗');
  let html;
  if(scope==='dataset'){
    html=datasetInsight(C,params,query);
  } else if(energyAllowed && /дефицит/.test(query) && (energyQuestion || assistantMaterial==='cod-2026')){
    html='<h3>По темпам роста дефицит мощности не вычисляется.</h3><p>Для оценки нужны абсолютные объёмы, сетевые ограничения, режимы и перетоки.</p>'+atlasSource;
  } else if(energyAllowed && named.length>=2 && (energyQuestion || /сравн/.test(query) || assistantMaterial==='cod-2026')){
    const rows=named.slice(0,3).sort((a,b)=>b.values[metric]-a.values[metric]);
    const gap=rows[0].values[metric]-rows.at(-1).values[metric];
    const conclusion=gap===0?'Темпы роста у выбранных территорий совпадают.':
      'Наибольший прогнозный темп — '+rows[0].short+' ('+signed(rows[0].values[metric])+'). Размах — '+fmt(gap)+' п. п.';
    const graph=answerChart({kind:'bars',title:metrics[metric]+' · изменение, %',points:rows.map(r=>({
      label:r.short,value:r.values[metric],text:signed(r.values[metric])
    }))});
    html='<h3>'+e(conclusion)+'</h3>'+graph+
      '<div class="table-scroll"><table><caption>'+e(metrics[metric])+'</caption><thead><tr><th scope="col">Территория</th><th scope="col">Прогнозное изменение, %</th></tr></thead><tbody>'+
      rows.map(r=>'<tr><th scope="row">'+e(r.short)+'</th><td>'+e(signed(r.values[metric]))+'</td></tr>').join('')+
      '</tbody></table></div><p class="caption">Прогноз к 2031 году относительно прогнозной базы 2025 года. Разность темпов не измеряет дефицит мощности.</p>'+
      atlasSource+aLinkAtlas(metric,rows.map(r=>r.id));
  } else if(energyAllowed && energyQuestion && /где|наибольш|выше|максимальн/.test(query)){
    const row=territories.toSorted((a,b)=>b.values[metric]-a.values[metric])[0];
    html='<h3>'+e(row.name)+' — '+e(signed(row.values[metric]))+'</h3><p>'+e(metrics[metric])+
      ' к 2031 году относительно прогнозной базы 2025 года. Сравнение охватывает пять территорий доклада.</p>'+
      atlasSource+aLinkAtlas(metric,territories.map(r=>r.id));
  } else {
    const material = scope==='material'?assistantMaterial:'';
    const found=search(index.filter(x=>!material||(x.materialId||x.id)===material),q)
      .filter(x=>x.type!=='project').slice(0,3);
    const excerpt=m=>'<blockquote>'+e(snippet(m,q))+'<br>'+a(resultHref(m),e(m.title)+(m.page?' · PDF, с. '+m.page:'')+' ↗')+'</blockquote>';
    html=found.length?'<h3>Наиболее близкий фрагмент источника</h3>'+excerpt(found[0])+
      (found.length>1?'<details><summary>Другие найденные фрагменты</summary>'+found.slice(1).map(excerpt).join('')+'</details>':''):
      '<h3>В доступных материалах недостаточно сведений.</h3><p>Уточните тему, показатель или период.</p>'+
      a('#/search?q='+encodeURIComponent(q),'Искать в материалах ↗');
  }
  appendAnswer(q,html);
}
function aLinkAtlas(met,ids){return a('#/geoanalytics?dataset=territories&columns='+['cons','peak','cap'][met]+'&regions='+ids.join(',')+'&compare='+ids.slice(0,3).join(',')+'&view=rank','Открыть это сравнение ↗','button secondary')}
function employee(){main.innerHTML=`<div class="container employee-page">${heading('СОТРУДНИКАМ','Ваш рабочий контекст.','Демонстрационный кабинет · без авторизации. Здесь нет закрытых документов и персональных записей.')}<div class="service-grid">${[['01','Внутренний портал АТРЭ','Рабочая среда агентства','https://portal.agencytde.ru/'],['02','Платформа АТРЭ','Библиотека первоисточников — оригиналы документов. Реестр источников — база источников данных. Методики и расчёты — методы, модели и результаты аналитических расчётов.','https://etda-ap.ru/login'],['03','АТРЭ ГЕОЭКОНОМИКА','Геоэкономическая аналитика','https://olgamanusadzhian.github.io/atre-geoeconomics/']].map(([n,title,desc,url])=>`<article class="service-card"><span>${n}</span><h2>${title}</h2><p>${desc}</p>${a(url,'Открыть систему ↗','button dark')}<small>Вход в системе выполняется отдельно.</small></article>`).join('')}</div><section class="section compact"><div class="section-title"><div><p class="eyebrow">ЛИЧНАЯ ПОДБОРКА В ЭТОМ БРАУЗЕРЕ</p><h2>Вернуться к важному</h2></div>${btn('Экспортировать подборку ↓','export-collection','button secondary')}</div>${saved().length?`<div class="related-list">${saved().map(s=>`<div>${a(s.href,e(s.title)+' ↗')}${btn('Убрать','remove:'+s.id,'text-button')}</div>`).join('')}</div>`:'<div class="empty">Пока пусто. Сохраняйте исследования и срезы атласа — они появятся здесь. Подборка хранится только в этом браузере.</div>'}</section><div class="note"><strong>Что можно добавить на следующем этапе</strong><p>Авторизацию сотрудников, защищённые заметки, подборки для встреч и редакционное согласование. В этой демонстрации эти возможности не имитируются.</p></div></div>`}
function sources(){main.innerHTML=`<div class="container">${heading('ПРОИСХОЖДЕНИЕ И ОГРАНИЧЕНИЯ','Проверяемость —<br>часть интерфейса.','Используются опубликованные материалы АТРЭ и сохранённые проекции данных.')}<div class="source-grid"><section><h2>Что входит в корпус</h2><p>${materials.length} материалов: 12 докладов и один мониторинг. ${C.pdfPages.length} страниц PDF, 19 исходных таблиц. Два доклада имеют цифровое представление.</p><p>Поиск использует формы слов, точные числа и подготовленные сокращения. Помощник не подключён к внешней модели и не генерирует факты вне корпуса.</p><h2>Факт, прогноз и сценарий</h2><p>Энергетические значения атласа — прогнозные изменения 2025–2031. Спортивный калькулятор — условный сценарий выручки. Мониторинг — сохранённый выпуск; разные показатели могут иметь разные периоды.</p><h2>Публичный режим</h2><p>Кабинет открыт для демонстрации. Избранное сохраняется в вашем браузере; закрытые данные и реальные учётные записи отсутствуют.</p></section><section><h2>Материалы и первоисточники</h2><div class="related-list">${materials.map(m=>`<div>${a(href(m),e(m.title))}${m.pdfHref?source(m.pdfHref,'Оригинальный PDF ↗'):''}</div>`).join('')}</div>${a('/data/provenance.json','Реестр происхождения файлов ↓','button secondary')}</section></div></div>`}
function newsPage(parts) {
  if (parts.length === 1) {
    main.innerHTML = renderNews(news);
    return;
  }
  const item = parts.length === 2 && news.items.find(article => article.id === parts[1]);
  if (!item) return notFound();
  document.title = item.title + ' · АТРЭ';
  main.innerHTML = renderNewsArticle(item);
}
function notFound(){main.innerHTML=`<div class="container">${heading('СТРАНИЦА НЕ НАЙДЕНА','Продолжим исследование?','Выберите материал в каталоге или воспользуйтесь поиском.')}${a('#/search','Открыть поиск','button dark')}</div>`}
let lastSection;
let desktopSession;
// Preserve the consulting reading position on history traversal without changing other routes.
const consultingScrollPositions = new Map();
let consultingRenderedHash = location.hash;
let consultingHistoryTraversal = false;
window.addEventListener('popstate',()=>{ consultingHistoryTraversal = true; });
document.addEventListener('click',event=>{
  const target = event.target.closest('a[href^="#/"]');
  if (target && consultingRenderedHash.startsWith('#/topics')) consultingScrollPositions.set(consultingRenderedHash,window.scrollY);
},true);
function route() {
  desktopSession?.abort();
  desktopSession = new AbortController();
  stopHero();
  stopPageCarousels();
  stopPageCarousels=()=>{};
  const raw=location.hash.slice(1)||(location.pathname.startsWith('/employee')?'/employee':'/');
  const [path,query]=raw.split('?');
  let params=new URLSearchParams(query);
  const parts=path.split('/').filter(Boolean);
  if (path==='/geoanalytics-preview') {
    location.replace('#'+(safeReturn(params.get('return')) || geoRoute));
    return;
  }
  if (path==='/projects') {
    const id=params.get('open');
    params.delete('open');
    const project=projects.find(item=>item.id===id);
    const target=project?projectHref(project.id):'#/about/projects'+(params.size?'?'+params:'');
    history.replaceState(null,'',target);
    parts.splice(0,parts.length,'about','projects',...(project?[project.id]:[]));
  }

  if (localBudgetMetadata() && path==='/atlas' && params.get('layer')==='regional-budgets' && params.get('detail')==='1') {
    const budgetParams=new URLSearchParams({dataset:'regional-budgets'});
    if (params.has('period')) budgetParams.set('period',params.get('period'));
    if (params.has('budgetRegion')) budgetParams.set('filter',params.get('budgetRegion'));
    location.replace('#'+geoRoute+'?'+budgetParams);
    return;
  }
  const detail=path==='/atlas' && params.get('detail')==='1';
  const workspace=path===geoRoute || (['/atlas','/constructor'].includes(path)&&!detail);
  if (workspace && path!==geoRoute) {
    params=workspaceParams(path,params);
    history.replaceState(null,'','#'+geoRoute+(params.size?'?'+params:''));
  }
  const section=workspace?'geoanalytics':parts[0];
  const focusId=workspace && main.contains(document.activeElement) ? document.activeElement.id : '';
  $('#source-dialog').close();
  shell(detail?'geoanalytics':section||'home');
  if (!(workspace&&lastSection===section) && !(detail&&previousAtlasView)) window.scrollTo(0,0);
  lastSection=section;
  const titles={studies:'Исследования',atlas:'Аналитическая платформа',geoanalytics:'Аналитическая платформа',client:'Клиентам',
    assistant:'Помощник',employee:'Сотрудникам',search:'Поиск',projects:'Проекты',topics:'Консалтинг',
    news:'Новости',about:'Об АТРЭ',media:'Для СМИ',request:'Обращение в АТРЭ'};
  const aboutTitles={team:'Команда',projects:'Проектный опыт',partners:'Клиенты и партнёры'};
  const title=section==='about' ? aboutTitles[parts[1]]||titles.about : titles[section];
  document.title=(section?(title||'Исследование')+' · ':'')+'АТРЭ';
  switch (section) {
    case undefined:home(params);break;
    case 'studies':studyList(params);break;
    case 'news':newsPage(parts);break;
    case 'media':mediaPage(main);break;
    case 'about': {
      if (parts[1]==='team'&&!parts[2]) {
        teamPage(main,expertise);
        const person = params.get('person');
        if (person) main.querySelector(`[data-team-profile="${CSS.escape(person)}"]`)?.click();
      }
      else if (parts[1]==='partners'&&!parts[2]) partnersPage(main,expertise);
      else if (parts[1]==='projects') {
        const project=projects.find(item=>item.id===parts[2]);
        if (project&&!parts[3]) projectPage(main,C,expertise,project);
        else if (!parts[2]) projectsPage(main,C,expertise,projects,params);
        else notFound();
      } else if (!parts[1]) aboutPage(main,expertise,projects);
      else notFound();
      break;
    }
    case 'study':study(parts[1]);break;
    case 'geoanalytics':geoanalyticsPage(C,G,params,main,focusId,desktopSession.signal);break;
    case 'atlas': {
      atlasPage(params);
      const overview=workspaceParams('/atlas',params);
      overview.delete('detail');
      main.querySelector('.page-heading')?.insertAdjacentHTML('beforebegin',a('#'+geoRoute+'?'+overview,'← Аналитическая платформа','breadcrumb geo-overview-back'));
      if (previousAtlasView) $('.atlas-view-switch [aria-pressed="true"]')?.focus({preventScroll:true});
      previousAtlasView='';
      break;
    }
    case 'client':renderClientEditorial(main);break;
    case 'request':
    case 'assistant':askAtre(params,section==='request',desktopSession.signal);break;
    case 'dataset':dataPage(parts[1]);break;
    case 'search':searchPage(params);break;
    case 'topics':
      if (!parts[1]) directionsPage(main,C,expertise,projects,params.get('view'));
      else if (parts[3]||!expertisePage(main,C,expertise,projects,parts[1],parts[2],cards)) notFound();
      break;
    case 'topic':
      location.replace('#/topics');
      break;
    case 'employee': {
      if (parts[1]==='import') {
        if (!budgetImportAvailable()) { notFound(); break; }
        main.innerHTML = '<div class="container employee-page geoanalytics"><header class="page-heading"><div><a class="breadcrumb" href="#/employee">← Сотрудникам</a><h1>Импорт набора данных</h1><p class="lead">Добавьте периоды к бюджетному набору на этом компьютере.</p></div></header><section class="geo-panel"></section></div>';
        mountBudgetIncome(main.querySelector('.geo-panel'),params,0,true);
      } else {
        employee();
        if (budgetImportAvailable()) main.querySelector('.service-grid').insertAdjacentHTML('afterend',
          '<a class="button staff-import" href="#/employee/import">Импорт набора данных ↗</a>');
      }
      break;
    }
    case 'sources':sources();break;
    default:notFound();
  }
  const currentConsultingHash=location.hash;
  if (consultingHistoryTraversal && currentConsultingHash.startsWith('#/topics') && consultingScrollPositions.has(currentConsultingHash)) {
    const y=consultingScrollPositions.get(currentConsultingHash);
    requestAnimationFrame(()=>window.scrollTo(0,y));
  }
  consultingRenderedHash=currentConsultingHash;
  consultingHistoryTraversal=false;
}
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),2500)}
function download(name,data,type='text/csv;charset=utf-8'){const blob=new Blob([data],{type}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
document.addEventListener('click',async ev=>{const el=ev.target.closest('[data-action],[data-view],[data-section],[data-sort],[data-country]');if(!el)return;if(el.dataset.view){if(el.dataset.view!==view){previousAtlasView=view;atlasNavigate({view:el.dataset.view});}return}if(el.dataset.section){(document.getElementById('sec-'+el.dataset.section)||document.getElementById(el.dataset.section))?.scrollIntoView({behavior:'smooth'});return}if(el.dataset.country){country=el.dataset.country;const id=location.hash.split('/')[2]?.split('?')[0];study(id);$('#country-data')?.scrollIntoView({block:'center'});return}if(el.dataset.sort){const [mid,did,key]=el.dataset.sort.split('|');const d=materials.find(x=>x.id===mid)?.datasets.find(x=>x.id===did);if(!d)return;const order=datasetOrder[el.dataset.sort]===1?-1:1;datasetOrder[el.dataset.sort]=order;d.rows.sort((a,b)=>typeof a[key]==='number'?(a[key]-b[key])*order:String(a[key]??'').localeCompare(String(b[key]??''),'ru')*order);const old=el.closest('.dataset');old.outerHTML=table(d);return}const action=el.dataset.action||'';if(action.startsWith('save:')){const id=action.slice(5),m=materials.find(m=>m.id===id),s=saved();if(s.some(x=>x.id===id))localStorage.setItem('atre-saved',JSON.stringify(s.filter(x=>x.id!==id)));else if(m){s.push({id,title:m.title,href:href(m)});localStorage.setItem('atre-saved',JSON.stringify(s))}toast('Подборка обновлена в этом браузере');el.textContent=saved().some(x=>x.id===id)?'✓ Сохранено':'＋ Сохранить'}else if(action.startsWith('remove:')){localStorage.setItem('atre-saved',JSON.stringify(saved().filter(x=>x.id!==action.slice(7))));employee()}else if(action.startsWith('ask:'))answer(decodeURIComponent(action.slice(4)));else if(action.startsWith('search:'))location.hash='/search?q='+action.slice(7);else if(action==='close-dialog')$('#source-dialog').close();else if(action==='export')download('atre-cod-2031.csv',csvRows(territories.filter(r=>selected.has(r.id)),metric));else if(action==='share'){const url=location.href;try{await navigator.clipboard.writeText(url);toast('Ссылка на выбранный срез скопирована')}catch{prompt('Ссылка на выбранный срез',url)}const s=saved(),id='slice-'+location.hash;if(!s.some(x=>x.id===id)){s.push({id,title:metrics[metric]+' · '+selected.size+' территорий',href:location.hash});localStorage.setItem('atre-saved',JSON.stringify(s))}}else if(action==='reset-atlas')location.hash='/atlas?detail=1&metric=0&view=map';else if(action==='export-collection'){const s=saved();download('atre-collection.html','<!doctype html><html lang="ru"><meta charset="utf-8"><title>Подборка АТРЭ</title><h1>Подборка публичных материалов АТРЭ</h1><p>Собрано '+new Date().toLocaleDateString('ru-RU')+'</p>'+s.map(x=>'<p><a href="'+e(new URL(x.href,location.href).href)+'">'+e(x.title)+'</a></p>').join(''),'text/html;charset=utf-8')}});

document.addEventListener('click',async ev=>{
 const cite=ev.target.closest('[data-cite]');
 if(cite){let text;if(cite.dataset.cite==='atlas'){const rows=currentAtlasState.compared.map(id=>territories.find(r=>r.id===id));text=citationText(materials.find(m=>m.id==='cod-2026'),{label:'Территориальное сравнение',value:rows.map(r=>r.short+': '+metrics.map((m,i)=>m+' '+signed(r.values[i])).join('; ')).join(' / '),period:'Прогноз 2025–2031',sourcePage:4,sourceHref:C.atlas.sourceHref},location.href)+' Срез: '+location.href;}else{const [id,i]=cite.dataset.cite.split('|');const m=materials.find(m=>m.id===id);text=citationText(m,i==='material'?{period:date(m.date),sourceHref:m.pdfHref||location.href}:m.keyMetrics[Number(i)],location.href);}try{await navigator.clipboard.writeText(text);toast('Цитирование скопировано')}catch{const d=$('#source-dialog');d.innerHTML='<h2>Цитирование</h2><p>Скопируйте текст из поля.</p><textarea class="citation-text" readonly aria-label="Текст цитирования">'+e(text)+'</textarea><button data-action="close-dialog" class="button dark">Закрыть</button>';d.showModal();d.querySelector('textarea').select();}return}
 if(ev.target.closest('[data-action="export-comparison"]'))download('atre-comparison-2031.csv',allMetricsCsv(currentAtlasState.compared.map(id=>territories.find(r=>r.id===id))));
});
document.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key==='k'){ev.preventDefault();location.hash='/search'}});window.addEventListener('hashchange',route);route();

document.addEventListener('click',ev=>{const b=ev.target.closest('.flip-toggle');if(!b)return;const card=b.closest('.flip-card');const open=card.classList.toggle('flipped');b.setAttribute('aria-expanded',String(open));b.textContent=open?'Вернуться к описанию ↻':'Цифры доклада ↻';});
