import ids from '../../traffic-ids.json';

const main = 'https://lyhhub.pages.dev';
const hosts = new Map([[main, 'cf'], ['https://liorenyuhang.github.io', 'gh']]);
const known = new Set(ids);
const sources = new Set(['google.com','github.com','bing.com','zhihu.com','bilibili.com','baidu.com','internal','other','direct']);
const counters = ['views','d25','d50','d75','d90','seconds','clicks','after','github','video','download','empty'];
const sql = `INSERT INTO traffic_daily(day,site,id,source,${counters.join(',')})
  SELECT date('now','+8 hours'),?,?,?,${counters.map(() => '?').join(',')} WHERE ?=1
  ON CONFLICT(day,site,id,source) DO UPDATE SET ${counters.map(k=>k+'='+k+'+excluded.'+k).join(',')}`;

// Each request carries only new counters since the last flush, not an event log.
// An increment may arrive after midnight or after a lost view packet.
function valid(v) {
  if (!v || !known.has(v.id) || !sources.has(v.source) || Object.keys(v).length !== counters.length + 2) return false;
  if (!counters.every(k=>Number.isSafeInteger(v[k]) && v[k]>=0 && v[k]<=(k==='seconds'?120:1))) return false;
  if (v.views || v.empty) {
    return (!v.empty || v.id==='$search') && counters.reduce((sum,k)=>sum+v[k],0)===1;
  }
  if (v.id.startsWith('$')) return false;
  const links = v.github + v.video + v.download;
  return links <= v.clicks && v.after <= links && counters.some(k=>v[k]);
}

// Per-isolate backstop only. No address, fingerprint or request key is retained.
let minute, count;
export async function onRequest({request, env}) {
  const origin = request.headers.get('origin');
  const site = hosts.get(origin);
  const headers = { 'Cache-Control':'no-store', Vary:'Origin' };
  const end = status=>new Response(null,{status,headers});
  if (request.url !== main+'/api/traffic') return end(404);
  if (request.method!=='POST' && request.method!=='OPTIONS') return end(405);
  if (!site) return end(403);
  headers['Access-Control-Allow-Origin'] = origin;
  if (request.method==='OPTIONS') {
    headers['Access-Control-Allow-Methods']='POST';
    headers['Access-Control-Allow-Headers']='Content-Type';
    return end(204);
  }
  const h = request.headers;
  if (h.get('DNT')==='1' || h.get('Sec-GPC')==='1' || request.cf?.botManagement?.verifiedBot ||
    /bot\b|crawler|spider|headlesschrome|lighthouse|facebookexternalhit|slurp/i.test(h.get('user-agent')||'')) return end(204);
  if (h.get('content-type')?.split(';')[0].trim().toLowerCase()!=='text/plain') return end(415);
  if (!request.body || Number(h.get('content-length'))>768 || h.get('content-encoding')) return end(413);
  let batch;
  try {
    const reader = request.body.getReader();
    const bytes = new Uint8Array(768);
    let n = 0;
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      if (n+value.length > bytes.length) { await reader.cancel(); return end(413); }
      bytes.set(value,n);
      n+=value.length;
    }
    batch=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
  } catch { return end(400); }
  if (!valid(batch)) return end(400);
  const window = Math.floor(Date.now()/60000);
  if (minute!==window) {minute=window; count=0;}
  if (++count>600) return end(429);
  // A deployment check exercises the same binding and statement, selecting no rows.
  const verify=h.get('X-Traffic-Check')==='validate';
  try {
    const result=await env.TRAFFIC_DB.prepare(sql)
      .bind(site,batch.id,batch.source,...counters.map(k=>batch[k]),verify?0:1).run();
    if (!result.success) return end(503);
    if (verify && result.meta.changes===0) headers['X-Traffic-Verified']=site;
    return end(204);
  } catch { return end(503); }
}
