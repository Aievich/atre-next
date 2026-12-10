import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {createBudgetDocuments} from './budget-documents.mjs';
import {consultingFields,handlePressRequest} from './press-inbox.mjs';

const root=path.resolve('dist');
const draftFiles=new Map([
  ['/drafts/expertise-map-concepts.html',path.resolve('src/expertise-map-concepts.html')],
  ['/drafts/map-practices-demo.html',path.resolve('src/map-practices-demo.html')],
  ['/drafts/polimery-2026.html',path.resolve('src/polimery-2026-draft.html')],
  ['/drafts/polymer-summary.mjs',path.resolve('src/polymer-summary.mjs')]
]);
const budgetData=path.resolve('.local/budget-platform-data.json');
const budgetManifest=path.resolve('.local/budget-platform-manifest.json');
const inbox=path.resolve(process.env.ATRE_PRESS_INBOX||'.local/press-requests');
const consultingInbox=path.resolve(process.env.ATRE_CONSULTING_INBOX||'.local/consulting-requests');
const port=Number(process.env.ATRE_SITE_PORT||8173);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const budgetDocuments=createBudgetDocuments();
const server=http.createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    const documentRequest=url.pathname.match(/^\/api\/budget-documents(?:\/(\d{2}))?$/);
    if (documentRequest) return await budgetDocuments(req,res,documentRequest[1]);
    if (url.pathname==='/api/press-requests') return await handlePressRequest(req,res,inbox);
    if (url.pathname==='/api/consulting-requests') return await handlePressRequest(req,res,consultingInbox,consultingFields);
    if (req.method!=='GET'&&req.method!=='HEAD') {
      res.writeHead(405,{'Allow':'GET, HEAD'});
      return res.end();
    }

    const draftFile=draftFiles.get(url.pathname);
    if (draftFile) {
      const body=await readFile(draftFile);
      res.writeHead(200,{'Content-Type':types[path.extname(draftFile)],'Cache-Control':'no-store'});
      return res.end(req.method==='HEAD'?undefined:body);
    }

    if (['/api/local-budget','/api/local-budget/data'].includes(url.pathname)) {
      if (process.env.ATRE_LOCAL_BUDGET==='0') {res.writeHead(404).end();return;}
      await stat(budgetManifest);
      await stat(budgetData);
      const body=await readFile(url.pathname.endsWith('/data')?budgetData:budgetManifest);
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(req.method==='HEAD'?undefined:body);
      return;
    }
    let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if (!file.startsWith(root+path.sep)&&file!==root) {
      res.writeHead(403);
      return res.end();
    }
    if ((await stat(file)).isDirectory()) file=path.join(file,'index.html');
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(req.method==='HEAD'?undefined:data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port));

for (const signal of ['SIGINT','SIGTERM']) process.once(signal,async()=>{
  server.close();
  await assistant.stop();
});
