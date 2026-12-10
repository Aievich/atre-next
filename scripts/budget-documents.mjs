import {createHash} from 'node:crypto';
import {readFile, realpath} from 'node:fs/promises';
import path from 'node:path';
import {norm} from '../src/lib.mjs';
import {readQuestion, send, validRequest} from './budget-http.mjs';

const endpoint = '/api/budget-documents';
const stopWords = new Set(('найди покажи поиск документ документах локальных объясни что какие какого какой ' +
  'где было были будет указано сказано пишут говорится говорит названо назови рублей руб млн млрд году годах').split(' ').map(stem));
const weak = new Set(['бюджет', 'доходы', 'исполнение', 'поступления', 'отчёт', 'область', 'округ',
  'федеральный', 'российский', 'институт', 'закон', 'законодательство'].map(stem));
function stem(token) { return /^[а-я]+$/u.test(token) && token.length > 5 ? token.slice(0, 5) : token; }
function terms(text) { return new Set(norm(text).split(' ').filter(token => token.length >= 3 || token==='фз').map(stem)); }
const hash = body => createHash('sha256').update(body).digest('hex');

export function searchBudgetDocuments(documents, question) {
  const keys = [...terms(question)].filter(term => !stopWords.has(term));
  if (!keys.some(term => !weak.has(term) && /[а-яa-z]/u.test(term))) return [];
  const subjects = keys.filter(term => !weak.has(term) && /[а-яa-z]{3,}/u.test(term) &&
    documents.some(doc => doc.subject.has(term)));
  const ranked = documents.flatMap(doc => {
    const topics = keys.filter(term => !weak.has(term) && /[а-яa-z]{3,}/u.test(term) && !doc.terms.has(term));
    return doc.blocks.map(block => {
      if (subjects.length && !subjects.some(term => doc.subject.has(term) || block.terms.has(term))) return {score:0};
      if (topics.length && !topics.some(term => block.terms.has(term))) return {score:0};
      let score = 0;
      let precise = 0;
      for (const key of keys) {
        const body = block.terms.has(key);
        const title = doc.terms.has(key);
        if (!body && !title) continue;
        if (!weak.has(key) && /[а-яa-z]/u.test(key)) precise++;
        score += (weak.has(key) ? 1 : 4) * (Number(body) + 1.5 * Number(title));
      }
      return {doc, block, score: precise ? score : 0};
    });
  }).filter(hit => hit.score > 0).sort((a, b) => b.score - a.score);
  const docs = new Set();
  const floor = (ranked[0]?.score ?? 0) * 0.6;
  return ranked.filter(({doc,score}) => {
    if (score < floor) return false;
    if (docs.has(doc.id)) return false;
    docs.add(doc.id);
    return true;
  }).slice(0, 3).map(({doc, block}) => ({title: doc.title, text: block.text,
    locator: block.locator && `${doc.ext === '.pdf' ? 'с.' : 'слайд'} ${block.locator}`,
    href: `${endpoint}/${doc.id}` + (doc.ext === '.pdf' && block.locator ? `#page=${block.locator}` : '')}));
}

export function createBudgetDocuments(directory = '.local/ATRE_DOCUMENTS_2026-12-02') {
  let loading;
  async function load() {
    const root = await realpath(directory);
    const indexBytes = await readFile(path.join(root, 'assistant-index.json'));
    const index = JSON.parse(indexBytes);
    const manifest = new Map((await readFile(path.join(root, 'SHA256SUMS.txt'), 'utf8')).trim()
      .split(/\r?\n/).map(line => [line.slice(66), line.slice(0, 64)]));
    if (index.version !== 1 || index.documents.length !== manifest.size) throw Error('Invalid archive index');
    const checked = new Set();
    const documents = await Promise.all(index.documents.map(async doc => {
      if (!manifest.has(doc.path) || manifest.get(doc.path) !== doc.sha256 || checked.has(doc.path)) throw Error('Unknown archive entry');
      checked.add(doc.path);
      const file = await realpath(path.resolve(root, doc.path));
      const relative = path.relative(root, file);
      if (!relative || path.isAbsolute(relative) || relative === '..' || relative.startsWith('..' + path.sep)) throw Error('Invalid archive path');
      if (hash(await readFile(file)) !== doc.sha256) throw Error('Changed archive document');
      const title = path.basename(doc.path, path.extname(doc.path)).replace(/^\d+\s+/, '');
      const id = path.basename(doc.path).match(/^\d+/)?.[0];
      if (!id) throw Error('Missing document identifier');
      return {id, title, file, sha256: doc.sha256, ext: path.extname(file), terms: terms(title), subject: terms(title.split(' - ')[0]),
        blocks: doc.blocks.map(block => ({...block, terms: terms(block.text)}))};
    }));
    return {documents, approved: hash(indexBytes) === 'd720fe7d573b115a72f0594198b213ca62beba35b7ce8629db6858b4516e5d6b'};
  }
  const archive = () => loading ??= load().catch(error => { loading = undefined; throw error; });

  const handle = async (req, res, id) => {
    if (!validRequest(req)) return send(res, 403, {error: 'loopback_only'});
    if (id ? req.method !== 'GET' : req.method !== 'POST') return send(res, 405, {error: 'method'}, {Allow: id ? 'GET' : 'POST'});
    let question;
    if (!id) {
      try { ({question} = await readQuestion(req)); }
      catch (error) { return send(res, {content_type: 415, body_limit: 413}[error.code] ?? 400, {error: error.code ?? 'bad_request'}); }
    }
    try {
      const {documents} = await archive();
      if (!id) return send(res, 200, {provider: 'Rules', excerpts: searchBudgetDocuments(documents, question)});
      const doc = documents.find(entry => entry.id === id);
      if (!doc) return send(res, 404, {error: 'unknown_document'});
      const body = await readFile(doc.file);
      if (hash(body) !== doc.sha256) { loading = undefined; return send(res, 409, {error: 'document_changed'}); }
      const inline = doc.ext === '.pdf';
      const name = encodeURIComponent(path.basename(doc.file)).replace(/['()*]/g, character => '%'+character.charCodeAt(0).toString(16));
      res.writeHead(200, {'Content-Type': inline ? 'application/pdf' : 'application/octet-stream',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${name}`,
        'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin'});
      res.end(body);
    } catch { send(res, 503, {error: 'archive_unavailable'}); }
  };
  handle.searchApproved = async question => {
    const {documents, approved} = await archive();
    return approved ? searchBudgetDocuments(documents, question) : [];
  };
  handle.readApproved = async (id,page,offset) => {
    const {documents,approved} = await archive();
    const doc = approved && documents.find(item=>item.id===id);
    if (!doc) return null;
    const blocks = page==null ? doc.blocks : doc.blocks.filter(item=>item.locator===page);
    return {title:doc.title,total:blocks.length,offset,fragments:blocks.slice(offset,offset+5).map(({locator,text})=>({locator,text})),
      href:`${endpoint}/${id}`+(doc.ext==='.pdf'&&page!=null?`#page=${page}`:'')};
  };
  return handle;
}
