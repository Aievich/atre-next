import {esc as e} from './lib.mjs';

const focusModes = {
  consulting: {label:'Консалтинг', order:['services','projects','research','data']},
  balanced: {label:'Баланс', order:['research','services','data','projects']},
  analytics: {label:'Аналитика и данные', order:['data','research','services','projects']}
};

export function renderAdaptiveHome(corpus) {
  const rows = corpus.atlas.territories.map(item => `<div class="adaptive-bar"><span>${e(item.short)}</span><span class="adaptive-track"><i style="width:${Math.max(0,Math.min(100,item.values[0]/40*100))}%"></i></span><strong>${e(String(item.values[0]).replace('.',','))}%</strong></div>`).join('');
  return `<div class="adaptive-home" data-focus="balanced">
    <section class="adaptive-hero"><div class="adaptive-intro">
      <p class="eyebrow">Агентство трансформации и развития экономики</p>
      <h1>От данных к стратегическим решениям</h1>
      <p>Исследуем рынки и территории. Помогаем бизнесу и государству принимать решения.</p>
      <div class="adaptive-links"><a href="#/topics">Консалтинг ↗</a><a href="#/studies">Исследования ↗</a></div>
      <fieldset class="adaptive-focus"><legend>Фокус главной</legend><div>${Object.entries(focusModes).map(([id,mode])=>`<label><input type="radio" name="adaptive-focus" value="${id}"${id==='balanced'?' checked':''}>${mode.label}</label>`).join('')}</div><p data-focus-hint aria-live="polite"></p></fieldset>
    </div><div class="adaptive-feature"><p class="eyebrow" data-feature-label>Исследования и данные</p><h2 data-feature-title>Как ЦОД меняют энергетику России</h2><div class="adaptive-forecast"><p>Рост потребления электроэнергии · прогноз к 2031 году относительно 2025 года</p><div aria-label="Прогноз роста потребления по территориям">${rows}</div><p><a href="/materials/cod-2026/cod-2026.pdf#page=4" target="_blank" rel="noopener noreferrer">Источник · доклад АТРЭ, с. 4 ↗</a></p></div><a data-feature-link href="#/study/cod-2026">Читать исследование ↗</a></div></section>
    <div class="adaptive-sections">
      <section data-section="services"><p class="eyebrow">Практики</p><h2>От анализа рынка до стратегии</h2><p>Оценка рынков и инвестиций, разработка стратегии и повышение операционной эффективности.</p><div class="adaptive-links"><a href="#/topics/practice/strategy">Стратегия и развитие ↗</a><a href="#/topics/practice/investment">Финансы и инвестиции ↗</a><a href="#/topics?view=sectors">Отраслевая экспертиза ↗</a></div></section>
      <section data-section="research"><p class="eyebrow">Публикации АТРЭ</p><h2>Исследования рынков и территорий</h2><p>В каталоге собраны отраслевые доклады, мониторинги и исследования региональной экономики.</p><a href="#/studies">Смотреть каталог исследований ↗</a></section>
      <section data-section="data"><p class="eyebrow">Геосравнение</p><h2>Рост потребления электроэнергии</h2><div class="adaptive-chart">${rows}</div><p>Прогноз к 2031 году относительно базы 2025 года. Пять территорий исходного прогноза. Значения не показывают дефицит мощности или долю ЦОД.</p><div class="adaptive-links"><a href="/materials/cod-2026/cod-2026.pdf#page=4" target="_blank" rel="noopener noreferrer">Источник · доклад АТРЭ, с. 4 ↗</a><a href="#/geoanalytics?dataset=territories&amp;columns=cons">Аналитическая платформа ↗</a></div></section>
      <section data-section="projects"><p class="eyebrow">Опыт и команда</p><h2>Проектный опыт АТРЭ</h2><p>Проекты можно искать по практикам и отраслям. Сведения о команде доступны в отдельном разделе.</p><div class="adaptive-links"><a href="#/about/projects">Каталог проектов ↗</a><a href="#/about/team">Команда ↗</a></div></section>
    </div><section class="adaptive-contact"><p class="eyebrow">Связаться с АТРЭ</p><h2>Обсудим вашу задачу</h2><a href="#/request">Выбрать тему обращения ↗</a></section>
  </div>`;
}

export function bindAdaptiveHome(main,params) {
  const page=main.querySelector('.adaptive-home');
  const controls=page.querySelectorAll('input[name="adaptive-focus"]');
  function select(id, updateUrl=false) {
    if(!Object.hasOwn(focusModes,id)) id='balanced';
    const mode=focusModes[id];
    page.dataset.focus=id;
    page.querySelector(`input[value="${id}"]`).checked=true;
    page.querySelector('[data-focus-hint]').textContent=id==='consulting'?'В начале страницы — практики и проектный опыт.':id==='analytics'?'В начале страницы — прогноз и исследования.':'Исследования, практики и данные представлены вместе.';
    const feature=page.querySelector('[data-feature-title]');
    feature.textContent=id==='consulting'?'Стратегия и развитие':id==='analytics'?'Рост потребления электроэнергии':'Как ЦОД меняют энергетику России';
    page.querySelector('[data-feature-label]').textContent=id==='consulting'?'Консалтинг':'Исследования и данные';
    const link=page.querySelector('[data-feature-link]');
    link.textContent=id==='consulting'?'Смотреть практику ↗':'Читать исследование ↗';
    link.href=id==='consulting'?'#/topics/practice/strategy':'#/study/cod-2026';
    const sections=page.querySelector('.adaptive-sections');
    mode.order.forEach(key=>sections.append(sections.querySelector(`[data-section="${key}"]`)));
    if(updateUrl) history.replaceState(null,'',`#/?view=adaptive&focus=${id}`);
  }
  controls.forEach(control=>control.addEventListener('change',()=>select(control.value,true)));
  select(params.get('focus')||'balanced');
}
