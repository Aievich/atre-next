import {mkdir,cp,copyFile,readFile,writeFile,readdir,stat,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildBudgetShowcase} from './build-budget-showcase.mjs';
await mkdir('dist',{recursive:true});
// Remove the retired experiment from builds created over an older dist directory.
await rm('dist/assistant-ai.mjs',{force:true});
await cp('public','dist',{recursive:true});
// The largest original PDF is split in source control; the public file is byte-identical.
const largePdf=Buffer.concat(await Promise.all([1,2,3].map(i=>readFile('data/assets/volna-preemstvennosti.pdf.part'+i))));
if(createHash('sha256').update(largePdf).digest('hex')!=='55304af87b0fe141dc7a7e353147e2b27ca03467ea1c71dacee51b8d4bbd042f')throw Error('Original PDF checksum mismatch');
await mkdir('dist/materials/volna-preemstvennosti',{recursive:true});
await writeFile('dist/materials/volna-preemstvennosti/volna-preemstvennosti.pdf',largePdf);
for(const [from,to] of [['src/report-visuals.mjs','dist/report-visuals.mjs'],['src/voice-commands.mjs','dist/voice-commands.mjs'],['src/voice-control.mjs','dist/voice-control.mjs'],['src/voice-control.css','dist/voice-control.css'],['src/report-reading.mjs','dist/report-reading.mjs'],['src/polymer-report.mjs','dist/polymer-report.mjs'],['src/polymer-report.css','dist/polymer-report.css'],['index.html','dist/index.html'],['src/data-model.mjs','dist/data-model.mjs'],['src/dataset-sources.mjs','dist/dataset-sources.mjs'],['src/geo-experience.mjs','dist/geo-experience.mjs'],['src/annotations.mjs','dist/annotations.mjs'],['src/annotations.css','dist/annotations.css'],['src/app.js','dist/app.js'],['src/style.css','dist/style.css'],['src/experience.css','dist/experience.css'],['src/lib.mjs','dist/lib.mjs'],['src/experience.mjs','dist/experience.mjs']])await copyFile(from,to);
for (const module of ['digital-report','digital-report-controls','polymer-paragraphs','polymer-summary','polymer-interactive']) await copyFile('src/'+module+'.mjs','dist/'+module+'.mjs');
await copyFile('src/adaptive-home.mjs','dist/adaptive-home.mjs');
await copyFile('src/balance-home-template.mjs','dist/balance-home-template.mjs');
await copyFile('src/balance-home.css','dist/balance-home.css');
await copyFile('src/polymer-interactive.css','dist/polymer-interactive.css');
await mkdir('dist/data',{recursive:true});
// Only the checked country and region links are shipped; municipal records stay internal.
await copyFile('docs/checks/atre-geography-mapping.json','dist/data/atre-geography-mapping.json');
await copyFile('src/publications.mjs','dist/publications.mjs');
await copyFile('src/client-editorial.mjs','dist/client-editorial.mjs');
await copyFile('src/publications.css','dist/publications.css');
await copyFile('data/news.json','dist/data/news.json');
for(const module of ['expertise-globe','map-showcase','unified-map','consulting-content','consulting-pilot','agency-pages','team-profiles','agency-expertise','regional-budgets','taxonomy','geoanalytics','demo-subscription','desktop-layout'])await copyFile('src/'+module+'.mjs','dist/'+module+'.mjs');
for (const asset of ['budget-platform.mjs','budget-platform-runtime.mjs','budget-documents.mjs','budget-platform-panel.css','budget-platform-panel.html'])
  await copyFile('src/'+asset,'dist/'+asset);
await copyFile('src/geoanalytics.css','dist/geoanalytics.css');
await copyFile('src/agency.css','dist/agency.css');
// Project and client names are allowed by default. The private-content-free mode
// omits project records entirely; it is not authentication or a substitute for review.
const omitClientProjects=process.env.ATRE_OMIT_CLIENT_PROJECTS==='1';
async function copyPublicData(name) {
  const data=JSON.parse(await readFile('data/'+name,'utf8'));
  if (name==='agency-expertise.json') {
    const ref=JSON.parse(await readFile('data/atre-practices.json','utf8'));
    const specialties=ref.practices.filter(row=>row['Тип позиции']==='Специализация');
    for (const practice of data.practices) for (const direction of practice.directions) {
      const matches=specialties.filter(row=>row['Код родителя']===practice.id&&row['Название']===direction.title);
      if (matches.length===1) direction.id=matches[0]['Код'];
    }
    const links=JSON.parse(await readFile('docs/checks/atre-specialization-links.json','utf8'));
    const candidates=new Map(links.filter(row=>row.type==='Проект'&&row.code).map(row=>[row.id,row]));
    for (const project of data.projects) {
      const link=candidates.get(project.id);
      if (link) project.specializationCandidates=[{id:link.code,status:link.status}];
    }
  }
  if (omitClientProjects) {
    data.projects=[];
    if (name==='agency-expertise.json') { data.legacy={}; data.partners=[]; }
  }
  await writeFile('dist/data/'+name,JSON.stringify(data));
}
await copyPublicData('agency-expertise.json');
for(const year of [2025,2026])await copyFile('data/geoeconomics-'+year+'.json','dist/data/geoeconomics-'+year+'.json');
await copyPublicData('source-corpus.json');
await copyFile('data/provenance.json','dist/data/provenance.json');
await mkdir('dist/employee',{recursive:true});await copyFile('index.html','dist/employee/index.html');
await buildBudgetShowcase();
const manifest=JSON.parse(await readFile('.openai/hosting.json','utf8'));manifest.static={directory:'dist'};manifest.d1=null;manifest.r2=null;await writeFile('.openai/hosting.json',JSON.stringify(manifest,null,2)+'\n');
console.log('Built static site with public source corpus, PDFs, atlas and demonstration employee hub.');
