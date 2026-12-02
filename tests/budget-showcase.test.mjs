import assert from 'node:assert/strict';
import test from 'node:test';
import {answerBudget, sampleQuestions} from '../src/budget-showcase-assistant.mjs';
import {key, makeBudget, measure, objectsFromSheet, parseDelimited, ranked} from '../src/budget-showcase-model.mjs';
import {incomeTree} from '../scripts/showcase-income.mjs';

test('income hierarchy preserves the budget element when locating a tax article', () => {
  const ndfl = '01000010102000010000110', agent = '01000010102010010000110';
  const business = '01000010102020010000110', detail = '01000010102021010000110';
  const group = '01000010100000000000000';
  const categories = [group, ndfl, agent, business, detail].map(code => ({id:code,code,label:code}));
  const parents = new Map(incomeTree(categories).map(({id,parent})=>[id,parent]));
  assert.equal(parents.get(ndfl),group);
  assert.equal(parents.get(agent),ndfl);
  assert.equal(parents.get(business),ndfl);
  assert.equal(parents.get(detail),business);
});

const inputs = [
  ['Москва', 2023, 20, 180, 15], ['Москва', 2024, 30, 200, 18],
  ['Татарстан', 2023, 10, 110, 20], ['Татарстан', 2024, 5, 100, 11],
  ['Приморский край', 2023, 0, 60, 28], ['Приморский край', 2024, '', 50, 23],
  ['Москва', 2025, 26, 150, 12, 9]
].flatMap(([region, year, ndfl, total, profit, months = 12]) =>
  [['Доходы всего', total], ['НДФЛ', ndfl], ['Налог на прибыль организаций', profit]]
    .map(([category, value]) => ({region, year, category, value, unit: 'млрд ₽', months})));
const data = makeBudget(inputs);
const category = key('НДФЛ'), view = {year: 2024, base: 2023, category, regions: ['москва', 'татарстан']};

test('budget import reads Excel-style Russian column names, decimal commas, units and missing values', () => {
  const csv = '\uFEFF"Регион";"Год";"Вид дохода";"Сумма";"Единица"\r\n' +
    '"Москва";2024;"НДФЛ";"1 234,5";"млн руб."\r\n"Татарстан";2024;"НДФЛ";"";"тыс. руб."';
  const imported = makeBudget(objectsFromSheet(parseDelimited(csv)));
  assert.equal(imported.get('москва', 2024, category), 1234500000);
  assert.equal(imported.get('татарстан', 2024, category), null);
  assert.equal(imported.periods.get(2024), 12);
  assert.throws(() => makeBudget([...inputs, inputs[0]]), /Повтор записи/);
  assert.throws(() => makeBudget([...inputs, {...inputs[0], region: 'другой', months: 10}]), /разное число месяцев/);
});

test('budget indicators retain zero, isolate missing values and block incomparable growth', () => {
  assert.equal(measure(data, 'москва', 2024, category, 'share'), 15);
  assert.equal(measure(data, 'татарстан', 2024, category, 'delta', 2023), -5);
  assert.equal(measure(data, 'татарстан', 2024, category, 'growth', 2023), -50);
  assert.equal(measure(data, 'приморский', 2023, category), 0);
  assert.equal(measure(data, 'москва', 2025, category, 'growth', 2024), null);
  assert.equal(measure(data, 'приморский', 2024, category, 'delta', 2023), null);
  assert.deepEqual(ranked(data, 2024, category, 'amount').map(row => row.value), [30, 5]);
});

test('all thirteen budget questions resolve against observations and return their intended results', () => {
  const questions = sampleQuestions(data, view);
  assert.equal(questions.length, 13);
  const lines = questions.map(question => answerBudget(question, data, view).lines?.join('\n') ?? '');
  [
    /Москва.*200/, /Приморский край.*50/, /Москва.*30/, /Москва.*30/,
    /Москва.*30[\s\S]*Татарстан.*5/, /Москва.*30[\s\S]*Татарстан.*5/, /Москва.*15 %/,
    /Москва.*15 %/, /2023: 20.*2024: 30/, /Налог на прибыль организаций.*2024: 18/,
    /Москва.*50 %/, /Татарстан.*50 %/, /Налог на прибыль организаций/
  ].forEach((pattern, index) => assert.match(lines[index], pattern, questions[index]));
  assert.match(answerBudget(questions[5], data, view).note, /Разрыв: 25/);
  assert.match(answerBudget('Сравни НДФЛ в Москве за 2024 и 2025 годы', data, view).note, /различаются/);
  assert.match(answerBudget('Где наибольший прирост НДФЛ между 2024 и 2025?', data, view).text, /разной длины/);
  assert.match(answerBudget('Где наибольшие поступления НДПИ?', data, view).text, /не найден/);
  assert.match(answerBudget('В каких регионах больше или меньше всего поступило?', data, view).lines[1], /Татарстан/);
});
