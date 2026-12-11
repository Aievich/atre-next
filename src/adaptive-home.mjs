import {esc as e} from './lib.mjs';
import {balanceHomeTemplate} from './balance-home-template.mjs';
import {carouselClock,carouselIconButton} from './publications.mjs';

// The old adaptive URL remains valid, now displaying the approved balanced variant.
export function renderAdaptiveHome(corpus) {
  const rows = corpus.atlas.territories.map(item => `<div class="bar"><span>${e(item.short)}</span><span class="track" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,item.values[0]/40*100))}%"></i></span><span>${e(String(item.values[0]).replace('.',','))}%</span></div>`).join('');
  return `<div class="balance-home" data-chart="${encodeURIComponent(rows)}"></div>`;
}

export function bindAdaptiveHome(main, signal, corpus) {
  const host=main.querySelector('.balance-home');
  const root=host.attachShadow({mode:'open'});
  const rows=decodeURIComponent(host.dataset.chart);
  host.removeAttribute('data-chart');
  root.innerHTML=`<link rel="stylesheet" href="/balance-home.css"><div class="balance-content">${balanceHomeTemplate.replace('<!--BALANCE_ROWS-->',rows)}</div>`;
  mountHeroCarousels(root,corpus,signal);
  const preview=root.querySelector('.map-preview'), pause=root.querySelector('.map-pause');
  const title=root.querySelector('#map-scene-title'), svg=root.querySelector('.map-svg');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const scenes=[
    {title:'Полимеры · страны · 2024',kind:'world',selected:['USA','CHN','RUS']},
    {title:'Региональные бюджеты · субъекты · 2025',kind:'regions',selected:['Москва','Московская область','Тверская область','Воронежская область']},
    {title:'Региональные бюджеты · округа · 2025',kind:'districts',selected:['центральный федеральный','приволжский федеральный']}
  ];
  let visible=false,paused=false,index=0,timer;
  pause.addEventListener('click',()=>{
    paused=!paused;
    pause.setAttribute('aria-pressed',String(paused));
    pause.textContent=paused?'Продолжить показ':'Остановить показ';
  },{signal});
  const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting||false},{threshold:.3});
  observer.observe(preview);
  signal.addEventListener('abort',()=>{observer.disconnect();clearInterval(timer)},{once:true});
  function draw(scene,data,world) {
    svg.replaceChildren(); title.textContent=scene.title;
    const projection=window.d3.geoNaturalEarth1().fitExtent([[8,8],[872,390]],{type:'Sphere'});
    const path=window.d3.geoPath(projection);
    const shapes=scene.kind==='world'?world.features.map(f=>({id:f.properties.code,path:path(f)})):
      scene.kind==='regions'?data.geometry.map(x=>({id:x.name,path:x.path})):data.districts.map(x=>({id:x.id,path:x.path}));
    for (const shape of shapes) {
      if(!shape.path)continue;
      const element=document.createElementNS('http://www.w3.org/2000/svg','path');
      element.setAttribute('d',shape.path);
      element.setAttribute('class','map-shape'+(scene.selected.includes(shape.id)?' selected':''));
      svg.append(element);
    }
    preview.classList.add('map-ready');
  }
  Promise.all([
    fetch('/geo/balance-home-map.json',{signal}).then(r=>{if(!r.ok)throw Error('geometry');return r.json()}),
    fetch('/geo/countries-display.json',{signal}).then(r=>{if(!r.ok)throw Error('countries');return r.json()})
  ]).then(([data,world])=>{
    if(signal.aborted)return;
    if(!window.d3)throw Error('projection');
    draw(scenes[index],data,world);
    timer=setInterval(()=>{
      if(motion.matches||document.hidden||!visible||paused)return;
      index=(index+1)%scenes.length;
      draw(scenes[index],data,world);
    },5500);
  }).catch(error=>{
    if(signal.aborted)return;
    title.textContent='Карта аналитической платформы';
    pause.hidden=true;
    console.warn('Не удалось загрузить демонстрацию карты',error);
  });
}

export function balanceHeroSlides(corpus) {
  const practices=[
    ['strategy','Стратегия и развитие','Анализ среды и разработка стратегии.','strategy-v2.webp'],
    ['operations','Операционная эффективность','Оптимизация процессов и анализ рынков.','operations-v2.webp'],
    ['investment','Финансы и инвестиции','Финансовый анализ и управление стоимостью.','investment-v2.webp'],
    ['regulation','Регулирование и GR','Регуляторная аналитика и доказательная политика.','regulation.webp'],
    ['digital-transformation','Цифровая трансформация и ИТ','Цифровая трансформация и IT-стратегия.','digital-v2.webp'],
    ['climate','Климат и устойчивое развитие','Стратегии и управление устойчивым развитием.','climate.webp'],
    ['international','Международное развитие','Подготовка выхода на зарубежные рынки.','international-v2.webp'],
    ['organization','Организационная эффективность','Построение структуры и корпоративное управление.','organization-v2.webp'],
    ['innovation','Инновации и технологии','Управление инновациями и технологический трансфер.','innovation-v2.webp'],
    ['applied-ai','Искусственный интеллект','Оценка потенциала и стратегия внедрения ИИ.','applied-ai.png']
  ];
  const sport=corpus.materials.find(item=>item.id==='sport-2026');
  const metrics=(sport?.keyMetrics||[]).filter(item=>item.sourceHref&&item.value&&item.period).slice(1,3);
  return {practices,metrics};
}

function mountHeroCarousels(root,corpus,signal) {
  const {practices,metrics}=balanceHeroSlides(corpus);
  const icons=label=>`<div class="balance-controls">${carouselIconButton('pause','Приостановить: '+label,'data-pause')}${carouselIconButton('previous','Предыдущий: '+label,'data-step="-1"')}${carouselIconButton('next','Следующий: '+label,'data-step="1"')}</div>`;
  const left=root.querySelector('.pane.consult'),right=root.querySelector('.pane.data');
  const original=right.innerHTML;
  left.innerHTML=`${icons('практики')}<div class="hero-slide-content"></div>`;
  right.innerHTML=`${icons('примеры данных')}<div class="hero-slide-content"></div>`;
  const sportSlides=metrics.map(m=>`<div class="label">Аналитика и данные</div><h2>Экономика<br>в данных</h2><p class="hero-data-description">${e(m.label)} · ${e(m.period)}</p><div class="hero-metric"><strong>${e(m.value)}</strong><span>Оценка · ${e(m.period)}</span></div><p class="source">Источник: ${e(m.source)}. <a href="${e(m.sourceHref)}" target="_blank" rel="noopener noreferrer">Доклад АТРЭ, с. ${e(m.sourcePage)} ↗</a></p><a class="action" href="#/study/sport-2026">Читать исследование ↗</a>`);
  function carousel(host,size,paint,label) {
    const region=host.querySelector('.hero-slide-content'),pause=host.querySelector('[data-pause]');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let active=0,playing=!motion.matches;
    const clock=carouselClock(host,host,9000,()=>playing,()=>show(1));
    const progress=clock.track; progress.classList.add('balance-progress');
    function show(step){active=(active+step+size)%size; paint(region,active);}
    function updateButton(){const icon=playing?'pause':'play', name=(playing?'Приостановить: ':'Возобновить: ')+label; pause.innerHTML=carouselIconButton(icon,name,'').replace(/^<button[^>]*>|<\/button>$/g,''); pause.setAttribute('aria-label',name);pause.title=name;}
    host.querySelectorAll('[data-step]').forEach(button=>button.addEventListener('click',()=>{show(Number(button.dataset.step));clock.reset()},{signal}));
    pause.addEventListener('click',()=>{playing=!playing;updateButton();clock.sync()},{signal});
    motion.addEventListener('change',()=>{playing=!motion.matches;updateButton();clock.sync()},{signal});
    signal.addEventListener('abort',()=>clock.stop(),{once:true});
    paint(region,active);updateButton();
  }
  carousel(left,practices.length,(region,index)=>{
    const [id,title,description,image]=practices[index];
    left.style.backgroundImage=`linear-gradient(0deg,#145976ef,#14597654),url('/brand/consulting/practices/${image}')`;
    region.innerHTML=`<div class="label">Консалтинг</div><h2>${e(title)}</h2><p>${e(description)}</p><a class="action" href="#/topics/practice/${e(id)}">Подробнее о практике ↗</a>`;
  },'практики');
  carousel(right,1+sportSlides.length,(region,index)=>{region.innerHTML=index?sportSlides[index-1]:original;},'примеры данных');
}
