import {esc, norm} from './lib.mjs';

export const localBudgetDocumentSearch = () => ['127.0.0.1','localhost'].includes(location.hostname);

export function budgetDocumentQuestion(question, budgetSelected) {
  const query = norm(question);
  return /(?:бюджетн\S* документ|локальн\S* документ|архив\S* бюджет|бюджетн\S* архив|(?:найди|покажи) в документах)/.test(query) ||
    (budgetSelected && /(?:в документах|в архиве|пояснительн\S* записк|прогнозн\S* записк|бюджет для граждан|институт\S* гайдар|176 фз|недобор к плану)/.test(query));
}

export function splitBudgetQuestion(question, budgetSelected) {
  if (!budgetDocumentQuestion(question,budgetSelected)) return {calculation:question};
  const breaks = /[?;]\s*|\.\s+(?=[А-ЯЁ])|\s+и\s+(?=(?:найди|покажи|что|как)\s)/gu;
  for (const boundary of question.matchAll(breaks)) {
    const first = question.slice(0,boundary.index).trim();
    const second = question.slice(boundary.index+boundary[0].length).trim();
    if (!first || !second) continue;
    const firstIsDocument = budgetDocumentQuestion(first,budgetSelected);
    const secondIsDocument = budgetDocumentQuestion(second,budgetSelected);
    if (firstIsDocument !== secondIsDocument) return firstIsDocument ? {calculation:second,documents:first} :
      {calculation:first,documents:second};
  }
  return {documents:question};
}

export async function budgetDocumentMarkup(question, signal) {
  try {
    const response = await fetch('/api/budget-documents', {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question}), signal:AbortSignal.any([signal, AbortSignal.timeout(8000)])});
    if (!response.ok) throw Error('archive_unavailable');
    const {excerpts} = await response.json();
    if (!excerpts.length) return '<p>По запросу в бюджетном архиве фрагментов нет. Уточните регион, документ или тему.</p>';
    const hits = excerpts.map(item => {
      const label = [item.title,item.locator].filter(Boolean).join(' · ');
      const cite = /^\/api\/budget-documents\/\d{2}(?:#page=\d+)?$/.test(item.href) ?
        `<a class="source" href="${esc(item.href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label);
      return `<li><blockquote>${esc(item.text)}</blockquote>${cite}</li>`;
    }).join('');
    return `<p class="caption">Rules · локальный архив</p><h4>Фрагменты бюджетных документов</h4><ol>${hits}</ol>`;
  } catch {
    return '<p>Локальный бюджетный архив сейчас недоступен. Расчёты по набору доходов доступны в обычном режиме.</p>';
  }
}
