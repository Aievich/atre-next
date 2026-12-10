import {esc as e,fmt} from './lib.mjs';
import {bindBudgetRegions,mapData} from './regional-budgets.mjs';

// A layer contains only values explicitly supplied by a dataset; missing stays missing.
export function countryLayer(rows,column,code) {
  const usable=rows.filter(row=>Number.isFinite(row[column.name]));
  if (code && code!=='countries' && usable.length!==1) return [];
  const mapped=usable.map(row=>({code:row.geoCode||(code!=='countries'?code:''),name:row.name,value:row[column.name]})).filter(row=>row.code);
  const counts=new Map();for(const row of mapped)counts.set(row.code,(counts.get(row.code)||0)+1);
  return mapped.filter(row=>counts.get(row.code)===1);
}
export function districtRegionLayer(rows,assignments){
  const values=new Map(rows.map(row=>[row.name,row.value]));
  return assignments.map(item=>({...item,value:values.get(item.district)}));
}
const wrapX=x=>((x%1000)+1000)%1000;
const reverseFeature=(d3,f)=>d3.geoArea(f)<=2*Math.PI?f:{...f,geometry:{...f.geometry,coordinates:f.geometry.type==='Polygon'?f.geometry.coordinates.map(r=>[...r].reverse()):f.geometry.coordinates.map(p=>p.map(r=>[...r].reverse()))}};
export function createUnifiedMap(world,items) {
  const root=document.createElement('section');
  root.className='geo-overview unified-map';
  root.innerHTML=`<div class="geo-overview-head"><div><p class="eyebrow">АТРЭ · АНАЛИТИЧЕСКАЯ ПЛАТФОРМА</p><h1>Аналитическая платформа</h1><p>Выберите набор, чтобы изучить показатели и источники.</p></div><details class="geo-overview-drawer"><summary>Наборы данных и фильтры</summary><div>${items.map(item=>`<a href="#/geoanalytics?dataset=${encodeURIComponent(item.id)}">${e(item.title)} ↗</a>`).join('')}</div></details></div><div class="unified-map-stage"><div class="geo-overview-map" role="group" aria-label="Карта стран и регионов"><p role="status">Загружаем карту…</p></div><div class="unified-map-controls" role="group" aria-label="Масштаб карты"><button type="button" data-scale="world">Страны</button><button type="button" data-scale="regions">Регионы России</button><button type="button" data-scale="districts" hidden>Федеральные округа</button><button type="button" data-scale="in" aria-label="Увеличить">+</button><button type="button" data-scale="out" aria-label="Уменьшить">−</button></div><p class="unified-map-selection" aria-live="polite">Выберите территорию.</p></div><p class="unified-map-legend" aria-live="polite"></p><p class="geo-overview-note" aria-live="polite">Карта без выбранного показателя. Для просмотра данных выберите набор.</p>`;
  const area=root.querySelector('.geo-overview-map'),note=root.querySelector('.geo-overview-note'),selection=root.querySelector('.unified-map-selection'),legend=root.querySelector('.unified-map-legend');
  root.querySelector('.geo-overview-drawer').addEventListener('click',event=>{if(event.target.closest('a'))event.currentTarget.open=false;});
  let pendingFocus=null,svg,paths,projection,regions,viewBox=[0,0,1000,500],regionBox,layer={kind:'none'},regionMode=true,ready=false,animation,selected=null,onSelect=()=>{},drag=null,dragged=false;
  const unitText=(value,unit)=>fmt(value,2)+(unit?' '+unit:'');
  function choose(node,detail) {
    if (dragged) return;
    detail.atreCode=node._feature?.properties?.atreReference?.code || null;
    selected={kind:detail.kind,name:detail.name,code:detail.code};
    root.querySelectorAll('[data-selected-map]').forEach(el=>el.removeAttribute('data-selected-map'));
    node.setAttribute('data-selected-map','true');
    const overlay=root.querySelector('.unified-selection');overlay.replaceChildren();
    const selectedNodes=node._feature?[...paths].filter(item=>item.dataset.kind===detail.kind&&(layer.kind==='districts'&&detail.kind==='region'?item._mapName===detail.name:item._feature===node._feature)):[node];
    for(const item of selectedNodes){const outline=item.cloneNode(false);outline.removeAttribute('tabindex');outline.removeAttribute('role');outline.removeAttribute('aria-label');outline.setAttribute('class','unified-selected-outline');const shift=item.parentNode.getAttribute('transform');if(shift)outline.setAttribute('transform',shift);overlay.append(outline);}
    selection.textContent=node.getAttribute('aria-label');onSelect(detail);
  }
  function update() {
    if (!ready) return;
    const assigned=districtRegionLayer(layer.rows||[],layer.assignments||[]);
    const values=layer.kind==='regions'?bindBudgetRegions(regions,layer.rows||[]):layer.kind==='districts'?bindBudgetRegions(regions,assigned):[];
    const byRegion=new Map(values.map(x=>[x.feature,x.row]));
    const countries=new Map((layer.kind==='countries'?layer.rows:[]).map(row=>[row.code,row]));
    const all=(layer.rows||[]).map(x=>x.value).filter(Number.isFinite);
    const max=Math.max(0,...all.map(Math.abs));
    paths.forEach(node=>{
      const kind=node.dataset.kind, f=node._feature;
      const row=kind==='region'?byRegion.get(f):countries.get(f.properties.code);
      const value=row?.value, name=(layer.kind==='districts'&&row?.district?row.district:row?.name)||f.properties.name||f.properties.name_ru||f.properties.code||'Территория';
      const has=Number.isFinite(value),label=name+(has?' · '+unitText(value,layer.unit):' · нет данных в выбранном срезе');
      node.style.fill=has?(value<0?'#d18b68':'#80cbd2'):'';
      node.style.fillOpacity=has?String(.45+(max?.55*Math.abs(value)/max:0)):'';
      node._mapName=name; node.setAttribute('aria-label',label); node.querySelector('title').textContent=label;
    });
    const points=root.querySelector('.unified-points'); points.replaceChildren();
    if(layer.kind==='points') for(const row of layer.rows||[]) {
      if(!Number.isFinite(row.value)||!row.coordinates) continue;
      const p=projection(row.coordinates);if(!p)continue;
      for(const offset of [-1000,0,1000]){
      const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
      circle.setAttribute('cx',p[0]+offset);circle.setAttribute('cy',p[1]);circle.setAttribute('r','3');if(!offset){circle.setAttribute('tabindex','0');circle.setAttribute('role','button')}
      const label=row.name+' · '+unitText(row.value,layer.unit);circle.setAttribute('aria-label',label);circle.addEventListener('click',()=>choose(circle,{kind:'points',name:row.name,code:row.code}));circle.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();choose(circle,{kind:'points',name:row.name,code:row.code})}});points.append(circle);}
    }
    if(layer.kind==='regions') for(const [needle,coordinates] of [['байконур',[63.32,45.62]],['сириус',[39.97,43.41]]]) {
      const row=(layer.rows||[]).find(r=>String(r.name||'').toLocaleLowerCase('ru').includes(needle));
      if(!row) continue;const p=projection(coordinates);if(!p)continue;
      for(const offset of [-1000,0,1000]){
      const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('cx',p[0]+offset);circle.setAttribute('cy',p[1]);circle.setAttribute('r','3');if(!offset){circle.setAttribute('tabindex','0');circle.setAttribute('role','button')}circle.classList.add('unified-special-point');
      const label=row.name+' · '+(Number.isFinite(row.value)?unitText(row.value,layer.unit):'нет данных');circle.setAttribute('aria-label',label);const show=()=>choose(circle,{kind:'region',name:row.name});circle.addEventListener('click',show);circle.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();show()}});points.append(circle);}
    }
    legend.textContent=layer.kind==='points'&&all.length ? 'Точки условно обозначают территории исходного набора.' : all.length ? 'Интенсивность — от 0 до '+unitText(max,layer.unit)+' по модулю. Тёплый цвет — отрицательные значения; тёмный — нет данных.' : '';
    root.querySelector('[data-scale="districts"]').hidden=!(layer.kind==='districts'||(layer.kind==='regions'&&Array.isArray(layer.assignments)));
    root.dataset.layer=layer.kind;
    note.textContent=layer.label||'Карта без выбранного показателя. Для просмотра данных выберите набор.';
  }
  function animate(target,mode) {
    if(!svg)return;regionMode=mode;root.classList.toggle('is-regional',mode);
    cancelAnimationFrame(animation);
    const start=[...viewBox],started=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:450;
    target=[...target];target[0]+=Math.round((start[0]-target[0])/1000)*1000;
    function frame(now){const t=duration?Math.min(1,(now-started)/duration):1,q=1-(1-t)**3;viewBox=start.map((v,i)=>v+(target[i]-v)*q);if(t===1)viewBox[0]=wrapX(viewBox[0]);svg.setAttribute('viewBox',viewBox.join(' '));if(t<1)animation=requestAnimationFrame(frame)}animation=requestAnimationFrame(frame);
  }
  root.querySelectorAll('[data-scale]').forEach(button=>button.onclick=()=>{
    const action=button.dataset.scale;
    if(action==='world')return animate([0,0,1000,500],false);
    if(action==='regions'){if(layer.kind==='districts')root.dispatchEvent(new CustomEvent('atre-map-level',{detail:{level:'subject'}}));return animate(regionBox,true);}
    if(action==='districts'){root.dispatchEvent(new CustomEvent('atre-map-level',{detail:{level:'district'}}));return animate(regionBox,true);}
    const factor=action==='in'?.8:1.25, [x,y,w,h]=viewBox,nw=Math.min(1000,Math.max(100,w*factor)),nh=nw/2;
    animate([wrapX(x+(w-nw)/2),Math.max(0,Math.min(500-nh,y+(h-nh)/2)),nw,nh],nw<800);
  });
  area.addEventListener('wheel',event=>{
    if(!svg||!event.deltaY)return;event.preventDefault();cancelAnimationFrame(animation);
    const rect=svg.getBoundingClientRect(),[x,y,w,h]=viewBox,factor=event.deltaY<0?.85:1.18,nw=Math.min(1000,Math.max(100,w*factor)),nh=nw/2,px=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),py=Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height));
    animate([wrapX(x+(w-nw)*px),Math.max(0,Math.min(500-nh,y+(h-nh)*py)),nw,nh],nw<800);
  },{passive:false});
  area.addEventListener('pointerdown',event=>{if(!svg||event.button!==0)return;cancelAnimationFrame(animation);drag={x:event.clientX,y:event.clientY,view:[...viewBox],id:event.pointerId};dragged=false});
  area.addEventListener('pointermove',event=>{if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4&&!dragged){dragged=true;svg.setPointerCapture(event.pointerId)}if(!dragged)return;const rect=svg.getBoundingClientRect(),[x,y,w,h]=drag.view;viewBox=[wrapX(x-dx*w/rect.width),Math.max(0,Math.min(500-h,y-dy*h/rect.height)),w,h];svg.setAttribute('viewBox',viewBox.join(' '));});
  area.addEventListener('pointerup',event=>{if(!drag||event.pointerId!==drag.id)return;drag=null;setTimeout(()=>{dragged=false},0)});
  area.addEventListener('pointercancel',()=>{drag=null;dragged=false});
  Promise.all([mapData(),fetch('/geo/showcase-ukr-adm1.geojson').then(r=>r.ok?r.json():null).catch(()=>null),fetch('/data/atre-geography-mapping.json').then(r=>r.ok?r.json():null).catch(()=>null)]).then(([geo,extra,reference])=>{
    const d3=window.d3;if(!geo||!d3)throw Error('Геометрия недоступна');
    const names={'Kherson Oblast':'Херсонская область','Luhansk Oblast':'Луганская Народная Республика','Donetsk Oblast':'Донецкая Народная Республика','Zaporizhia Oblast':'Запорожская область','Autonomous Republic of Crimea':'Республика Крым','Sevastopol':'г. Севастополь'};
    regions=[...geo.features,...(extra?.features||[]).map(f=>({...f,properties:{...f.properties,name:names[f.properties.shapeName]||f.properties.shapeName}}))].map(f=>reverseFeature(d3,f));
    const regionRefs=new Map((reference?.regions||[]).filter(r=>r.geometry).map(r=>[r.geometry,r]));
    const countryRefs=new Map((reference?.countries||[]).filter(r=>r.geometry&&r.status==='Действует').map(r=>[r.geometry,r]));
    regions=regions.map(f=>({...f,properties:{...f.properties,atreReference:regionRefs.get(f.properties.name)||null}}));
    const countries=world.features.filter(f=>f.properties.code!=='ATA').map(f=>({...f,properties:{...f.properties,atreReference:countryRefs.get(f.properties.code)||null}}));
    projection=d3.geoEquirectangular().scale(1000/(2*Math.PI)).translate([500,250]);
    const path=d3.geoPath(projection),center=projection([100,60]);
    const width=700,height=350;
    regionBox=[wrapX(center[0]-width/2),Math.max(0,Math.min(500-height,center[1]-height/2)),width,height];
    area.innerHTML='<svg viewBox="0 0 1000 500" role="group" aria-label="Территории"><g class="unified-countries"></g><g class="unified-regions"></g><g class="unified-points"></g><g class="unified-selection" aria-hidden="true"></g></svg>';svg=area.querySelector('svg');
    function add(features,kind,container){for(const offset of [-1000,0,1000]){const group=document.createElementNS('http://www.w3.org/2000/svg','g');group.setAttribute('transform',`translate(${offset},0)`);if(offset)group.setAttribute('aria-hidden','true');container.append(group);for(const f of features){const d=path(f);if(!d)continue;const el=document.createElementNS('http://www.w3.org/2000/svg','path');el.setAttribute('d',d);el.dataset.kind=kind;el._feature=f;if(!offset){el.setAttribute('tabindex','0');el.setAttribute('role','button')}el.innerHTML='<title></title>';const show=()=>choose(el,{kind,name:el._mapName,code:f.properties.code});el.onclick=show;el.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();show()}};group.append(el)}}}
    add(countries,'country',area.querySelector('.unified-countries'));add(regions,'region',area.querySelector('.unified-regions'));paths=area.querySelectorAll('path');ready=true;root.classList.add('is-regional');viewBox=regionBox;svg.setAttribute('viewBox',viewBox.join(' '));update();if(pendingFocus)focusScene(pendingFocus);
  }).catch(()=>area.textContent='Не удалось загрузить границы. Данные доступны в таблице.');
  function focusScene(scene){
    if(!ready){pendingFocus=scene;return;}pendingFocus=null;
    const coords=scene.coordinates || ({USA:[-99,39],CHN:[104,36],RUS:[90,61],KAZ:[68,48]}[scene.code]);
    if(!coords)return;const p=projection(coords),w=scene.width||500,h=w/2;
    animate([wrapX(p[0]-w*.58),Math.max(0,Math.min(500-h,p[1]-h*.43)),w,h],scene.kind!=='countries');
  }
  return {root,focusScene,setCatalog(node){const box=root.querySelector('.geo-overview-drawer > div');if(node)box.replaceChildren(node);else box.innerHTML=items.map(item=>`<a href="#/geoanalytics?dataset=${encodeURIComponent(item.id)}">${e(item.title)} ↗</a>`).join('');},onSelect(fn){onSelect=fn},clearSelection(){selected=null;root.querySelectorAll('[data-selected-map]').forEach(el=>el.removeAttribute('data-selected-map'));root.querySelector('.unified-selection')?.replaceChildren();selection.textContent='Выберите территорию.';},setLayer(next){layer=next||{kind:'none'};update();},getLayer(){return layer}};
}
