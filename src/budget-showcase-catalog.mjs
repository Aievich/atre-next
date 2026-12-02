function openCatalogDataset(dataset) {
  const numeric = dataset.columns.filter(column => column.type === 'number');
  const chosen = new Set();
  const codeFor = row => row.geoCode || '';
  const nameColumn = dataset.columns.find(column => ['name','country','region','territory'].includes(column.name)) || dataset.columns[0];
  const nameOf = row => String(row[nameColumn.name] ?? 'Строка');
  const unitOf = col => col.unit || '';
  const filter = () => dataset.rows.map((row,index)=>({row,index}))
    .filter(({row}) => !key($('site-query').value) || Object.values(row).some(value => key(value ?? '').includes(key($('site-query').value))));
  const header = dataset.columns.map(column => column.label + (column.unit ? ', ' + column.unit : ''));
  const cell = (row,col) => row[col.name] == null ? 'Нет данных' :
    typeof row[col.name] === 'number' ? format(row[col.name]) : row[col.name];
  $('site-view').innerHTML = `<section class="panel comparison" id="site-comparison">
    <h2>${escape(dataset.title)}</h2>
    <p class="muted">${escape(dataset.materialTitle || '')}${dataset.id === 'investment-preview' ? ' · условные демонстрационные данные' : ''}</p>
    <div class="table-tools"><label>Фильтр строк<input id="site-query" type="search" placeholder="Территория, период или значение"></label>
      <label>Показатель<select id="site-indicator">${numeric.map(col=>option(col.name,col.label)).join('')}</select></label>
      <button id="site-export" class="button outline" type="button">Скачать срез CSV</button></div>
    <p class="muted">Выберите строки таблицы для сравнения по одному показателю и в его исходных единицах.</p>
    <div id="site-map" class="map" hidden></div><div id="site-bars"></div><div id="site-table" class="table-scroll"></div>
    </section><section class="assistant" id="site-assistant"><h2>Помощник по набору</h2>
    <form id="site-ask" class="table-tools"><input id="site-question" type="search" aria-label="Вопрос по набору" placeholder="Например, где максимум по выбранному показателю?" required><button class="button peach">Спросить</button></form>
    <p>Можно запросить максимум, минимум, количество строк или сравнение выбранных строк.</p>
    <div id="site-answer" role="status"></div></section>`;
  const activeColumn = () => numeric.find(col => col.name === $('site-indicator').value);
  const withoutAggregates = rows => rows.some(({row})=>row.kind === 'country') ?
    rows.filter(({row})=>row.kind === 'country') : rows;
  const update = () => {
    const items = filter(), col = activeColumn();
    $('site-table').innerHTML = `<table><thead><tr><th scope="col">Сравнить</th>${header.map(label=>`<th scope="col">${escape(label)}</th>`).join('')}</tr></thead>
      <tbody>${items.map(({row,index})=>`<tr><td><input type="checkbox" data-row="${index}" aria-label="${escape(nameOf(row))}" ${chosen.has(index)?'checked':''}></td>
      ${dataset.columns.map(column=>`<td>${escape(cell(row,column))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const rows = items.filter(({row})=>Number.isFinite(row[col?.name]));
    const plot = (chosen.size ? rows.filter(({index})=>chosen.has(index)) :
      withoutAggregates(rows).toSorted((a,b)=>b.row[col.name]-a.row[col.name])).slice(0,8);
    const max = Math.max(1e-10,...plot.map(({row})=>Math.abs(row[col.name])));
    $('site-bars').innerHTML = plot.length ? `<div class="site-bars"><strong>${escape(col.label)} · ${escape(unitOf(col))}</strong>
      ${plot.map(({row})=>`<div><span>${escape(nameOf(row))}</span><meter min="0" max="${max}" value="${Math.abs(row[col.name])}"></meter><b>${escape(cell(row,col))}</b></div>`).join('')}</div>` : '';
    const countries = new Map();
    for (const item of rows) {
      const code = codeFor(item.row);
      if (code) countries.set(code, countries.has(code) ? null : item);
    }
    $('site-map').hidden = !countries.size;
    const cmap = Math.max(1e-10,...[...countries.values()].filter(Boolean).map(({row})=>Math.abs(row[col.name])));
    $('site-map').innerHTML = countries.size ? `<svg viewBox="0 0 880 400" role="group" aria-label="Карта стран">
      ${world.map(shape=>{
        const item = countries.get(shape.code);
        const v = item?.row[col.name];
        const label = shape.name + ' · ' + (item ? cell(item.row,col) + ' ' + unitOf(col) : 'Нет однозначного значения');
        const paint = item ? (v < 0 ? negative : positive)[Math.min(4,Math.floor(Math.abs(v) / cmap * 5))] : missing;
        return `<path d="${shape.path}" fill="${paint}" ${item?`tabindex="0" role="button" data-row="${item.index}" aria-label="${escape(label)}" aria-pressed="${chosen.has(item.index)}"`:''}><title>${escape(label)}</title></path>`;
      }).join('')}</svg>` : '';
  };
  const select = index => { if (chosen.has(index)) chosen.delete(index); else chosen.add(index); update(); };
  $('site-query').oninput = update;
  $('site-indicator').onchange = update;
  $('site-table').onchange = event=>select(Number(event.target.dataset.row));
  $('site-map').onclick = event=>{ if (event.target.hasAttribute('data-row')) select(Number(event.target.dataset.row)); };
  $('site-map').onkeydown = event=>{ if (['Enter',' '].includes(event.key) && event.target.hasAttribute('data-row')) { event.preventDefault(); event.target.dispatchEvent(new MouseEvent('click',{bubbles:true})); }};
  $('site-export').onclick = ()=>csv(dataset.id + '.csv',[header,...filter().map(({row})=>dataset.columns.map(col=>row[col.name]))]);
  $('site-ask').onsubmit = event=>{
    event.preventDefault();
    const query = key($('site-question').value), items = filter(), col = activeColumn();
    let answer = 'Спросите о максимуме, минимуме, количестве строк или сравнении по выбранному показателю.';
    const ranked = items.filter(({row})=>Number.isFinite(row[col?.name])).toSorted((a,b)=>b.row[col.name]-a.row[col.name]);
    const show = ({row})=>`${nameOf(row)} — ${cell(row,col)} ${unitOf(col)}`;
    if (/сколько строк|количество строк/.test(query)) answer = `После фильтрации доступно ${items.length} строк.`;
    else if (/сравни/.test(query)) {
      const found = ranked.filter(({index})=>chosen.has(index));
      answer = found.length ? `${col.label}: ${found.map(show).join('; ')}.` : 'Выберите строки с числовыми значениями для сравнения.';
    } else if (/максим|больше|миним|меньше/.test(query)) {
      const geography = withoutAggregates(ranked);
      const item = /миним|меньше/.test(query) ? geography.at(-1) : geography[0];
      answer = item ? `${col.label}: ${show(item)}.` : 'В отфильтрованном срезе нет числовых значений.';
    }
    $('site-answer').textContent = answer;
  };
  update();
}
