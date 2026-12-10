import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {splitBudgetQuestion} from '../src/budget-documents.mjs';
import {createBudgetDocuments} from '../scripts/budget-documents.mjs';

test('budget question routing preserves calculation and recognizes archive clauses', () => {
  const calculation = 'Сколько поступило по НДФЛ в Москве в 2025 году';
  const documents = 'Найди в документах пояснительную записку Саратовской области';
  assert.deepEqual(splitBudgetQuestion(calculation,true),{calculation});
  assert.deepEqual(splitBudgetQuestion(documents,true),{documents});
  assert.deepEqual(splitBudgetQuestion(documents,false),{documents});
  assert.deepEqual(splitBudgetQuestion(`${calculation}? ${documents}`,true),{calculation,documents});
  const followup = 'Что сказано в пояснительной записке?';
  assert.deepEqual(splitBudgetQuestion(`${calculation}? ${followup}`,true),{calculation,documents:followup});
  assert.deepEqual(splitBudgetQuestion(`${followup} ${calculation}`,true),{calculation,documents:followup.slice(0,-1)});
  assert.deepEqual(splitBudgetQuestion('Что говорится в законе 176-ФЗ?',true),{documents:'Что говорится в законе 176-ФЗ?'});
});

test('local archive returns original excerpts and verified downloads; rejects foreign origins', async t => {
  const dir = await mkdtemp(path.join(tmpdir(),'atre-budget-documents-test-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const name = '01 Саратовская область - пояснительная записка.html';
  const body = '<p>В пояснительной записке говорится о динамике поступлений НДФЛ.</p>';
  const sha256 = createHash('sha256').update(body).digest('hex');
  await writeFile(path.join(dir,name),body);
  await writeFile(path.join(dir,'SHA256SUMS.txt'),`${sha256}  ${name}\n`);
  await writeFile(path.join(dir,'assistant-index.json'),JSON.stringify({version:1,documents:[{path:name,sha256,
    blocks:[{locator:null,text:'В пояснительной записке говорится о динамике поступлений НДФЛ.'}]}]}));
  const handle = createBudgetDocuments(dir);
  const server = createServer((req,res) => handle(req,res,req.url.split('/')[3]));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => { const closed = once(server,'close'); server.close(); return closed; });
  const endpoint = `http://127.0.0.1:${server.address().port}/api/budget-documents`;
  const query = (question, headers = {}) => fetch(endpoint,{method:'POST',
    headers:{'Content-Type':'application/json',...headers}, body:JSON.stringify({question})});
  const result = await query('Найди в документах записку Саратовской области об НДФЛ').then(res => res.json());
  assert.equal(result.provider,'Rules');
  assert.equal(result.excerpts[0].href,'/api/budget-documents/01');
  assert.match(result.excerpts[0].text,/НДФЛ/);
  assert.deepEqual((await query('Найди в документах вулканы').then(res => res.json())).excerpts,[]);
  assert.deepEqual((await query('Что сказано о вулканах в пояснительной записке Саратовской области?').then(res => res.json())).excerpts,[]);
  assert.equal((await query('НДФЛ',{Origin:'https://other.invalid'})).status,403);
  const original = await fetch(endpoint+'/01');
  assert.match(original.headers.get('Content-Disposition'),/^attachment;/);
  assert.equal(await original.text(),body);
  assert.equal((await fetch(endpoint+'/99')).status,404);
  await writeFile(path.join(dir,name),'changed');
  assert.equal((await fetch(endpoint+'/01')).status,409);
});
