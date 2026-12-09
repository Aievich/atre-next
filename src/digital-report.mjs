import {bindDigitalReport} from './digital-report-controls.mjs';

export const digitalReports = new Set(['cod-2026','sport-2026']);

class DigitalReport extends HTMLElement {
  connectedCallback() {
    this.attachShadow({mode:'open'});
    this.load();
  }

  disconnectedCallback() {
    this.cleanup?.();
  }

  async load() {
    const reportId = this.dataset.reportId;
    try {
      const response = await fetch(new URL('./digital-reports/'+reportId+'.html',import.meta.url));
      if (!response.ok) throw new Error('Report unavailable');
      const html = await response.text();
      if (!this.isConnected) return;
      const template = document.createElement('template');
      template.innerHTML = html;
      const styles = document.createElement('link');
      styles.rel = 'stylesheet';
      styles.href = new URL('./digital-reports/report.css',import.meta.url).href;
      const stylesReady = new Promise(resolve=>{
        styles.addEventListener('load',resolve,{once:true});
        styles.addEventListener('error',resolve,{once:true});
      });
      const root = this.shadowRoot;
      const editorial=document.createElement('style');
      editorial.textContent=`h1,h2,h3{letter-spacing:-.035em} a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #d88a5f;outline-offset:3px}`;
      root.replaceChildren(styles,editorial,template.content);
      this.cleanup = bindDigitalReport(root);

      const show = id=>{
        const target = root.getElementById(id);
        if (!target) return false;
        target.scrollIntoView({block:'start'});
        return true;
      };
      root.addEventListener('click',event=>{
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest('a[href^="#"]');
        const id = link?.getAttribute('href').slice(1);
        if (!id || id.startsWith('/') || !show(id)) return;
        event.preventDefault();
        const url = new URL(location.href);
        const [route,query] = url.hash.split('?');
        const params = new URLSearchParams(query);
        params.set('section',id.replace(/^sec-/,''));
        url.hash = route+'?'+params;
        history.replaceState(null,'',url);
      });

      await stylesReady;
      const section = new URLSearchParams(location.hash.split('?')[1]).get('section');
      if (this.isConnected && section) show('sec-'+section) || show(section);
    } catch (error) {
      if (!this.isConnected) return;
      this.shadowRoot.textContent = 'Цифровая версия сейчас недоступна. Оригинал можно открыть в PDF.';
      console.error(error);
    }
  }
}

customElements.define('atre-digital-report',DigitalReport);
