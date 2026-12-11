import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {renderAdaptiveHome,balanceHeroSlides} from '../src/adaptive-home.mjs';
import {balanceHomeTemplate} from '../src/balance-home-template.mjs';
import {renderHomeSwitch} from '../src/experience.mjs';

test('balanced home retains source-linked data and section destinations', async () => {
  const corpus=JSON.parse(await readFile(new URL('../data/source-corpus.json',import.meta.url),'utf8'));
  const html=renderAdaptiveHome(corpus);
  const rows=decodeURIComponent(html.match(/data-chart="([^"]+)"/)[1]);
  for(const territory of corpus.atlas.territories) {
    assert.ok(rows.includes(territory.short));
    assert.ok(rows.includes(String(territory.values[0]).replace('.',',')+'%'));
  }
  assert.match(balanceHomeTemplate,/cod-2026\.pdf#page=4/);
  for(const route of ['topics','studies','geoanalytics','about/projects','news','request'])
    assert.ok(balanceHomeTemplate.includes('#/'+route));
  assert.doesNotMatch(balanceHomeTemplate,/name="adaptive-focus"/);
  assert.match(balanceHomeTemplate,/map-preview/);
});

test('hero examples use existing practice assets and source-backed metrics',async()=>{
  const corpus=JSON.parse(await readFile(new URL('../data/source-corpus.json',import.meta.url),'utf8'));
  const expertise=JSON.parse(await readFile(new URL('../data/agency-expertise.json',import.meta.url),'utf8'));
  const {practices,metrics}=balanceHeroSlides(corpus);
  assert.deepEqual(practices.map(item=>item[0]),expertise.practices.map(item=>item.id));
  for(const [,title,description,image] of practices){
    assert.ok(title&&description);
    await access(new URL('../public/brand/consulting/practices/'+image,import.meta.url));
  }
  assert.equal(metrics.length,2);
  for(const metric of metrics) assert.ok(metric.period&&metric.source&&metric.sourceHref&&metric.value);
});

test('home versions remain individually available and identify the current version', () => {
  for(const [consulting,adaptive,current] of [[true,false,'consulting'],[false,false,'research'],[false,true,'adaptive']]) {
    const html=renderHomeSwitch(consulting,adaptive);
    for(const view of ['consulting','research','adaptive']) assert.ok(html.includes(`view=${view}`));
    assert.match(html,new RegExp(`view=${current}" aria-current="page"`));
    assert.equal((html.match(/aria-current="page"/g)||[]).length,1);
    assert.match(html,/>Баланс<\/a>/);
  }
});
