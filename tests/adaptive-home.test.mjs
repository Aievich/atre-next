import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderAdaptiveHome} from '../src/adaptive-home.mjs';
import {renderHomeSwitch} from '../src/experience.mjs';

test('adaptive home retains source-linked data and all three focus choices', async () => {
  const corpus=JSON.parse(await readFile(new URL('../data/source-corpus.json',import.meta.url),'utf8'));
  const html=renderAdaptiveHome(corpus);
  for(const id of ['consulting','balanced','analytics']) assert.match(html,new RegExp(`value="${id}"`));
  for(const territory of corpus.atlas.territories) {
    assert.ok(html.includes(territory.short));
    assert.ok(html.includes(String(territory.values[0]).replace('.',',')+'%'));
  }
  assert.match(html,/cod-2026\.pdf#page=4/);
  assert.match(html,/#\/topics/);
  assert.match(html,/#\/studies/);
});

test('home versions remain individually available and identify the current version', () => {
  for(const [consulting,adaptive,current] of [[true,false,'consulting'],[false,false,'research'],[false,true,'adaptive']]) {
    const html=renderHomeSwitch(consulting,adaptive);
    for(const view of ['consulting','research','adaptive']) assert.ok(html.includes(`view=${view}`));
    assert.match(html,new RegExp(`view=${current}" aria-current="page"`));
    assert.equal((html.match(/aria-current="page"/g)||[]).length,1);
  }
});
