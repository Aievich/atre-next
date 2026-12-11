import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';

test('display geometry gives distinct country selections at representative points',async()=>{
  const context=createContext({});
  for(const name of ['d3-array','d3-geo']) runInContext(await readFile(new URL('../public/vendor/'+name+'.js',import.meta.url),'utf8'),context);
  const world=JSON.parse(await readFile(new URL('../public/geo/countries-display.json',import.meta.url),'utf8'));
  const original=JSON.parse(await readFile(new URL('../public/geo/countries.json',import.meta.url),'utf8'));
  const feature=(data,code)=>data.features.find(item=>item.properties.code===code);
  const ru=feature(world,'RUS'),ua=feature(world,'UKR');
  for(const point of [[37.62,55.75],[37.8,48],[39.3,48.57],[32.62,46.64],[35.14,47.84]]){
    assert.ok(context.d3.geoContains(ru,point),`Russia selection missing ${point}`);
    assert.equal(context.d3.geoContains(ua,point),false,`Overlapping country selection at ${point}`);
  }
  assert.ok(context.d3.geoContains(ua,[30.52,50.45]));
  assert.equal(context.d3.geoContains(ru,[30.52,50.45]),false);
  assert.equal(world.features.length,original.features.length);
  for(const f of original.features.filter(f=>!['RUS','UKR'].includes(f.properties.code)))
    assert.deepEqual(feature(world,f.properties.code),f);
});
