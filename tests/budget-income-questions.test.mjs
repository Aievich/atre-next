import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPackedBudgetAnswer} from '../src/budget-platform-runtime.mjs';

const {income} = JSON.parse(readFileSync(new URL('../public/data/budget-platform/data.json',import.meta.url)));
const ask = createPackedBudgetAnswer(income);
const byId = new Map(income.categories.map((row,index)=>[row.id,{...row,index}]));
const national = income.territories.findIndex(row=>row.level==='country');
const rows2024 = new Map(income.budgets[0][1].filter(([region,year])=>region===national&&year===2024)
  .map(([, ,category,value])=>[category,value]));
const format = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});

test('every published income code resolves to its own amount or explicit missing value',()=>{
  for (const {id,index,label} of byId.values()) {
    const article = id==='доходы всего' ? 'доходы всего' : 'по коду '+id;
    const result = ask(`Сколько поступило ${article} по России в 2024 году?`);
    const value = rows2024.get(index);
    const expected = value==null ? 'Нет данных' : value!==0 && Math.abs(value)<1e6 ?
      (value<0?'−':'')+'< 0,001 млрд ₽' : format.format(value/1e9)+' млрд ₽';
    assert.ok(result.text.toLowerCase().startsWith(label.toLowerCase()+' · 2024'),id);
    assert.ok(result.text.includes('2024') && result.lines?.some(line=>line.endsWith(expected)),`${id} ${label}: ${JSON.stringify(result)}`);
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
