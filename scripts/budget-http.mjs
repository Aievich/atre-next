const fail = code => Object.assign(new Error(code), {code});

export function send(res, status, json, headers = {}) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',...headers});
  res.end(JSON.stringify(json));
}

export function validRequest(req) {
  const {host,origin,'sec-fetch-site':site}=req.headers;
  const port=req.socket.localPort;
  const hosts=[`localhost:${port}`,`127.0.0.1:${port}`];
  if(port===80) hosts.push('localhost','127.0.0.1');
  return req.socket.remoteAddress==='127.0.0.1' && hosts.includes(host) &&
    (!origin || origin==='http://'+host) && (!site || site==='same-origin' || site==='none');
}

export async function readQuestion(req) {
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) throw fail('content_type');
  let length=0; const chunks=[];
  for await(const chunk of req.iterator({destroyOnReturn:false})) {
    length+=chunk.length;
    if(length>8192) {req.resume();throw fail('body_limit');}
    chunks.push(chunk);
  }
  let value;
  try {value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}
  catch {throw fail('bad_json');}
  if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(key=>key!=='question') ||
    typeof value.question!=='string' || value.question.length>1500 || !value.question.trim()) throw fail('bad_request');
  return {question:value.question};
}
