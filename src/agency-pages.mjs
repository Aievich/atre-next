import {teamProfiles} from './team-profiles.mjs';
import {esc as e} from './lib.mjs';
import {aboutNav,projectCards} from './agency-expertise.mjs';

const pressEmail = 'media@agencytde.ru';
const phone = '<a href="tel:+74952272775">+7 (495) 227-27-75</a>';
const ratingHref = 'https://raex-rr.com/b2b/consulting/consulting_strategic_planning_and_organizational_development/2026/';
const outbound = (url,label) => `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}</a>`;
const media = [
  ['2026-10-22','РБК ТВ','Переговоры России и США и частные инвестиции в спорт',
    'Владислав Онищенко о финансовых расчётах, коммерческих правах и условиях привлечения инвесторов в спортивную отрасль.',
    'https://tv.rbc.ru/archive/den/6ad9bdfd2ae5963a4e824635'],
  ['2026-10-16','РБК ТВ','Что необходимо для нового инвестиционного цикла',
    'Владислав Онищенко о спросе, стоимости капитала и инфраструктуре для крупных проектов.',
    'https://tv.rbc.ru/archive/den/6ad1da402ae5962ff617603a'],
  ['2026-09-02','РБК ТВ','Мировой долг, роль доллара и цифровая торговля в ЕАЭС',
    'Владислав Онищенко о стоимости долгосрочного капитала и электронном обмене данными при трансграничных перевозках.',
    'https://tv.rbc.ru/archive/den/6a97d3182ae59640068503cd'],
  ['2026-05-27','RAEX','Почему компании обращаются за стратегическим консалтингом',
    'Интервью Владислава Онищенко о задачах, для которых компании и государственные организации привлекают консультантов.',
    'https://raex-rr.com/b2b/consulting/biggest_consulting_companies_and_groups/2026/opinions/onishenko_interview_2026/']
];

const team = [
  ['onishchenko','Владислав Онищенко','Генеральный директор','Стратегии и решения федерального уровня. Руководил Аналитическим центром при Правительстве РФ и Фондом «Центр стратегических разработок».'],
  ['pavlyushina','Виктория Павлюшина','Партнёр · 12+ лет','Макроэкономика, туризм и гостеприимство, устойчивое развитие.'],
  ['nakoryakova','Лора Накорякова','Партнёр · 15+ лет','Анализ рынков, платформенная экономика и устойчивое развитие.'],
  ['kaplinskaya','Диана Каплинская','Партнёр · 15+ лет','Инфраструктура, транспорт, прогнозирование и корпоративные стратегии.'],
  ['kovaleva','Елена Ковалёва','Партнёр · 12+ лет','Отраслевые рынки, экономические эффекты и отраслевая политика.'],
  ['koksharova','Виктория Кокшарова','Партнёр · 15+ лет','ТЭК и ЖКХ, экономика замкнутого цикла и низкоуглеродное развитие.'],
  ['kostash','Вячеслав Косташ','Руководитель проектов · 17+ лет','Цифровая трансформация, ИТ-стратегия и проектное управление.'],
  ['vasin','Дмитрий Васин','Партнёр · 20+ лет','Стратегическое планирование, финансы и инвестиции, государственное и корпоративное управление.'],
  ['klishina','Марина Клишина','Партнёр · 30+ лет','Государственные финансы, операционная эффективность и экономический анализ.']
];

const day = new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'UTC'});

const requestKinds = new Map([
  ['question','Задать вопрос'],['consulting','Заказать консультационную работу'],['research','Заказать исследование']
]);

export function consultingRequestPage(main,params,question='') {
  main.innerHTML = `<div class="container agency-page">
    <header class="page-heading"><div><h1>Написать команде АТРЭ</h1><p class="lead">Задайте вопрос или опишите работу, которую хотите заказать.</p></div></header>
    <div class="agency-split">
      <section class="agency-panel"><h2>Контакты</h2><p><a href="mailto:info@agencytde.ru">info@agencytde.ru</a></p><p>${phone}</p>
        <p><a href="#/topics">Практики АТРЭ</a> · <a href="#/about/projects">Проектный опыт</a></p></section>
      <section class="agency-panel"><h2>Направить запрос</h2>
        <form id="consulting-request" class="consulting-request-form">
          <label>Тип обращения<select name="kind">${[...requestKinds].map(([id,label])=>`<option value="${id}"${id===params.get('kind')?' selected':''}>${label}</option>`).join('')}</select></label>
          <label>Ваше имя<input name="name" required maxlength="100" autocomplete="name"></label>
          <label>Организация (необязательно)<input name="organization" maxlength="120" autocomplete="organization"></label>
          <label>Электронная почта для ответа<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
          <label><span data-request-subject>Тема</span><input name="subject" required maxlength="120"></label>
          <label><span data-request-question>Вопрос</span><textarea name="question" rows="5" required maxlength="1800">${e(question)}</textarea></label>
          <label data-request-deadline>Желаемый срок (необязательно)<input name="deadline" maxlength="100"></label>
          <div class="actions"><button type="submit" class="button dark">Сохранить запрос на сервере</button>
            <button type="button" data-consulting-draft class="button secondary">Сохранить черновик</button>
            <button type="button" data-consulting-mail class="button secondary">Открыть шаблон письма</button></div>
          <p class="caption">Черновик доступен до закрытия вкладки. Сохранение на локальном сервере добавляет запрос в журнал. Чтобы отправить письмо команде АТРЭ, откройте шаблон и отправьте его из почтовой программы.</p>
          <p role="status" data-consulting-status></p>
        </form>
      </section>
    </div>
  </div>`;
  const form = main.querySelector('#consulting-request');
  const status = form.querySelector('[data-consulting-status]');
  const {kind,subject,deadline} = form.elements;
  const draftKey = 'atre-consulting-draft';
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    if (draft && !question && !params.has('kind')) {
      for (const field of form.querySelectorAll('[name]')) field.value = draft[field.name] ?? '';
    }
  } catch {}
  function updateFields() {
    const labels = {
      question:['Тема вопроса','Ваш вопрос'],
      consulting:['Тема консультации','Задача и ожидаемый результат'],
      research:['Тема исследования','Что нужно исследовать и какой результат ожидается']
    };
    const [title,description] = labels[kind.value] || labels.question;
    form.querySelector('[data-request-subject]').textContent = title;
    form.querySelector('[data-request-question]').textContent = description;
    deadline.disabled = kind.value==='question';
    form.querySelector('[data-request-deadline]').hidden = deadline.disabled;
  }
  kind.addEventListener('change',updateFields);
  updateFields();
  form.querySelector('[data-consulting-draft]').onclick = () => {
    try {
      sessionStorage.setItem(draftKey,JSON.stringify(Object.fromEntries(new FormData(form))));
      status.textContent = 'Черновик сохранён в этой вкладке.';
    } catch { status.textContent = 'Хранилище черновиков недоступно.'; }
  };
  form.querySelector('[data-consulting-mail]').onclick = () => {
    const {kind,name,organization,email,subject,question,deadline} = Object.fromEntries(new FormData(form));
    const body = [requestKinds.get(kind),name,organization,email,question,deadline&&'Желаемый срок: '+deadline].filter(Boolean);
    location.href = 'mailto:info@agencytde.ru?'+new URLSearchParams({subject:subject||'Обращение в АТРЭ',body:body.join('\r\n\r\n')}).toString().replaceAll('+','%20');
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    status.textContent = 'Сохраняем запрос…';
    try {
      const response = await fetch(new URL('api/consulting-requests',document.baseURI),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      if (response.status===400) {
        status.textContent = 'Проверьте обязательные поля и адрес для ответа.';
        return;
      }
      if (response.status!==201) throw Error('Request unavailable');
      const {id} = await response.json();
      if (!id) throw Error('Missing request number');
      form.reset();
      updateFields();
      try { sessionStorage.removeItem(draftKey); } catch {}
      status.textContent = 'Запрос сохранён на локальном сервере. Номер: '+id;
    } catch {
      status.textContent = 'Форма сейчас не может сохранить запрос. Введённые данные остались на странице. Можно открыть шаблон письма.';
    } finally {
      button.disabled = false;
    }
  };
}

export function pressRequestHref(data) {
  const value = key=>String(data.get(key)||'').trim();
  const subject = 'Запрос СМИ: '+value('subject');
  const body = ['Редакция: '+value('outlet'), ...(value('email')?['Email для ответа: '+value('email')]:[]),
    'Вопрос: '+value('question'), 'Срок ответа: '+(value('deadline')||'не указан')].join('\r\n\r\n');
  return `mailto:${pressEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function mediaPage(main) {
  main.innerHTML = `<div class="container agency-page agency-media-page">
    <header class="page-heading"><div><h1>Для СМИ</h1><p class="lead">Экспертные комментарии, интервью и публикации АТРЭ.</p></div></header>
    <section class="media-publications"><h2>АТРЭ в СМИ</h2><div class="agency-grid">
    ${media.map(([date,source,title,note,url])=>`<article class="agency-panel"><p class="eyebrow">${source} · <time datetime="${date}">${day.format(new Date(date))}</time></p><h3>${outbound(url,title)}</h3><p>${note}</p></article>`).join('')}
    </div><p>${outbound('https://agencytde.ru/media/','Архив публикаций на сайте АТРЭ')}</p></section>
    <div class="agency-split media-contacts">
      <section class="agency-panel"><h2>Пресс-служба</h2><p><a href="mailto:${pressEmail}">${pressEmail}</a></p><p>${phone}</p>
        <p>Укажите вопрос, название редакции и срок, к которому нужен комментарий.</p></section>
      <section class="agency-panel"><h2>Запросить мнение АТРЭ</h2>
        <form id="press-request">
          <label>Редакция или издание<input name="outlet" required maxlength="100"></label>
          <label>Электронная почта для ответа<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
          <label>Тема<input name="subject" required maxlength="120"></label>
          <label>Вопрос<textarea name="question" rows="4" required maxlength="900"></textarea></label>
          <label>Срок ответа (если есть)<input name="deadline" maxlength="100"></label>
          <div class="actions"><button type="submit" class="button dark">Отправить запрос</button>
            <button type="button" class="button secondary" data-press-mail>Открыть шаблон письма</button></div>
          <p class="caption">На локальном сайте запрос сохраняется в журнале этого сервера. Шаблон письма откроется в вашей почтовой программе.</p>
          <p data-press-status role="status" aria-live="polite"></p>
        </form>
      </section>
    </div>
  </div>`;
  const form = main.querySelector('#press-request');
  const status = form.querySelector('[data-press-status]');
  form.querySelector('[data-press-mail]').addEventListener('click',()=>{
    location.href = pressRequestHref(new FormData(form));
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    status.textContent = 'Сохраняем запрос…';
    try {
      const fields = Object.fromEntries(new FormData(form));
      const response = await fetch(new URL('api/press-requests',document.baseURI),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)
      });
      if (response.status===400) {
        status.textContent = 'Проверьте заполнение обязательных полей и адрес для ответа.';
        return;
      }
      if (response.status!==201) throw Error('Request unavailable');
      const {id} = await response.json();
      if (!id) throw Error('Missing request number');
      form.reset();
      status.textContent = 'Запрос сохранён на локальном сервере. Номер: '+id;
    } catch {
      status.textContent = 'Сохранить запрос через сайт не удалось. Введённые данные сохранены в форме. Можно открыть шаблон письма.';
    } finally {
      submit.disabled = false;
    }
  });
}

function teamCards(data, people) {
  return `<div class="agency-people">${people.map(([id,name,role,focus])=>`<article class="agency-panel agency-person">
    <div class="agency-portrait${id==='onishchenko'?' agency-portrait-director':''}">
      <img src="${e(data.portraits[id].href)}" alt="" width="160" height="160" loading="lazy">
    </div>
    <div><h3><button type="button" class="text-button team-profile-open" data-team-profile="${id}">${e(name)}</button></h3><p class="agency-role">${e(role)}</p><p>${e(focus)}</p></div>
    </article>`).join('')}</div>`;
}

function bindTeamProfiles(main,data) {
  main.insertAdjacentHTML('beforeend','<dialog class="team-profile-dialog" aria-labelledby="team-profile-title"></dialog>');
  const dialog = main.querySelector('.team-profile-dialog');
  for (const button of main.querySelectorAll('[data-team-profile]')) {
    button.onclick = () => {
      const [id,name,role,focus] = team.find(person=>person[0]===button.dataset.teamProfile);
      const profile = teamProfiles[id];
      dialog.innerHTML = `<form method="dialog"><button class="dialog-close" aria-label="Закрыть">×</button></form>
        <img src="${e(data.portraits[id].href)}" alt="" width="120" height="120">
        <h2 id="team-profile-title">${e(name)}</h2><p class="agency-role">${e(profile?.role||role)}</p>
        ${(profile?.paragraphs||[]).map(paragraph=>`<p>${e(paragraph)}</p>`).join('')}
        ${profile ? profile.sections.map(([title,items])=>`<section><h3>${e(title)}</h3><ul>${items.map(item=>`<li>${e(item)}</li>`).join('')}</ul></section>`).join('') :
          `<h3>Экспертиза</h3><p>${e(focus)}</p>`}
        <p class="caption">${profile?'Источник · карточка команды АТРЭ, предоставленный скриншот':
          'Источник · презентация «АТРЭ. Опыт и команда», слайд '+e(data.portraits[id].slide)}</p>`;
      dialog.showModal();
    };
  }
}

export function teamPage(main,data) {
  main.innerHTML = `<div class="container agency-page agency-team-page">${aboutNav('team')}
    <header class="page-heading"><div><h1>Команда АТРЭ</h1><p class="lead">Опыт консалтинга, науки, государственного управления и крупного бизнеса.</p></div></header>
    ${teamCards(data,team)}
  </div>`;
  bindTeamProfiles(main,data);
}

function partnerLogo(item, showName) {
  return `<li>${item.href?`<img src="${e(item.href)}" alt="${showName?'':e(item.name)}" loading="lazy">`:''}
    ${showName||!item.href?`<span>${e(item.name)}</span>`:''}</li>`;
}

function renderPartners(groups) {
  if (!groups?.length) return '';
  const logos = groups.flatMap(group=>group.organizations);
  const row = logos.map(item=>partnerLogo(item,false)).join('');
  return `<section class="agency-section agency-partners" aria-labelledby="agency-partners-title">
    <div class="section-title">
      <h2 id="agency-partners-title"><a href="#/about/partners">Клиенты и партнёры</a></h2>
      <button type="button" class="text-button" data-partner-pause aria-controls="agency-partner-ticker">Пауза</button>
    </div>
    <div class="agency-logo-window" id="agency-partner-ticker" style="--partner-cycle:${logos.length*4}s">
      <div class="agency-logo-track">
        <ul aria-label="Клиенты и партнёры">${row}</ul>
        <ul aria-hidden="true" inert>${row}</ul>
      </div>
    </div>
  </section>`;
}

export function partnersPage(main,data) {
  main.innerHTML = `<div class="container agency-page">${aboutNav('partners')}
    <header class="page-heading"><div><h1>Клиенты и партнёры</h1></div></header>
    <div class="agency-partner-groups">${data.partners.map(group=>`<section class="agency-panel">
      <h2>${e(group.title)}</h2><ul>${group.organizations.map(item=>partnerLogo(item,true)).join('')}</ul>
    </section>`).join('')}</div>
  </div>`;
}

export function aboutPage(main,data,projects) {
  const selected = ['appendix-11-03','appendix-13-02','appendix-17-02'].map(id=>projects.find(p=>p.id===id)).filter(Boolean);
  main.innerHTML = `<div class="container agency-page agency-about">
    ${aboutNav('about')}
    <header class="page-heading"><div><h1>Об АТРЭ</h1><p class="lead">Агентство трансформации и развития экономики помогает компаниям, отраслям и государству разрабатывать стратегии и воплощать их в проектах.</p></div><img class="agency-mark" src="/brand/logo-mark-dark.svg" alt=""></header>
    <div class="agency-grid agency-numbers">
      <div class="agency-panel"><strong>15+ лет</strong><p>Опыт команды</p></div>
      <div class="agency-panel"><strong>250+</strong><p>Проектов</p></div>
      <a class="agency-panel agency-rating" href="${ratingHref}" target="_blank" rel="noopener noreferrer">
        <strong>Топ-10</strong><span>Стратегический консалтинг России по данным RAEX, 2026 ↗</span></a>
      <div class="agency-panel"><strong>500 млрд руб.</strong><p>Совокупная годовая прибыль компаний-клиентов</p></div>
    </div>
    <section class="agency-about-story"><p class="eyebrow">НАШ ПОДХОД</p><div><h2>От исследования — к решениям</h2><p>Мы соединяем отраслевую экспертизу, анализ данных и понимание институциональной среды, чтобы обосновывать стратегии и проекты развития.</p><a href="#/topics">Узнать об экспертизе ↗</a></div></section>
    <section class="agency-section"><div class="section-title"><h2>Проектный опыт</h2><a href="#/about/projects">Все проекты</a></div>
      ${projectCards(selected)}
    </section>
    <section class="agency-section"><div class="section-title"><h2>Команда</h2><a href="#/about/team">Вся команда</a></div>
      ${teamCards(data,team.slice(0,3))}
    </section>
    ${renderPartners(data.partners)}
    <section class="agency-section agency-panel"><h2>Контакты</h2><p>${phone} · <a href="mailto:info@agencytde.ru">info@agencytde.ru</a></p><p>Москва, Газетный переулок, д. 3–5, стр. 1</p><p>${outbound('https://t.me/agencytde','Telegram АТРЭ')} · <a href="#/media">Пресс-служба</a></p></section>
  </div>`;
  const pause = main.querySelector('[data-partner-pause]');
  bindTeamProfiles(main,data);
  const ticker = main.querySelector('#agency-partner-ticker');
  pause?.addEventListener('click',()=>{
    pause.textContent = ticker.toggleAttribute('data-paused') ? 'Продолжить' : 'Пауза';
  });
}
