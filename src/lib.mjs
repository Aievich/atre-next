export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const norm=v=>String(v??'').toLowerCase().replace(/ё/g,'е').replace(/(\d)[,.](\d)/g,'$1·$2').replace(/[^\p{L}\p{N}·]+/gu,' ').trim();
const stem=v=>v.replace(/(иями|ами|ого|ему|ому|ыми|ими|иях|ах|ях|ов|ев|ий|ый|ой|ая|яя|ое|ее|ые|ие|ом|ем|ам|ям|ую|юю|ы|и|а|я|у|ю|е|о)$/,'');
const aliases={цод:['цод','центр обработки данных','дата центр'],фитнес:['фитнес','спорт'],энергия:['электроэнергия','энергосистема'],наследование:['преемственность','передача бизнеса']};
export function searchable(m){return [m.searchTitle??m.title,m.summary,...(m.topics||[]),...(m.tags||[]),...(m.sections||[]).map(s=>s.title+' '+s.text),...(m.keyMetrics||[]).map(x=>JSON.stringify(x)),...(m.datasets||[]).map(x=>JSON.stringify(x.rows||[]))].join(' ')}
export function search(items,query,type='all'){
 const q=norm(query), tokens=q.split(' ').filter(Boolean), qt=tokens.map(stem); if(!q)return [];
 return items.filter(m=>type==='all'||m.type===type).map(m=>{const title=norm(m.searchTitle??m.title), text=norm(searchable(m)), words=new Set(text.split(' ').map(stem));let score=title.includes(q)?24:0;score+=text.includes(q)?14:0;const keyword=m.type==='dataset'&&(m.tags||[]).some(tag=>norm(tag)===q);if(keyword)score+=20;let matches=0;qt.forEach((t,i)=>{if(words.has(t)||text.includes(tokens[i])){score+=4;matches++}});Object.entries(aliases).forEach(([key,vs])=>{if(q.includes(key)&&vs.some(x=>text.includes(x)))score+=3});if(matches<qt.length&&qt.length>1)score*=matches/qt.length;return {...m,score,reason:title.includes(q)?'Совпадение в названии':keyword?'Совпадение по ключевым словам набора':text.includes(q)?'Точное совпадение в тексте или данных':'Совпадение по словам и форме запроса'};}).filter(x=>x.score>2).sort((a,b)=>b.score-a.score).slice(0,30);
}
export const fmt=(n,d=1)=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:d}).format(Number(n));
export const signed=n=>(Number(n)>0?'+':'')+fmt(n)+'%';
export function answerChart({title,kind,points}) {
 const valid=points.filter(point=>Number.isFinite(point.value));
 if(valid.length<2 || valid.length>12) return '';
 if(kind==='line'){
  const min=Math.min(0,...valid.map(point=>point.value)), max=Math.max(0,...valid.map(point=>point.value));
  const x=i=>20+i*360/(points.length-1);
  const y=value=>110-(value-min)/(max-min||1)*90;
  const segments=[];
  let segment=[];
  points.forEach(({value},i)=>{
   if(Number.isFinite(value)) segment.push([x(i),y(value)]);
   else if(segment.length){segments.push(segment);segment=[];}
  });
  if(segment.length) segments.push(segment);
  return `<figure class="answer-chart" aria-hidden="true"><figcaption>${esc(title)}</figcaption>
   <svg viewBox="0 0 400 125"><path d="M20 ${y(0)}H380" stroke="#859a9f"/>
   ${segments.map(coords=>`<polyline points="${coords.map(pair=>pair.join(',')).join(' ')}" fill="none" stroke="#276575" stroke-width="2"/>${coords.map(([cx,cy])=>`<circle cx="${cx}" cy="${cy}" r="3" fill="#276575"/>`).join('')}`).join('')}</svg>
   <div class="answer-chart-periods">${points.map(point=>`<span>${esc(point.label)}</span>`).join('')}</div></figure>`;
 }
 const negative=valid.some(point=>point.value<0), zero=negative?50:0;
 const scale=Math.max(...valid.map(point=>Math.abs(point.value)))||1;
 return `<figure class="answer-chart" aria-hidden="true"><figcaption>${esc(title)}</figcaption>${valid.map(({label,value,text})=>{
  const width=Math.abs(value)/scale*(negative?50:100);
  return `<div class="answer-chart-bar"><span>${esc(label)}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none">
   <rect width="100" height="8" fill="#e4ece9"/><rect x="${value<0?zero-width:zero}" width="${width}" height="8" fill="${value<0?'#a45039':'#276575'}"/>
   <path d="M${zero} 0v8" stroke="#45616e" stroke-width=".4"/></svg><strong>${esc(text??fmt(value,3))}</strong></div>`;
 }).join('')}</figure>`;
}
export function sportScenario(percent){const loss=70.2*percent/100;return {loss,growth:loss/9.2*100,target:9.2+loss}}
export const metrics=['Потребление электроэнергии','Максимальная нагрузка','Установленная мощность'];
export function assistantRoute(question,{dataset,material,budgetAvailable}={}) {
 const query=norm(question);
 const budget=/(?:^| )(?:ндфл|усн|аусн|псн|есхн|срп|енвд|нпд|ндпи|ндс|кбк|\d{23})(?: |$)|бюджет|безвозмездн\S* поступлен|доход\S* .*субъект|субъект\S* .*доход|вклад .*доход|абсолютн\S* прирост доход|выбранн\S* субъект\S* .*общероссий|скольких .*?(?:регион|округ).*?(?:доход|структур)|доля .*?налог.*?(?:доход|росси)|(?:транспортн|земельн)\S* налог/.test(query);
 const energy=/цод|дата центр|центры обработки данных|электропотреблен|электроэнерг|установленн\S* мощност|максимальн\S* нагрузк/.test(query);
 const research=/полимер|полиэтилен|полипропилен|фитнес|табач|сигарет|локализац\S* такси|преемственност/.test(query);
 const document=/доклад|исследовани|публикаци|материал|обзор о/.test(query);
 const documentComparison=/пояснительн\S* записк|прогнозн\S* записк|бюджет для граждан|(?:обзор|оценк)\S* института гайдара|(?:причин\S* .*указывает|причин\S* .*назвал) минфин|недобор к плану/.test(query);
 const energyCalculation=/сравн|дефицит|выше|где|максимум|наибольш|разниц/.test(query);
 const sliceQuestion=/обзор|вывод|набор|срез|сравн|миним|максим/.test(query);
 if(dataset && dataset!=='regional-budgets' && sliceQuestion && /(?:этот|этом|выбранн\S*) (?:срез|набор)/.test(query)) return 'dataset';
 if(documentComparison) return material?'material':'corpus';
 if(energy && energyCalculation && (!budget || document)) return 'energy';
 if((document && (energy || research)) || (!budget && (energy || research))) return 'corpus';
 if(material && !dataset) return 'material';
 const regionalRevenue = /доход|поступлен|налог|безвозмездн/.test(query) &&
   /регион|субъект|округ|област|(?:^| )(?:цфо|сзфо|юфо|скфо|пфо|урфо|сфо|дфо)(?: |$)/.test(query);
 if(budgetAvailable && (budget || regionalRevenue)) return 'budget';
 const budgetFollowup=/^какие (годы|виды доходов)|поступлен|доход|налог|пропуск|^покажи динамику(?: за| по годам| с|$)|^где (больше|меньше) всего(?: поступлений|$)|^какое место занимает/.test(query);
 if(dataset==='regional-budgets' && budgetAvailable && budgetFollowup) return 'budget';
 if(dataset && dataset!=='regional-budgets' && sliceQuestion) return 'dataset';
 return material?'material':'corpus';
}

export function buildSearchIndex(corpus,news=[]){
 const index=[];
 for(const m of corpus.materials){index.push(m);for(const s of m.sections||[])index.push({...m,tags:[],topics:[],searchTitle:s.title,id:m.id+'--'+s.id,materialId:m.id,title:m.title+' · '+s.title,summary:s.text,sections:[],datasets:[],keyMetrics:[],sourceHref:s.sourceHref,sourcePage:s.sourcePage,sectionId:s.id});}
 for(const p of corpus.pdfPages||[]){const m=corpus.materials.find(m=>m.id===(p.materialId||p.reportId));if(m)index.push({...m,tags:[],topics:[],searchTitle:'',id:m.id+'--pdf'+p.page+'-'+p.sourceHref,materialId:m.id,title:m.title,summary:[...new Set([p.text?.trim(),p.ocrText?.trim()].filter(Boolean))].join(' '),sections:[],datasets:[],keyMetrics:[],page:p.page,sourceHref:p.sourceHref,ocr:!!p.ocrText});}
 for(const p of corpus.projects||[])index.push({...p,type:'project',format:'project',summary:p.legacyTitle||p.title,sections:[],datasets:[],keyMetrics:[]});
 for(const item of news)index.push({...item,type:'news',sections:[{title:'',text:item.body.join(' ')}]});
 return index;
}
export function csvRows(regions,metric){return '\ufeff'+[['Территория','Показатель','Изменение, %','База прогноза','Горизонт'],...regions.map(r=>[r.name,metrics[metric],r.values[metric],2025,2031])].map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(';')).join('\r\n')}
