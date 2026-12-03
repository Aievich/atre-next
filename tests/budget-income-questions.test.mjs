import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPackedBudgetAnswer} from '../src/budget-platform-runtime.mjs';
import {assistantRoute} from '../src/lib.mjs';

const {income} = JSON.parse(readFileSync(new URL('../public/data/budget-platform/data.json',import.meta.url)));
const ask = createPackedBudgetAnswer(income);
const byId = new Map(income.categories.map((row,index)=>[row.id,{...row,index}]));
const national = income.territories.findIndex(row=>row.level==='country');
const rows2024 = new Map(income.budgets[0][1].filter(([region,year])=>region===national&&year===2024)
  .map(([, ,category,value])=>[category,value]));
const format = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});

test('the assistant switches topics even while the budget dataset is selected',()=>{
  const budget={budgetAvailable:true,dataset:'regional-budgets'};
  for(const [question,scope] of [
    ['Какие годы доступны?','budget'],
    ['Где больше всего поступлений?','budget'],
    ['Что известно об оценках фитнес-рынка?','corpus'],
    ['Как менялось мировое потребление полимеров?','corpus'],
    ['Совпадают ли доходы областного бюджета в пояснительной записке и бюджете для граждан?','corpus'],
    ['Сравни Сибирь и Северо-Запад по росту потребления электроэнергии','energy'],
    ['Сравни условия передачи семейного бизнеса','corpus']
  ]) assert.equal(assistantRoute(question,budget),scope,question);
  assert.equal(assistantRoute('Каков максимум потребления электроэнергии в этом срезе?',{dataset:'territories'}),'dataset');
  assert.equal(assistantRoute('Какие источники использованы?',{material:'cod-2026'}),'material');
});

test('budget wording preserves the national and historical scope',()=>{
  const trend=ask('Как менялись доходы консолидированных бюджетов субъектов РФ с 2023 по 2025 год?');
  assert.deepEqual(trend.table.rows.map(row=>row[0]),['Российская Федерация']);
  const kursk=ask('Сколько поступило налога на имущество физических лиц в консолидированный бюджет Курской области за 2023 год?');
  assert.ok(kursk.lines.some(line=>line.includes('Курская область — 0,82 млрд ₽')));
  const primorye=ask('Сколько поступило налога на игорный бизнес в консолидированный бюджет Приморского края за 2023 год?');
  assert.ok(primorye.lines.some(line=>line.includes('Приморский край — 0,122 млрд ₽')));
  const property=ask('Сколько поступило в бюджет Московской области от использования имущества в 2025 году? Покажите сумму и разбивку по подстатьям.');
  assert.match(property.text,/Уточните статью/);
  assert.equal(property.lines,undefined);
});

for (const year of [2024,2025]) test(`every income code resolves to its own amount or explicit missing value in ${year}`,()=>{
  const amounts = new Map(income.budgets[0][1].filter(([region,period])=>region===national&&period===year)
    .map(([, ,category,value])=>[category,value]));
  for (const {id,index,label} of byId.values()) {
    const article = id==='доходы всего' ? 'доходы всего' : 'по коду '+id;
    const result = ask(`Сколько поступило ${article} по России в ${year} году?`);
    const value = amounts.get(index);
    const expected = value==null ? 'Нет данных' : value!==0 && Math.abs(value)<1e6 ?
      (value<0?'−':'')+'< 0,001 млрд ₽' : format.format(value/1e9)+' млрд ₽';
    assert.ok(result.text.toLowerCase().startsWith(label.toLowerCase()+' · '+year),id);
    assert.ok(result.lines?.some(line=>line.endsWith(expected)),`${id} ${label}: ${JSON.stringify(result)}`);
  }
});

test('shares, dynamics, coverage and rank accept every published income code',()=>{
  const amounts = new Map(income.budgets[0][1].filter(([region])=>region===national)
    .map(([,year,category,value])=>[`${category}|${year}`,value]));
  const total = rows2024.get(byId.get('доходы всего').index);
  for (const {id,index,label} of byId.values()) {
    const article = id==='доходы всего' ? 'доходы всего' : 'по коду '+id;
    const share = ask(`Какова доля ${article} по России в 2024 году?`);
    const value = rows2024.get(index);
    const expected = value==null ? 'Нет данных' : value!==0 && Math.abs(100*value/total)<.001 ?
      (value<0?'−':'')+'< 0,001 %' : format.format(100*value/total)+' %';
    assert.ok(share.lines?.some(line=>line.endsWith(expected)),`Доля: ${id} ${label}`);
    const trend = ask(`Покажи динамику ${article} по России с 2023 по 2025 год.`);
    assert.equal(trend.table?.rows[0]?.[1]?.toLowerCase(),label.toLowerCase(),`Динамика: ${id}`);
    const years = ask(`Какие годы доступны ${article}?`);
    for (const year of [2023,2024,2025]) {
      if (amounts.get(`${index}|${year}`)!=null) assert.ok(years.lines?.includes(String(year)),`Период: ${id} ${year}`);
    }
    const rank = ask(`Какое место занимает Москва в рейтинге ${article} за 2024 год?`);
    assert.match(rank.text,/Москва.*(?:место из|Нет значения)/,`Рейтинг: ${id}`);
  }
});

test('spoken labels use the report totals, preserve specific subarticles and separate SRP rows',()=>{
  for (const [phrase,id] of [
    ['УСН','01000010501000000000110'],
    ['УСН доходы минус расходы','01000010501020010000110'],
    ['ПСН','01000010504000020000110'],
    ['ЕСХН','01000010503000010000110'],
    ['АУСН','01000010507000010000110'],
    ['транспортному налогу','01000010604000020000110'],
    ['земельному налогу','01000010606000000000110']
  ]) {
    const result = ask(`Где больше всего поступлений по ${phrase} в 2024?`);
    assert.ok(result.text.toLowerCase().startsWith(byId.get(id).label.toLowerCase()),phrase);
    assert.ok(result.table?.rows.length || result.lines?.length,phrase);
  }
  const srp = ask('Где больше всего поступлений по СРП в 2024?');
  assert.match(srp.note,/Статьи отчёта показаны отдельно/);
  assert.ok(srp.table.rows.some(row=>row[1].includes('разделе продукции')));
  const historic = byId.get('01000010503020010000110');
  const answer = ask(`Сколько поступило по виду «${historic.label}» по России в 2024 году?`);
  assert.match(answer.text,/до 1 января 2011 года.*2024/i);
});

test('budget review handles ten editorial questions with report-backed results',()=>{
  const questions=[
    'Как изменились доходы консолидированных бюджетов субъектов РФ в 2023–2025 годах?',
    'В каких субъектах наблюдался наибольший и наименьший абсолютный прирост доходов?',
    'Какие субъекты лидируют по темпам роста доходов и в каких субъектах произошло фактическое снижение доходов?',
    'Как изменилась структура доходов бюджетов субъектов РФ за рассматриваемый период?',
    'В каких субъектах наиболее существенно изменилась доля безвозмездных поступлений?',
    'Какие источники доходов имеют наибольшее значение для бюджетов отдельных субъектов?',
    'Какие источники обеспечили основной вклад в изменение совокупных доходов в 2025 году?',
    'Как изменение поступлений НДФЛ и налога на прибыль повлияло на динамику доходов отдельных субъектов?',
    'Как изменилась роль налогов специальных налоговых режимов в доходах региональных бюджетов?',
    'Чем динамика и структура доходов выбранного субъекта отличаются от общероссийских тенденций и какие документальные источники позволяют объяснить выявленные особенности?'
  ];
  const answers=questions.map(ask);
  for (const question of questions) {
    assert.equal(assistantRoute(question,{budgetAvailable:true}),'budget',question);
    assert.equal(assistantRoute(question,{budgetAvailable:true,dataset:'regional-budgets'}),'budget',question);
  }
  const values=(answer,column)=>answer.table.rows.map(row=>row[column].value);
  assert.deepEqual(answers[0].table.headers.slice(2,5),['2023, млрд ₽','2024, млрд ₽','2025, млрд ₽']);
  assert.ok(Math.abs(values(answers[0],5)[0]-3533.64516441661)<0.000001);
  assert.equal(answers[1].table.rows.length,2);
  assert.ok(values(answers[1],4)[0]>values(answers[1],4)[1] && values(answers[1],4)[1]>0);
  assert.ok(answers[2].table.rows.some(row=>row.at(-1)==='Лидер роста'));
  assert.ok(answers[2].table.rows.some(row=>row.at(-1)==='Снижение' && row[4].value<0));
  assert.deepEqual(answers[3].table.headers.slice(2,5),['2023, %','2024, %','2025, %']);
  assert.equal(answers[4].table.rows.length,10);
  assert.ok(answers[4].table.rows.every(row=>/безвозмездные поступления/i.test(row[1])));
  assert.ok(answers[5].table.rows.some(row=>/Москва/.test(row[0])));
  assert.ok(answers[6].table.rows.some(row=>row[0]==='Российская Федерация'));
  assert.ok(answers[7].table.rows.some(row=>/налог на прибыль/i.test(row[1])));
  assert.ok(answers[7].table.rows.some(row=>/налог на доходы физических лиц/i.test(row[1])));
  assert.match(answers[8].table.rows[0][1],/налоги на совокупный доход/i);
  assert.match(answers[9].text,/Назовите субъект/);
  const moscow=createPackedBudgetAnswer(income,0,new URLSearchParams({filter:'Москва'}));
  const review=moscow(questions[9]);
  assert.match(review.text,/Сравнение с итогом по РФ/);
  assert.deepEqual([...new Set(review.table.rows.map(row=>row[0]))],['г. Москва','Российская Федерация']);
  assert.ok(review.reference.rows.length);
  assert.match(review.referenceNote,/документов, подтверждающих причины/);
  const anotherArticle=ask('В каких субъектах наиболее существенно изменилась доля по коду 01000010606000000000110?');
  assert.ok(anotherArticle.table.rows.length);
  assert.ok(anotherArticle.table.rows.every(row=>/земельный налог/i.test(row[1])));
});
