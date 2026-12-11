
let metadata, dataRequest, templateRequest;
const staticBudget = {manifest:'./data/budget-platform/manifest.json',data:'./data/budget-platform/data.json'};
const serverBudget = {manifest:'./api/local-budget',data:'./api/local-budget/data'};
let budgetSource;
export async function detectBudgetPlatform() {
  const local = ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const source = local ? serverBudget : staticBudget;
  try {
    const response = await fetch(new URL(source.manifest,import.meta.url),{cache:'no-store'});
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      metadata = await response.json();
      budgetSource = source;
    }
  } catch {
    // Sites without a budget package use the previous workspace.
  }
}
export const localBudgetMetadata = () => metadata;
export const budgetImportAvailable = () => budgetSource === serverBudget;
const resource = async (url, kind) => {
  const response = await fetch(new URL(url,import.meta.url));
  if (!response.ok) throw Error('Не удалось загрузить региональные доходы.');
  return await response[kind]();
};

export function loadBudgetPlatformData() {
  dataRequest ??= Promise.all([resource(budgetSource.data,'json'),resource('./geo/countries-display.json','json')]).then(([data,world])=>({
    ...data,countries:world.features.filter(item=>item.properties.code && item.properties.code!=='ATA')
      .map(item=>({...item,properties:{id:item.properties.code,name:item.properties.name}}))
  })).catch(error=>{dataRequest=undefined;throw error;});
  return dataRequest;
}

class BudgetIncomePanel extends (globalThis.HTMLElement ?? class {}) {
  connectedCallback() {
    this.session?.abort();
    const session = this.session = new AbortController();
    const scope = this.shadowRoot || this.attachShadow({mode:'open'});
    scope.innerHTML = '<p role="status">Загружаем доходы бюджетов субъектов РФ…</p>';
    templateRequest ??= resource('./budget-platform-panel.html','text').catch(error=>{templateRequest=undefined;throw error;});
    Promise.all([loadBudgetPlatformData(),templateRequest,import('./budget-platform-runtime.mjs')]).then(([data,template,{initializeBudgetPanel}])=>{
      if (session.signal.aborted) return;
      const style = document.createElement('link');
      style.rel='stylesheet';
      style.href=new URL('./budget-platform-panel.css',import.meta.url);
      scope.innerHTML=template;
      scope.prepend(style);
      if (this.unifiedMap) { const layout=document.createElement('style'); layout.textContent='.version-switch,#atlas-home,#atlas-test,#budget-map-grid .map-panel{display:none!important} #budget-map-grid{grid-template-columns:1fr!important}';scope.prepend(layout);const level=scope.querySelector('#map-level');scope.querySelector('.ranking')?.prepend(level); }
      return initializeBudgetPanel(this,scope,data,this.params,session.signal);
    }).catch(error=>{
      if (!session.signal.aborted) {
        const status=document.createElement('p');
        status.setAttribute('role','alert');
        status.textContent='Не удалось открыть бюджетный набор. '+error.message;
        scope.replaceChildren(status);
      }
    });
  }
  disconnectedCallback() {this.session?.abort();}
}

if (globalThis.customElements && !customElements.get('budget-income-panel')) customElements.define('budget-income-panel',BudgetIncomePanel);
export function mountBudgetIncome(host, params, side, staffImport = false, unifiedMap = false) {
  const panel=document.createElement('budget-income-panel');
  const settings = new URLSearchParams();
  for (const key of ['period','columns','filter','view','budget-level','budget-category','budget-map','budget-base','budget-question']) {
    const value = params.get(side ? 'beside-'+key : key);
    if (value) settings.set(key,value);
  }
  panel.params=settings;
  panel.side=side;
  panel.unifiedMap=unifiedMap;
  panel.staffImport=staffImport && budgetImportAvailable();
  host.replaceChildren(panel);
}
