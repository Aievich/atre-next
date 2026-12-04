import {esc} from './lib.mjs';
import paragraphStarts from './polymer-paragraphs.mjs';
// Display-only grouping. Every character is retained, including source line breaks.
export function sourceBlocks(text){
 const parts=[];let current='',kind='prose';const lines=String(text).match(/[^\n]*\n|[^\n]+$/g)||[];
 const flush=()=>{if(current)parts.push({text:current,kind});current='';};
 for(const line of lines){const trimmed=line.trim();
  const key=trimmed.toLowerCase().replace(/[^\p{L}\p{N}_]/gu,'');
  let next=paragraphStarts[key]??null;
  if(/^[-−•]\s/.test(trimmed))next='bullet';
  else if(/^(?:Таблица\s+\d|Рисунок\s+\d|Источники?\s*[–—-])/.test(trimmed))next='source';
  else if(!next&&/^(?:Мировой рынок:|ЭЗЦ:|Развилка для России:|Барьеры для реализации:|Выводы для России|Спрос:|Предложение:|Рынок:|\d+\.\s)/.test(trimmed))next='heading';
  if(next==='section'&&!/^[123]\. |^Выводы$/u.test(trimmed))next='callout';
  if(next){flush();kind=next;}
  else if(!trimmed){current+=line;flush();kind='prose';continue;}
  current+=line;
 }flush();return parts;
}
export const renderSourceText=text=>sourceBlocks(text).map(({text,kind})=>{
 const tag={section:'h2',subheading:'h3',heading:'h4'}[kind]??'p';
 const content=text.replace(/([а-яё])-[ \t]*\n\s*([а-яё])/giu,'$1-$2')
  .replace(/марж\s+инальный/giu,'маржинальный')
  .replace(/ограничива\s+ется/giu,'ограничивается')
  .replace(/Конкурентоспособн\s+ость/gu,'Конкурентоспособность')
  .replace(/[ \t]*\r?\n[ \t]*/g,' ')
  .trim();
 return content?`<${tag} class="source-reading-block source-reading-${kind}">${esc(content)}</${tag}>`:'';
}).join('');
export function readingSections(sections){const ancillary=new Set(['front','abbreviations','credits']);return [...sections.filter(s=>!ancillary.has(s.id)),...sections.filter(s=>ancillary.has(s.id))];}
export function enhanceReading(main){
 const report=main.querySelector('.polymer-report'),toc=main.querySelector('.polymer-toc');
 const navigate=target=>{const el=document.getElementById(target);if(!el)return;let ancestor=el;while(ancestor&&ancestor!==main){if(ancestor.tagName==='DETAILS')ancestor.open=true;ancestor=ancestor.parentElement;}el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
 main.querySelectorAll('[data-polymer-section]').forEach(b=>b.onclick=()=>navigate(b.dataset.polymerSection));
 main.querySelector('#polymer-text-size').onchange=ev=>report.classList.toggle('reading-large',ev.target.value==='large');
 const buttons=[...toc.querySelectorAll('[data-polymer-section]')];
 // One listener for this reader; AbortSignal detaches it on the next SPA navigation.
 const controller=new AbortController();window.addEventListener('hashchange',()=>controller.abort(),{once:true});
 let scheduled=false;const update=()=>{scheduled=false;const targets=buttons.map(b=>document.getElementById(b.dataset.polymerSection)).filter(el=>el&&!el.hidden);const current=targets.filter(el=>el.getBoundingClientRect().top<=160).at(-1)||targets[0];buttons.forEach(b=>{const active=b.dataset.polymerSection===current?.id;b.classList.toggle('reading-active',active);if(active)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');});};
 window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}},{passive:true,signal:controller.signal});update();
 const search=main.querySelector('#polymer-search'),searchHandler=search.oninput;
 search.oninput=ev=>{searchHandler(ev);const searching=Boolean(search.value.trim());main.querySelectorAll('.polymer-ancillary').forEach(d=>{if(searching&&!d.hidden)d.open=true;});main.querySelectorAll('.polymer-toc [data-polymer-section]').forEach(b=>{const target=document.getElementById(b.dataset.polymerSection);b.hidden=Boolean(target?.hidden);});update();};
}
