import {renderPolymerReport} from './polymer-report.mjs';
import {renderPolymerSummary} from './polymer-summary.mjs';
import {bindDigitalReport} from './digital-report-controls.mjs';
import {esc} from './lib.mjs';
import {polymerSourceLinks} from './polymer-paragraphs.mjs';

export function renderInteractivePolymer(corpus, report, main, allDatasets, requestedSection) {
  const material = corpus.materials.find(item => item.id === 'polimery-2026');
  renderPolymerReport(corpus, report, main, allDatasets, renderPolymerSummary);
  const reader = main.querySelector('.polymer-report');
  reader.classList.add('polymer-interactive');
  reader.querySelector('.polymer-method-note div p:last-child').textContent =
    'Рисунки и таблицы перенесены в HTML и SVG. Значения, восстановленные по шкале, помечены знаком «≈». Ссылки на PDF позволяют сверить графики и исходные пояснения.';
  formatDraftReading(main);
  restoreSourceLinks(main);
  renderScenarioTable(allDatasets.find(dataset => dataset.id === 'polymer-scenarios').rows);
  renderBalanceTable(allDatasets.find(dataset => dataset.id === 'polymer-russia-balance'));
  renderMarketFacts();
  renderDemandIndex();
  renderDemandChart();
  renderRegionalDemand();
  renderSectorDemand();
  renderCircularEconomy();
  renderWasteChart();
  renderCountryCapacity(material.datasets.find(dataset => dataset.id === 'polymers-countries-2024'));
  renderProductionRegions();
  renderWorldProjects();
  renderFeedstockDemand();
  renderProducerFeedstock();
  renderSupportMeasures();
  renderStrategicPriorities();
  renderRussianMarketOverview();
  renderRussianDemandPeriods();
  renderPerCapitaComparison();
  renderRussianSectorShares();
  renderDalianPrices();
  renderRussianPriceIndex();
  renderProductionByPolymer();
  renderTotalProduction(material.datasets.find(dataset => dataset.id === 'polymer-russia-output'));
  renderOperatingPlants();
  renderPlannedPlants();
  renderStrategyComparison();
  renderExportVisuals(material.datasets.find(dataset => dataset.id === 'polymer-export'));
  renderTradePartners();
  renderImportVisuals();
  renderTaxSupport();
  renderProjectFunding();
  renderLogisticsFactors();
  renderLogisticsResponses();
  renderRailConstraints();
  renderNorthSouthCorridor();
  renderCorridorComparison();
  renderConclusionTables();
  renderMarketComparison('panel-02-p16', 'Потребление сырья в США', 'Сырьё',
    [['Этан', 17, 51], ['ШФЛУ и прочее нефтяное сырьё', 44, 25]],
    'EIA (<a href="https://www.eia.gov/todayinenergy/detail.php?id=64785">2025</a>; <a href="https://www.eia.gov/totalenergy/data/monthly/pdf/mer.pdf">2026</a>)', 16);
  renderMarketComparison('panel-03-p17', 'Самообеспеченность Китая полимерами', 'Показатель',
    [['Производство', 34, 85], ['Импорт', 25, 20]],
    'ResourceWise (<a href="https://www.resourcewise.com/blog/2025-supply-and-demand-review-overcapacity-forces-polyester-chain-rationalization-in-all-regions">2026</a>); Plastics Europe (<a href="https://plasticseurope.org/knowledge-hub/plastics-the-facts-2009/">2009</a>); Plastics Europe (<a href="https://plasticseurope.org/knowledge-hub/plastics-the-fast-facts-2025/">2025</a>)', 17);
  renderMarketComparison('panel-04-p17', 'Европейский рынок полимеров', 'Показатель',
    [['Потребление', 54, 56], ['Производство', 62, 55]],
    'Plastics Europe (<a href="https://plasticseurope.org/knowledge-hub/plastics-the-facts-2009/">2009</a>; <a href="https://plasticseurope.org/wp-content/uploads/2025/09/PE_TheFacts_25_digital-1pager-scrollable.pdf">2025</a>)', 17);

  bindDigitalReport(reader);
  reader.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]:not([href^="#/"])');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target || !reader.contains(target)) return;
    event.preventDefault();
    target.scrollIntoView();
  });
  const mergedSections = {'table-03-p15': 'table-03-p14', 'table-04-p19': 'table-04-p18', 'table-07-p28': 'table-07-p27', 'table-11-p40': 'table-11-p39'};
  if (requestedSection) {
    const section = Object.hasOwn(mergedSections, requestedSection) ? mergedSections[requestedSection] : requestedSection;
    const target = document.getElementById('polymer-' + section);
    if (target?.matches('details')) target.open = true;
    target?.scrollIntoView();
  }
}

function restoreSourceLinks(main) {
  const continuation = {10: 11, 16: 17, 17: 18, 30: 31};
  for (const page of main.querySelectorAll('[data-polymer-page]')) {
    const number = page.dataset.polymerPage;
    const links = [...(polymerSourceLinks[number] ?? []), ...(polymerSourceLinks[continuation[number]] ?? [])];
    for (const block of page.querySelectorAll('.polymer-source-text .source-reading-block, .draft-stat span')) {
      for (const node of [...block.childNodes].filter(child => child.nodeType === Node.TEXT_NODE)) {
        const text = node.data;
        const positions = [...text.matchAll(/[\p{L}\p{N}]/gu)].map(match => match.index);
        const compact = positions.map(index => text[index]).join('').toLowerCase();
        const matches = links.flatMap(([before, label, after, href]) => {
          const context = before + label + after;
          const offset = compact.indexOf(context);
          if (offset < 0 || compact.indexOf(context, offset + 1) >= 0) return [];
          const start = offset + before.length;
          return [{start: positions[start], end: positions[start + label.length - 1] + 1, href}];
        }).sort((a, b) => a.start - b.start);
        if (!matches.length) continue;
        const fragment = document.createDocumentFragment();
        let end = 0;
        for (const link of matches) {
          if (link.start < end) continue;
          const anchor = document.createElement('a');
          anchor.href = link.href;
          anchor.target = '_blank';
          anchor.rel = 'noopener';
          anchor.textContent = text.slice(link.start, link.end);
          fragment.append(text.slice(end, link.start), anchor);
          end = link.end;
        }
        fragment.append(text.slice(end));
        node.replaceWith(fragment);
      }
    }
  }
}

function formatDraftReading(main) {
  const toc = main.querySelector('.polymer-toc');
  const buttons = new Map([...toc.querySelectorAll('button')].map(button => [
    button.dataset.polymerSection.replace('polymer-', ''), button
  ]));
  const groups = [
    ['1. Мировой рынок крупнотоннажных полимеров', [
      ['world-demand', 'Спрос: объем и динамика рынка, продуктовая, географическая и секторальная структура, перспективы'],
      ['world-supply', 'Предложение: основные производители, проекты, сырьевой аспект'],
      ['world-balance', 'Рынок: баланс, маржинальность, торговля'],
      ['world-policy', 'Мировая практика господдержки нефтехимической отрасли'],
      ['strategies', 'Стратегические ответы конкурентов: Россия выходит на рынок, где все уже меняют модель']
    ]],
    ['2. Российский рынок крупнотоннажных полимеров', [
      ['russia-demand', 'Внутренний спрос: объем, структура и драйвер'],
      ['russia-supply', 'Производственные мощности и объемы производства'],
      ['trade', 'Внешняя торговля: экспорт и импорт'],
      ['risks', 'Проблемы и вызовы для отрасли'],
      ['support', 'Инструменты государственного регулирования и поддержки отрасли']
    ]]
  ];
  const tocButton = (id, title, primary = false) => {
    const button = buttons.get(id);
    button.textContent = title;
    if (primary) button.classList.add('draft-toc-primary');
    return button;
  };
  toc.replaceChildren(toc.querySelector('.eyebrow'),
    tocButton('summary', 'Краткие выводы', true));
  for (const [title, topics] of groups) {
    const group = document.createElement('div');
    group.className = 'draft-toc-group';
    const label = document.createElement('strong');
    label.textContent = title;
    group.append(label, ...topics.map(([id, title]) => tocButton(id, title)));
    toc.append(group);
  }
  toc.append(tocButton('logistics', '3. Логистика в России: специфика инфраструктуры для отрасли полимеров', true),
    tocButton('conclusions', 'Выводы', true), tocButton('abbreviations', 'Сокращения и аббревиатуры'));

  main.querySelectorAll('.polymer-page-head, .polymer-original, .polymer-chapter-content > .eyebrow').forEach(element => element.remove());
  main.querySelectorAll('.polymer-chapter:not(.polymer-ancillary):not(#polymer-summary) > .polymer-chapter-content > h2')
    .forEach(heading => heading.remove());

  const block = (page, prefix) => [...main.querySelectorAll(`[data-polymer-page="${page}"] .polymer-source-text > .source-reading-block`)]
    .find(node => node.textContent.startsWith(prefix));
  const textCorrections = [
    ['2000 г од', '2000 год'],
    ['формиро ваться', 'формироваться'],
    ['2022 г оду', '2022 году'],
    ['управленческие вывозы', 'управленческие вызовы'],
    ['Юж ная Корея', 'Южная Корея'],
    ['Персидско го залива', 'Персидского залива']
  ];
  const reader = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  while (reader.nextNode()) {
    const node = reader.currentNode;
    if (!node.parentElement.closest('.source-reading-block')) continue;
    for (const [original, corrected] of textCorrections) {
      if (node.data.includes(original)) node.data = node.data.replaceAll(original, corrected);
    }
  }
  const join = (first, second, separator = ' ') => {
    first.append(separator, ...second.childNodes);
    second.remove();
  };
  for (const [page, first, nextPage, second, separator] of [
    [10, 'Теоретически большую', 11, 'полимеров в потреблении'],
    [16, 'Reuters и S&P со ссылкой', 17, 'Таиланде упал'],
    [17, 'Современная конъюнктура', 18, 'с 2022 года количество'],
    [22, 'В 2010–2025 гг. потребление', 22, 'Таблица 6).', ''],
    [30, 'Таким образом, произошел', 31, 'Турции, что свидетельствует'],
    [34, '• В 2025 году впервые за пять лет', 34, 'производству пластмассовых и резиновых изделий']
  ]) join(block(page, first), block(nextPage, second), separator);

  const risks = block(34, 'На фоне масштабного расширения');
  const riskHeading = document.createElement('h4');
  riskHeading.className = 'source-reading-block source-reading-heading';
  riskHeading.textContent = '1. Дисбалансы производства полимеров';
  risks.textContent = risks.textContent.replace(/ 1 Дисбалансы производства полимеров$/, '');
  risks.after(riskHeading);
  for (const [page, prefix] of [
    [24, 'Структура потребления полимеров в России'],
    [30, 'После 2022 года экспорт российских'],
    [34, 'На фоне масштабного расширения'],
    [35, 'Система обратного акциза'],
    [35, 'Крупнейшие проекты по глубокой переработке']
  ]) block(page, prefix).className = 'source-reading-block source-reading-callout';
  for (const [page, prefix] of [[23, 'Из новых рынков'], [29, 'В 2025 году начата разработка']]) {
    block(page, prefix).classList.add('draft-inset');
  }
  const production = block(25, 'Развитие российской нефтехимии');
  production.textContent = production.textContent.replace('2010 -2025', '2010-2025');

  const stat = block(35, '3,1 трлн руб.');
  const value = document.createElement('strong');
  const explanation = document.createElement('span');
  value.textContent = stat.textContent;
  while (stat.nextElementSibling?.matches('.source-reading-block')) {
    const next = stat.nextElementSibling;
    if (explanation.textContent) explanation.append(' ');
    explanation.append(...next.childNodes);
    next.remove();
  }
  stat.className = 'draft-stat';
  stat.replaceChildren(value, explanation);
  const statRow = document.createElement('div');
  statRow.className = 'draft-stat-row';
  const context = block(35, 'Государство формирует экономические условия');
  context.before(statRow);
  statRow.append(context, stat);

  for (const [number, page, noteStart, referenceStart, marker] of [
    [1, 37, '1 Стабильно', 'На сектор крупнотоннажных', 'до 2022 года)1'],
    [2, 38, '2 Китай, еще', 'Также существует риск со стороны Китая', 'мощности2']
  ]) {
    const note = block(page, noteStart);
    const reference = block(page, referenceStart);
    note.id = `logistics-note-${number}`;
    note.classList.add('draft-footnote');
    const anchor = document.createElement('a');
    anchor.href = `#${note.id}`;
    anchor.setAttribute('aria-label', `Сноска ${number}`);
    anchor.textContent = number;
    anchor.addEventListener('click', event => {
      event.preventDefault();
      note.scrollIntoView();
    });
    const sup = document.createElement('sup');
    sup.append(anchor);
    const index = reference.textContent.indexOf(marker);
    if (index >= 0) {
      const end = index + marker.length;
      reference.replaceChildren(reference.textContent.slice(0, end - 1), sup, reference.textContent.slice(end));
    }
  }
}

function renderScenarioTable(rows) {
  const headings = ['Организация, сценарий', 'Прогнозный период', 'Среднегодовое изменение, %', 'Общее изменение, %'];
  const percent = (value, minimumFractionDigits = 0) => new Intl.NumberFormat('ru', {
    minimumFractionDigits, maximumFractionDigits: 3
  }).format(value).replace('-', '−') + '%';
  const visual = document.querySelector('[data-source-visual="table-01-p09"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'scenario-caption';
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('afterend', `<div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="scenario-caption">
    <table class="scenario-table" aria-labelledby="scenario-caption" aria-describedby="scenario-note">
      <thead><tr>${headings.map((label, index) => `<th scope="col" aria-sort="none"><button class="th-sort" type="button" data-sort="${index}" data-type="${index < 2 ? 'text' : 'number'}">${label}</button></th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => `<tr data-row>
        <th scope="row">${esc(row.name.replace(' · ', ', '))}</th>
        <td>${esc(row.period)}</td>
        <td data-v="${row.annual}">${percent(row.annual, 1)}</td>
        <td data-v="${row.change}">${percent(row.change)}</td>
      </tr>`).join('')}</tbody>
    </table>
  </div>
  <p class="caption" id="scenario-note">Примечание: в большинстве приведённых исследований прямо не указывается спрос на крупнотоннажные полимеры, но спрос на сырьё находится в прямой зависимости от спроса на конечную продукцию.</p>
  <p class="caption table-sources" id="scenario-sources">Источники – составлено на основе
    ExxonMobil (<a href="https://corporate.exxonmobil.com/publications/global-outlook#Keytakeaways">2026</a>);
    BP (<a href="https://www.bp.com/content/dam/bp/business-sites/en/global/corporate/pdfs/energy-economics/energy-outlook/bp-energy-outlook-2025.pdf">2025</a>);
    ОПЕК (<a href="https://www.opec.org/">2026</a>);
    МЭА (<a href="https://www.iea.org/reports/world-energy-outlook-2024">2025</a>);
    ОЭСР (<a href="https://www.oecd.org/content/dam/oecd/en/publications/reports/2022/06/global-plastics-outlook_f065ef59/aa1edf33-en.pdf">2022</a>)
  </p>
  <p><a href="/materials/polimery-2026/polymer-scenarios.csv" download>Скачать CSV</a></p>`);
}

function renderBalanceTable({rows, csvPath}) {
  const visual = document.querySelector('[data-source-visual="table-09-p30"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'balance-table-caption';
  visual.replaceChildren(caption);

  const columns = [['production', 'Производство*'], ['consumption', 'Потребление'], ['balance', 'Баланс']];
  const number = new Intl.NumberFormat('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const renderRow = (row, total = false) => `<tr${total ? '' : ' data-row'}><th scope="row">${esc(row.name)}</th>
    ${columns.map(([key]) => `<td data-v="${row[key]}">${total && key === 'balance' ? '0,7' : number.format(row[key])}</td>`).join('')}</tr>`;
  const total = rows.find(row => row.name === 'Всего');
  caption.insertAdjacentHTML('afterend', `<div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="balance-table-caption">
    <table class="scenario-table" aria-labelledby="balance-table-caption" aria-describedby="balance-table-note">
      <thead><tr>
        <th scope="col" aria-sort="none"><button class="th-sort" type="button" data-sort="0" data-type="text">Продукт</button></th>
        ${columns.map(([, label], index) => `<th scope="col" aria-sort="none"><button class="th-sort" type="button" data-sort="${index + 1}" data-type="number">${label}</button></th>`).join('')}
      </tr></thead>
      <tbody>${rows.filter(row => row !== total).map(row => renderRow(row)).join('')}</tbody>
      <tfoot>${renderRow(total, true)}</tfoot>
    </table>
  </div>
  <p class="caption" id="balance-table-note"><em>*наблюдаются небольшие расхождения с данными ЕМИСС</em></p>
  <p class="caption table-sources">Источник – ПластИнфо по данным АЦ ТЭК (<a href="https://plastinfo.ru/information/news/57146_23.06.2026/">2026</a>)</p>
  <p><a href="${esc(csvPath)}" download>Скачать CSV</a></p>`);
}

function renderCountryCapacity({rows, csvPath}) {
  const visual = document.querySelector('[data-source-visual="table-02-p13"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'country-capacity-caption';
  const companies = {
    'Китай': 'Sinopec, PetroChina, CNOOC', 'США': 'ExxonMobil, Dow, LyondellBasell',
    'ЕС+': 'BASF, INEOS, Covestro, Total', 'Южная Корея': 'LG Chem, Lotte Chemical, Hanwha',
    'Индия': 'Reliance Industries, IOCL, HPCL', 'Саудовская Аравия': 'SABIC, Saudi Aramco',
    'Япония': 'Mitsubishi Chem., Mitsui Chem., Tosoh', 'Тайвань': 'Formosa Plastics, FPCC',
    'Таиланд': 'PTTGC, SCGC', 'Иран': 'NPC, Petropars, Bandar Imam',
    'Россия': 'СИБУР, Татнефть, Газпром нефтехим', 'Прочие': 'Braskem, QatarEnergy Petrochemicals, Borouge'
  };
  const fields = [['capacity', 'Мощности, млн тонн'], ['production', 'Производство, млн тонн'], ['share', 'Доля в производстве']];
  const headings = ['Страна', 'Ключевые компании', ...fields.map(([,label]) => label)];
  const total = rows.find(row => row.name === 'Мир');
  const renderRow = row => `<tr${row === total ? '' : ' data-row'}${row.name === 'Россия' ? ' style="font-weight:700"' : ''}>
    <th scope="row">${esc(row.name === 'Саудовская Аравия' ? 'Сауд. Аравия' : row.name)}${row.name === 'ЕС+' ? '<sup>*</sup>' : ''}</th>
    <td style="white-space:normal;text-align:left">${esc(companies[row.name] ?? '')}</td>
    ${fields.map(([name]) => `<td data-v="${row[name]}">${row[name]}${name === 'share' ? '%' : ''}</td>`).join('')}
  </tr>`;
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('afterend', `<div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="country-capacity-caption">
    <table class="scenario-table" aria-labelledby="country-capacity-caption" aria-describedby="country-capacity-note">
      <thead><tr>${headings.map((label,i) => `<th scope="col" aria-sort="none"><button class="th-sort" type="button" data-sort="${i}" data-type="${i<2?'text':'number'}">${label}</button></th>`).join('')}</tr></thead>
      <tbody>${rows.filter(row => row !== total).map(renderRow).join('')}</tbody>
      <tfoot>${renderRow(total)}</tfoot>
    </table>
  </div>
  <p class="caption" id="country-capacity-note"><em>Примечание: *включая Великобританию, Швейцарию, Норвегию.</em></p>
  <p class="caption table-sources">Источники – составлено на основе данных
    ОЭСР (<a href="https://www.oecd.org/en/publications/implementing-the-oecd-framework-for-industry-s-net-zero-transition-in-thailand_b9978679-en.html">2026</a>);
    Hydrocarbon Processing (<a href="https://hydrocarbonprocessing.com/news/2025/10/china-aims-to-tackle-over-capacity-in-some-plastic-and-fiber-petrochemicals/">2025</a>);
    Industry Research (<a href="https://www.industryresearch.biz/market-reports/polymers-market-107897">2025</a>);
    FRED (<a href="https://fred.stlouisfed.org/series/CAPUTLN325211S">2026</a>);
    Cefic (<a href="https://cefic.org/app/uploads/2025/05/Cefic-Advancy-study-The-Competitiveness-of-the-European-Chemical-Industry.pdf">2025</a>);
    Government of India (<a href="https://chemindia.chemicals.gov.in/Publicationspdf/Statistics-at-a-Glance-2024.pdf">2024</a>);
    KCIA (<a href="https://kcia.kr/petrochemical-pr/petrochemical-story/petrochemical-mini-book">2024</a>);
    U.S.-Saudi Business Council (<a href="https://ussaudi.org/wp-content/uploads/2022/11/Petrochemical-EB-2022.pdf">2022</a>);
    JPCA (<a href="https://www.jpca.or.jp/statistics/annual/gousei.html">2024</a>);
    TPCB (<a href="https://www.tpcb.com.tw/taiwan-petrochemical-industry-guide/">2026</a>);
    ICIS (<a href="https://www.icis.com/explore/resources/news/2025/05/19/11102004/taiwan-crackers-to-run-at-60-70-of-capacity-in-2025-piat/">2025</a>);
    Tehran Times (<a href="https://www.tehrantimes.com/news/517742/Polymer-products-production-capacity-to-reach-16m-tons">2025</a>)
  </p><p><a href="${esc(csvPath)}" download>Скачать числовые данные CSV</a></p>`);
}

function renderMarketFacts() {
  const visual = document.querySelector('[data-source-visual="panel-01-p06"]');
  visual.innerHTML = `<div class="scenario-scroll">
    <table class="scenario-table market-facts" aria-label="Показатели мирового рынка крупнотоннажных полимеров">
      <tbody>
        <tr><th scope="row">~500 млрд долл.</th><td class="table-sources">Емкость рынка крупнотоннажных полимеров (Cognitive, <a href="https://www.cognitivemarketresearch.com/commodity-plastics-market-report">2026</a>; Grand View Research, <a href="https://www.grandviewresearch.com/industry-analysis/commodity-plastics-market">2026</a>; Chem&amp;Materials, <a href="https://www.towardschemandmaterials.com/insights/commodity-plastics-market">2025</a>)</td></tr>
        <tr><th scope="row">200 млрд долл.</th><td>Объемы международной торговли крупнотоннажными полимерами</td></tr>
        <tr><th scope="row">50% спроса</th><td>Сосредоточено в АТР</td></tr>
        <tr><th scope="row">300 млн тонн</th><td>Спроса на нефтяное сырье предъявляет производство полимеров</td></tr>
        <tr><th scope="row">15–20 млн тонн</th><td>Экспорт Саудовской Аравии, крупнейшего поставщика на мировом рынке</td></tr>
      </tbody>
    </table>
  </div>
  <figcaption><a href="/materials/polimery-2026/polimery-2026.pdf#page=6" target="_blank" rel="noopener">PDF, с. 6</a></figcaption>`;
}

function renderDemandIndex() {
  const visual = document.querySelector('[data-source-visual="figure-01-p06"]');
  const caption = visual.querySelector('figcaption');
  // Vertices traced from the two visible lines in each plot of the published figure.
  const periods = [
    {start: 2009, x: 168, width: 1186, base: 533, scale: 6.83,
      demand: [533,492,472,454,430,382,359,348,339,305,269,253,232,190,174,165],
      gdp: [533,497,469,442,420,404,395,372,343,313,288,316,260,228,199,170],
      exact: [{0:100,15:154},{0:100,11:132,15:153}]},
    {start: 1985, x: 198, width: 360, base: 264, scale: 1.49,
      demand: [264,254,249,241,231,214,208,195,186,162,154,134,115,101,78,60],
      gdp: [264,259,253,247,241,233,229,208,204,198,190,181,172,166,157,145],
      exact: [{0:100,15:237},{0:100,15:180}]}
  ];
  const colors = ['#1e6b6d', '#91b1ae'];
  const labels = ['Спрос на пластики', 'ВВП (ППС)'];
  const series = labels.map((label, index) => `<g id="demand-index-${index}" fill="${colors[index]}">
    ${periods.map((plot, plotIndex) => {
      const heights = index ? plot.gdp : plot.demand;
      const x = i => plot.x + i * plot.width / 15;
      return `<g${plotIndex ? '' : ' clip-path="url(#demand-index-main)"'}>
        <polyline fill="none" stroke="${colors[index]}" stroke-width="${plotIndex ? 4 : 5.5}" points="${heights.map((y,i) => `${x(i)},${y}`).join(' ')}"/>
        ${heights.map((y,i) => {
          const exact = plot.exact[index][i];
          return `<circle cx="${x(i)}" cy="${y}" r="${plotIndex ? 8 : 13}" fill="transparent"><title>${plot.start+i} · ${label}: ${exact ?? '≈ ' + Math.round(100 + (plot.base-y)/plot.scale)}</title></circle>`;
        }).join('')}
        ${Object.entries(plot.exact[index]).filter(([i]) => i !== '0').map(([i,value]) => `<text x="${x(Number(i))}" y="${heights[i]+(index ? 22 : -16)}" text-anchor="end" font-weight="700" pointer-events="none">${value}</text>`).join('')}
      </g>`;
    }).join('')}
  </g>`).join('');
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="90 0 1305 580" role="img" aria-labelledby="demand-index-title">
    <title id="demand-index-title">Индексы мирового спроса на пластики и ВВП по ППС с исторической врезкой</title>
    <defs><clipPath id="demand-index-main"><path d="M110 5H1390V565H110Z M178 25V285H579V25Z" clip-rule="evenodd"/></clipPath></defs>
    <g fill="#62747d" font-size="16">
      ${Array.from({length:8},(_,i) => `<path d="M168 ${533-i*68.3}H1354" stroke="#d4dddd"/><text x="158" y="${538-i*68.3}" text-anchor="end">${100+i*10}</text>`).join('')}
      ${[2009,2012,2015,2018,2021,2024].map((year,i) => `<text x="${168+i*237.2}" y="560" text-anchor="middle">${year}</text>`).join('')}
      <rect x="178" y="25" width="401" height="260" fill="#f4f3ef" stroke="#d4dddd"/>
      <text x="184" y="47" font-weight="700">1985–2000 (1985 = 100)</text>
      ${[100,150,200].map((value,i) => `<path d="M198 ${264-i*74.5}H559" stroke="#d4dddd"/><text x="194" y="${269-i*74.5}" text-anchor="end">${value}</text>`).join('')}
      <text x="198" y="284">1985</text><text x="366" y="284">1992</text><text x="558" y="284" text-anchor="end">2000</text>
    </g>
    ${series}
    <text x="168" y="516" font-weight="700" fill="#253238">100</text>
  </svg><div class="demand-series">
    ${labels.map((label,i) => `<label><input type="checkbox" checked aria-controls="demand-index-${i}"> ${label}</label>`).join('')}
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе данных Мирового банка (<a href="https://databank.worldbank.org/source/world-development-indicators">2025</a>); ОЭСР (<a href="https://www.oecd.org/en/publications/global-plastics-outlook_de747aef-en.html">2022</a>); Plastics Europe (<a href="https://plasticseurope.org/">2026</a>)</p>
    <p class="caption">В PDF видны два ряда. Население упомянуто в подписи рисунка. Значения со знаком «≈» считаны со шкалы.</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const line = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => line.style.display = control.checked ? '' : 'none');
  }
}

function renderRegionalDemand() {
  const visual = document.querySelector('[data-source-visual="figure-03-p08"]');
  const caption = visual.querySelector('figcaption');
  const names = ['Не-ОЭСР АТР', 'ОЭСР АТР', 'Ближний Восток', 'Африка', 'СНГ', 'Европа', 'Центр. и Юж. Америка', 'Северная Америка'];
  const colors = ['#1f6f70', '#8fafad', '#263238', '#65747b', '#f1f5f4', '#fff', '#e8d7c3', '#d6dfdd'];
  // Segment heights sampled from the original plot at a column edge, away from labels.
  const heights = [
    [204,42,16,20,12,128,36,136], [215,45,16,19,14,115,36,134],
    [216,45,16,20,16,114,35,132], [219,44,17,20,17,110,36,131],
    [226,41,17,21,16,108,35,130], [240,40,17,21,15,105,33,123],
    [243,36,18,22,14,106,30,125], [241,38,18,23,15,106,30,123],
    [233,41,19,23,15,108,30,125], [238,39,19,24,15,106,30,123],
    [244,37,19,24,17,101,29,123], [252,34,21,24,14,96,30,123],
    [250,37,21,25,15,98,30,118], [253,35,21,25,15,99,27,119],
    [257,33,21,25,17,96,28,117], [258,34,21,26,16,95,28,116]
  ];
  const printed = {2009:{0:34,1:7,5:22,6:6,7:22},2015:{0:41,1:6,5:18,6:5,7:21},2020:{0:42,1:6,5:16,6:5,7:20},2024:{0:43,1:6,5:16,6:5,7:19}};
  const sources = `ОЭСР (<a href="https://www.oecd.org/en/publications/global-plastics-outlook_de747aef-en.html">2022</a>); EUROMAP (<a href="https://www.euromap.org/markets/market-data">2025</a>); Plastics Europe (<a href="https://plasticseurope.org/">2026</a>)`;
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="scenario-scroll">
    <table class="scenario-table" aria-label="Рост спроса по регионам, млн тонн">
      <thead><tr><th scope="col">Рост спроса</th><th scope="col">Регион</th><th scope="col">2009, млн тонн</th><th scope="col">2024, млн тонн</th></tr></thead>
      <tbody><tr><th scope="rowgroup" rowspan="2">В развивающихся странах</th><th scope="row">Не-ОЭСР АТР</th><td>85</td><td>168</td></tr>
        <tr><th scope="row">Африка и Ближний Восток</th><td>15</td><td>30</td></tr></tbody>
      <tbody><tr><th scope="rowgroup" rowspan="2">В развитых странах</th><th scope="row">Северная Америка</th><td>55</td><td>75</td></tr>
        <tr><th scope="row">Европа</th><td>54</td><td>56</td></tr></tbody>
    </table></div><p class="caption table-sources">Источники – составлено на основе ${sources}</p>
    <svg class="demand-chart" viewBox="0 0 1450 695" role="img" aria-labelledby="region-demand-title">
      <title id="region-demand-title">Распределение мирового спроса на полимеры по регионам, 2009–2024 годы</title>
      <g fill="#62747d" font-size="17">
        ${[100,80,60,40,20,0].map((n,i) => `<path d="M75 ${25+i*118.8}H1420" stroke="#d4dddd"/><text x="65" y="${31+i*118.8}" text-anchor="end">${n}%</text>`).join('')}
        ${heights.map((_,i) => `<text x="${111+i*83}" y="652" text-anchor="middle">${2009+i}</text>`).join('')}
      </g>
      ${names.map((name,region) => `<g id="regional-demand-${region}">${heights.map((row,i) => {
        const year = 2009 + i;
        const x = 84 + 83*i;
        const y = 25 + row.slice(0,region).reduce((sum,height) => sum + height,0);
        const exact = printed[year]?.[region];
        const value = exact ?? '≈ ' + Math.round(row[region]*100/594);
        return `<rect x="${x}" y="${y}" width="55" height="${row[region]}" fill="${colors[region]}"${region === 5 ? ' stroke="#d4dddd"' : ''}><title>${year} · ${name}: ${value}%</title></rect>
        ${exact === undefined ? '' : `<text x="${x+27.5}" y="${y+row[region]/2+5}" font-size="16" font-weight="700" fill="${region===0?'#fff':'#263238'}" text-anchor="middle" pointer-events="none">${exact}%</text>`}`;
      }).join('')}</g>`).join('')}
    </svg><div class="demand-series">${names.map((name,i) => `<label><input type="checkbox" checked aria-controls="regional-demand-${i}"> <span class="region-key" style="background:${colors[i]}" aria-hidden="true"></span> ${name}</label>`).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе данных ${sources}</p>
    <p class="caption">Подписанные доли перенесены из PDF. Остальные доли в подсказках оценены по шкале и отмечены «≈».</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const series = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => series.style.display = control.checked ? '' : 'none');
  }
}

function renderSectorDemand() {
  const visual = document.querySelector('[data-source-visual="figure-04-p09"]');
  const caption = visual.querySelector('figcaption');
  const polymers = [
    ['ПЭ', 'Полиэтилен', 125], ['ПП', 'Полипропилен', 93], ['ПВХ', 'Поливинилхлорид', 56],
    ['ПЭТ', 'Полиэтилентерефталат', 37], ['ПС, EPS', 'Полистирол (вкл. EPS)', 20], ['Все полимеры', 'В среднем', 331]
  ];
  const sectors = [
    ['Упаковка', '#1f6f70', [46,23,10,48,25,39]],
    ['Строительство', '#8fafad', [17,19,56,6,5,20]],
    ['Машиностроение', '#c9824b', [17,28,3,10,8,13]],
    ['Электротехника и электроника', '#e8d7c3', [6,8,10,9,37,10]],
    ['Потребительские товары и прочее', '#65747b', [8,17,7,20,20,6]],
    ['Сельское хозяйство', '#d6dfdd', [4,4,7,5,3,5]],
    ['Прочие отрасли', '#263238', [2,1,7,2,2,7]]
  ];
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="sector-chart">
    <div>
      <label>Полимер <select id="sector-polymer">${polymers.map(([name, full], i) => `<option value="${i}"${i===5?' selected':''}>${i===5?name:full}</option>`).join('')}</select></label>
      <svg viewBox="0 0 220 220" role="img" aria-labelledby="sector-chart-title"></svg>
      <ul class="sector-legend"></ul>
    </div>
    <div class="scenario-scroll" tabindex="0" role="region" aria-label="Структура потребления по полимерам">
      <table class="scenario-table" aria-label="Доли отраслей в потреблении каждого полимера">
        <thead><tr><th scope="col">Отрасль</th>${polymers.map(([name, full]) => `<th scope="col" title="${full}">${name}</th>`).join('')}</tr></thead>
        <tbody>${sectors.map(([name,,shares]) => `<tr><th scope="row">${name}</th>${shares.map((share,i) => `<td${i<5&&share===Math.max(...sectors.map(([, , values])=>values[i]))?' class="sector-peak"':''}>${share}%</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Объем, млн т</th>${polymers.map(([,,volume])=>`<td>~${volume}</td>`).join('')}</tr></tfoot>
      </table>
    </div>
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе ОЭСР (<a href="https://www.oecd.org/en/publications/global-plastics-outlook_de747aef-en.html">2022</a>); ICIS (<a href="https://www.icis.com/explore/services/supply-and-demand-database/">2026</a>); Plastics Europe (<a href="https://plasticseurope.org/knowledge-hub/plastics-the-facts-2022/">2022</a>)</p>`);
  const selection = visual.querySelector('select');
  const chart = visual.querySelector('svg');
  const legend = visual.querySelector('.sector-legend');
  const render = () => {
    const index = Number(selection.value);
    const [name,,volume] = polymers[index];
    let offset = 0;
    const arcs = sectors.map(([sector,color,shares]) => {
      const share = shares[index];
      const arc = `<circle cx="110" cy="110" r="77" fill="none" stroke="${color}" stroke-width="38" pathLength="100" stroke-dasharray="${share-.35} ${100-share+.35}" stroke-dashoffset="${-offset}" transform="rotate(-90 110 110)"><title>${sector}: ${share}%</title></circle>`;
      offset += share;
      return arc;
    }).join('');
    chart.innerHTML = `<title id="sector-chart-title">${name}: структура потребления в 2024 году</title>${arcs}
      <g fill="#253238" text-anchor="middle" pointer-events="none"><text x="110" y="106" font-size="24" font-weight="700">~${volume}</text><text x="110" y="132" font-size="13">млн т в 2024</text></g>`;
    legend.innerHTML = sectors.map(([sector,color,shares]) => `<li><span class="region-key" style="background:${color}" aria-hidden="true"></span> ${sector}<strong>${shares[index]}%</strong></li>`).join('');
  };
  selection.addEventListener('change', render);
  render();
}

function renderCircularEconomy() {
  const visual = document.querySelector('[data-source-visual="figure-05-p10"]');
  const caption = visual.querySelector('figcaption');
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="cycle-diagram" role="group" aria-label="Биопластмассы и переработка связаны с экономикой замкнутого цикла, от которой показан переход к депластификации">
    <div><h3 class="cycle-card">Производство биопластмасс</h3>
      <ul><li>Биосырьё</li><li>Биоразлагаемость</li></ul></div>
    <span class="cycle-link cycle-input" aria-hidden="true">→</span>
    <span class="cycle-link cycle-mobile-arrow" aria-hidden="true">↓</span>
    <h3 class="cycle-card cycle-core">Экономика замкнутого цикла для пластиков</h3>
    <span class="cycle-link cycle-input" aria-hidden="true">←</span>
    <div class="cycle-recycling"><h3 class="cycle-card">Расширение переработки пластиковых отходов</h3>
      <ul><li>Вовлечение отходов в экономику</li><li>Использование вторичного сырья вместо первичных крупнотоннажных полимеров</li></ul></div>
    <span class="cycle-link cycle-down" aria-hidden="true">↓</span>
    <div class="cycle-reduction"><h3 class="cycle-card">Депластификация</h3>
      <ul><li>Регулирование потребления</li><li>Замещение альтернативными материалами</li></ul></div>
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе Plastics Europe (<a href="https://plasticseurope.org/wp-content/uploads/2022/06/PlasticsEurope-CircularityReport-2022_2804-Light.pdf">2022</a>); ООН (<a href="https://www.unido.org/plastic-circular-economy/our-approach">2026</a>); ALPLA (<a href="https://sustainability.alpla.com/ru/ekonomika-zamknutogo-cikla">2026</a>)</p>`);
}

function renderWasteChart() {
  const visual = document.querySelector('[data-source-visual="figure-06-p11"]');
  const caption = visual.querySelector('figcaption');
  // Generation and shares are printed in the PDF. Recycling heights were read from its left scale.
  const regions = [
    ['ЕС', '', 30, 7.5, 362, 558], ['США', '', 37, 6, 286, 626],
    ['Япония и', 'Юж. Корея', 16, 26.8, 503, 612], ['Китай', '', 55, 16.2, 105, 510],
    ['Индия', '', 10, 20.5, 558, 616], ['Прочий АТР', '', 28, 8.4, 377, 625],
    ['Сауд. Аравия,', 'ОАЭ', 3, 1, 626, 658], ['Россия', '', 4, 2.5, 615, 657]
  ];
  const x = index => 177 + index * 164;
  const baseline = 660;
  const plotHeight = 605;
  const shareFormat = new Intl.NumberFormat('ru', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const fullName = (first, second) => [first, second].filter(Boolean).join(' ');
  const rows = [
    ['waste-generated', 'Генерация отходов, млн т', '#1e6b6d'],
    ['waste-recycled', 'Переработано во вторсырьё, млн т', '#91b1ae'],
    ['waste-share', 'Доля вторполимеров в потреблении, % (правая ось)', '#c9824b']
  ];
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="25 0 1450 735" role="img" aria-labelledby="waste-chart-title">
    <title id="waste-chart-title">Генерация и переработка полимерных отходов и доля вторполимеров, 2024 год</title>
    <g fill="#62747d" font-size="17">
      <text x="95" y="37">млн т</text><text x="1405" y="37" text-anchor="end">%</text>
      ${Array.from({length:7},(_,i) => {
        const y = baseline - i*plotHeight/6;
        return `<path d="M95 ${y}H1405" stroke="#d4dddd"/><text x="84" y="${y+6}" text-anchor="end">${i*10}</text>${i%2===0?`<text x="1416" y="${y+6}">${i*5}%</text>`:''}`;
      }).join('')}
      ${regions.map(([first,second],i) => `<text x="${x(i)}" y="690" text-anchor="middle">${first}${second?`<tspan x="${x(i)}" dy="27">${second}</tspan>`:''}</text>`).join('')}
    </g>
    <g id="waste-generated" fill="#1e6b6d">
      ${regions.map(([first,second,total,,top,recycled],i) => `<rect x="${x(i)-34.5}" y="${top}" width="69" height="${baseline-top}"/>
        <rect x="${x(i)-34.5}" y="${top}" width="69" height="${recycled-top}" fill="transparent"><title>${fullName(first,second)} · Генерация отходов: ${total} млн т</title></rect>
        <text x="${x(i)}" y="${top-12}" fill="#263238" font-size="18" font-weight="700" text-anchor="middle">${total}</text>`).join('')}
    </g>
    <g id="waste-recycled" fill="#91b1ae">
      ${regions.map(([first,second,,,,top],i) => `<rect x="${x(i)-34.5}" y="${top}" width="69" height="${baseline-top}"/>
        <rect x="${x(i)-34.5}" y="${Math.min(top,baseline-12)}" width="69" height="${Math.max(12,baseline-top)}" fill="transparent"><title>${fullName(first,second)} · Переработано во вторсырьё: ≈ ${shareFormat.format((baseline-top)*60/plotHeight)} млн т</title></rect>`).join('')}
    </g>
    <g id="waste-share" fill="#c9824b">
      ${regions.map(([first,second,,share],i) => {
        const px = x(i) + (i>=6 ? 34 : 0);
        const py = baseline - share*plotHeight/30;
        const value = shareFormat.format(share) + '%';
        return `<path d="M${px} ${py-12}l12 12-12 12-12-12Z"><title>${fullName(first,second)} · Доля вторполимеров: ${value}</title></path>
          <text x="${px+(i>=6?24:0)}" y="${py+(i>=6?5:-20)}" font-size="16" font-weight="700" text-anchor="${i>=6?'start':'middle'}" pointer-events="none">${value}</text>`;
      }).join('')}
    </g>
  </svg><div class="demand-series">${rows.map(([id,label,color]) => `<label><input type="checkbox" checked aria-controls="${id}"> <span class="region-key" style="background:${color}" aria-hidden="true"></span> ${label}</label>`).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источники – составлено на основе Plastics Europe (<a href="https://plasticseurope.org/">2026</a>); US EPA (<a href="https://www.epa.gov/facts-and-figures-about-materials-waste-and-recycling/national-overview-facts-and-figures-materials#NationalPicture">2025</a>); ЮНЕП (<a href="https://www.unep.org/topics/chemicals-and-pollution-action/plastic-pollution">2026</a>); национальных источников (<a href="https://www.pwmi.or.jp/ei/plastic_recycling_2022.pdf">2022</a>; <a href="https://ecfor.ru/publication/perspektivy-pererabotki-plastikovyh-othodov-v-rossii/">2025</a>; <a href="https://library.me.go.kr/#/search/detail/5924886">2026a</a>; <a href="https://www.mwan.gov.sa/en">2026b</a>)</p>
    <p class="caption">Объёмы генерации и доли перенесены из подписей PDF. Объёмы переработки считаны по левой шкале и отмечены «≈» в подсказках.</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const series = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => series.style.display = control.checked ? '' : 'none');
  }
}

function renderProductionRegions() {
  const visual = document.querySelector('[data-source-visual="figure-07-p14"]');
  const caption = visual.querySelector('figcaption');
  const regions = ['Центральная и Южная Америка','Иран','ОАЭ','Саудовская Аравия','Россия','Прочий АТР','Индия','Китай','Корея','Япония','ЕС+','США'];
  const colors = ['#263238','#d6dfdd','#65747b','#c9824b','#d6dfdd','#8fafad','#e8d7c3','#173847','#d6dfdd','#f1f5f4','#65747b','#1f6f70'];
  // Segment boundaries measured on the published chart.
  const bands = [
    [38,63,73,79,104,113,162,169,259,321,356,503], [38,62,72,79,109,119,167,177,280,338,375,505],
    [38,61,72,79,108,119,165,178,294,352,385,510], [38,60,71,79,112,122,167,182,313,371,400,515],
    [38,59,70,78,112,122,167,184,316,373,401,516], [38,58,69,77,110,120,163,182,327,382,409,521],
    [38,56,68,76,109,119,161,183,330,387,413,520], [38,56,67,76,111,120,163,186,335,393,418,522],
    [38,54,67,75,109,119,162,186,335,396,421,525], [38,55,68,76,111,122,167,195,325,387,411,515],
    [38,55,68,76,111,122,164,194,332,393,417,515], [38,55,69,77,110,124,166,199,339,395,416,513],
    [38,54,68,76,107,121,164,199,341,400,420,515], [38,53,67,76,110,123,167,202,342,399,417,514],
    [38,54,69,79,114,128,173,211,348,401,417,513], [38,54,69,79,112,126,174,208,357,400,415,510]
  ];
  const printed = {2009:{5:9,7:16,8:11,9:6,10:26,11:19},2024:{3:6,5:8,6:6,7:26,8:8,10:17,11:18}};
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="50 0 1380 675" role="img" aria-labelledby="production-regions-title">
    <title id="production-regions-title">Доли стран и регионов в производстве полимеров, 2009–2024 годы</title>
    <g fill="#62747d" font-size="17">${[100,80,60,40,20,0].map((n,i)=>`<path d="M116 ${38+i*115}H1393" stroke="#d4dddd"/><text x="105" y="${44+i*115}" text-anchor="end">${n}%</text>`).join('')}
    ${bands.map((_,i)=>`<text x="${156+i*79.8}" y="645" text-anchor="middle">${2009+i}</text>`).join('')}</g>
    ${regions.map((region,r)=>`<g id="production-region-${r}">${bands.map((column,i)=>{
      const x=130+i*79.8, y=column[r], height=(column[r+1]??613)-y;
      const exact=printed[2009+i]?.[r];
      return `<rect x="${x}" y="${y}" width="52" height="${height}" fill="${colors[r]}"><title>${2009+i} · ${region}: ${exact??'≈ '+Math.round(height*100/575)}%</title></rect>
        ${exact===undefined?'':`<text x="${x+26}" y="${y+height/2+5}" font-size="16" font-weight="700" fill="${[7,10,11].includes(r)?'#fff':'#263238'}" text-anchor="middle" pointer-events="none">${exact}%</text>`}`;
    }).join('')}</g>`).join('')}
  </svg><div class="demand-series">${regions.map((name,i)=>`<label><input type="checkbox" checked aria-controls="production-region-${i}"> <span class="region-key" style="background:${colors[i]}" aria-hidden="true"></span> ${name}</label>`).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе данных <a href="https://www.oecd.org/en/publications/global-plastics-outlook_de747aef-en.html">ОЭСР</a> и <a href="https://plasticseurope.org/">Plastics Europe</a></p>
    <p class="caption">Подписанные доли перенесены из PDF. Остальные доли в подсказках считаны по шкале и отмечены «≈».</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const series = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => series.style.display = control.checked ? '' : 'none');
  }
}

function renderWorldProjects() {
  const visual = document.querySelector('[data-source-visual="table-03-p14"]');
  const continuation = document.querySelector('[data-source-visual="table-03-p15"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'world-projects-caption';
  const links = caption.querySelector('a');
  links.after(' ', continuation.querySelector('figcaption a'));
  const rows = [
    ['Китай','Huajin Aramco (HAPCO)','Saudi Aramco 30%, Xincheng 19%, NORINCO 51%','11–12','1 млн тонн этилена + 1 млн тонн пропилена',2026],
    ['Китай','SABIC Fujian / Sino-Saudi Gulei','SABIC 51% + Fujian Energy 49%','6,4','1,8 млн тонн этилена',2026],
    ['Китай','Tahe Refining & Chemicals Upgrade','Sinopec','4','0,8 млн тонн этилена + 0,8 млн тонн аромат.',2029],
    ['Китай','Gulei Phase II','Sinopec 25% + Saudi Aramco 25% + FCPL 50%','10*','1,5 млн тонн этилена + 2 млн тонн аромат.',2029],
    ['ОАЭ','Borouge 4','ADNOC, Borealis','6,2','+1,4 млн тонн по ПЭ',2028],
    ['Саудовская Аравия','Amiral','Saudi Aramco 62,5% + TotalEnergies 37,5%','11','1 млн тонн ПЭ',2027],
    ['Саудовская Аравия','YASREF Expansion','Saudi Aramco 62,5% + Sinopec 37,5%','4','1,8 млн тонн этилена + 1,5 млн тонн аромат.',2030],
    ['Катар','Ras Laffan Petrochemicals','QatarEnergy 70% + Chevron Phillips 30%','6','2 млн тонн ПЭ',2027],
    ['США','Golden Triangle Polymers Plant','QatarEnergy 49% + Chevron Phillips 51%','8,5','2 млн тонн ПЭ',2027],
    ['Индия','Bina refinery petrochemical expansion','BPCL','6','1,2 млн тонн этилена',2028]
  ];
  const headings = ['Страна','Проект','Компании','Инвестиции, млрд долл.','Основные мощности','Год'];
  visual.replaceChildren(caption);
  continuation.remove();
  caption.insertAdjacentHTML('afterend', `<div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="world-projects-caption">
    <table class="scenario-table" aria-labelledby="world-projects-caption" aria-describedby="world-projects-note">
      <thead><tr>${headings.map((label,i)=>i===0||i===1||i===5?`<th scope="col" aria-sort="none"><button class="th-sort" type="button" data-sort="${i}" data-type="${i===5?'number':'text'}">${label}</button></th>`:`<th scope="col">${label}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([country,project,companies,amount,capacity,year])=>`<tr data-row><th scope="row">${esc(country)}</th><td style="white-space:normal">${esc(project)}</td><td style="white-space:normal">${esc(companies)}</td><td>${amount}</td><td style="white-space:normal">${capacity}</td><td data-v="${year}">${year}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="caption" id="world-projects-note"><em>Примечание: *включает инвестиции в НПЗ и логистическую инфраструктуру</em></p>
    <p class="caption table-sources">Источники – составлено на основе Energies Media (<a href="https://energiesmedia.com/china-greenlights-major-complex-for-2026-launch/">2025</a>); CommoPlast (<a href="https://commoplast.com/news/details/14317/">2024</a>); GPCA (<a href="https://gpcachem.org/2025/03/27/usd-12-billion-huajin-aramco-petrochemical-project-60-complete/">2025</a>); NS Energy (<a href="https://www.nsenergybusiness.com/company-news/aramco-sinopec-and-fpcl-break-ground-on-fujian-gulei-phase-ii-project/">2024</a>); Argus (<a href="https://www.argusmedia.com/es/news-and-insights/latest-market-news/2488663-india-s-bpcl-eyes-2028-finish-for-bina-refinery-upgrade">2023</a>); TotalEnergies (<a href="https://totalenergies.com/company/projects/oil/amiral-petrochemical-complex-satorp-saudi-arabia">2026</a>); Aramco (<a href="https://www.aramco.com/en/news-media/news/2025/aramco-sinopec-and-yasref-sign-venture-framework-agreement-for-planned-petrochemical-expansion">2025</a>); Golden Triangle Polymers (<a href="https://www.goldentrianglepolymers.com/">2026</a>)</p>`);
}

function renderFeedstockDemand() {
  const visual = document.querySelector('[data-source-visual="figure-08-p15"]');
  const caption = visual.querySelector('figcaption');
  const years = [1980, 1990, 2000, 2010, 2015, 2020, 2021, 2022, 2023, 2024];
  const names = ['Нефтяное сырьё','Газовое сырьё','Угольное сырьё','Вторичное сырьё','Биосырьё'];
  const colors = ['#65747b','#1f6f70','#5c4033','#c9824b','#e8d7c3'];
  // Boundaries are measured from the published plot, bottom to top.
  const bands = [
    [559,426,415,414,413,413], [559,388,364,357,356,356],
    [559,312,278,268,265,265], [559,250,202,186,169,168],
    [559,248,186,168,146,145], [559,251,168,145,122,121],
    [559,253,167,143,112,111], [559,258,168,145,111,110],
    [559,264,168,146,114,113], [559,260,159,136,99,98]
  ];
  const printed = {1980: {0:134}, 2024: {0:301,1:102,2:23,3:37}};
  const x = index => 256 + index * 111.5;
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="135 0 1220 615" role="img" aria-labelledby="feedstock-title">
    <title id="feedstock-title">Потребление сырья мировой отраслью полимеров, 1980–2024 годы</title>
    <g fill="#62747d" font-size="16"><text x="200" y="44">млн т</text>
      ${Array.from({length:6},(_,i) => `<path d="M200 ${559-i*99.3}H1315" stroke="#d4dddd"/><text x="191" y="${564-i*99.3}" text-anchor="end">${i*100}</text>`).join('')}
      ${years.map((year,i) => `<text x="${x(i)}" y="585" text-anchor="middle">${year}</text>`).join('')}
    </g>
    ${names.map((name,r) => `<g id="feedstock-${r}">${bands.map((column,i) => {
      const top = column[r+1], height = column[r]-top;
      if (!height) return '';
      const exact = printed[years[i]]?.[r];
      const value = exact ?? '≈ ' + Math.round(height*100/99.3);
      return `<rect x="${x(i)-32.5}" y="${top}" width="65" height="${height}" fill="${colors[r]}"><title>${years[i]} · ${name}: ${value} млн т</title></rect>
        ${exact===undefined?'':`<text x="${x(i)}" y="${top+height/2+5}" font-size="16" font-weight="700" fill="${r===0||r===2?'#fff':'#172c34'}" text-anchor="middle" pointer-events="none">${exact}</text>`}`;
    }).join('')}</g>`).join('')}
    <g id="feedstock-totals" fill="#263238" font-size="16" font-weight="700" text-anchor="middle" pointer-events="none">
      <text x="${x(0)}" y="398">147</text><text x="${x(9)}" y="84">464</text>
    </g>
  </svg><div class="demand-series">${names.map((name,i) => `<label><input type="checkbox" checked aria-controls="feedstock-${i}"> <span class="region-key" style="background:${colors[i]}" aria-hidden="true"></span> ${name}</label>`).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе IEA World Energy Statistics (<a href="https://www.iea.org/data-and-statistics/data-product/world-energy-statistics">2026</a>); Plastics Europe</p>
    <p class="caption">Числовые подписи перенесены из PDF. Остальные значения считаны по шкале и отмечены «≈» в подсказках.</p>`);
  wireFeedstockSeries(visual, '#feedstock-totals');
}

function wireFeedstockSeries(visual, totalsSelector) {
  const controls = [...visual.querySelectorAll('input[aria-controls]')];
  const totals = visual.querySelector(totalsSelector);
  for (const control of controls) {
    const series = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => {
      series.style.display = control.checked ? '' : 'none';
      totals.style.display = controls.every(input => input.checked) ? '' : 'none';
    });
  }
}

function renderProducerFeedstock() {
  const visual = document.querySelector('[data-source-visual="figure-09-p16"]');
  const caption = visual.querySelector('figcaption');
  const series = [
    ['Нефтяное сырьё', '#65747b'], ['Газовое сырьё', '#1d6b6d'],
    ['Угольное сырьё', '#583c30'], ['Вторичное сырьё', '#c9824b'],
    ['Биосырьё', '#e8d7c3']
  ];
  // Segment boundaries in the published chart, from the baseline upwards.
  const producers = [
    ['Китай', 96, [566,186,186,108,69,69], {0:73,2:15}],
    ['США', 80, [566,428,163,163,150,150], {1:51}],
    ['ЕС', 57, [566,309,307,307,268,268], {0:49}],
    ['Корея', 49, [566,324,324,321,313,313], {0:46}],
    ['Япония', 26, [566,446,446,441,433,433], {0:23}],
    ['Саудовская Аравия', 21, [566,534,458,458,458,458], {1:15}],
    ['Индия', 20, [566,479,479,463,463,463], {0:17}],
    ['Таиланд', 17, [566,490,479,479,479,479], {0:14}],
    ['Тайвань', 16, [566,480,480,480,480,480], {0:16}],
    ['Иран', 13, [566,557,500,500,500,500], {1:11}],
    ['Россия', 10, [566,519,514,514,513,513], {0:9}],
    ['ОАЭ', 6, [566,555,535,535,535,535], {1:4}]
  ];
  const x = index => 224 + index * 96.2;
  const number = new Intl.NumberFormat('ru', {maximumFractionDigits: 1});
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="118 0 1252 628" role="img" aria-labelledby="producer-feedstock-title">
    <title id="producer-feedstock-title">Сырьевая корзина производства крупнотоннажных полимеров по крупнейшим производителям</title>
    <g fill="#62747d" font-size="16"><text x="176" y="26">млн т</text>
      ${Array.from({length:6}, (_, i) => `<path d="M176 ${566-i*104}H1331" stroke="#d4dddd"/><text x="166" y="${571-i*104}" text-anchor="end">${i*20}</text>`).join('')}
      ${producers.map(([name], i) => `<text x="${x(i)}" y="591" text-anchor="middle">${i===5?'Саудовская<tspan x="'+x(i)+'" dy="24">Аравия</tspan>':name}</text>`).join('')}
    </g>
    ${series.map(([label, color], r) => `<g id="producer-feedstock-${r}">${producers.map(([name, , bands, printed], i) => {
      const top = bands[r+1], height = bands[r]-top;
      if (!height) return '';
      const exact = printed[r];
      const value = exact ?? '≈ ' + number.format(height/5.2);
      return `<rect x="${x(i)-29}" y="${top}" width="58" height="${height}" fill="${color}"><title>${name} · ${label}: ${value} млн т</title></rect>
        ${exact===undefined?'':`<text x="${x(i)}" y="${top+height/2+5}" font-size="16" font-weight="700" fill="${r===0||r===2?'#fff':'#172c34'}" text-anchor="middle" pointer-events="none">${exact}</text>`}`;
    }).join('')}</g>`).join('')}
    <g id="producer-feedstock-totals" fill="#263238" font-size="16" font-weight="700" text-anchor="middle" pointer-events="none">
      ${producers.map(([, total, bands], i) => `<text x="${x(i)}" y="${bands.at(-1)-15}">${total}</text>`).join('')}
    </g>
  </svg><div class="demand-series">${series.map(([label,color], i) => `<label><input type="checkbox" checked aria-controls="producer-feedstock-${i}"> <span class="region-key" style="background:${color}" aria-hidden="true"></span> ${label}</label>`).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе IEA World Energy Statistics; Plastics Europe; национальных источников</p>
    <p class="caption">Числовые подписи перенесены из PDF. Остальные значения считаны по шкале и отмечены «≈» в подсказках.</p>`);
  wireFeedstockSeries(visual, '#producer-feedstock-totals');
}

function renderSupportMeasures() {
  const visual = document.querySelector('[data-source-visual="table-04-p18"]');
  const continuation = document.querySelector('[data-source-visual="table-04-p19"]');
  const indiaMinistry = '<a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2197935&amp;reg=48&amp;lang=2">2025</a>';
  const groups = [
    ['Королевство Саудовская Аравия', [
      ['Саудовский фонд промышленного развития (Saudi Industrial Development Fund – SIDF)', [
        ['Механизм', 'льготное финансирование до 75% стоимости проекта'],
        ['Срок действия', 'до 20 лет, включая отсрочку погашения на инвестиционной стадии и гибкие графики выплат'],
        ['Масштаб использования', 'в 2024 году фонд одобрил 28 кредитов (23% от общего количества выданных кредитов) в химической индустрии на сумму 776 млн саудовских риалов (SIDF, <a href="https://www.sidf.gov.sa/Publication/Reports">2024</a>)']
      ]],
      ['Программа Вафра (Wafrah)', [
        ['Цель', 'стимулирование внутреннего потребления полипропилена'],
        ['Эффект', 'реализация программы сопровождалась ростом спроса более чем на 40% и обеспечила загрузку существующих производственных мощностей на уровне 27% (ArabNews, <a href="https://www.arabnews.com/node/2605535/business-economy#:~:text=Eligible%20investors%20under%20the%20program,value%20%E2%80%94%20whichever%20is%20higher">2025</a>)']
      ]]
    ]],
    ['Китай', [
      ['План действий по интенсификации модернизации старых предприятий нефтехимической промышленности (2026–2029 гг.)', [
        ['Цель', 'реконструкция и модернизация действующих мощностей (выявлено около 1600 объектов) (CarbonBrief, <a href="https://www.carbonbrief.org/china-briefing-16-april-2026-billions-for-grid-petrochemical-plan-chinas-high-seas-bid/#:~:text=Petrochemical%20plan%20published">2026</a>)'],
        ['Механизм', 'программы обновления оборудования, стимулирование технологических инноваций и механизмы перекредитования для технологической трансформации. Объем кредитной линии был увеличен – 1,2 трлн юаней, процентная ставка – 1,25%'],
        ['Масштаб использования', 'по состоянию на конец ноября 2025 года банки заключили соглашения о финансировании модернизации оборудования с более чем 700 предприятиями нефтехимии на сумму свыше 330 млрд юаней (News.cn, <a href="https://www.news.cn/local/20260406/aed2b918238940eba0f69a556ce820bc/c.html">2026</a>)']
      ]],
      ['Льготная ставка налога на прибыль в 15% для высокотехнологичных предприятий', [
        ['Механизм', 'право высокотехнологичных предприятий на сниженную ставку по налогу на прибыль в размере 15% (PWC, <a href="https://taxsummaries.pwc.com/peoples-republic-of-china/corporate/taxes-on-corporate-income">2025</a>)'],
        ['Пример реализации', 'получение в 2022 году компанией Rongsheng, развивающей высокотехнологичные R&amp;D-центры и корпоративные технологические платформы, государственных субсидий в объеме около 2,36 млрд юаней (ITIF, <a href="https://itif.org/publications/2024/04/15/how-innovative-is-china-in-the-chemicals-industry/">2024</a>)']
      ]]
    ]],
    ['Южная Корея', [
      ['Дорожная карта реструктуризации нефтехимической отрасли', [
        ['Цель', 'сокращение производственных мощностей и повышение экономической эффективности и конкурентоспособности сектора (S&amp;P, <a href="https://www.spglobal.com/energy/en/news-research/latest-news/crude-oil/022526-south-korea-approves-over-146-bil-aid-package-for-petrochemical-sector">2026</a>)'],
        ['Механизм', 'закрытие завода NCC (Lotte Chemical) по производству этилена мощностью 1,1 млн тонн в год и объединение предприятий Lotte Chemical с Hyundai Chemical, а также реструктуризация нефтехимических промышленных комплексов в Сосане, Ульсане и Йосу (The Korea Times, <a href="https://www.koreatimes.co.kr/business/companies/20251222/petrochemical-firms-to-cut-37-mil-tons-in-ncc-capacity-through-restructuring-minister">2025</a>)']
      ]],
      ['Программа поддержки для обеспечения поставок нафты', [
        ['Механизм', 'субсидирование 50% разницы в ценах между уровнем до начала эскалации конфликта на Ближнем Востоке весной 2026 года и фактическими затратами на импорт нафты, сжиженный нефтяной газ и конденсат, этилен и пропилен, а также запрет на экспорт нафты (ICIS, <a href="https://www.icis.com/explore/resources/news/2026/04/16/11198475/south-korea-launches-support-program-to-secure-naphtha-supplies/">2026</a>)'],
        ['Масштаб использования', 'объем поддержки в рамках временной антикризисной меры составляет 674,4 млрд вон']
      ]]
    ]],
    ['Индия', [
      ['Специализированные интегрированные промышленные зоны для нефтепереработки, химии и нефтехимии', [
        ['Механизм', 'развитие инвестиционных регионов в нефтегазовой, химической и нефтехимической отраслях, парков пластмасс, содействие привлечению 100% прямых иностранных инвестиций по упрощенной процедуре (Ministry of Petroleum &amp; Natural Gas, <a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2066135&amp;reg=48&amp;lang=2">2024</a>)'],
        ['Масштаб использования', 'привлечение в химическую и нефтехимическую промышленность инвестиций в размере 12,4 трлн рупий к 2025 году, 18,6 трлн рупий – к 2030 году, 24,8 трлн рупий – к 2035 году (UJA, <a href="https://uja.in/blog/market-reports/chemical-petrochemical-industry-in-india/">2024</a>)']
      ]],
      ['Пластиковые парки', [
        ['Цель', `создание пластиковых парков посредством консолидации мощностей предприятий по переработке пластмасс для увеличения производства, экспорта и инвестиций в секторе (Ministry of Chemicals and Fertilizers, ${indiaMinistry})`],
        ['Механизм', 'правительственные гранты в объеме до 50% от стоимости проекта, но не более 40 крор рупий на проект']
      ]],
      ['Центры передового опыта', [
        ['Цель', `содействие научно-исследовательским и опытно-конструкторским работам в химической и нефтехимической отраслях с целью разработки новых применений полимеров, химикатов и пластмасс за счет модернизации существующих производственных процессов (Ministry of Chemicals and Fertilizers, ${indiaMinistry})`],
        ['Механизм', 'правительственная поддержка в размере до 50% от стоимости проекта, но не более 5 крор рупий']
      ]]
    ]]
  ];
  visual.innerHTML = `<figcaption id="support-caption"><span>Таблица 4 – Меры государственной поддержки нефтехимии в ключевых странах-конкурентах России</span>
    <span><a href="/materials/polimery-2026/polimery-2026.pdf#page=18">PDF, с. 18</a> · <a href="/materials/polimery-2026/polimery-2026.pdf#page=19">с. 19</a></span></figcaption>
    <label class="demand-series">Страна <select aria-controls="support-measures"><option value="">Все страны</option>
      ${groups.map(([country], index) => `<option value="${index}">${country}</option>`).join('')}</select></label>
    <div class="scenario-scroll"><table class="scenario-table support-table" id="support-measures" aria-labelledby="support-caption">
      <thead><tr><th scope="col">Страна</th><th scope="col">Мера поддержки</th><th scope="col">Описание меры поддержки</th></tr></thead>
      ${groups.map(([country, rows]) => `<tbody>${rows.map(([measure, details], index) => `<tr>
        ${index === 0 ? `<th scope="rowgroup" rowspan="${rows.length}">${country}</th>` : ''}
        <th scope="row">${measure}</th><td class="table-sources">${details.map(([label, description]) => `<p><strong>${label}:</strong> ${description}</p>`).join('')}</td>
      </tr>`).join('')}</tbody>`).join('')}
    </table></div>
    <p class="caption">Источник – составлено на основе материалов по мерам государственной поддержки и открытых аналитических источников</p>`;
  const filter = visual.querySelector('select');
  const bodies = visual.querySelectorAll('tbody');
  filter.addEventListener('change', () => {
    bodies.forEach((body, index) => { body.hidden = filter.value !== '' && Number(filter.value) !== index; });
  });
  continuation.remove();
}

function renderRussianMarketOverview() {
  const targets = document.querySelector('[data-source-visual="panel-05-p21"]');
  targets.innerHTML = `<dl class="production-targets">
    <div><dt>2036 год</dt><dd>10 млн тонн</dd></div>
    <div><dt>2050 год</dt><dd>14 млн тонн</dd></div>
  </dl><figcaption><strong>Целевые значения производства крупнотоннажных полимеров (Энергостратегия-2050)</strong></figcaption>`;

  const facts = document.querySelector('[data-source-visual="panel-06-p21"]');
  facts.innerHTML = `<table class="scenario-table market-facts sector-facts" aria-label="Вклад нефтегазохимии в экономику России">
    <tbody>
      <tr><th scope="row">1,3% ВВП России</th><td>Вклад нефтегазохимической цепочки в экономику страны в 2023 году (СИБУР, 2023)</td></tr>
      <tr><th scope="row">&gt;1/3</th><td class="table-sources">Доля нефтегазохимии в экспорте химической продукции (Минэкономразвития России, <a href="https://sber.pro/publication/strategiya-2035-glavnie-vizovi-himicheskoi-promishlennosti-rossii/">2021</a>)</td></tr>
      <tr><th scope="row">290 тыс. рабочих мест</th><td>Занятость в нефтегазохимической отрасли в 2023 году (СИБУР, 2023)</td></tr>
      <tr><th scope="row">+88%</th><td class="table-sources">Рост числа вакансий в переработке пластмасс (апрель 2025 года к январю 2023 года) (Plastinfo, <a href="https://plastinfo.ru/information/news/55311_22.05.2025/">2025</a>)</td></tr>
    </tbody>
  </table>`;

  const visual = document.querySelector('[data-source-visual="figure-10-p21"]');
  const caption = visual.querySelector('figcaption');
  const spp = '<a href="https://polymerbranch.com/2026/01/soyuz-pererabotchikov-plastmass-vypusk-pyati-bazovyh-polimerov-v-rf-v-2025-godu-uvelichilsya-na-2-4/">2026</a>';
  const values = [
    [2010, 4.30, 'оценка АТРЭ (+17,5% к 2017 году) на основе данных UNIPACK (<a href="https://article.unipack.ru/69211/">2018</a>)'],
    [2015, 5.49, 'фактические данные Euromap (<a href="https://www.euromap.org/">2026</a>)'],
    [2019, 6.84, 'фактические данные НИУ ВШЭ (2020)'],
    [2020, 5.95, 'оценка АТРЭ (−13% к 2019 году) на основе данных НКР (<a href="https://ratings.ru/files/research/corps/NCR_Plastics_Dec2020.pdf">2020</a>)'],
    [2021, 6.28, `оценка АТРЭ (−6,5% к 2025 году) на основе данных СПП (${spp})`],
    [2022, 6.20, 'оценка АТРЭ (−11,5% к 2023 году) на основе данных СПП (2024)'],
    [2023, 7.00, 'фактические данные СПП (2024)'],
    [2024, 6.85, `оценка АТРЭ (+2,3% к 2025 году) на основе данных СПП (${spp})`],
    [2025, 6.69, `фактические данные СПП (${spp})`]
  ];
  const format = new Intl.NumberFormat('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const y = value => 505 - value * 53.6;
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="0 0 1010 588" role="img" aria-labelledby="russian-demand-title">
    <title id="russian-demand-title">Потребление крупнотоннажных полимеров в России, млн т</title>
    <text x="58" y="34" fill="#263238" font-size="16" font-weight="700">Потребление полимеров, всего</text>
    <g fill="#62747d" font-size="15"><text x="58" y="59">млн т</text>
      ${[0,2,4,6,8].map(tick => `<path d="M58 ${y(tick)}H974" stroke="#d4dddd"/><text x="50" y="${y(tick)+5}" text-anchor="end">${tick}</text>`).join('')}
    </g>
    ${values.map(([year, value], i) => {
      const x = 109 + i * 101.75;
      const label = format.format(value);
      return `<rect x="${x-32}" y="${y(value)}" width="64" height="${505-y(value)}" fill="${year === 2023 ? '#1d6b6d' : '#90b1af'}"><title>${year} · ${label} млн т</title></rect>
        <text x="${x}" y="${y(value)-9}" font-size="16" font-weight="700" fill="#263238" text-anchor="middle">${label}</text>
        <text x="${x}" y="529" font-size="15" fill="#62747d" text-anchor="middle">${year}</text>`;
    }).join('')}
  </svg>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе: ${values.map(([year, , source]) => `${year} – ${source}`).join('; ')}.</p>`);
}

function renderTradePartners() {
  const source = 'UN Comtrade (<a href="https://comtradeplus.un.org/">2026</a>)';
  renderMarketComparison('panel-09-p32', 'Экспорт российских полимеров в Китай в 2019–2024 гг.', 'Полимер',
    [['Полиэтилен',101,358], ['Полипропилен',74,79], ['Полистирол',6,.7]], source, 32, 2019, 'тыс. тонн');
  const china = document.querySelector('[data-source-visual="panel-09-p32"]');
  china.querySelector('figcaption').insertAdjacentHTML('beforebegin', `<div class="russian-sector-note table-sources">
    <p>Поставки полиэтилена выросли в 3,5 раза. Экспорт полипропилена остался сопоставимым с уровнем 2019 года, а отгрузки полистирола снизились.</p>
    <p>К 2030 году, по оценкам экспертов, общий экспорт российских крупнотоннажных полимеров увеличится более чем втрое и достигнет 4–7 млн тонн. Более половины этого объёма будет ориентировано на китайский рынок (СПП, <a href="https://www.mrc.ru/news/421012-proizvodstvo-bazovih-polimerov-v-rf-viroslo-na-24-percent-v-2025-godu">2026</a>; Коммерсантъ, <a href="https://www.kommersant.ru/doc/8098126">2025а</a>; <a href="https://www.kommersant.ru/doc/8041546">2025b</a>).</p>
  </div>`);

  renderMarketComparison('panel-10-p32', 'Экспорт российских полимеров в Турцию в 2019–2024 гг.', 'Полимер',
    [['Полиэтилен',.02,64], ['Полипропилен',28,293]], source, 32, 2019, 'тыс. тонн');
  const turkey = document.querySelector('[data-source-visual="panel-10-p32"]');
  const shares = [['Саудовская Аравия','22,7%'], ['Страны ЕС','19,8%'], ['США','11,9%'], ['Южная Корея','8,3%'], ['Россия','6,9%']];
  turkey.querySelector('figcaption').insertAdjacentHTML('beforebegin', `<p class="russian-sector-note">В 2024 году при собственном выпуске около 2,6 млн тонн Турция импортировала 5,7 млн тонн полимеров и экспортировала 1,2 млн тонн. Зависимость от импорта создаёт возможности для российских производителей, а разнообразие поставщиков и сильные позиции Саудовской Аравии, ЕС, США и Южной Кореи усиливают конкуренцию.</p>
    <table class="scenario-table market-comparison">
      <caption>Крупнейшие страны-экспортеры полимеров в Турцию в 2024 году</caption>
      <thead><tr><th scope="col">Страна / регион</th><th scope="col">Доля в импорте Турции</th></tr></thead>
      <tbody>${shares.map(([name,share])=>`<tr><th scope="row">${name}</th><td>${share}</td></tr>`).join('')}</tbody>
    </table>`);
  renderExportImportTotals('panel-11-p32', 'Импорт', '1,49', '1,16', 32);
}

function renderExportImportTotals(id, title, first, last, page) {
  const source = 'Источник – составлено на основе UN Comtrade (<a href="https://comtradeplus.un.org/">2026</a>)';
  const panel = document.querySelector(`[data-source-visual="${id}"]`);
  panel.innerHTML = `<table class="scenario-table market-comparison">
    <caption>${title}</caption><thead><tr><th scope="col">2019 год</th><th scope="col">2024 год</th></tr></thead>
    <tbody><tr><td>${first} млн тонн</td><td>${last} млн тонн</td></tr></tbody>
  </table><figcaption class="table-sources"><span>${source}</span><a href="/materials/polimery-2026/polimery-2026.pdf#page=${page}">PDF, с. ${page}</a></figcaption>`;
}

function renderExportVisuals({rows, csvPath}) {
  renderExportImportTotals('panel-08-p30', 'Экспорт', '0,99', '1,28', 30);
  const markets = [
    ['Китай','#173847','#fff'], ['Казахстан','#1d6b6d','#fff'], ['Беларусь','#253036','#fff'],
    ['ЕС','#90b1af','#263238'], ['Украина','#e8d7c3','#263238'], ['Узбекистан','#65747b','#fff'],
    ['Прочие','#d4dddd','#263238'], ['Турция','#c9824b','#263238'], ['Индия','#583c30','#fff'],
    ['Азербайджан','#fff','#263238'], ['США','#eff4f4','#263238']
  ];
  // Segment heights from the source image, bottom to top. Printed values are stored separately.
  const segments = [
    [[[0,53,101],[1,41,78],[2,24,46],[3,23],[4,19],[5,8],[6,16]], [[0,188,358],[1,115,218],[7,33,64],[5,15],[6,13]]],
    [[[0,56,74],[2,48,64],[3,38,50],[7,21],[1,18],[4,11],[5,7],[6,22]], [[7,221,293],[0,60,79],[5,49,66],[1,16],[6,18]]],
    [[[2,109,49],[4,68,30],[3,39,17],[1,33,14],[0,12],[6,46,20]], [[7,38,17],[1,24,11],[5,10],[6,13]]],
    [[[8,156,104],[2,47,31],[3,35,23],[7,17],[1,10],[9,8],[6,34,22]], [[9,36,25],[7,31,21],[1,23],[6,6]]],
    [[[10,169,6],[3,58,2],[2,25,1],[6,55,2]], [[1,5],[6,6]]]
  ];
  renderTradeBreakdown('figure-18-p31', 'экспорт', rows, markets, segments, rows.map(() => true), [.46,.46,.54,.54,.54],
    '<p class="caption"><em>Примечание: *без учета экспорта в Беларусь – UN Comtrade не включает Беларусь в агрегированную статистику после 2021 года, хотя поставки продолжаются. Масштаб вертикальной оси индивидуален для каждого полимера.</em></p>',
    '', ` <a href="${esc(csvPath)}" download>Скачать итоги CSV</a>`);
}

function renderConclusionTables() {
  const tables = [
    ['panel-17-p42', 'Сравнение стратегических моделей других стран', ['Страна / регион','Стратегическая модель','Вывод для России'], [
      ['Китай','Самообеспечение, модернизация, вертикально интегрированные нефтехимические парки, международное сотрудничество','Рынок и партнер ближайшего горизонта, потенциальный конкурент в долгосрочной перспективе'],
      ['GCC','Углубление собственных производственных цепочек, реализация сырьевого преимущества, расширение экспорта','Главный конкурент на рынках Азии и Турции'],
      ['Индия','Одновременное расширение внутреннего спроса и собственных мощностей','Окно экспортных поставок ограничено сроками и логистикой'],
      ['Южная Корея','Сокращение низкомаржинальных мощностей','Экономическая эффективность оценивается не объемом выпуска, а маржой и загрузкой'],
      ['ЕС','Низкоуглеродная трансформация отрасли, ЭЗЦ','Стандарты и декарбонизация не должны становиться деструктивными для промышленной политики'],
      ['США','Реализация сырьевого преимущества от сланцевой добычи, экспансия на мировой рынок','Конкурент в полиэтилене на глобальных рынках']
    ], 42],
    ['panel-18-p43', 'Выводы для госполитики, отраслевой политики и страновой позиции', ['Уровень','Вывод','Механизмы'], [
      ['Госполитика','Сместить акцент от поддержки выпуска к поддержке всей цепочки спроса','Льготный лизинг оборудования, ФРП, субсидирование ставки для переработчиков, поддержка пресс-форм и оснастки, стандарты применения полимеров в строительстве, ЖКХ, медицине и инфраструктуре'],
      ['Отраслевая политика','Перейти от показателя тонн к показателю маржинально обеспеченной загрузки','Матрица «продукт – рынок – маршрут – тариф – платежный риск – нетбэк», оффтейк-контракты до ввода мощностей, специализированные марки, компаунды и сервисная модель поставок'],
      ['Инфраструктурный контур','Рассматривать логистику как часть промышленной политики, а не как сервисную функцию','Контейнерные маршруты для полимеров, терминалы на Дальнем Востоке, сквозные тарифы по МТК «Север–Юг», долгосрочные соглашения с РЖД и портами'],
      ['Внутренний спрос','Управлять не только объемом, но и структурой внутреннего спроса, расширяя применение полимеров в переделах с высокой добавленной стоимостью','Программы применения полимеров в ЖКХ, трубах, медицине, электротехнике, автокомпонентах и машиностроении; проектная акселерация переработчиков'],
      ['ЭЗЦ','Развивать ЭЗЦ как самостоятельное направление промышленной политики и инструмент доступа к рынкам, адаптируя лучшие зарубежные практики к российским условиям','Таргетированная поддержка механического и химического рециклинга, признание химического рециклинга в НДТ, экономически обоснованные стандарты содержания вторсырья, сертификация продукции, взвешенные ставки РОП и купирование медийных рисков'],
      ['Страновая позиция','Формировать Россию как устойчивого поставщика и индустриального партнера, а не только экспортера базовой гранулы.','Портфель рынков: Китай, СНГ, Турция, Индия, Ближний Восток, Африка и ЮВА; торговое финансирование, локальные дистрибьюторы, складские хабы и продуктовая адаптация.']
    ], 43]
  ];
  for (const [id, title, headers, rows, page] of tables) {
    const visual = document.querySelector(`[data-source-visual="${id}"]`);
    visual.innerHTML = `<div class="scenario-scroll" tabindex="0" role="region" aria-label="${title}">
      <table class="scenario-table strategy-table${page===43?' conclusion-actions':''}" aria-label="${title}">
        <thead><tr>${headers.map(text=>`<th scope="col">${text}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(([name, conclusion, detail])=>`<tr><th scope="row">${name}</th><td>${conclusion}</td><td>${detail}</td></tr>`).join('')}</tbody>
      </table>
    </div><figcaption><a href="/materials/polimery-2026/polimery-2026.pdf#page=${page}">PDF, с. ${page}</a></figcaption>`;
  }
}

function renderCorridorComparison() {
  const visual = document.querySelector('[data-source-visual="table-12-p41"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'corridor-comparison-caption';
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('afterend', `<div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="corridor-comparison-caption">
  <table class="scenario-table corridor-comparison" aria-labelledby="corridor-comparison-caption">
    <thead><tr><th scope="col">Преимущества</th><th scope="col">Проблемы</th></tr></thead>
    <tbody>
      <tr>
        <td><strong>Высокая перспективность Транскаспийского маршрута</strong>
          <ul><li>Паромная переправа Астрахань/Оля до Амирабад/Энзели – наиболее перспективный канал для полимеров</li></ul></td>
        <td><strong>Незавершенность западной ветки</strong>
          <ul><li>Соглашение о совместном строительстве подписано в мае 2023 года<sup>6</sup>, однако ввод в эксплуатацию неоднократно переносился. В связи с конфликтом на Ближнем Востоке (между США и Ираном) иранская сторона вновь перенесла начало реализации проекта вплоть до конца 2026 года<sup>6</sup></li></ul></td>
      </tr>
      <tr>
        <td><strong>Рост перевозки нефтехимических грузов</strong>
          <ul><li>По данным конференции по МТК С-Ю (март 2026 года), нефтехимические грузы (включая крупнотоннажные полимеры) – один из ключевых драйверов роста наряду с зерном, углем и стройматериалами</li></ul></td>
        <td><strong>Низкая пропускная способность восточной ветки</strong>
          <ul><li>При декларируемом потенциале 15 млн тонн/год<sup>6</sup> по восточному маршруту менее 1 млн тонн/год<sup>8</sup></li></ul></td>
      </tr>
      <tr>
        <td><strong>Международная заинтересованность в развитии</strong>
          <ul><li>В сентябре 2025 года Иран, Индия и Армения подтвердили развитие сотрудничества по коридору (порт Чабахар)</li></ul></td>
        <td><strong>Разная ширина колеи</strong>
          <ul><li>Переход с 1 520 мм (РФ/СНГ) на 1 435 мм (Иран, Индия) требует перестановки на иранской границе, увеличивая срок и стоимость транспортировки. Идут переговоры о строительстве железной дороги российского стандарта<sup>7</sup></li></ul></td>
      </tr>
    </tbody>
  </table></div>
  <p class="caption table-sources">Источник – составлено на основе ЕЦПБ МГУ; Каспийский Вестник (<a href="https://casp-geo.ru/podvedeny-itogi-konferentsii-po-mtk-sever-yug-v-moskve/">2026</a>); РЖД-Партнер; Коммерсантъ (<a href="https://www.kommersant.ru/doc/8604896">2026</a>), данные посольства Ирана; РИА Новости (<a href="https://ria.ru/20240517/iran-1946650054.html">2024</a>), данные посольства Ирана; Поворот России в Азию (<a href="https://russiaspivottoasia.com/russian/koleya-rossijskogo-standarta-soedinit-mtk-sever-yug-s-persidskim-zalivom/">2024</a>); The Moscow Times (<a href="https://www.themoscowtimes.com/2026/02/09/russias-northern-sea-route-cargo-volumes-fall-for-second-straight-year-a91895">2026</a>)</p>`);
}

function renderNorthSouthCorridor() {
  const summary = document.querySelector('[data-source-visual="panel-15-p40"]');
  const routes = document.querySelector('[data-source-visual="panel-16-p40"]');
  const ria = '<a href="https://ria.ru/20260320/savelev-2081894017.html">2026</a>';
  const pdf = '<a href="/materials/polimery-2026/polimery-2026.pdf#page=40">PDF, с. 40</a>';
  summary.innerHTML = `<dl class="production-targets funding-metrics corridor-metrics" aria-label="Показатели коридора «Север–Юг»">
    <div><dt>Грузооборот в 2025 году (24 млн тонн в 2024 году и 17,6 млн тонн в 2023 году)</dt><dd>21,5 млн тонн</dd></div>
    <div><dt>Доля грузопотока через западную ветвь в 2025 году</dt><dd>63%</dd></div>
    <div><dt>Срок доставки из Санкт-Петербурга в Мумбаи против 30–45 суток через Суэц</dt><dd>15–24 сут.</dd></div>
    <div><dt>Снижение стоимости поставки</dt><dd>30%</dd></div>
  </dl>
  <figcaption class="table-sources"><span>Источник – составлено на основе данных РИА Новости (${ria}), данные Минтранса России; РИАМО (<a href="https://riamo.ru/articles/aktsenty/transportnyj-koridor-sever-jug-pochemu-on-tak-vazhen-i-kak-na-nego-povlijaet-konflikt-rf-i-azerbajdzhana/?from=inf_cards">2025</a>)</span>${pdf}</figcaption>`;
  routes.innerHTML = `<table class="scenario-table market-comparison">
    <caption>Маршруты коридора «Север–Юг»</caption>
    <thead><tr><th scope="col">Маршрут</th><th scope="col">Перевезено в 2025 году</th></tr></thead>
    <tbody>
      <tr><th scope="row">Западный (через Азербайджан)</th><td>13,5 млн тонн <span class="decrease" role="img" aria-label="снижение">↘</span></td></tr>
      <tr><th scope="row">Транскаспийский (через порты Астрахань, Оля, Махачкала)</th><td>7,5 млн тонн <span class="increase" role="img" aria-label="рост">↗</span></td></tr>
      <tr><th scope="row">Восточный (через Казахстан, Туркменистан)</th><td>0,5 млн тонн <span class="decrease" role="img" aria-label="снижение">↘</span></td></tr>
    </tbody>
  </table>
  <figcaption class="table-sources"><span>Источник – составлено на основе данных Коммерсантъ (<a href="https://www.kommersant.ru/doc/6679748">2024</a>); РИА Новости (${ria}), данные Минтранса России</span>${pdf}</figcaption>`;
}

function renderRailConstraints() {
  const visual = document.querySelector('[data-source-visual="table-11-p39"]');
  const continuation = document.querySelector('[data-source-visual="table-11-p40"]');
  const groups = [
    [
      ['Тарифный класс', 'Основная часть полимеров относится ко 2-му тарифному классу РЖД (перевозки по себестоимости), часть продукции высокого передела – к 3-му (повышенный тариф)<sup><a href="#rail-source-1">1</a>, <a href="#rail-source-2">2</a></sup>. Это снижает конкурентоспособность относительно стран с разными моделями дифференциации тарифных стимулов'],
      ['Опережающий рост тарифов', 'Плановая индексация в 2026–2028 гг. на +10,4%, +8,8%, +6,2% соответственно<sup><a href="#rail-source-2">2</a></sup>. Для многих экспортеров этот показатель выше темпов роста прибыли'],
      ['Отсутствие единого сквозного тарифа на МТК «Север–Юг»', 'Низкая прозрачность тарифообразования по мультимодальным маршрутам (ж/д + паром + иранские дороги) затрудняет коммерческое планирование для грузовладельцев<sup><a href="#rail-source-3">3</a></sup>']
    ],
    [['Инфраструктурные ограничения', 'Нехватка пропускной способности<sup><a href="#rail-source-4">4</a></sup>, ухудшение оборота вагонов (простои на сети) и снижение эффективности перевозок<sup><a href="#rail-source-4">4</a></sup>']],
    [['Ограничение перевозок низкодоходных грузов', 'С целью смещения акцента на доходность перевозок, а не на объемы<sup><a href="#rail-source-5">5</a></sup>']]
  ];
  visual.innerHTML = `<figcaption id="rail-constraints-caption">
    <span>Таблица 11 – Ограничения в железнодорожных перевозках крупнотоннажных полимеров</span>
    <span><a href="/materials/polimery-2026/polimery-2026.pdf#page=39">PDF, с. 39</a> · <a href="/materials/polimery-2026/polimery-2026.pdf#page=40">с. 40</a></span>
  </figcaption>
  <div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="rail-constraints-caption">
  <table class="scenario-table demand-periods rail-constraints" aria-labelledby="rail-constraints-caption">
    <thead><tr><th scope="col">№</th><th scope="col">Ограничение</th><th scope="col">Описание</th></tr></thead>
    ${groups.map((rows, group) => `<tbody>${rows.map(([name, description], index) => `<tr>
      ${index===0?`<th scope="rowgroup" rowspan="${rows.length}">${group+1}</th>`:''}
      <th scope="row">${name}</th><td class="table-sources">${description}</td>
    </tr>`).join('')}</tbody>`).join('')}
  </table></div>
  <p class="caption table-sources">Источник – составлено на основе данных <span id="rail-source-1">1. РЖД</span>; <span id="rail-source-2">2. КонсультантПлюс</span>;
    <span id="rail-source-3">3. РЖД-Партнер (<a href="https://www.rzd-partner.ru/logistics/comments/mtk-sever-yug-infrastruktura-est-biznes-poka-ne-edet/">2026</a>)</span>;
    <span id="rail-source-4">4. Российская газета (<a href="https://rg.ru/2025/02/03/zamglavy-rzhd-nazval-porozhnie-vagony-prichinoj-padeniia-pogruzki.html">2025</a>), данные РЖД</span>;
    <span id="rail-source-5">5. РБК (<a href="https://www.rbc.ru/business/12/02/2025/67ac776b9a79472a61f856ea">2025</a>), данные РЖД</span></p>`;
  continuation.remove();
}

function renderLogisticsResponses() {
  const visual = document.querySelector('[data-source-visual="figure-20-p38"]');
  const caption = visual.querySelector('figcaption');
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<ul class="logistics-responses">
    <li><strong>Плановый ввод химического терминала в Находке для реализации продукции НЗМУ.</strong> Это критически важное условие для вывода продукции АГХК на рынок: терминал расширит пропускную способность дальневосточного химического экспортного узла и разделит нагрузку с контейнерными терминалами, через которые идёт полимерная продукция.</li>
    <li><strong>Приоритетные слоты на Восточном полигоне для нефтехимических грузов, включая крупнотоннажные полимеры.</strong> Доклад предлагает отдельный тарифный класс или квоту наравне с углём, на который стабильно приходится более 60% перевозок (Интерфакс, 2026). Формально полимеры имеют более высокий приоритет, чем уголь, наравне с нефтепродуктами и удобрениями. На практике они конкурируют с углём, контейнерами, зерном и металлами за оставшиеся около 40% провозной способности. Гарантированный тарифный класс или фиксированная квота для крупнотоннажных полимеров по аналогии с угольными квотами Хакасии и Бурятии могут дать дополнительный стимул.</li>
    <li><strong>Развитие альтернативных рынков в Юго-Восточной Азии и Африке.</strong> Эти рынки могут заменить часть выпадающего китайского спроса, если КНР реализует планы по росту внутренних мощностей. Регулярные контейнерные линии нужны, чтобы снизить стоимость и время доставки через перевалочные хабы в Турции и ОАЭ.</li>
    <li><strong>Ускорение переработки полимеров для снижения профицита сырья на внутреннем рынке.</strong> К 2028 году объём российской переработки полимеров может вырасти на 1,6 млн тонн. Наибольший прирост после Центрального федерального округа ожидается в Приволжском (Маркет Репорт, 2024). Для достижения этих показателей необходимы льготное кредитование закупки оборудования для переработчиков и ускоренная донастройка реформы РОП для стимулирования спроса на вторичное сырьё.</li>
  </ul>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено с использованием данных Интерфакс (<a href="https://www.interfax.ru/business/1070790">2026</a>), данные Института экономики и развития транспорта; Маркет Репорт (<a href="https://www.mrc.ru/news/410987-pererabotka-polimerov-v-rossii-za-5-let-mozhet-virasti-na-16-mln-tonn--sibur">2024</a>), данные СИБУР</p>`);
}

function renderLogisticsFactors() {
  const visual = document.querySelector('[data-source-visual="table-10-p37"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'logistics-factors-caption';
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('afterend', `<label class="demand-series">География
    <select aria-controls="logistics-factors"><option value="">Россия и мир</option><option value="ru">Россия</option><option value="world">Мир</option></select>
  </label>
  <div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="logistics-factors-caption">
    <table class="scenario-table logistics-factors" id="logistics-factors" aria-labelledby="logistics-factors-caption">
      <thead><tr><th scope="col">Фактор</th><th scope="col">Суть проблемы</th><th scope="col">Оценка</th></tr></thead>
      <tbody data-geography="ru">
        <tr><th scope="rowgroup" colspan="3">Россия</th></tr>
        <tr><th scope="row">Санкции и уход западных логистических компаний с российского рынка в 2022 году</th>
          <td>Крупные контейнерные линии покинули Россию, в связи с чем возник дефицит флота, контейнеров, сократились возможности страхования</td>
          <td><strong>14 из 20</strong><br>контейнерных линий, на которые приходилось на тот момент порядка 70% грузооборота, прекратили работу с Россией в 2022 году</td></tr>
        <tr><th scope="row">Индексация тарифов ОАО «РЖД»</th>
          <td>Плановые индексации: +10,4% (2026), +8,8% (2027), +6,2% (2028). Тарифы растут быстрее прибыли грузовладельцев</td>
          <td><strong>27,6%</strong><br>суммарные планы по индексации, 2026–2028 гг.</td></tr>
        <tr><th scope="row">Восточный полигон: «узкое место»</th>
          <td>ОАО «РЖД» отложили на год–два работы по строительству нового этапа Восточного полигона (изначальный план – начало 2025 года) в связи с дефицитом средств</td>
          <td><strong>117 млрд руб.</strong><br>плановые годовые инвестиции в развитие инфраструктуры ВП, 2025 год (<strong>336 млрд руб.</strong> в 2024 году)</td></tr>
      </tbody>
      <tbody data-geography="world">
        <tr class="world-emphasis"><th scope="rowgroup" colspan="3">Мир</th></tr>
        <tr class="world-emphasis"><th scope="row">Концентрация рисков</th>
          <td>Мировая торговля критически зависит от 5–6 узких мест (Суэц, Ормуз, Босфор и т.д.). 30% мирового контейнерного трафика проходит через Суэц</td>
          <td>+94% (423 тыс. долл./сут.)<br>рост ставок крупнотоннажных танкеров (VLCC) в феврале–апреле 2026 года (Ормузский кризис)</td></tr>
        <tr class="world-emphasis"><th scope="row">Рост средней дальности перевозок</th>
          <td>Маршруты удлиняются не только из-за роста торговли, а из-за конфликтов и санкций. Рост тонно-миль в 2022–2025 гг. отражает фрагментацию торговли</td>
          <td>48 трлн т-км (2000) → 95 трлн т-км (2022) → 108 трлн т-км (2025)<br>динамика мирового морского грузооборота</td></tr>
        <tr><th scope="row">Перегруженность крупных портов</th>
          <td>Задержки из-за переориентации маршрутов: порты Сингапура, Китая, ОАЭ</td>
          <td><strong>26%</strong><br>задержанных грузовых судов ДФЭ в 2024 году приходились на Восточно-Средиземноморские и Аравийские порты</td></tr>
      </tbody>
    </table>
  </div>
  <p class="caption table-sources">Источник – составлено на основе 1. PortNews (<a href="https://en.portnews.ru/news/328026/">2022</a>), данные PJSC TransContainer;
    2. расчет в соответствии с КонсультантПлюс (<a href="https://www.consultant.ru/document/cons_doc_LAW_504677/">2025</a>);
    3. Интерфакс (<a href="https://www.interfax.ru/business/936795">2023</a>; <a href="https://www.interfax.ru/amp/1001122">2024</a>), данные РЖД;
    4. Argus Media, LSEG (<a href="https://news.yrules.com/en/archives/vlcc-rates-423k-hormuz-crisis/">2026</a>);
    5. расчет на основе Bundeszentrale für politische Bildung (<a href="https://www.bpb.de/kurz-knapp/zahlen-und-fakten/globalisierung/52531/seefracht/">2024</a>), расчет на основе UNCTAD. Review of Maritime Transport 2025 (<a href="https://unctad.org/system/files/official-document/rmt2025ch1_en.pdf">2025</a>);
    6. WorldBank (<a href="https://documents1.worldbank.org/curated/en/099253002102539789/pdf/IDU10b8b59671dbc814cfc19c4a1299ff54854ba.pdf">2025</a>). Источники даны последовательно по строкам таблицы</p>`);
  const filter = visual.querySelector('select');
  const groups = visual.querySelectorAll('tbody');
  filter.addEventListener('change', () => {
    groups.forEach(group => { group.hidden = filter.value !== '' && group.dataset.geography !== filter.value; });
  });
}

function renderProjectFunding() {
  const frp = document.querySelector('[data-source-visual="panel-13-p35"]');
  frp.innerHTML = `<figcaption>
    <strong>Химическая отрасль занимает 2-е место по числу проектов, поддержанных Фондом развития промышленности (ФРП)</strong>
    <a href="/materials/polimery-2026/polimery-2026.pdf#page=35">PDF, с. 35</a>
  </figcaption>
  <dl class="production-targets funding-metrics">
    <div><dt>Объем бюджетного финансирования ФРП переработчиков пластмассовых изделий в 2024 и 2025 гг. соответственно</dt><dd>9,1 и 2,4 млрд руб.</dd></div>
    <div><dt>Льготных займов химическим компаниям предоставил ФРП за период деятельности</dt><dd>300</dd></div>
    <div><dt>Сумма займов ФРП, предоставленных химическим компаниям</dt><dd>&gt; 90 млрд руб.</dd></div>
  </dl>`;

  const projects = document.querySelector('[data-source-visual="panel-14-p36"]');
  projects.innerHTML = `<figcaption><strong>Поддержка нефтегазохимических проектов ФРП и ВЭБ.РФ</strong>
    <a href="/materials/polimery-2026/polimery-2026.pdf#page=36">PDF, с. 36</a></figcaption>
    <div class="funding-example">
      <p><strong>Компания:</strong> СИБУР</p>
      <p><strong>Проект:</strong> выпуск на площадке ПОЛИЭФ вторичного ПЭТФ с использованием переработанного сырья. Мощности позволяют перерабатывать до 1,7 млрд пластиковых бутылок в год и производить около 140 тыс. тонн продукции.</p>
      <p><strong>Механизм ФРП:</strong> льготный заем в размере 1,2 млрд руб.</p>
    </div>
    <div class="russian-sector-layout">
      <div class="russian-sector-note"><strong>Поддержка нефтегазохимии ВЭБ.РФ</strong>
        <p><strong>&gt; 10 трлн руб.</strong> — совокупный объем всех запущенных и находящихся в стадии реализации нефтегазохимических проектов при поддержке ВЭБ.РФ. Оценка охватывает и проекты за пределами выпуска полимеров.</p>
      </div>
      <p>ВЭБ.РФ задействован почти во всех значимых отечественных проектах по выпуску различных типов полимеров.</p>
    </div>
    <div class="funding-example">
      <p><strong>Компания:</strong> СИБУР</p>
      <p><strong>Проект:</strong> нефтехимический комплекс «ЗапСибНефтехим» в Тобольске (Тюменская область) для глубокой переработки углеводородного сырья, включая попутный нефтяной газ, с выпуском базовых полимеров. Полная проектная мощность — до 1,5 млн тонн полиэтилена и 500 тыс. тонн полипропилена в год.</p>
      <p><strong>Механизм ВЭБ.РФ:</strong> кредит в объеме 400 млн долл.</p>
    </div>
    <p class="caption table-sources">Источник – составлено на основе Газета.ru (<a href="https://www.gazeta.ru/social/2025/12/03/22119589.shtml">2025</a>);
      Ведомости (<a href="https://www.vedomosti.ru/industry/infrastructure_development/articles/2023/11/30/1008795-obschii-obem-proektov-neftegazohimii">2023</a>), данные ВЭБ.РФ;
      СИБУР (<a href="https://www.sibur.ru/ru/press-center/news-and-press/SIBUR-dosrochno-pogasil-kredit-VEB-RF-na-stroitelstvo-kompleksa-ZapSibNeftekhim/">2020</a>, <a href="https://magazine.sibur.ru/publication/workshop/kakuyu-pomoshch-predostavlyaet-predpriyatiyam-neftekhimicheskoy-otrasli-fond-razvitiya-promyshlennos/?sphrase_id=5356753&amp;">2024</a>);
      Plastinfo (<a href="https://plastinfo.ru/information/news/56553_09.02.2026/">2026</a>)</p>`;
}

function renderTaxSupport() {
  const visual = document.querySelector('[data-source-visual="table-09-p35"]');
  const caption = visual.querySelector('figcaption');
  caption.id = 'tax-support-caption';
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('afterend', `<div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="tax-support-caption">
    <table class="scenario-table plant-table" aria-labelledby="tax-support-caption">
      <thead><tr><th scope="col">Механизм</th><th scope="col">Документ</th><th scope="col">Ставка / параметр в 2026 г.</th><th scope="col">Принцип работы механизма</th><th scope="col">Эффект для полимерной отрасли</th></tr></thead>
      <tbody>
        <tr>
          <th scope="row">Обратный акциз на нефтяное сырье и демпфирующая надбавка</th>
          <td>ст. 193 НК РФ</td>
          <td>Расчетная формула по п. 8 ст. 193 НК РФ</td>
          <td>Действует для собственников нефтяного сырья, передающих его на переработку, и предусматривает вычет суммы акциза с применением повышающего коэффициента и демпфирующей надбавки, компенсирующей нефтеперерабатывающим компаниям несоответствие между экспортным нетбэком и внутренними ценами</td>
          <td>Снижение стоимости нафты и легких углеводородных фракций для пиролиза</td>
        </tr>
        <tr>
          <th scope="row">Акциз на этан и СУГ с налоговым вычетом (повышающий коэффициент 2)</th>
          <td>ФЗ от 15.10.2020 № 321-ФЗ; ст. 193 НК РФ</td>
          <td><div>Этан: 9000 руб./тонну</div><div>СУГ: 7500 руб./тонну</div></td>
          <td>Налоговый вычет направлен на стимулирование переработки этана и сжиженных углеводородных газов (СУГ) в продукцию нефтехимии. Размер вычета определяется как сумма начисленного акциза, умноженного на повышающий коэффициент 2. Повышающий коэффициент применяется при условии, что налогоплательщик использует технологические процессы, предусматривающие химическое преобразование этана при температуре свыше 700°C</td>
          <td>Прямое снижение издержек пиролизных установок и стимулирование модернизации производств</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="caption">Источник – составлено на основе нормативных правовых актов</p>`);
}

function renderImportVisuals() {
  const byCountry = 'UN Comtrade (<a href="https://comtradeplus.un.org/">2026</a>)';
  renderMarketComparison('panel-12-p33', 'Импорт полимеров из Китая в 2019–2024 гг.', 'Полимер',
    [['Полиэтилен',22,104], ['Полипропилен',2,17], ['Полистирол',11,49], ['Поливинилхлорид',38,114], ['Полиэтилентерефталат',149,339]],
    byCountry, 33, 2019, 'тыс. тонн');
  const rows = [
    {name:'Полиэтилен',y2019:844,y2024:414}, {name:'Полипропилен',y2019:128,y2024:166},
    {name:'Полистирол',y2019:138,y2024:102}, {name:'Поливинилхлорид',y2019:179,y2024:124}, {name:'Полиэтилентерефталат',y2019:206,y2024:358}
  ];
  const markets = [
    ['ЕС','#1d6b6d','#fff'], ['Узбекистан','#c9824b','#263238'], ['Беларусь','#253036','#fff'],
    ['Р. Корея','#90b1af','#263238'], ['США','#fff','#263238'], ['Саудовская Аравия','#583c30','#fff'],
    ['Китай','#173847','#fff'], ['Прочие','#d4dddd','#263238'], ['Азербайджан','#e8d7c3','#263238'],
    ['Туркменистан','#eff4f4','#263238'], ['Казахстан','#65747b','#fff']
  ];
  const segments = [
    [[[0,67,200],[1,50,146],[2,38,113],[3,32,95],[4,30,86],[5,18],[6,7],[7,45,131]], [[3,36,108],[6,35,104],[8,30,86],[1,10],[0,11],[7,19,56]]],
    [[[9,54,32],[0,51,30],[3,37,21],[10,32,18],[8,27,16],[7,19,11]], [[10,161,94],[8,76,44],[6,29,17],[3,10],[7,11]]],
    [[[0,117,66],[3,62,36],[6,20,11],[7,44,25]], [[6,85,48],[3,48,27],[7,46,26]]],
    [[[0,143,106],[6,51,38],[4,29,21],[10,8],[3,8],[7,4]], [[6,154,114],[3,6],[10,5],[7,4]]],
    [[[6,101,149],[2,22],[10,5],[3,4],[7,8]], [[6,230,339],[7,14]]]
  ];
  renderTradeBreakdown('figure-19-p33', 'импорт', rows, markets, segments, [true,false,false,false,true], [.6,.6,.65,.65,.65], '',
    ', у каждого полимера – своя размерность вертикальной оси',
    ' В подписи PDF указан период 2017–2024 гг., а столбцы подписаны 2019 и 2024 гг. Для импорта полистирола из Китая в 2024 году на графике указано 48 тыс. т, в соседнем блоке — 49 тыс. т.');
}

function renderTradeBreakdown(id, direction, rows, markets, segments, missingBelarus, scales, note, sourceSuffix, dataSuffix) {
  const visual = document.querySelector(`[data-source-visual="${id}"]`);
  const caption = visual.querySelector('figcaption');
  const years = [2019, 2024];
  const number = new Intl.NumberFormat('ru', {maximumFractionDigits: 2});
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="demand-series">${years.map(year => `<label><input type="checkbox" checked value="${year}"> ${year}</label>`).join('')}</div>
    <div class="production-chart-grid">${rows.map(({name,y2019,y2024}, index) => {
      const totals = [y2019,y2024];
      return `<div><strong>${esc(name)}</strong><svg class="demand-chart" viewBox="0 0 270 265" role="img" aria-label="${esc(name)}, ${direction} в тыс. тонн">
        <defs><pattern id="${id}-missing-${index}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="#65747b" stroke-width="2"/></pattern></defs>
        ${segments[index].map((column, i) => {
          const left = 43+i*95;
          let bottom = 220;
          const heightSum = column.reduce((sum,[,height])=>sum+height,0);
          const scale = scales[index];
          const missing = i===1 && missingBelarus[index];
          const bars = column.map(([market,height,exact])=>{
            bottom -= height*scale;
            const [label,color,ink] = markets[market];
            const value = exact ?? '≈ '+number.format(height/heightSum*totals[i]);
            return `<rect x="${left}" y="${bottom}" width="58" height="${height*scale}" fill="${color}" stroke="#cfdada" stroke-width=".35"><title>${years[i]} · ${label}: ${value} тыс. т</title></rect>
              ${exact===undefined?'':`<text x="${left+29}" y="${bottom+height*scale/2}" text-anchor="middle" dominant-baseline="central" fill="${ink}" font-size="12" font-weight="700" pointer-events="none">${exact}</text>`}`;
          }).join('');
          return `<g data-trade-year="${years[i]}">${bars}
            ${!missing?'':`<rect x="${left}" y="${bottom-14}" width="58" height="10" fill="url(#${id}-missing-${index})" stroke="#65747b"><title>Беларусь: нет данных за 2024 год</title></rect>
              <text x="${left+62}" y="${bottom-6}" fill="#62747d" font-size="8">Беларусь: н/д</text>`}
            <text x="${left+29}" y="${bottom-(missing?20:8)}" text-anchor="middle" fill="#263238" font-size="15" font-weight="700">${number.format(totals[i])}${missing?'*':''}</text>
            <text x="${left+29}" y="242" text-anchor="middle" fill="#62747d" font-size="14">${years[i]}</text>
          </g>`;
        }).join('')}
      </svg></div>`;
    }).join('')}</div>
    <div class="demand-series">${markets.map(([label,color])=>`<span><span class="region-key" style="background:${color}" aria-hidden="true"></span> ${label}</span>`).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `${note}
    <p class="caption table-sources">Источник – составлено на основе UN Comtrade (<a href="https://comtradeplus.un.org/">2026</a>)${sourceSuffix}</p>
    <p class="caption table-sources">Неподписанные значения считаны по долям столбца и отмечены «≈» в подсказках.${dataSuffix}</p>`);
  for (const control of visual.querySelectorAll('input[type="checkbox"]')) {
    const groups = visual.querySelectorAll(`[data-trade-year="${control.value}"]`);
    control.addEventListener('change', () => groups.forEach(group => { group.style.display = control.checked ? '' : 'none'; }));
  }
}

function renderStrategyComparison() {
  const visual = document.querySelector('[data-source-visual="figure-17-p29"]');
  const caption = visual.querySelector('figcaption');
  const periods = [2015, 2020, 2025];
  const categories = [
    ['Производство', 16, [[4.67,4.79],[8.25,6.23],[14.37,7.80]]],
    ['Потребление', 8, [[4.86,5.49],[6.01,5.95],[7.96,6.69]]]
  ];
  const series = [['План Стратегии-2030','#90b1af','#596b73'], ['Факт','#1d6b6d','#1b6c6d']];
  const format = new Intl.NumberFormat('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="demand-series">${series.map(([label, color], index) => `<label>
    <input type="checkbox" checked value="${index}" aria-controls="strategy-output-${index} strategy-demand-${index}">
    <span class="region-key" style="background:${color}" aria-hidden="true"></span> ${label}</label>`).join('')}</div>
  <div class="production-chart-grid">${categories.map(([name, max, values], category) => {
    const x = index => 126+index*142;
    const y = value => 467-value/max*406;
    const id = category===0 ? 'output' : 'demand';
    return `<div><svg class="demand-chart" viewBox="0 0 530 515" role="img" aria-labelledby="strategy-${id}-title">
      <title id="strategy-${id}-title">${name}: план и факт, млн тонн</title>
      <text x="25" y="34" fill="#263238" font-size="19" font-weight="700">${name}, млн т</text>
      <g fill="#62747d" font-size="14">
        ${Array.from({length:5}, (_, i) => {const tick = i*max/4; return `<path d="M56 ${y(tick)}H482" stroke="#d4dddd"/><text x="48" y="${y(tick)+5}" text-anchor="end">${tick}</text>`;}).join('')}
        ${periods.map((year,index) => `<text x="${x(index)}" y="490" text-anchor="middle">${year}</text>`).join('')}
      </g>
      ${series.map(([label, color, labelColor], index) => `<g id="strategy-${id}-${index}">
        ${values.map((pair,i) => {
          const value = pair[index];
          const left = x(i)+(index===0?-50:5);
          return `<rect x="${left}" y="${y(value)}" width="45" height="${467-y(value)}" fill="${color}">
            <title>${periods[i]} · ${label}: ${format.format(value)} млн т</title></rect>
            <text x="${left+22.5}" y="${y(value)-8}" fill="${labelColor}" text-anchor="middle" font-size="15" font-weight="700" pointer-events="none">${format.format(value)}</text>`;
        }).join('')}
      </g>`).join('')}
    </svg></div>`;
  }).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено авторами на основе Стратегии-2030 и данных по <a href="#polymer-figure-16-p26">производству</a> и <a href="#polymer-figure-10-p21">потреблению</a> (источники описаны выше)</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const groups = control.getAttribute('aria-controls').split(' ').map(id => document.getElementById(id));
    control.addEventListener('change', () => {
      groups.forEach(group => { group.style.display = control.checked ? '' : 'none'; });
    });
  }
}

function renderOperatingPlants() {
  const visual = document.querySelector('[data-source-visual="table-07-p27"]');
  const continuation = document.querySelector('[data-source-visual="table-07-p28"]');
  const sibur = 'ПАО «СИБУР Холдинг»';
  const rosneft = 'ПАО «НК «Роснефть»»';
  const domestic = 'Внутренний рынок';
  const rows = [
    ['Томскнефтехим (Томская обл., г. Томск)', sibur, 'ШФЛУ, СУГ, поставляемые по ж/д с Томского НПЗ и предприятий АО «СибурТюменьГаз»', ['296 тыс. тонн ПЭ','165 тыс. тонн ПП'], 'Внутренний рынок, Китай, страны ближнего зарубежья, в т.ч. Казахстан'],
    ['СИБУР-Кстово (Нижегородская обл.)', sibur, 'ШФЛУ, СУГ, нафта, поставляемые ООО «ЛУКОЙЛ-Нижегороднефтеоргсинтез»', ['420 тыс. тонн этилена','180 тыс. тонн пропилена','104 тыс. тонн бензола'], 'Внутренний рынок (этилен направляется в «РусВинил» и «СИБУР-Нефтехим»)'],
    ['Сибур-Химпром (Пермская обл., г. Пермь)', sibur, 'Жидкие углеводороды, производимые Пермнефтеоргсинтезом', ['220 тыс. тонн этилбензола'], 'Внутренний рынок, страны АТР'],
    ['ЗапСибНефтехим (вкл. СИБУР-Тобольск) (Тюменская обл., г. Тюмень)', sibur, 'ШФЛУ предприятий Западной Сибири (ЗАО «СибурТюменьГаз», ПАО «НОВАТЭК», ПАО «Газпром», ПАО НК «РуссНефть», ПАО НК «Роснефть»)', ['1 500 тыс. тонн ПЭ','500 тыс. тонн ПП'], 'Внутренний рынок, СНГ, Китай, Турция, Латинская Америка, Африка'],
    ['ООО «НПП «Нефтехимия» (г. Москва)', 'ПАО «СИБУР Холдинг» (50%), АО «Газпромнефть - МНПЗ»', 'СУГ, поставляемый Московским НПЗ', ['150 тыс. тонн ПП'], 'Внутренний рынок, СНГ'],
    ['Нижнекамскнефтехим (Респ. Татарстан, г. Нижнекамск)', 'ПАО «Нижнекамскнефтехим» (входит в ПАО «СИБУР Холдинг» с 2021 г.)', 'Нафта, поставляемая ПАО «ТАИФ-НК»', ['230 тыс. тонн ПЭ','180 тыс. тонн ПП','240 тыс. тонн ПС','450 тыс. тонн ПЭТФ (с возможностью расширения до 700 тыс. тонн)'], 'Внутренний рынок, страны Юго-Восточной Азии'],
    ['Казаньоргсинтез (Респ. Татарстан, г. Казань)', sibur, 'СУГ ПАО «ТАИФ-НК», Оренбургского гелиевого завода ПАО «Газпром» и Миннибаевского предприятия ПАО «Татнефть»', ['660 тыс. тонн ПЭ'], 'Внутренний рынок, АТР'],
    ['Газпром нефтехим Салават (Респ. Башкортостан, г. Салават)', 'ООО «Газпром добыча Тамбей»', 'Собственные бензол, нафта, ШФЛУ, СУГ, поставляемые НПЗ «Салават»', ['161 тыс. тонн ПЭ','55 тыс. тонн ПС'], 'Внутренний рынок, Казахстан'],
    ['Новокуйбышевская НХК (Самарская обл.)', rosneft, 'ШФЛУ, СУГ, нафта, поставляемые Самарской группой НПЗ', ['180 тыс. тонн этилена'], domestic],
    ['Ангарский завод полимеров (Иркутская обл., г. Ангарск)', rosneft, 'ШФЛУ, СУГ, нафта, поставляемые АНХК', ['77 тыс. тонн ПЭ','16 тыс. тонн ПС'], domestic],
    ['Уфаоргсинтез (Респ. Башкортостан, г. Уфа)', 'ПАО АНК «Башнефть»', 'ШФЛУ, СУГ, нафта, поставляемые башкирской группой НПЗ', ['100 тыс. тонн ПЭ','120 тыс. тонн ПП'], domestic],
    ['Ставролен (Ставропольский край, г. Буденновск)', 'ПАО «Лукойл»', 'ПНГ месторождений Северного Каспия', ['300 тыс. тонн ПЭ','120 тыс. тонн ПП'], domestic]
  ];
  visual.innerHTML = `<figcaption id="operating-plants-caption">
    <span>Таблица 7 – Действующие проекты России в области нефтехимии (мощности по выпуску крупнотоннажных полимеров и базовых нефтехимических продуктов)</span>
    <span><a href="/materials/polimery-2026/polimery-2026.pdf#page=27">PDF, с. 27</a> · <a href="/materials/polimery-2026/polimery-2026.pdf#page=28">с. 28</a></span>
  </figcaption>
  <label class="demand-series">Поиск по таблице <input type="search" aria-controls="operating-plants"></label>
  <p class="caption" role="status" hidden>По вашему запросу ничего не найдено.</p>
  <div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="operating-plants-caption">
    <table class="scenario-table plant-table" id="operating-plants" aria-labelledby="operating-plants-caption">
      <thead><tr><th scope="col">Предприятие</th><th scope="col">Компания-владелец</th><th scope="col">Используемое сырье</th><th scope="col">Мощность в год</th><th scope="col">Базовые рынки сбыта</th></tr></thead>
      <tbody>${rows.map(([plant, owner, feedstock, capacity, markets]) => `<tr><th scope="row">${esc(plant)}</th><td>${esc(owner)}</td><td>${esc(feedstock)}</td><td>${capacity.map(value=>`<div>${esc(value)}</div>`).join('')}</td><td>${esc(markets)}</td></tr>`).join('')}</tbody>
    </table>
  </div>
  <p class="caption table-sources">Источник – составлено на основе РБК (<a href="https://rt.rbc.ru/tatarstan/22/01/2025/6790a2a49a794793796c56cd">2025</a>), данные СИБУР;
    Интерфакс (<a href="https://www.interfax.ru/russia/1044946">2025</a>), данные ЕГРЮЛ;
    Нефтегаз (<a href="https://neftegaz.ru/news/neftechim/849691-tomskneftekhim-planiruet-investirovat-15-mlrd-rub-v-rasshirenie-moshchnostey-po-proizvodstvu-polieti/">2024</a>), данные СИБУР;
    СИБУР (<a href="https://magazine.sibur.ru/publication/news/polyethylene-from-zapsibneftekhim-even-more-premium-grades/?sphrase_id=4048324">2022</a>; <a href="https://www.sibur.ru/kazanorgsintez/ru/press-center/kazanorgsintez-zavershil-masshtabnyy-investitsionnyy-proekt-po-modernizatsii-proizvodstva-polietilen/">2024</a>);
    Симплекс (<a href="https://www.simplexnn.ru/zapsibneftekhim-ehkspertnyj-analiz">2025</a>);
    Нефтехимия (<a href="https://www.neftekhimia.ru/">2026</a>);
    Plastinfo (<a href="https://plastinfo.ru/information/news/56213_20.11.2025/">2025</a>; <a href="https://plastinfo.ru/com/5077/">2026a</a>; <a href="https://plastinfo.ru/com/5300/">2026b</a>; <a href="https://plastinfo.ru/com/5299/">2026c</a>; <a href="https://plastinfo.ru/com/5083/">2026d</a>)</p>`;
  wirePlantSearch(visual, rows);
  continuation.remove();
}

function wirePlantSearch(visual, rows) {
  const search = visual.querySelector('input');
  const status = visual.querySelector('[role="status"]');
  const tableRows = [...visual.querySelectorAll('tbody tr')];
  search.addEventListener('input', () => {
    const terms = search.value.toLocaleLowerCase('ru').trim().split(/\s+/);
    tableRows.forEach((row, i) => {
      const text = rows[i].flat().join(' ').toLocaleLowerCase('ru');
      row.hidden = !terms.every(term => text.includes(term));
    });
    status.hidden = tableRows.some(row => !row.hidden);
  });
}

function renderPlannedPlants() {
  const visual = document.querySelector('[data-source-visual="table-08-p28"]');
  const rows = [
    ['Амурский ГХК (АГХК) (Амурская обл., г. Свободный)', ['ПАО «СИБУР Холдинг» (60%)', 'Sinopec (40%)'], '2026–2027 гг.', 'Этановая фракция и СУГ с Амурского ГПЗ', ['2 300 тыс. тонн ПЭ', '400 тыс. тонн ПП'], 'Внутренний рынок, Китай, страны АТР'],
    ['Балтийский химический комплекс (БХК) (Ленинградская обл., п. Усть-Луга)', ['ПАО «Газпром» (50%)', 'АО «БАК» (50%)'], 'Отложен (2027–2028 гг.)', 'Этан, поставляемый ГПЗ КПЭГ', ['3 000 тыс. тонн ПЭ'], 'Внутренний рынок, СНГ'],
    ['Расширение ЗапСибНефтехим (ДГП-2) (Тюменская обл., г. Тобольск)', ['ПАО «СИБУР Холдинг»'], '2027 год', 'Пропан, имеющийся на заводе', ['570 тыс. тонн ПП'], 'Внутренний рынок, СНГ, страны АТР'],
    ['Иркутский завод полимеров (ИЗП) (Иркутская обл., г. Усть-Кут)', ['ООО «ИНК»'], '2026 год (подготовка к выходу на проектную мощность)', 'Этан, имеющийся на заводе', ['650 тыс. тонн ПЭ'], 'Внутренний рынок, Китай']
  ];
  visual.innerHTML = `<figcaption id="planned-plants-caption">
    <span>Таблица 8 – Перспективные проекты России в области нефтехимии</span>
    <a href="/materials/polimery-2026/polimery-2026.pdf#page=28">PDF, с. 28</a>
  </figcaption>
  <label class="demand-series">Поиск по таблице <input type="search" aria-controls="planned-plants"></label>
  <p class="caption" role="status" hidden>По вашему запросу ничего не найдено.</p>
  <div class="scenario-scroll" tabindex="0" role="region" aria-labelledby="planned-plants-caption">
    <table class="scenario-table plant-table" id="planned-plants" aria-labelledby="planned-plants-caption">
      <thead><tr><th scope="col">Проект</th><th scope="col">Владелец</th><th scope="col">Срок ввода</th><th scope="col">Сырье</th><th scope="col">Мощность в год</th><th scope="col">Рынки сбыта</th></tr></thead>
      <tbody>${rows.map(([project, ...cells]) => `<tr><th scope="row">${esc(project)}</th>${cells.map(cell => `<td>${[].concat(cell).map(value => `<div>${esc(value)}</div>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
  </div>
  <p class="caption table-sources">Источник – составлено на основе СИБУР (<a href="https://www.sibur.ru/ru/press-center/news-and-press/SIBUR-i-SINOPEC-sozdali-sovmestnoe-predpriyatie-na-baze-Amurskogo-gazokhimicheskogo-kompleksa/">2020</a>; <a href="https://www.sibur.ru/nknh/ru/press-center/sibur-zavershil-stroitelstvo-ep-600/">2024</a>);
    Energybase (<a href="https://energybase.ru/processing-plant/amur-gas-chemical-complex">2026</a>); Балтийский Химический Комплекс (<a href="https://baltchemc.ru/">2026</a>);
    Нефтегаз (<a href="https://neftegaz.ru/news/neftechim/876849-pervye-tonny-etilena-polucheny-na-novom-olefinovom-komplekse-sibura-ep-600-v-nizhnekamske/">2025a</a>; <a href="https://neftegaz.ru/news/Gazohimija/899041-amurskiy-gkhk-smozhet-proizvodit-okolo-50-polietilena-i-polipropilena-v-rf/">2025b</a>), данные СИБУР;
    ТАСС (<a href="https://tass.ru/ekonomika/18589283">2023</a>), данные СИБУР;
    Neftegazpro (<a href="https://neftegazpro.ru/masshtabnye-obekty/irkutskaya-neftyanaya-kompaniya-perenosit-zapusk-novogo-zavoda-polimerov-na-2026">2024</a>);
    Интерфакс (<a href="https://www.interfax-russia.ru/siberia/news/irkutskiy-zavod-polimerov-ink-gotovit-oborudovanie-k-vvodu-v-promyshlennuyu-ekspluataciyu-vlasti">2025</a>), данные ИЗП;
    ЦДУ ТЭК (<a href="https://www.cdu.ru/tek_russia/issue/2021/3/883/">2021</a>);
    Plastinfo (<a href="https://plastinfo.ru/information/news/55232_30.04.2025/">2025</a>; <a href="https://plastinfo.ru/com/20786/">2026</a>);
    Иркутский завод полимеров (<a href="https://irkutskoil.ru/business/ipp/">2026</a>);
    MRC (<a href="https://www.mrc.ru/news/359570-irkutskaya-neftyanaya-kompaniya-postroit-zavod-polimerov-k-2024-godu">2019</a>), данные ИНК;
    RG (<a href="https://rg.ru/2026/05/29/plastik-nabiraet-hod.html">2026</a>)</p>`;
  wirePlantSearch(visual, rows);
}

function renderTotalProduction({rows, csvPath}) {
  const visual = document.querySelector('[data-source-visual="figure-16-p26"]');
  const caption = visual.querySelector('figcaption');
  const format = new Intl.NumberFormat('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const x = index => 100 + index * 84;
  const y = value => 468 - value * 26.25;
  const forecastX = 883;
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="scenario-scroll"><svg class="demand-chart" style="min-width:36rem" viewBox="0 0 1010 544" role="img" aria-labelledby="total-production-title">
    <title id="total-production-title">Производство крупнотоннажных полимеров, млн т. Фактические значения и прогноз на 2030 год</title>
    <g fill="#62747d" font-size="15"><text x="58" y="31">млн т</text>
      ${[0,4,8,12,16].map(tick => `<path d="M58 ${y(tick)}H950" stroke="#d4dddd"/><text x="50" y="${y(tick)+5}" text-anchor="end">${tick}</text>`).join('')}
      ${rows.map(({period}, index) => `<text x="${x(index)}" y="491" text-anchor="middle">${esc(period)}</text>`).join('')}
      <text x="${forecastX}" y="491" text-anchor="middle">Прогноз 2030</text>
    </g>
    <g id="total-production-fact">${rows.map(({period, amount}, index) => {
      const label = format.format(amount);
      const final = period === '2025';
      return `<rect x="${x(index)-26}" y="${y(amount)}" width="52" height="${468-y(amount)}" fill="${final?'#1d6b6d':'#90b1af'}"><title>${esc(period)} · ${label} млн т</title></rect>
        <text x="${x(index)}" y="${y(amount)-8}" fill="${final?'#1d6b6d':'#263238'}" font-size="16" font-weight="700" text-anchor="middle">${label}</text>`;
    }).join('')}</g>
    <g id="total-production-forecast" fill="#1d6b6d" text-anchor="middle" font-size="16" font-weight="700">
      <title>Прогноз на 2030 год: 12–16 млн т</title>
      <path d="M${forecastX} ${y(16)}V${y(12)}" stroke="#1d6b6d" stroke-width="3" stroke-dasharray="7 7"/>
      <circle cx="${forecastX}" cy="${y(16)}" r="6"/><circle cx="${forecastX}" cy="${y(12)}" r="6"/>
      <text x="${forecastX}" y="${y(16)-12}">16</text><text x="${forecastX}" y="${y(12)+22}">12</text>
    </g>
  </svg></div>
  <div class="demand-series">
    <label><input type="checkbox" checked aria-controls="total-production-fact"> Фактическое производство</label>
    <label><input type="checkbox" checked aria-controls="total-production-forecast"> Диапазон прогноза на 2030 год</label>
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources"><em>На рисунке указана оценка диапазона роста производства к 2030 году на основе оценок СПП (<a href="https://ruplastica.ru/itogi/prezentacii/799">2026</a>), АЦ ТЭК (<a href="https://tass.ru/ekonomika/21874961">2024</a>)</em></p>
    <p class="caption">Источник – составлено на основе ЕМИСС (факт), СПП и АЦ ТЭК (прогноз)</p>
    <p class="caption table-sources"><a href="${esc(csvPath)}" download>Скачать фактические данные CSV</a></p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const group = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => { group.style.display = control.checked ? '' : 'none'; });
  }
}

function renderProductionByPolymer() {
  const visual = document.querySelector('[data-source-visual="figure-15-p26"]');
  const caption = visual.querySelector('figcaption');
  const series = [
    ['Полиэтилен', 4, [[2010,1.53],[2019,1.72],[2025,3.66]]],
    ['Полипропилен', 4, [[2010,.63],[2023,2.19],[2025,2.15]]],
    ['Поливинилхлорид', 1, [[2010,.60],[2019,.39],[2024,.98],[2025,.85]]],
    ['Полистирол', 1, [[2010,.27],[2024,.53],[2025,.50]]],
    ['Полиэтилентерефталат', 1, [[2010,.30],[2024,.66],[2025,.63]]]
  ];
  const format = new Intl.NumberFormat('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="demand-series">${series.map(([name],i) =>
    `<label><input type="checkbox" checked aria-controls="production-polymer-${i}"> ${name}</label>`).join('')}</div>
    <div class="production-chart-grid">${series.map(([name,max,points], i) => {
      const right = max===4 ? 350 : 244;
      const x = year => 38+(year-2010)*(right-38)/15;
      const y = value => 177-value/max*148;
      const labels = max===1 ? points.filter(([year])=>year<2024).map(([year])=>[year,String(year)]).concat([[2024.5,'24/25']]) : points.map(([year])=>[year,String(year)]);
      return `<div id="production-polymer-${i}"><strong>${name}</strong>
        <svg class="demand-chart" viewBox="0 0 ${right+18} 203" role="img" aria-label="${name}, производство в млн тонн">
          <g fill="#62747d" font-size="12">
            ${[0,max/2,max].map(tick=>`<path d="M38 ${y(tick)}H${right}" stroke="#d4dddd"/><text x="32" y="${y(tick)+4}" text-anchor="end">${tick.toLocaleString('ru')}</text>`).join('')}
            ${labels.map(([year,label])=>`<text x="${x(year)}" y="195" text-anchor="middle">${label}</text>`).join('')}
          </g>
          <polyline points="${points.map(([year,value])=>`${x(year)},${y(value)}`).join(' ')}" fill="none" stroke="#1b6c6d" stroke-width="3"/>
          ${points.map(([year,value], index) => {
            const closing = index===points.length-1;
            const lastPair = index>=points.length-2 && points.at(-2)[0]>=2023;
            const anchor = closing || lastPair ? 'end' : index===0 ? 'start' : 'middle';
            return `<circle cx="${x(year)}" cy="${y(value)}" r="8" fill="transparent"><title>${year} · ${format.format(value)} млн т</title></circle>
              <text x="${x(year)+(index===0?4:-4)}" y="${y(value)+(closing&&lastPair?19:-9)}" text-anchor="${anchor}" fill="#1b6c6d" font-size="13" font-weight="700" pointer-events="none">${format.format(value)}</text>`;
          }).join('')}
        </svg></div>`;
    }).join('')}</div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption"><em>Примечание: по данным ЕМИСС показатель «Производство основных видов продукции в натуральном выражении» до 2017 года публиковался по классификатору ОКПД, с 2017 года – по ОКПД2, в связи с чем состав учитываемых видов продукции отличается по периодам. Для 2017–2025 гг. использовались данные по производству полиэтилена, полипропилена, поливинилхлорида, полистирола и полиэтилентерефталата в первичных формах. Для 2010 и 2015 гг. для полиэтилена и поливинилхлорида использовались более агрегированные категории («Полимеры этилена в первичных формах» и «Полимеры винилхлорида или прочих галогенированных олефинов в первичных формах») ввиду отсутствия сопоставимых позиций в классификации за эти годы; для полипропилена, полистирола и полиэтилентерефталата использовались соответствующие позиции в первичных формах.</em></p>
    <p class="caption table-sources">Источник – составлено на основе ЕМИСС (<a href="https://www.fedstat.ru/indicator/40557">2026а</a>; <a href="https://www.fedstat.ru/indicator/58636">2026b</a>; <a href="https://www.fedstat.ru/indicator/57783">2026с</a>)</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const chart = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => { chart.hidden = !control.checked; });
  }
}

function renderRussianPriceIndex() {
  const visual = document.querySelector('[data-source-visual="figure-14-p25"]');
  const caption = visual.querySelector('figcaption');
  const months = ['янв.','февр.','март','апр.','май','июнь','июль','авг.','сент.','окт.','нояб.','дек.'];
  const heights = [71,70,76,82,91,94,95,95,94,93,95,95,95,95,84,75,74];
  const printed = {2:145.3, 14:132.0};
  const format = new Intl.NumberFormat('ru', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const x = index => 106+index*39;
  const y = value => 173-value*.66;
  const values = heights.map((height, index) => printed[index] ?? (171-height)/.66);
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="scenario-scroll">
    <svg class="demand-chart" style="min-width:36rem" viewBox="0 0 760 249" role="img" aria-labelledby="ppi-title">
      <title id="ppi-title">Индекс ППИ-СТ, январь 2025 – май 2026</title>
      <g fill="#00516a" font-size="16"><text x="12" y="23">тыс. руб./тонну</text>
        ${[0,50,100,150,200].map(tick => `<path d="M87 ${y(tick)}H748" stroke="#d4dddd"/><text x="78" y="${y(tick)+5}" text-anchor="end">${format.format(tick)}</text>`).join('')}
        ${values.map((_, i) => i%2===0 ? `<text transform="translate(${x(i)} 189) rotate(-45)" text-anchor="end">${months[i%12]}${i<12?'25':'26'}</text>` : '').join('')}
      </g>
      <polyline points="${values.map((value,i) => `${x(i)},${y(value)}`).join(' ')}" fill="none" stroke="#00485c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      ${values.map((value,i) => `<circle cx="${x(i)}" cy="${y(value)}" r="10" fill="transparent"><title>${months[i%12]} ${i<12?2025:2026} · ${Object.hasOwn(printed,i)?format.format(value):'≈ '+Math.round(value)} тыс. руб./тонну</title></circle>`).join('')}
    </svg>
  </div>
  <table class="scenario-table market-comparison" aria-label="Сравнение индекса ППИ-СТ за март, тыс. руб. за тонну">
    <thead><tr><th scope="col">Март 2025</th><th scope="col">Изменение</th><th scope="col">Март 2026</th></tr></thead>
    <tbody><tr><td>145,3</td><td>−9,2%</td><td>132,0</td></tr></tbody>
  </table>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе данных Plastinfo (<a href="https://plastinfo.ru/ppi/ppist/">2026</a>)</p>
    <p class="caption">Мартовские значения и процент перенесены из доклада. Остальные значения считаны по шкале и отмечены «≈» в подсказках.</p>`);
}

function renderDalianPrices() {
  const visual = document.querySelector('[data-source-visual="figure-13-p24"]');
  const caption = visual.querySelector('figcaption');
  const months = ['янв.','февр.','март','апр.','май','июнь','июль','авг.','сент.','окт.','нояб.','дек.'];
  const periods = Array.from({length:17}, (_, i) => `${months[i%12]} ${i<12?2025:2026}`);
  const series = [
    ['Полиэтилен (ЛПЭНП)', '#f49d6e', [132,130,134,143,146,141,139,141,143,147,148,155,145,152,118,120,131], [7651,8582], '+12,2%'],
    ['Полипропилен', '#005975', [139,139,140,145,148,145,143,146,148,152,155,157,148,152,111,111,120], [7307,9030], '+23,6%']
  ];
  const format = new Intl.NumberFormat('ru');
  const x = i => 113+i*47.5;
  const y = price => 278-(price-4000)*.0345;
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<p class="russian-sector-note">Данные ценовые изменения находят отражение в динамике фьючерсных котировок полиэтилена и полипропилена на Даляньской товарной бирже в Китае, выступающей одним из ключевых индикаторов азиатской конъюнктуры рынка крупнотоннажных полимеров.</p>
    <div class="scenario-scroll"><svg class="demand-chart per-capita-chart" viewBox="0 0 912 392" role="img" aria-labelledby="dalian-title">
      <title id="dalian-title">Котировки полиэтилена и полипропилена, январь 2025 – май 2026</title>
      <g fill="#00516a" font-size="16"><text x="12" y="52">юаней/тонну</text>
        ${[4000,6000,8000,10000].map(tick => `<path d="M92 ${y(tick)}H891" stroke="#d4dddd"/><text x="82" y="${y(tick)+5}" text-anchor="end">${format.format(tick)}</text>`).join('')}
        ${periods.map((period,i) => `<text transform="translate(${x(i)} 292) rotate(-60)" text-anchor="end" dominant-baseline="central">${period}</text>`).join('')}
      </g>
      ${series.map(([name,color,heights,printed], index) => {
        const prices = heights.map((height,i) => i===2 ? printed[0] : i===14 ? printed[1] : 4000+(196-height)/.01725);
        return `<g id="dalian-series-${index}"><polyline points="${prices.map((price,i) => `${x(i)},${y(price)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
          ${prices.map((price,i) => `<circle cx="${x(i)}" cy="${y(price)}" r="7" fill="transparent"><title>${periods[i]} · ${name}: ${i===2||i===14?'':'≈ '}${format.format(i===2||i===14?price:Math.round(price/50)*50)} юаней/тонну</title></circle>`).join('')}
        </g>`;
      }).join('')}
    </svg></div>
    <div class="demand-series">${series.map(([name,color], i) => `<label><input type="checkbox" checked aria-controls="dalian-series-${i}"> <span class="region-key" style="background:${color}" aria-hidden="true"></span> ${name}</label>`).join('')}</div>
    <div class="scenario-scroll"><table class="scenario-table market-comparison" aria-label="Сравнение мартовских котировок, юаней за тонну">
      <thead><tr><th scope="col">Полимер</th><th scope="col">Март 2025</th><th scope="col">Март 2026</th><th scope="col">Изменение</th></tr></thead>
      <tbody>${series.map(([name,,,printed,change]) => `<tr><th scope="row">${name}</th><td>${format.format(printed[0])}</td><td>${format.format(printed[1])}</td><td>${change}</td></tr>`).join('')}</tbody>
    </table></div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе Dalian Commodity Exchange (<a href="http://www.dce.com.cn/dceg/channel/list/2724.html">2026</a>)</p>
    <p class="caption">Мартовские значения и проценты перенесены из доклада. Остальные котировки считаны по шкале и отмечены «≈» в подсказках.</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const group = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => { group.style.display = control.checked ? '' : 'none'; });
  }
}

function renderRussianSectorShares() {
  const visual = document.querySelector('[data-source-visual="figure-12-p24"]');
  const caption = visual.querySelector('figcaption');
  const sectors = [
    ['Упаковка', 44, '#1d6b6d', '#fff'],
    ['Строительство', 18, '#90b1af', '#263238'],
    ['Прочие', 12, '#d4dddd', '#263238'],
    ['Машиностроение', 8, '#eff4f4', '#263238'],
    ['Потребительские товары', 7, '#65747b', '#fff'],
    ['Электроника', 7, '#173847', '#fff'],
    ['Сельское хозяйство', 4, '#e8d7c3', '#263238']
  ];
  let offset = 0;
  const arcs = sectors.map(([name, share, color, labelColor], i) => {
    const angle = 2 * Math.PI * (offset + share / 2) / 100;
    const arc = `<g id="russian-sector-${i}">
      <circle cx="110" cy="110" r="77" fill="none" stroke="${color}" stroke-width="39" pathLength="100"
        stroke-dasharray="${share-.24} ${100-share+.24}" stroke-dashoffset="${-offset}" transform="rotate(-90 110 110)"><title>${name}: ${share}%</title></circle>
      <text x="${110+77*Math.sin(angle)}" y="${110-77*Math.cos(angle)}" fill="${labelColor}" text-anchor="middle" dominant-baseline="central" font-size="8" font-weight="700" pointer-events="none">${share}%</text>
    </g>`;
    offset += share;
    return arc;
  }).join('');
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="russian-sector-layout">
    <p class="russian-sector-note">Структура потребления полимеров в России характеризуется высокой концентрацией: <strong>на упаковку и строительство приходится 62% совокупного спроса</strong>. По сравнению с мировой структурой потребления в России выше доля упаковки (44% против 39%), тогда как меньшую роль играют машиностроение (8% против 13%) и электротехника и электроника (7% против 10%). Это отражает более высокую зависимость внутреннего спроса от упаковочного сегмента и менее интенсивное использование полимерных материалов в производствах с высокой добавленной стоимостью.</p>
    <div>
      <svg class="demand-chart" viewBox="0 0 220 220" role="img" aria-labelledby="russian-sector-title">
        <title id="russian-sector-title">Структура потребления полимеров по отраслям в России, 2023 год</title>${arcs}
      </svg>
      <ul class="sector-legend">${sectors.map(([name, share, color], i) => `<li><label><input type="checkbox" checked aria-controls="russian-sector-${i}"> <span class="region-key" style="background:${color}" aria-hidden="true"></span> ${name}</label><strong>${share}%</strong></li>`).join('')}</ul>
    </div>
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе НИУ ВШЭ (<a href="https://iims.hse.ru/data/2023/04/12/2027465447/Доклад_анализ_обеспеченности_российского_%20рынка_пластиками.pdf#page=11">2023</a>)</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const sector = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => { sector.style.display = control.checked ? '' : 'none'; });
  }
}

function renderPerCapitaComparison() {
  const visual = document.querySelector('[data-source-visual="figure-11-p23"]');
  const caption = visual.querySelector('figcaption');
  // The unlabelled points retain their measured plot coordinates.
  const places = ['Эфиопия','Кения','Нигерия','Индия','Филиппины','Вьетнам','Алжир','Индонезия','ЮАР','Бразилия','Иран','Тайланд','Китай','Мир','Мексика','Малайзия','Россия','Турция','Япония','Корея','Сауд. Аравия','ОЭСР-ЕС','КОВК','Тайвань','США','ОАЭ','Сингапур'];
  const bars = [597,571,591,569,547,496,553,551,537,530,487,462,468,504,457,490,494,386,427,320,385,351,391,257,235,338,85];
  const points = [589,577,575,567,557,543,543,541,535,524,522,520,515,511,498,460,453,432,392,367,363,360,337,311,277,244,52];
  const x = index => 119 + index * 48.05;
  const baseline = 601;
  const gridY = tick => baseline - tick * 107.6;
  const consumption = 'Потребление пластиков, кг/чел';
  const gdp = 'ВВП на душу, тыс. долл (правая ось)';
  const published = {13: [45, 21], 16: [50, 34]};
  const tooltip = (i, series, y) => published[i]?.[series] ?? '≈ ' + Math.round((baseline-y) * (series === 0 ? 50 : 25) / 107.6);
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<div class="scenario-scroll"><svg class="demand-chart per-capita-chart" viewBox="17 12 1453 719" role="img" aria-labelledby="polymer-comparison-title">
    <title id="polymer-comparison-title">Сопоставление подушевого ВВП и подушевого потребления крупнотоннажных полимеров</title>
    <g fill="#62747d" font-size="16"><text x="95" y="42">кг/чел (потребление)</text><text x="1393" y="42" text-anchor="end">тыс. долл/чел (ВВП)</text>
      ${Array.from({length:6}, (_, i) => `<path d="M95 ${gridY(i)}H1393" stroke="#d4dddd"/><text x="85" y="${gridY(i)+5}" text-anchor="end">${i*50}</text><text x="1403" y="${gridY(i)+5}">${i*25}</text>`).join('')}
      ${places.map((place,i) => `<text transform="translate(${x(i)} 616) rotate(-90)" text-anchor="end">${place}</text>`).join('')}
    </g>
    <g id="per-capita-consumption">
      ${bars.map((top,i) => `<rect x="${x(i)-13.5}" y="${top}" width="27" height="${baseline-top}" fill="${i===16?'#1d6b6d':i===13?'#d4dddd':'#90b1af'}"><title>${places[i]} · ${tooltip(i,0,top)} кг/чел</title></rect>`).join('')}
      <path d="M95 504H1393" stroke="#65747b" stroke-width="2" stroke-dasharray="22 18" pointer-events="none"/>
      <text x="100" y="489" fill="#263238" font-size="15" font-weight="700" font-style="italic">Среднемировое потребление — 45 кг/чел</text>
      <g fill="#263238" font-size="16" font-weight="700" text-anchor="middle" pointer-events="none">
        <text x="${x(13)}" y="491">45</text><text x="${x(16)}" y="481" fill="#1d6b6d">50</text>
      </g>
    </g>
    <g id="per-capita-gdp" fill="#173847">
      ${points.map((top,i) => `<circle cx="${x(i)}" cy="${top}" r="${i===16?7:5.5}"><title>${places[i]} · ${tooltip(i,1,top)} тыс. долл/чел</title></circle>`).join('')}
      <g font-size="15" font-weight="700" pointer-events="none"><text x="${x(13)+18}" y="504">21</text><text x="${x(16)+18}" y="445">34</text></g>
    </g>
  </svg></div>
  <div class="demand-series">
    <label><input type="checkbox" checked aria-controls="per-capita-consumption"> <span class="region-key" style="background:#90b1af" aria-hidden="true"></span> ${consumption}</label>
    <label><input type="checkbox" checked aria-controls="per-capita-gdp"> ${gdp}</label>
    <span><span class="region-key" style="background:#1d6b6d" aria-hidden="true"></span> Россия</span>
    <span><span class="region-key" style="background:#d4dddd" aria-hidden="true"></span> Мир (среднее)</span>
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено авторами на основе данных Мирового Банка (<a href="https://databank.worldbank.org/source/world-development-indicators">2025</a>); ОЭСР (<a href="https://www.oecd.org/en/publications/global-plastics-outlook_de747aef-en.html">2022</a>); Plastics Europe (<a href="https://plasticseurope.org/">2026</a>); EUROMAP (<a href="https://www.euromap.org/markets/market-data">2025</a>); национальных источников</p>
    <p class="caption">Неподписанные значения считаны по шкале и отмечены «≈» в подсказках.</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const group = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => { group.style.display = control.checked ? '' : 'none'; });
  }
}

function renderRussianDemandPeriods() {
  const periods = document.querySelector('[data-source-visual="table-06-p22"]');
  periods.innerHTML = `<figcaption id="russian-demand-periods-caption">
    <span>Таблица 6 – Динамика потребления крупнотоннажных полимеров в России по периодам</span>
    <a href="/materials/polimery-2026/polimery-2026.pdf#page=22">PDF, с. 22</a>
  </figcaption>
  <table class="scenario-table demand-periods" aria-labelledby="russian-demand-periods-caption">
    <thead><tr><th scope="col">Период</th><th scope="col">Характеристика</th></tr></thead>
    <tbody>
      <tr><th scope="row">2010–2019 гг.</th><td>Спрос на полимеры в 2019 году увеличился в 1,6 раза относительно 2010 года, чему способствовали развитие отраслей-потребителей и расширение внутреннего производства полимеров, включая ввод в эксплуатацию комплекса «ЗапСибНефтехим»</td></tr>
      <tr><th scope="row">2020–2022 гг.</th><td>Российский рынок полимеров столкнулся с периодом нестабильности: в 2020 году наблюдалось снижение потребления на фоне пандемии, однако в 2021–2022 гг. последовало восстановление спроса по мере адаптации экономики и частичной нормализации промышленного производства</td></tr>
      <tr><th scope="row">2023–2025 гг.</th><td class="table-sources">В 2023 году потребление достигло рекордного уровня 7,0 млн тонн, благодаря мерам поддержки переработки, импортозамещению и переориентации производителей на внутренний рынок (Группа Полипластик, <a href="https://www.polyplastic.ru/press/news/2024/01/30/item21153">2024</a>). К 2025 году потребление скорректировалось до 6,69 млн тонн, что отражает стабилизацию спроса по мере завершения фазы компенсаторного роста, при этом динамика отдельных перерабатывающих сегментов, в том числе строительной и автомобильной промышленности, оставалась сдержанной (ТАСС, Оценка СПП, <a href="https://tass.ru/ekonomika/26262543">2026</a>)</td></tr>
    </tbody>
  </table>
  <p class="caption table-sources">Источник – составлено на основе <a href="#polymer-figure-10-p21">рисунка 10</a></p>`;

  const growth = document.querySelector('[data-source-visual="panel-07-p22"]');
  const source = '(СИБУР, <a href="https://www.vedomosti.ru/industry/industrial_policy/articles/2025/11/27/1155623-polimeri-buduschego">2024</a>)';
  growth.innerHTML = `<table class="scenario-table market-facts sector-facts" aria-label="Прирост потребления полимеров к 2028 году относительно 2024 года">
    <tbody>
      <tr><th scope="row">+750 тыс. тонн к 2028 году</th><td class="table-sources">Прирост потребления полимеров в строительстве относительно 2024 года ${source}</td></tr>
      <tr><th scope="row">+520 тыс. тонн к 2028 году</th><td class="table-sources">Прирост потребления полимеров ввиду развития электронной коммерции и сервисов доставки еды относительно 2024 года ${source}</td></tr>
      <tr><th scope="row">+160 тыс. тонн к 2028 году</th><td class="table-sources">Прирост потребления полимеров в медицине из-за импортозамещения расходных материалов относительно 2024 года ${source}</td></tr>
    </tbody>
  </table>`;
}

function renderStrategicPriorities() {
  const visual = document.querySelector('[data-source-visual="table-05-p20"]');
  const rows = [
    ['Китай',
      'Цель по сокращению импортной зависимости, выстраивание трансграничных цепочек поставок сырья и продукции, международные производственные партнерства, модернизация старых мощностей, контроль эффективности предприятий, развитие химических парков и углехимии.',
      'Китай нельзя рассматривать только как рынок сбыта. Это партнер ближайшего периода и возможный будущий конкурент после насыщения внутреннего рынка'],
    ['Страны Персидского залива (Саудовская Аравия / GCC)',
      'Монетизация дешевого этаносодержащего сырья, вертикальная интеграция, индустриальные зоны, технологические партнерства с США и Китаем, длинное льготное финансирование через инструменты промышленного развития',
      'Конкуренция с Персидским заливом будет идти по цене сырья, стоимости капитала, логистике, стабильности поставок и доступу к рынкам Азии и Турции'],
    ['Индия',
      'Максимальное обеспечение растущего спроса за счет собственных мощностей (планируется прирост производства с 19 до 46 млн тонн к 2030 году) на основе сырья из России и Ближнего Востока.',
      'Перспективы поставок в Индию неоднозначны. Российская стратегия должна учитывать срок доступности рынка, тарифы, МТК «Север–Юг» и конкуренцию с новыми индийскими мощностями'],
    ['Южная Корея',
      'Управляемая реструктуризация и сокращение низкомаржинальных мощностей, консолидация активов, поддержка через финансы, налоги, НИОКР и регуляторное смягчение',
      'Для России это аргумент в пользу дисциплины загрузки и оценки проектов через экономические показатели'],
    ['ЕС',
      'Перестройка химической промышленности под влиянием экологического законодательства, трансформация рынка за счет ЭЗЦ',
      'Жесткая конкуренция на рынках требует адекватных и своевременных мер поддержки, способность ЭЗЦ заменить традиционную производственную цепочку сильно переоценена'],
    ['США',
      'Реализация сырьевого преимущества от сланцевой газодобычи (этан, ШФЛУ), максимизация экспорта полиэтилена',
      'США – конкурент по поставкам полиэтилена на глобальных рынках, особенно там, где цена сырья и морская логистика дают преимущество']
  ];
  visual.innerHTML = `<figcaption id="strategy-caption"><span>Таблица 5 – Стратегические приоритеты ключевых игроков</span>
    <a href="/materials/polimery-2026/polimery-2026.pdf#page=20">PDF, с. 20</a></figcaption>
    <label class="demand-series">Страна / регион <select aria-controls="strategy-priorities"><option value="">Все страны и регионы</option>
      ${rows.map(([country], index) => `<option value="${index}">${country}</option>`).join('')}</select></label>
    <div class="scenario-scroll"><table class="scenario-table strategy-table" id="strategy-priorities" aria-labelledby="strategy-caption">
      <thead><tr><th scope="col">Страна / регион</th><th scope="col">Стратегическая модель</th><th scope="col">Значение для России</th></tr></thead>
      <tbody>${rows.map(([country, strategy, implication]) => `<tr><th scope="row">${country}</th><td>${strategy}</td><td>${implication}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="caption table-sources">Источник – составлено авторами на основе: 14-й пятилетний план Китая (MIIT, <a href="https://wap.miit.gov.cn/zwgk/zcwj/wjfb/tz/art/2021/art_2960538d19e34c66a5eb8d01b74cbb20.html">2021</a>);
      Saudi Vision 2030 (<a href="https://www.vision2030.gov.sa/">2016</a>); GPCA (<a href="https://gpcachem.org/2025/12/17/gulf-economic-diversification-petrochemicals-consolidation-gathers-pace/">2025</a>);
      Viksit Bharat 2047 (<a href="https://viksitbharat2047.com/">2026</a>); MOTIE (<a href="https://www.motir.go.kr/kor/article/ATCL3f49a5a8c/170824/view?displayAuthor=&amp;endDtD=&amp;mno=&amp;pageIndex=1&amp;rowPageC=0&amp;schClear=on&amp;searchCategory=0&amp;searchCondition=1&amp;searchKeyword=&amp;startDtD">2025</a>)
      Еврокомиссия (<a href="https://single-market-economy.ec.europa.eu/publications/european-chemicals-industry-action-plan_en">2025</a>); SOCI (<a href="https://www.soci.org/chemistry-and-industry/cni-data/2025/4/tackling-the-chemical-industry-crisis-in-europe">2025</a>); ACC (<a href="https://www.americanchemistry.com/chemistry-in-america-industry-innovation-impact/news-trends/press-release/2018/us-chemical-industry-investment-linked-to-shale-gas-reaches-200-billion">2018</a>)</p>`;
  const filter = visual.querySelector('select');
  const tableRows = visual.querySelectorAll('tbody tr');
  filter.addEventListener('change', () => {
    tableRows.forEach((row, index) => { row.hidden = filter.value !== '' && Number(filter.value) !== index; });
  });
}

function renderMarketComparison(id, title, column, rows, sources, page, firstYear = 2009, unit = 'млн тонн') {
  const visual = document.querySelector(`[data-source-visual="${id}"]`);
  const number = new Intl.NumberFormat('ru');
  visual.innerHTML = `<div class="scenario-scroll">
    <table class="scenario-table market-comparison">
      <caption>${title}</caption>
      <thead><tr><th scope="col">${column}</th><th scope="col">${firstYear} год</th><th scope="col">2024 год</th></tr></thead>
      <tbody>
        ${rows.map(([label, first, last]) => {
          const direction = last > first ? ['increase', '↗'] : ['decrease', '↘'];
          const arrow = last === first ? '' : ` <span class="${direction[0]}" aria-hidden="true">${direction[1]}</span>`;
          return `<tr><th scope="row">${label}</th><td>${number.format(first)} ${unit}</td><td>${number.format(last)} ${unit}${arrow}</td></tr>`;
        }).join('')}
      </tbody>
    </table>
  </div>
  <figcaption class="table-sources">
    <span>Источник – составлено на основе ${sources}</span>
    <a href="/materials/polimery-2026/polimery-2026.pdf#page=${page}" target="_blank" rel="noopener">PDF, с. ${page}</a>
  </figcaption>`;
}

function renderDemandChart() {
  const visual = document.querySelector('[data-source-visual="figure-02-p07"]');
  const caption = visual.querySelector('figcaption');
  // Plot coordinates traced from the published figure. Unlabelled points have no exact data value.
  const barTops = [577, 143, 390, 445, 373, 126, 408, 536, 544, 307, 327, 494, 455, 285, 504, 568];
  const lineHeights = [502, 459, 436, 417, 391, 341, 317, 305, 295, 258, 222, 204, 181, 137, 119, 110];
  const x = index => 188 + index * 74.07;
  const axisY = index => 640 - index * 590 / 7;
  const growthFormat = new Intl.NumberFormat('ru', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const growthTooltip = (top, index) => {
    const published = index === 0 ? 0.8 : index === 5 ? 6.1 : null;
    const value = published ?? ((axisY(0) - top) / (axisY(0) - axisY(7)) * 7);
    return `${2009 + index} · Прирост: ${published === null ? '≈ ' : ''}${growthFormat.format(value)}%`;
  };
  const volumeTooltip = (y, index) => {
    const published = index === 0 ? 247 : index === 15 ? 380 : null;
    const value = published ?? Math.round(200 + (axisY(0) - y) / (axisY(0) - axisY(7)) * 200);
    return `${2009 + index} · Потребление: ${published === null ? '≈ ' : ''}${value} млн т`;
  };
  visual.replaceChildren(caption);
  caption.insertAdjacentHTML('beforebegin', `<svg class="demand-chart" viewBox="90 0 1300 690" role="img" aria-labelledby="demand-chart-title demand-chart-description">
    <title id="demand-chart-title">Мировое потребление полимеров, 2009–2024 годы</title>
    <desc id="demand-chart-description">Потребление выросло с 247 до 380 млн т. На графике отмечены темпы прироста 0,8% в 2009 году и 6,1% в 2014 году.</desc>
    <g font-size="17" fill="#62747d">
      <text x="150" y="34">%, год к году</text><text x="1335" y="34" text-anchor="end">млн т</text>
      ${Array.from({length: 8}, (_, i) => `<path d="M150 ${axisY(i)}H1335" stroke="#d4dddd"/><text x="140" y="${axisY(i)+6}" text-anchor="end">${i}%</text>`).join('')}
      ${[200, 250, 300, 350, 400].map((value, i) => `<text x="1346" y="${646-i*147.5}">${value}</text>`).join('')}
      ${barTops.map((_, i) => `<text x="${x(i)}" y="670" text-anchor="middle">${String(2009+i).slice(-2)}</text>`).join('')}
    </g>
    <g id="demand-growth" fill="#1e6b6d">
      ${barTops.map((top, i) => `<rect x="${x(i)-23}" y="${top}" width="46" height="${640-top}"><title>${growthTooltip(top, i)}</title></rect>`).join('')}
      <g font-size="18" font-weight="700" fill="#253238" text-anchor="middle" pointer-events="none">
        <text x="${x(0)}" y="564">0,8%</text><text x="${x(5)}" y="113">6,1%</text>
      </g>
    </g>
    <g id="demand-volume" fill="#547d7b">
      <polyline fill="none" stroke="#91b1ae" stroke-width="5.5" points="${lineHeights.map((y,i) => `${x(i)},${y}`).join(' ')}"/>
      ${lineHeights.map((y, i) => `<circle cx="${x(i)}" cy="${y}" r="16" fill="transparent"><title>${volumeTooltip(y, i)}</title></circle>`).join('')}
      <g font-size="18" font-weight="700" text-anchor="middle" pointer-events="none">
        <text x="${x(0)}" y="486">247</text><text x="${x(15)}" y="94">380</text>
      </g>
    </g>
  </svg>`);
  caption.insertAdjacentHTML('beforebegin', `<div class="demand-series">
    <label><input type="checkbox" checked aria-controls="demand-growth"> Прирост к предыдущему году, %</label>
    <label><input type="checkbox" checked aria-controls="demand-volume"> Потребление, млн т (правая ось)</label>
  </div>`);
  caption.insertAdjacentHTML('afterend', `<p class="caption table-sources">Источник – составлено на основе данных ОЭСР (<a href="https://www.oecd.org/en/publications/global-plastics-outlook_de747aef-en.html">2022</a>); Plastics Europe (<a href="https://plasticseurope.org/">2026</a>)</p>
    <p class="caption">Положение линий и столбцов воспроизведено по опубликованному графику. Числовые подписи перенесены из PDF.</p>`);
  for (const control of visual.querySelectorAll('input[aria-controls]')) {
    const series = document.getElementById(control.getAttribute('aria-controls'));
    control.addEventListener('change', () => series.style.display = control.checked ? '' : 'none');
  }
}

