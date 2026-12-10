import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=async p=>JSON.parse(await readFile(p,'utf8'));
test('geography crosswalk retains source codes and separates Treasury grouping',async()=>{
 const mapping=await read('docs/checks/atre-geography-mapping.json');
 assert.equal(mapping.regions.length,89);
 assert.ok(mapping.regions.every(row=>row.code&&row.geometry));
 assert.equal(new Set(mapping.regions.map(row=>row.code)).size,mapping.regions.length);
 const region=mapping.regions.find(row=>row.name==='Белгородская область');
 assert.equal(region.federalTreasuryDistrict,'geo-ru-fo-1');
 assert.equal(region.administrativeParent,'geo-ru');
 assert.ok(!('municipalities' in mapping));
});

test('specialization register has valid codes and distinguishes review',async()=>{
 const ref=await read('data/atre-practices.json');
 const codes=new Set(ref.practices.map(row=>row['Код']));
 const rows=await read('docs/checks/atre-specialization-links.json');
 assert.ok(rows.some(row=>row.code));
 assert.ok(rows.every(row=>!row.code||codes.has(row.code)));
 assert.ok(rows.filter(row=>!row.code).every(row=>row.status==='проверить'));
});
