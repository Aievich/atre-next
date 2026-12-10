import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {consultingDetail} from '../src/consulting-pilot.mjs';
import {agencyProjects,researchPractices} from '../src/agency-expertise.mjs';
import {matchesTaxonomy,sectors} from '../src/taxonomy.mjs';
const corpus=JSON.parse(await readFile('data/source-corpus.json','utf8'));
const data=JSON.parse(await readFile('data/agency-expertise.json','utf8'));
const projects=agencyProjects(corpus,data);
const matches=(item,type,id)=>type==='practice'?Boolean(researchPractices[item.id]?.includes(id)):matchesTaxonomy(corpus,item,{sector:id});
test('all presentation directions render with real local resources and public project links',async()=>{
 const paths=[...sectors.map(([id])=>['sector',id]),...data.practices.map(p=>['practice',p.id])];
 const publicTitles=new Map(corpus.projects.map(p=>[p.id,p.title]));
 const publicIds=new Set(projects.filter(p=>publicTitles.get(p.id)===p.title || ['project-29','project-38'].includes(p.id)).map(p=>p.id));
 for(const [type,id] of paths){
  const main={innerHTML:'',querySelectorAll:()=>[]};
  assert.equal(consultingDetail(main,corpus,data,projects,type,id,matches),true,`${type}/${id}`);
  assert.match(main.innerHTML,/<h1>/,`${type}/${id} title`);
  assert.doesNotMatch(main.innerHTML,/Проектов:|Все проекты \(\d/,`${type}/${id} count`);
  for(const match of main.innerHTML.matchAll(/#\/about\/projects\/([^"?]+)/g)) assert.ok(publicIds.has(decodeURIComponent(match[1])),`${type}/${id} project ${match[1]}`);
  for(const match of main.innerHTML.matchAll(/\/brand\/consulting\/(sectors|practices)\/([^"'\)]+\.(?:webp|png))/g)) await assert.doesNotReject(readFile('public/brand/consulting/'+match[1]+'/'+match[2]),`${type}/${id} image`);
 }
});
test('unknown directions use existing fallback',()=>{
 const main={innerHTML:'',querySelectorAll:()=>[]};
 assert.equal(consultingDetail(main,corpus,data,projects,'sector','missing',matches),false);
});
