const variants = {
  a: ['Два направления', 'На широком экране передвигайте разделитель. Кнопки фокуса работают при любой ширине.'],
  b: ['Редакционная главная', 'Выбор фокуса меняет ведущий материал и порядок разделов.'],
  c: ['История данных', 'Пропорции тематического изображения и данных меняются внутри одной сцены.']
};

const modes = [
  {name:'Консалтинг', position:0, order:['services','projects','research','data'], hint:'В начале страницы — практики и проектный опыт.'},
  {name:'Баланс', position:50, order:['research','services','data','projects'], hint:'Исследования, практики и данные представлены вместе.'},
  {name:'Аналитика и данные', position:100, order:['data','research','services','projects'], hint:'В начале страницы — прогноз и исследование.'}
];

// Published ATRE extract in public/materials/cod-2026/territories.csv, cons column.
const territories = [
  ['Москва и Московская область',10.3], ['Сибирский ФО',23.1],
  ['Дальневосточный ФО',31.9], ['Приволжский ФО',12.8], ['Северо-Западный ФО',17.8]
];

const root = document.querySelector('#previews');
const variantSelect = document.querySelector('#variant');
const comparison = document.querySelector('#compare');
const device = document.querySelector('#device');
const params = new URLSearchParams(location.search);
const site = new URL(location.protocol === 'file:' ? '../../../../../dist/index.html' : '/', location.href);
const siteLink = route => new URL('#' + route, site).href;

let selectedFocus = 1;
let previews = [];
if (Object.hasOwn(variants, params.get('variant'))) variantSelect.value = params.get('variant');
if (Object.hasOwn(variants, params.get('compare'))) comparison.value = params.get('compare');
if (['0','1','2'].includes(params.get('focus'))) selectedFocus = Number(params.get('focus'));
if (Array.from(device.options).some(option => option.value === params.get('device'))) device.value = params.get('device');

function populateChart(chart) {
  territories.forEach(([territory, value]) => {
    const row = document.createElement('div');
    row.className = 'bar-row';
    const name = document.createElement('span');
    name.textContent = territory;
    const track = document.createElement('span');
    track.className = 'track';
    track.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('i');
    bar.style.width = (value / 40 * 100) + '%';
    track.append(bar);
    const number = document.createElement('span');
    number.textContent = value.toLocaleString('ru-RU', {minimumFractionDigits:1}) + '%';
    row.append(name, track, number);
    chart.append(row);
  });
}

function updateUrl() {
  const url = new URL(location.href);
  url.searchParams.set('variant', variantSelect.value);
  url.searchParams.set('focus', selectedFocus);
  url.searchParams.set('device', device.value);
  if (comparison.value) url.searchParams.set('compare', comparison.value);
  else url.searchParams.delete('compare');
  try { history.replaceState(null, '', url); } catch { /* Local file preview still works. */ }
}

function applyFocus(index) {
  selectedFocus = index;
  const mode = modes[index];
  for (const {page, range, sections, feature, featureLink} of previews) {
    page.dataset.focus = index;
    page.querySelector('input[type=radio][value="' + index + '"]').checked = true;
    page.querySelector('.focus-help').textContent = mode.hint;
    range.value = mode.position;
    range.setAttribute('aria-valuetext', mode.name);
    page.style.setProperty('--split', (75 - mode.position / 2) + '%');
    const consultation = index === 0 && page.dataset.variant !== 'a';
    const analytics = index === 2 && page.dataset.variant === 'b';
    feature.textContent = consultation ? 'Стратегия и развитие'
      : analytics ? 'Рост потребления электроэнергии' : 'Как ЦОД меняют энергетику России';
    feature.previousElementSibling.textContent = consultation ? 'Консалтинг' : 'Исследования и данные';
    featureLink.textContent = consultation ? 'Смотреть практику ↗' : 'Читать исследование ↗';
    featureLink.href = siteLink(consultation ? '/topics/practice/strategy' : '/study/cod-2026');
    mode.order.forEach(key => sections.append(sections.querySelector('[data-key="' + key + '"]')));
  }
  updateUrl();
}

function refineEditorialPage(page) {
  page.querySelector('.intro').append(page.querySelector('.focus-bar'));

  const research = page.querySelector('[data-key="research"]');
  research.innerHTML = `
    <p class="kicker">Публикации АТРЭ</p>
    <h2>Исследования рынков и территорий</h2>
    <p>В каталоге собраны отраслевые доклады, мониторинги и исследования региональной экономики.</p>
    <div class="text-links"><a data-route="/studies">Смотреть каталог исследований ↗</a></div>`;

  const panel = page.querySelector('.data-panel');
  const context = document.querySelector('#forecast-context').content.cloneNode(true);
  panel.querySelector('.chart').before(context.querySelector('.forecast-period'));
  panel.querySelector('.chart').after(context.querySelector('.forecast-source'));
}

function mount(variant, key) {
  const preview = document.createElement('div');
  preview.className = 'preview';
  const page = document.querySelector('#page').content.firstElementChild.cloneNode(true);
  page.dataset.variant = variant;
  if (variant === 'b') refineEditorialPage(page);
  const hero = page.querySelector('[data-anchor=hero]');
  hero.id = 'hero-' + key;
  page.querySelector('[data-local=hero]').href = '#' + hero.id;
  page.querySelectorAll('[data-route]').forEach(link => { link.href = siteLink(link.dataset.route); });
  page.querySelectorAll('.chart').forEach(populateChart);
  page.querySelectorAll('input[type=radio]').forEach(radio => {
    radio.name = 'focus-' + key;
    radio.addEventListener('change', () => applyFocus(Number(radio.value)));
  });
  const range = page.querySelector('.divider');
  const getIndex = () => range.valueAsNumber <= 33 ? 0 : range.valueAsNumber >= 67 ? 2 : 1;
  range.addEventListener('input', () => {
    page.style.setProperty('--split', (75 - range.valueAsNumber / 2) + '%');
    range.setAttribute('aria-valuetext', modes[getIndex()].name);
  });
  range.addEventListener('change', () => applyFocus(getIndex()));
  range.addEventListener('keydown', event => {
    const direction = {ArrowLeft:1, ArrowDown:-1, ArrowUp:1, ArrowRight:-1};
    if (event.key === 'Home') applyFocus(0);
    else if (event.key === 'End') applyFocus(2);
    else if (Object.hasOwn(direction, event.key)) applyFocus(Math.max(0, Math.min(2, selectedFocus + direction[event.key])));
    else return;
    event.preventDefault();
  });
  const label = document.createElement('p');
  label.className = 'preview-title';
  label.textContent = variant.toUpperCase() + ' · ' + variants[variant][0];
  preview.append(label, page);
  root.append(preview);
  return {page, range, sections:page.querySelector('.sections'), feature:page.querySelector('[data-feature]'),
    featureLink:page.querySelector('[data-feature-link]')};
}

function render() {
  const variant = variantSelect.value;
  const paired = comparison.value && comparison.value !== variant;
  root.classList.toggle('paired', Boolean(paired));
  root.replaceChildren();
  document.querySelector('#variant-note').textContent = variants[variant][1] + (paired ? ' Фокус синхронизирован для сравнения.' : '');
  previews = [mount(variant, 'primary')];
  if (paired) previews.push(mount(comparison.value, 'secondary'));
  if (device.value === 'full') root.style.removeProperty('--preview-width');
  else root.style.setProperty('--preview-width', device.value + 'px');
  applyFocus(selectedFocus);
}

variantSelect.addEventListener('change', render);
comparison.addEventListener('change', render);
device.addEventListener('change', render);
render();



// A fresh test entry always starts at the same balanced state.
variantSelect.value = 'b';
comparison.value = '';
device.value = 'full';
selectedFocus = 1;
render();
if (params.get('version') === 'static') {
  document.querySelector('.focus-bar').remove();
}
